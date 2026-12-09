import { Db, getSetting } from './db';
import { localDate } from './time';
import {
  AttendanceRecord,
  AuthSession,
  Employee,
  HRProfile,
  LeaveRequest,
  PayrollRecord,
  ProjectTask,
  ServerState,
} from '../src/types';

type Row = Record<string, any>;

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v ? String(v) : undefined);

export function mapEmployee(r: Row): Employee {
  return {
    id: r.id,
    empCode: r.emp_code,
    name: r.name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    department: r.department,
    status: r.status,
    employmentType: r.employment_type,
    joinDate: r.join_date,
    location: r.location,
    manager: r.manager,
    baseSalaryLkr: r.base_salary_lkr,
    allowancesLkr: r.allowances_lkr,
    deductionsLkr: r.deductions_lkr,
    annualLeaveTotal: r.annual_leave_total,
    annualLeaveUsed: r.annual_leave_used,
    skills: Array.isArray(r.skills) ? r.skills : [],
    username: r.username ?? undefined,
    hasPortalLogin: Boolean(r.username && r.password_hash),
  };
}

export function mapAttendance(r: Row): AttendanceRecord {
  return {
    id: r.id,
    employeeId: r.employee_id,
    date: r.date,
    checkIn: r.check_in,
    checkOut: r.check_out,
    workHours: r.work_hours,
    status: r.status,
    notes: r.notes ?? undefined,
    checkInAt: iso(r.check_in_at),
    checkOutAt: iso(r.check_out_at),
  };
}

export function mapLeave(r: Row): LeaveRequest {
  return {
    id: r.id,
    employeeId: r.employee_id,
    type: r.type,
    startDate: r.start_date,
    endDate: r.end_date,
    days: r.days,
    reason: r.reason,
    status: r.status,
    submittedAt: r.submitted_at,
  };
}

export function mapPayroll(r: Row): PayrollRecord {
  return {
    id: r.id,
    employeeId: r.employee_id,
    month: r.month,
    baseSalaryLkr: r.base_salary_lkr,
    allowancesLkr: r.allowances_lkr,
    deductionsLkr: r.deductions_lkr,
    netPayLkr: r.net_pay_lkr,
    status: r.status,
    paidDate: r.paid_date ?? undefined,
    releasedAt: r.released_at ?? undefined,
  };
}

export function mapTask(r: Row): ProjectTask {
  return {
    id: r.id,
    title: r.title,
    project: r.project,
    assigneeId: r.assignee_id ?? '',
    priority: r.priority,
    status: r.status,
    dueDate: r.due_date,
    description: r.description,
  };
}

export function mapHr(r: Row): HRProfile {
  return {
    id: r.id,
    hrCode: r.hr_code,
    name: r.name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    location: r.location,
    shift: r.shift,
    accessLevel: r.access_level,
    registeredAt: r.registered_at,
  };
}

interface HrClock {
  clockedInSince: string | null;
  todayLoggedSeconds: number;
}

/** Full workspace for HR admins; only the signed-in employee's own data for staff. */
export async function loadState(db: Db, session: AuthSession): Promise<ServerState> {
  const today = localDate();

  if (session.role === 'staff') {
    const id = session.employeeId;
    const [emp, att, leave, pay, tasks] = await Promise.all([
      db.query('SELECT * FROM employees WHERE id = $1', [id]),
      db.query('SELECT * FROM attendance WHERE employee_id = $1 ORDER BY date DESC, created_at DESC', [id]),
      db.query('SELECT * FROM leave_requests WHERE employee_id = $1 ORDER BY created_at DESC', [id]),
      // Staff only ever see payslips HR has released.
      db.query(
        'SELECT * FROM payroll WHERE employee_id = $1 AND released_at IS NOT NULL ORDER BY created_at DESC',
        [id]
      ),
      db.query('SELECT * FROM tasks WHERE assignee_id = $1 ORDER BY created_at DESC', [id]),
    ]);
    return {
      today,
      employees: emp.rows.map(mapEmployee),
      attendance: att.rows.map(mapAttendance),
      leaveRequests: leave.rows.map(mapLeave),
      payroll: pay.rows.map(mapPayroll),
      tasks: tasks.rows.map(mapTask),
      hrProfiles: [],
      activeHrId: null,
      clockedInSince: null,
      todayLoggedSeconds: 0,
    };
  }

  const [emp, att, leave, pay, tasks, hr, activeHrId, clock] = await Promise.all([
    db.query('SELECT * FROM employees ORDER BY created_at DESC, emp_code ASC'),
    db.query('SELECT * FROM attendance ORDER BY date DESC, created_at DESC'),
    db.query('SELECT * FROM leave_requests ORDER BY created_at DESC'),
    db.query('SELECT * FROM payroll ORDER BY created_at DESC'),
    db.query('SELECT * FROM tasks ORDER BY created_at DESC'),
    db.query('SELECT * FROM hr_profiles ORDER BY created_at DESC'),
    getSetting<string | null>(db, 'activeHrId'),
    getSetting<HrClock>(db, 'hrClock'),
  ]);

  return {
    today,
    employees: emp.rows.map(mapEmployee),
    attendance: att.rows.map(mapAttendance),
    leaveRequests: leave.rows.map(mapLeave),
    payroll: pay.rows.map(mapPayroll),
    tasks: tasks.rows.map(mapTask),
    hrProfiles: hr.rows.map(mapHr),
    activeHrId: activeHrId ?? null,
    clockedInSince: clock?.clockedInSince ?? null,
    todayLoggedSeconds: clock?.todayLoggedSeconds ?? 0,
  };
}
