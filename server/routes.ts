import crypto from 'node:crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import type pg from 'pg';
import { AdminRecord, clearWorkspace, getSetting, insertSeedData, pool, setSetting, tx } from './db';
import { checkPassword, getSession, hashPassword, login, requireAdmin, requireAuth } from './auth';
import { broadcast, broadcastAll, subscribe } from './events';
import { loadState } from './state';
import { LATE_AFTER, localDate, localTime } from './time';
import { COMPANY_INFO } from '../src/data/seedData';
import {
  AttendanceStatus,
  DepartmentName,
  EmployeeStatus,
  EmploymentType,
  HRAccessLevel,
  LeaveType,
  TaskPriority,
  TaskStatus,
} from '../src/types';

/* -------------------------------- Helpers --------------------------------- */

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const bad = (msg: string) => new HttpError(400, msg);

type Params = Record<string, string>;
type Handler = (req: Request<Params>, res: Response) => Promise<unknown>;
/** Wrap an async handler: forwards errors to the error middleware. */
const h = (fn: Handler) => (req: Request<Params>, res: Response, next: NextFunction) => {
  fn(req, res).catch(next);
};

const newId = (prefix: string) => `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

function str(v: unknown, field: string, { required = true, max = 500 } = {}): string {
  if (v === undefined || v === null || v === '') {
    if (required) throw bad(`${field} is required.`);
    return '';
  }
  if (typeof v !== 'string') throw bad(`${field} must be text.`);
  const s = v.trim();
  if (required && !s) throw bad(`${field} is required.`);
  if (s.length > max) throw bad(`${field} is too long.`);
  return s;
}

function int(v: unknown, field: string, { min = 0, max = 1_000_000_000 } = {}): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) throw bad(`${field} must be a number.`);
  const r = Math.round(n);
  if (r < min || r > max) throw bad(`${field} is out of range.`);
  return r;
}

function oneOf<T extends string>(v: unknown, field: string, allowed: readonly T[]): T {
  if (typeof v !== 'string' || !allowed.includes(v as T)) throw bad(`${field} is invalid.`);
  return v as T;
}

function isoDate(v: unknown, field: string): string {
  const s = str(v, field, { max: 10 });
  const date = new Date(`${s}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== s) {
    throw bad(`${field} must be a date (YYYY-MM-DD).`);
  }
  return s;
}

/** Inclusive day count between two YYYY-MM-DD dates. */
function daysBetween(start: string, end: string): number {
  const ms = new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

function formatWorkHours(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

/** Next sequential code like JN-012, based on the highest existing number. */
async function nextCode(db: pg.PoolClient, table: string, column: string, prefix: string): Promise<string> {
  // Serialize allocation and insertion within the caller's transaction.
  await db.query(`LOCK TABLE ${table} IN SHARE ROW EXCLUSIVE MODE`);
  const { rows } = await db.query(
    `SELECT COALESCE(MAX(NULLIF(regexp_replace(${column}, '\\D', '', 'g'), '')::int), 0) AS max FROM ${table}`
  );
  return `${prefix}-${String(Number(rows[0].max) + 1).padStart(3, '0')}`;
}

const DEPARTMENTS: DepartmentName[] = ['Engineering', 'POS & Integrations', 'Design & UX', 'Operations & HR', 'Client Success'];
const EMP_STATUSES: EmployeeStatus[] = ['Active', 'Remote', 'On Leave'];
const EMP_TYPES: EmploymentType[] = ['Full-Time', 'Contract', 'Intern'];
const ATT_STATUSES: AttendanceStatus[] = ['Present', 'Remote', 'Late', 'On Leave', 'Absent'];
const LEAVE_TYPES: LeaveType[] = ['Annual', 'Sick', 'Casual', 'Remote Work'];
const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Done'];
const PRIORITIES: TaskPriority[] = ['High', 'Medium', 'Low'];
const ACCESS_LEVELS: HRAccessLevel[] = ['Admin', 'HR Manager', 'HR Executive'];
const USERNAME_RE = /^[a-z0-9._-]{3,40}$/;

function parseEmployeeBody(b: Record<string, unknown>) {
  return {
    name: str(b.name, 'Full name', { max: 120 }),
    email: str(b.email, 'Email', { max: 200 }),
    phone: str(b.phone, 'Phone', { required: false, max: 40 }),
    role: str(b.role, 'Job title', { max: 120 }),
    department: oneOf(b.department, 'Department', DEPARTMENTS),
    status: oneOf(b.status, 'Status', EMP_STATUSES),
    employmentType: oneOf(b.employmentType, 'Employment type', EMP_TYPES),
    joinDate: isoDate(b.joinDate, 'Join date'),
    location: str(b.location, 'Location', { required: false, max: 120 }),
    manager: str(b.manager, 'Manager', { required: false, max: 120 }),
    baseSalaryLkr: int(b.baseSalaryLkr, 'Base salary'),
    allowancesLkr: int(b.allowancesLkr, 'Allowances'),
    deductionsLkr: int(b.deductionsLkr, 'Deductions'),
    annualLeaveTotal: int(b.annualLeaveTotal, 'Annual leave total', { max: 365 }),
    annualLeaveUsed: int(b.annualLeaveUsed ?? 0, 'Annual leave used', { max: 365 }),
    skills: Array.isArray(b.skills)
      ? b.skills.filter((s): s is string => typeof s === 'string').map((s) => s.trim()).filter(Boolean).slice(0, 30)
      : [],
  };
}

/**
 * Resolve portal credentials from the request.
 * - username blank            -> portal access removed
 * - password blank on update  -> keep the existing password
 */
async function resolveCredentials(
  b: Record<string, unknown>,
  existingHash: string | null
): Promise<{ username: string | null; passwordHash: string | null }> {
  const username = typeof b.username === 'string' ? b.username.trim().toLowerCase() : '';
  const password = typeof b.password === 'string' ? b.password : '';
  if (!username) {
    if (password) throw bad('Enter a username for this login.');
    return { username: null, passwordHash: null };
  }
  if (!USERNAME_RE.test(username)) {
    throw bad('Username must be 3–40 characters: letters, numbers, dot, dash or underscore.');
  }
  if (password) {
    if (password.length < 6) throw bad('Password must be at least 6 characters.');
    return { username, passwordHash: await hashPassword(password) };
  }
  if (!existingHash) throw bad('Set a password for this login.');
  return { username, passwordHash: existingHash };
}

function uniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/* --------------------------------- Router --------------------------------- */

export const api = Router();

api.get('/health', h(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
}));

api.post('/auth/login', h(async (req, res) => {
  const b = req.body ?? {};
  const mode = b.mode === 'admin' ? 'admin' : 'staff';
  const result = await login(req, mode, String(b.username ?? ''), String(b.password ?? ''));
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json(result);
}));

// Everything below requires a signed-in user.
api.use(requireAuth);

api.get('/auth/me', h(async (_req, res) => {
  res.json({ session: getSession(res) });
}));

api.get('/state', h(async (_req, res) => {
  res.json(await loadState(pool, getSession(res)));
}));

api.get('/events', (req, res) => {
  subscribe(req, res, getSession(res));
});

/* ------------------------------ Staff actions ----------------------------- */

api.post('/attendance/check-in', h(async (_req, res) => {
  const session = getSession(res);
  if (session.role !== 'staff') throw new HttpError(403, 'Only staff can check in here.');
  const id = session.employeeId;

  await tx(async (c) => {
    const { rows: empRows } = await c.query('SELECT status FROM employees WHERE id = $1', [id]);
    if (!empRows[0]) throw new HttpError(404, 'Employee not found.');
    const now = new Date();
    const today = localDate(now);
    const checkIn = localTime(now);
    const status: AttendanceStatus =
      empRows[0].status === 'Remote' ? 'Remote' : checkIn > LATE_AFTER ? 'Late' : 'Present';

    const { rows } = await c.query(
      'SELECT id, check_in_at FROM attendance WHERE employee_id = $1 AND date = $2 FOR UPDATE',
      [id, today]
    );
    if (rows[0]?.check_in_at) throw new HttpError(409, 'You have already checked in today.');

    if (rows[0]) {
      await c.query(
        `UPDATE attendance SET check_in = $2, check_out = '—', work_hours = '0h 00m', status = $3,
           notes = 'Staff portal check-in', check_in_at = $4, check_out_at = NULL WHERE id = $1`,
        [rows[0].id, checkIn, status, now]
      );
    } else {
      await c.query(
        `INSERT INTO attendance (id, employee_id, date, check_in, check_out, work_hours, status, notes, check_in_at)
         VALUES ($1, $2, $3, $4, '—', '0h 00m', $5, 'Staff portal check-in', $6)`,
        [newId('att'), id, today, checkIn, status, now]
      );
    }
  });
  broadcast([id]);
  res.json({ ok: true });
}));

api.post('/attendance/check-out', h(async (_req, res) => {
  const session = getSession(res);
  if (session.role !== 'staff') throw new HttpError(403, 'Only staff can check out here.');
  const id = session.employeeId;
  const now = new Date();

  const { rows } = await pool.query(
    'SELECT id, check_in_at, check_out_at FROM attendance WHERE employee_id = $1 AND date = $2',
    [id, localDate(now)]
  );
  const rec = rows[0];
  if (!rec?.check_in_at) throw new HttpError(409, 'You have not checked in today.');
  if (rec.check_out_at) throw new HttpError(409, 'You have already checked out today.');

  const seconds = Math.max(0, Math.floor((now.getTime() - new Date(rec.check_in_at).getTime()) / 1000));
  await pool.query(
    'UPDATE attendance SET check_out = $2, check_out_at = $3, work_hours = $4 WHERE id = $1 AND check_out_at IS NULL',
    [rec.id, localTime(now), now, formatWorkHours(seconds)]
  );
  broadcast([id]);
  res.json({ ok: true });
}));

/* ---------------------------------- Tasks --------------------------------- */

api.patch('/tasks/:id/status', h(async (req, res) => {
  const session = getSession(res);
  const status = oneOf(req.body?.status, 'Status', TASK_STATUSES);
  const { rows } = await pool.query('SELECT assignee_id FROM tasks WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Task not found.');
  if (session.role === 'staff' && rows[0].assignee_id !== session.employeeId) {
    throw new HttpError(403, 'You can only update your own tasks.');
  }
  await pool.query('UPDATE tasks SET status = $2 WHERE id = $1', [req.params.id, status]);
  broadcast(rows[0].assignee_id ? [rows[0].assignee_id] : []);
  res.json({ ok: true });
}));

api.post('/tasks', requireAdmin, h(async (req, res) => {
  const b = req.body ?? {};
  const assigneeId = str(b.assigneeId, 'Assignee', { required: false, max: 80 }) || null;
  await pool.query(
    `INSERT INTO tasks (id, title, project, assignee_id, priority, status, due_date, description)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      newId('tsk'),
      str(b.title, 'Title', { max: 200 }),
      str(b.project, 'Project', { required: false, max: 120 }) || 'General',
      assigneeId,
      oneOf(b.priority, 'Priority', PRIORITIES),
      oneOf(b.status ?? 'To Do', 'Status', TASK_STATUSES),
      isoDate(b.dueDate, 'Due date'),
      str(b.description, 'Description', { required: false, max: 4000 }),
    ]
  );
  broadcast(assigneeId ? [assigneeId] : []);
  res.status(201).json({ ok: true });
}));

/* ---------------------------------- Leave --------------------------------- */

api.post('/leave', h(async (req, res) => {
  const session = getSession(res);
  const b = req.body ?? {};
  const employeeId =
    session.role === 'staff' ? session.employeeId : str(b.employeeId, 'Employee', { max: 80 });
  const startDate = isoDate(b.startDate, 'Start date');
  const endDate = isoDate(b.endDate, 'End date');
  if (endDate < startDate) throw bad('End date must be on or after the start date.');

  const { rowCount } = await pool.query('SELECT 1 FROM employees WHERE id = $1', [employeeId]);
  if (!rowCount) throw new HttpError(404, 'Employee not found.');

  await pool.query(
    `INSERT INTO leave_requests (id, employee_id, type, start_date, end_date, days, reason, status, submitted_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'Pending',$8)`,
    [
      newId('lv'),
      employeeId,
      oneOf(b.type, 'Leave type', LEAVE_TYPES),
      startDate,
      endDate,
      daysBetween(startDate, endDate),
      str(b.reason, 'Reason', { max: 2000 }),
      localDate(),
    ]
  );
  broadcast([employeeId]);
  res.status(201).json({ ok: true });
}));

/** Staff withdraw their own pending request. */
api.delete('/leave/:id', h(async (req, res) => {
  const session = getSession(res);
  const { rows } = await pool.query('SELECT employee_id, status FROM leave_requests WHERE id = $1', [req.params.id]);
  const lv = rows[0];
  if (!lv) throw new HttpError(404, 'Leave request not found.');
  if (session.role === 'staff' && lv.employee_id !== session.employeeId) {
    throw new HttpError(403, 'You can only withdraw your own requests.');
  }
  if (lv.status !== 'Pending') throw new HttpError(409, 'Only pending requests can be withdrawn.');
  await pool.query('DELETE FROM leave_requests WHERE id = $1', [req.params.id]);
  broadcast([lv.employee_id]);
  res.json({ ok: true });
}));

api.post('/leave/:id/decision', requireAdmin, h(async (req, res) => {
  const status = oneOf(req.body?.status, 'Decision', ['Approved', 'Rejected'] as const);
  const employeeId = await tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM leave_requests WHERE id = $1 FOR UPDATE', [req.params.id]);
    const lv = rows[0];
    if (!lv) throw new HttpError(404, 'Leave request not found.');
    if (lv.status !== 'Pending') throw new HttpError(409, 'Only pending requests can be reviewed.');
    if (status === 'Approved') {
      const employee = await c.query(
        'SELECT annual_leave_total, annual_leave_used FROM employees WHERE id = $1 FOR UPDATE',
        [lv.employee_id]
      );
      const balance = employee.rows[0];
      if (!balance) throw new HttpError(404, 'Employee not found.');
      const overlap = await c.query(
        `SELECT 1 FROM leave_requests WHERE employee_id = $1 AND id <> $2 AND status = 'Approved'
         AND start_date <= $4 AND end_date >= $3 LIMIT 1`,
        [lv.employee_id, lv.id, lv.start_date, lv.end_date]
      );
      if (overlap.rowCount) throw new HttpError(409, 'This request overlaps approved leave.');
      if (lv.type !== 'Remote Work' && balance.annual_leave_used + lv.days > balance.annual_leave_total) {
        throw new HttpError(409, 'This request exceeds the remaining annual leave balance.');
      }
    }
    await c.query('UPDATE leave_requests SET status = $2 WHERE id = $1', [lv.id, status]);
    if (status === 'Approved' && lv.type !== 'Remote Work') {
      await c.query('UPDATE employees SET annual_leave_used = annual_leave_used + $2 WHERE id = $1', [
        lv.employee_id,
        lv.days,
      ]);
    }
    return lv.employee_id as string;
  });
  broadcast([employeeId]);
  res.json({ ok: true });
}));

/* ------------------------------- HR-only API ------------------------------- */

api.post('/employees', requireAdmin, h(async (req, res) => {
  const b = req.body ?? {};
  const e = parseEmployeeBody(b);
  const creds = await resolveCredentials(b, null);
  const id = newId('emp');

  try {
    await tx(async (c) => {
      const empCode = await nextCode(c, 'employees', 'emp_code', 'JN');
      await c.query(
        `INSERT INTO employees (id, emp_code, name, email, phone, role, department, status, employment_type,
           join_date, location, manager, base_salary_lkr, allowances_lkr, deductions_lkr,
           annual_leave_total, annual_leave_used, skills, username, password_hash)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb,$19,$20)`,
        [id, empCode, e.name, e.email, e.phone, e.role, e.department, e.status, e.employmentType, e.joinDate,
          e.location, e.manager, e.baseSalaryLkr, e.allowancesLkr, e.deductionsLkr, e.annualLeaveTotal,
          e.annualLeaveUsed, JSON.stringify(e.skills), creds.username, creds.passwordHash]
      );
      await c.query(
        `INSERT INTO payroll (id, employee_id, month, base_salary_lkr, allowances_lkr, deductions_lkr, net_pay_lkr, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'Pending')`,
        [newId('pay'), id, COMPANY_INFO.currentPayrollMonth, e.baseSalaryLkr, e.allowancesLkr, e.deductionsLkr,
          Math.max(0, e.baseSalaryLkr + e.allowancesLkr - e.deductionsLkr)]
      );
    });
  } catch (err) {
    if (uniqueViolation(err)) throw new HttpError(409, `Username "${creds.username}" is already taken.`);
    throw err;
  }
  broadcast();
  res.status(201).json({ ok: true, id });
}));

api.put('/employees/:id', requireAdmin, h(async (req, res) => {
  const b = req.body ?? {};
  const e = parseEmployeeBody(b);
  const id = req.params.id;
  const { rows } = await pool.query('SELECT password_hash FROM employees WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'Employee not found.');
  const creds = await resolveCredentials(b, rows[0].password_hash);

  try {
    await tx(async (c) => {
      await c.query(
        `UPDATE employees SET name=$2, email=$3, phone=$4, role=$5, department=$6, status=$7, employment_type=$8,
           join_date=$9, location=$10, manager=$11, base_salary_lkr=$12, allowances_lkr=$13, deductions_lkr=$14,
           annual_leave_total=$15, annual_leave_used=$16, skills=$17::jsonb, username=$18, password_hash=$19
         WHERE id = $1`,
        [id, e.name, e.email, e.phone, e.role, e.department, e.status, e.employmentType, e.joinDate, e.location,
          e.manager, e.baseSalaryLkr, e.allowancesLkr, e.deductionsLkr, e.annualLeaveTotal, e.annualLeaveUsed,
          JSON.stringify(e.skills), creds.username, creds.passwordHash]
      );
      await c.query(
        `UPDATE payroll SET base_salary_lkr=$2, allowances_lkr=$3, deductions_lkr=$4, net_pay_lkr=$5 WHERE employee_id = $1`,
        [id, e.baseSalaryLkr, e.allowancesLkr, e.deductionsLkr,
          Math.max(0, e.baseSalaryLkr + e.allowancesLkr - e.deductionsLkr)]
      );
    });
  } catch (err) {
    if (uniqueViolation(err)) throw new HttpError(409, `Username "${creds.username}" is already taken.`);
    throw err;
  }
  // The employee's open sessions re-validate (and sign out if their login was removed/changed).
  broadcast([id]);
  res.json({ ok: true });
}));

api.delete('/employees/:id', requireAdmin, h(async (req, res) => {
  await pool.query('DELETE FROM employees WHERE id = $1', [req.params.id]);
  broadcast([req.params.id]);
  res.json({ ok: true });
}));

api.patch('/attendance/:id', requireAdmin, h(async (req, res) => {
  const status = oneOf(req.body?.status, 'Status', ATT_STATUSES);
  const { rows } = await pool.query('UPDATE attendance SET status = $2 WHERE id = $1 RETURNING employee_id', [
    req.params.id,
    status,
  ]);
  if (!rows[0]) throw new HttpError(404, 'Attendance record not found.');
  broadcast([rows[0].employee_id]);
  res.json({ ok: true });
}));

api.post('/hr-clock/toggle', requireAdmin, h(async (_req, res) => {
  await tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(4243)');
    const clock = (await getSetting<{ clockedInSince: string | null; todayLoggedSeconds: number }>(c, 'hrClock')) ?? {
      clockedInSince: null,
      todayLoggedSeconds: 0,
    };
    if (!clock.clockedInSince) {
      await setSetting(c, 'hrClock', { ...clock, clockedInSince: new Date().toISOString() });
    } else {
      const elapsed = Math.max(0, Math.floor((Date.now() - new Date(clock.clockedInSince).getTime()) / 1000));
      await setSetting(c, 'hrClock', {
        clockedInSince: null,
        todayLoggedSeconds: clock.todayLoggedSeconds + elapsed,
      });
    }
  });
  broadcast();
  res.json({ ok: true });
}));

/* --------------------------------- Payroll -------------------------------- */

api.post('/payroll/:id/paid', requireAdmin, h(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE payroll SET status = 'Paid', paid_date = $2 WHERE id = $1 RETURNING employee_id`,
    [req.params.id, localDate()]
  );
  if (!rows[0]) throw new HttpError(404, 'Payroll record not found.');
  broadcast([rows[0].employee_id]);
  res.json({ ok: true });
}));

api.post('/payroll/pay-all', requireAdmin, h(async (_req, res) => {
  await pool.query(`UPDATE payroll SET status = 'Paid', paid_date = $1 WHERE status <> 'Paid'`, [localDate()]);
  broadcast('all');
  res.json({ ok: true });
}));

api.post('/payroll/:id/release', requireAdmin, h(async (req, res) => {
  const released = req.body?.released !== false;
  const { rows } = await pool.query(
    'UPDATE payroll SET released_at = $2 WHERE id = $1 RETURNING employee_id',
    [req.params.id, released ? localDate() : null]
  );
  if (!rows[0]) throw new HttpError(404, 'Payroll record not found.');
  broadcast([rows[0].employee_id]);
  res.json({ ok: true });
}));

api.post('/payroll/release-all', requireAdmin, h(async (_req, res) => {
  await pool.query('UPDATE payroll SET released_at = $1 WHERE released_at IS NULL', [localDate()]);
  broadcast('all');
  res.json({ ok: true });
}));

/* ------------------------------- HR profiles ------------------------------- */

function parseHrBody(b: Record<string, unknown>) {
  return {
    name: str(b.name, 'Name', { max: 120 }),
    email: str(b.email, 'Email', { max: 200 }),
    phone: str(b.phone, 'Phone', { required: false, max: 40 }),
    role: str(b.role, 'Role', { max: 120 }),
    location: str(b.location, 'Location', { required: false, max: 120 }),
    shift: str(b.shift, 'Shift', { required: false, max: 80 }),
    accessLevel: oneOf(b.accessLevel, 'Access level', ACCESS_LEVELS),
  };
}

api.post('/hr-profiles', requireAdmin, h(async (req, res) => {
  const b = req.body ?? {};
  const p = parseHrBody(b);
  const options = (b.options ?? {}) as { setAsActive?: boolean; alsoAddEmployee?: boolean };
  const today = localDate();

  await tx(async (c) => {
    const id = newId('hr');
    const hrCode = await nextCode(c, 'hr_profiles', 'hr_code', 'HR');
    await c.query(
      `INSERT INTO hr_profiles (id, hr_code, name, email, phone, role, location, shift, access_level, registered_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [id, hrCode, p.name, p.email, p.phone, p.role, p.location, p.shift, p.accessLevel, today]
    );
    if (options.setAsActive) await setSetting(c, 'activeHrId', id);

    if (options.alsoAddEmployee) {
      const empId = newId('emp');
      const empCode = await nextCode(c, 'employees', 'emp_code', 'JN');
      const base = 220000, allow = 25000, ded = 14000;
      await c.query(
        `INSERT INTO employees (id, emp_code, name, email, phone, role, department, status, employment_type,
           join_date, location, manager, base_salary_lkr, allowances_lkr, deductions_lkr,
           annual_leave_total, annual_leave_used, skills)
         VALUES ($1,$2,$3,$4,$5,$6,'Operations & HR','Active','Full-Time',$7,$8,'Board / Executive',$9,$10,$11,21,0,$12::jsonb)`,
        [empId, empCode, p.name, p.email, p.phone, p.role, today, p.location, base, allow, ded,
          JSON.stringify(['HR Operations', 'People Management'])]
      );
      await c.query(
        `INSERT INTO payroll (id, employee_id, month, base_salary_lkr, allowances_lkr, deductions_lkr, net_pay_lkr, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'Pending')`,
        [newId('pay'), empId, COMPANY_INFO.currentPayrollMonth, base, allow, ded, base + allow - ded]
      );
    }
  });
  broadcast();
  res.status(201).json({ ok: true });
}));

api.put('/hr-profiles/:id', requireAdmin, h(async (req, res) => {
  const p = parseHrBody(req.body ?? {});
  const { rowCount } = await pool.query(
    `UPDATE hr_profiles SET name=$2, email=$3, phone=$4, role=$5, location=$6, shift=$7, access_level=$8 WHERE id=$1`,
    [req.params.id, p.name, p.email, p.phone, p.role, p.location, p.shift, p.accessLevel]
  );
  if (!rowCount) throw new HttpError(404, 'HR profile not found.');
  broadcast();
  res.json({ ok: true });
}));

api.delete('/hr-profiles/:id', requireAdmin, h(async (req, res) => {
  await tx(async (c) => {
    await c.query('DELETE FROM hr_profiles WHERE id = $1', [req.params.id]);
    const active = await getSetting<string | null>(c, 'activeHrId');
    if (active === req.params.id) {
      const { rows } = await c.query('SELECT id FROM hr_profiles ORDER BY created_at DESC LIMIT 1');
      await setSetting(c, 'activeHrId', rows[0]?.id ?? null);
    }
  });
  broadcast();
  res.json({ ok: true });
}));

api.post('/hr-profiles/:id/activate', requireAdmin, h(async (req, res) => {
  const { rowCount } = await pool.query('SELECT 1 FROM hr_profiles WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new HttpError(404, 'HR profile not found.');
  await setSetting(pool, 'activeHrId', req.params.id);
  broadcast();
  res.json({ ok: true });
}));

/* -------------------------------- Settings -------------------------------- */

api.put('/admin-account', requireAdmin, h(async (req, res) => {
  const b = req.body ?? {};
  const admin = await getSetting<AdminRecord>(pool, 'admin');
  if (!admin) throw new HttpError(500, 'Admin account missing.');
  if (!(await checkPassword(String(b.currentPassword ?? ''), admin.passwordHash))) {
    throw bad('Current password is incorrect.');
  }
  const username = String(b.username ?? '').trim().toLowerCase();
  if (!USERNAME_RE.test(username)) throw bad('Username must be 3–40 characters (letters, numbers, . _ -).');
  const newPassword = String(b.newPassword ?? '');
  if (newPassword && newPassword.length < 6) throw bad('New password must be at least 6 characters.');

  const passwordHash = newPassword ? await hashPassword(newPassword) : admin.passwordHash;
  await setSetting(pool, 'admin', { username, passwordHash });

  // Issue a fresh token for this admin so they stay signed in; other admin sessions are revoked.
  const result = await login(req, 'admin', username, newPassword || String(b.currentPassword));
  broadcastAll();
  res.json('token' in result ? { ok: true, token: result.token } : { ok: true });
}));

api.post('/reset', requireAdmin, h(async (_req, res) => {
  await tx(async (c) => {
    await clearWorkspace(c);
    await insertSeedData(c);
  });
  broadcastAll();
  res.json({ ok: true });
}));

/* ---------------------------------- Errors -------------------------------- */

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error('[api] Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
}
