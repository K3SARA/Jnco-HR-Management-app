import pg from 'pg';
import bcrypt from 'bcryptjs';
import { INITIAL_HR_STATE } from '../src/data/seedData';
import { HRState } from '../src/types';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    'DATABASE_URL is not set. On Railway, add a reference variable DATABASE_URL=${{Postgres.DATABASE_URL}} to this service.'
  );
}

/** Railway's private network (*.railway.internal) and local databases don't use TLS; public URLs do. */
function sslFor(url: string): pg.PoolConfig['ssl'] {
  if (process.env.PGSSL === 'false') return false;
  if (process.env.PGSSL === 'true') return { rejectUnauthorized: false };
  const host = new URL(url).hostname;
  if (host.endsWith('.railway.internal') || host === 'localhost' || host === '127.0.0.1') return false;
  return { rejectUnauthorized: false };
}

export const pool = new pg.Pool({ connectionString, ssl: sslFor(connectionString), max: 10 });

export type Db = pg.Pool | pg.PoolClient;

/** Run fn inside a transaction. */
export async function tx<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS employees (
  id                 TEXT PRIMARY KEY,
  emp_code           TEXT NOT NULL,
  name               TEXT NOT NULL,
  email              TEXT NOT NULL,
  phone              TEXT NOT NULL DEFAULT '',
  role               TEXT NOT NULL,
  department         TEXT NOT NULL,
  status             TEXT NOT NULL,
  employment_type    TEXT NOT NULL,
  join_date          TEXT NOT NULL,
  location           TEXT NOT NULL DEFAULT '',
  manager            TEXT NOT NULL DEFAULT '',
  base_salary_lkr    INTEGER NOT NULL DEFAULT 0,
  allowances_lkr     INTEGER NOT NULL DEFAULT 0,
  deductions_lkr     INTEGER NOT NULL DEFAULT 0,
  annual_leave_total INTEGER NOT NULL DEFAULT 0,
  annual_leave_used  INTEGER NOT NULL DEFAULT 0,
  skills             JSONB NOT NULL DEFAULT '[]'::jsonb,
  username           TEXT UNIQUE,
  password_hash      TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attendance (
  id           TEXT PRIMARY KEY,
  employee_id  TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date         TEXT NOT NULL,
  check_in     TEXT NOT NULL DEFAULT '—',
  check_out    TEXT NOT NULL DEFAULT '—',
  work_hours   TEXT NOT NULL DEFAULT '0h 00m',
  status       TEXT NOT NULL,
  notes        TEXT,
  check_in_at  TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (employee_id, date)
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id           TEXT PRIMARY KEY,
  employee_id  TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type         TEXT NOT NULL,
  start_date   TEXT NOT NULL,
  end_date     TEXT NOT NULL,
  days         INTEGER NOT NULL,
  reason       TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'Pending',
  submitted_at TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payroll (
  id              TEXT PRIMARY KEY,
  employee_id     TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  month           TEXT NOT NULL,
  base_salary_lkr INTEGER NOT NULL,
  allowances_lkr  INTEGER NOT NULL,
  deductions_lkr  INTEGER NOT NULL,
  net_pay_lkr     INTEGER NOT NULL,
  status          TEXT NOT NULL,
  paid_date       TEXT,
  released_at     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tasks (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  project     TEXT NOT NULL,
  assignee_id TEXT REFERENCES employees(id) ON DELETE SET NULL,
  priority    TEXT NOT NULL,
  status      TEXT NOT NULL,
  due_date    TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hr_profiles (
  id            TEXT PRIMARY KEY,
  hr_code       TEXT NOT NULL,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT NOT NULL DEFAULT '',
  role          TEXT NOT NULL,
  location      TEXT NOT NULL DEFAULT '',
  shift         TEXT NOT NULL DEFAULT '',
  access_level  TEXT NOT NULL,
  registered_at TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_settings (
  key   TEXT PRIMARY KEY,
  value JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS attendance_employee_idx ON attendance(employee_id);
CREATE INDEX IF NOT EXISTS leave_employee_idx ON leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS payroll_employee_idx ON payroll(employee_id);
CREATE INDEX IF NOT EXISTS tasks_assignee_idx ON tasks(assignee_id);
`;

export async function getSetting<T>(db: Db, key: string): Promise<T | null> {
  const { rows } = await db.query('SELECT value FROM app_settings WHERE key = $1', [key]);
  return rows.length ? (rows[0].value as T) : null;
}

export async function setSetting(db: Db, key: string, value: unknown): Promise<void> {
  await db.query(
    `INSERT INTO app_settings (key, value) VALUES ($1, $2::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [key, JSON.stringify(value)]
  );
}

export interface AdminRecord {
  username: string;
  passwordHash: string;
}

/** Insert the demo/seed workspace data (employees, attendance, leave, payroll...). */
export async function insertSeedData(client: pg.PoolClient, seed: HRState = INITIAL_HR_STATE): Promise<void> {
  for (const e of seed.employees) {
    await client.query(
      `INSERT INTO employees (id, emp_code, name, email, phone, role, department, status, employment_type,
         join_date, location, manager, base_salary_lkr, allowances_lkr, deductions_lkr,
         annual_leave_total, annual_leave_used, skills)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb)`,
      [e.id, e.empCode, e.name, e.email, e.phone, e.role, e.department, e.status, e.employmentType,
        e.joinDate, e.location, e.manager, e.baseSalaryLkr, e.allowancesLkr, e.deductionsLkr,
        e.annualLeaveTotal, e.annualLeaveUsed, JSON.stringify(e.skills)]
    );
  }
  for (const a of seed.attendance) {
    await client.query(
      `INSERT INTO attendance (id, employee_id, date, check_in, check_out, work_hours, status, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [a.id, a.employeeId, a.date, a.checkIn, a.checkOut, a.workHours, a.status, a.notes ?? null]
    );
  }
  for (const l of seed.leaveRequests) {
    await client.query(
      `INSERT INTO leave_requests (id, employee_id, type, start_date, end_date, days, reason, status, submitted_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [l.id, l.employeeId, l.type, l.startDate, l.endDate, l.days, l.reason, l.status, l.submittedAt]
    );
  }
  for (const p of seed.payroll) {
    await client.query(
      `INSERT INTO payroll (id, employee_id, month, base_salary_lkr, allowances_lkr, deductions_lkr,
         net_pay_lkr, status, paid_date, released_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [p.id, p.employeeId, p.month, p.baseSalaryLkr, p.allowancesLkr, p.deductionsLkr, p.netPayLkr,
        p.status, p.paidDate ?? null, p.releasedAt ?? null]
    );
  }
  for (const t of seed.tasks) {
    await client.query(
      `INSERT INTO tasks (id, title, project, assignee_id, priority, status, due_date, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [t.id, t.title, t.project, t.assigneeId || null, t.priority, t.status, t.dueDate, t.description]
    );
  }
  await setSetting(client, 'activeHrId', null);
  await setSetting(client, 'hrClock', { clockedInSince: null, todayLoggedSeconds: 0 });
}

/** Wipe all workspace data (keeps the HR admin login). */
export async function clearWorkspace(client: pg.PoolClient): Promise<void> {
  await client.query('DELETE FROM tasks');
  await client.query('DELETE FROM attendance');
  await client.query('DELETE FROM leave_requests');
  await client.query('DELETE FROM payroll');
  await client.query('DELETE FROM hr_profiles');
  await client.query('DELETE FROM employees');
  await client.query(`DELETE FROM app_settings WHERE key <> 'admin'`);
}

/** Create tables, the HR admin login and (first boot only) demo data. Safe to run on every start. */
export async function migrate(): Promise<void> {
  await pool.query(SCHEMA);

  await tx(async (client) => {
    // Serialize concurrent boots (e.g. two replicas) so seeding happens once.
    await client.query('SELECT pg_advisory_xact_lock(424242)');

    const admin = await getSetting<AdminRecord>(client, 'admin');
    if (!admin) {
      const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
      const password = process.env.ADMIN_PASSWORD || 'admin123';
      if (!process.env.ADMIN_PASSWORD) {
        console.warn('[setup] ADMIN_PASSWORD not set — HR admin login is admin / admin123. Change it in Settings!');
      }
      await setSetting(client, 'admin', { username, passwordHash: await bcrypt.hash(password, 10) });
      console.log(`[setup] Created HR admin login "${username}".`);
    }

    const seeded = await getSetting<boolean>(client, 'initialized');
    if (!seeded) {
      if (process.env.SEED_DEMO_DATA !== 'false') {
        await insertSeedData(client);
        console.log('[setup] Inserted demo workspace data (set SEED_DEMO_DATA=false to start empty).');
      } else {
        await setSetting(client, 'activeHrId', null);
        await setSetting(client, 'hrClock', { clockedInSince: null, todayLoggedSeconds: 0 });
      }
      await setSetting(client, 'initialized', true);
    }
  });
}
