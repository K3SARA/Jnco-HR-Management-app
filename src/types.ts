export type NavTab =
  | 'overview'
  | 'employees'
  | 'attendance'
  | 'leave'
  | 'payroll'
  | 'tasks'
  | 'hr-register'
  | 'settings';

export type ThemeMode = 'light' | 'dark';
export type CurrencyCode = 'LKR' | 'USD';

export type DepartmentName =
  | 'Engineering'
  | 'POS & Integrations'
  | 'Design & UX'
  | 'Operations & HR'
  | 'Client Success';

export type EmployeeStatus = 'Active' | 'Remote' | 'On Leave';
export type EmploymentType = 'Full-Time' | 'Contract' | 'Intern';

export interface Employee {
  id: string;
  empCode: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department: DepartmentName;
  status: EmployeeStatus;
  employmentType: EmploymentType;
  joinDate: string;
  location: string;
  manager: string;
  baseSalaryLkr: number;
  allowancesLkr: number;
  deductionsLkr: number;
  annualLeaveTotal: number;
  annualLeaveUsed: number;
  skills: string[];
  /** Staff portal username (null/undefined = no portal access). */
  username?: string;
  /** Write-only: sent to the server to set a new password, never returned. */
  password?: string;
  /** Returned by the server: true when the employee can sign in to the staff portal. */
  hasPortalLogin?: boolean;
}

export type AttendanceStatus = 'Present' | 'Remote' | 'Late' | 'On Leave' | 'Absent';

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  checkIn: string;
  checkOut: string;
  workHours: string;
  status: AttendanceStatus;
  notes?: string;
  /** ISO timestamps captured when staff check in/out from their portal. */
  checkInAt?: string;
  checkOutAt?: string;
}

export type LeaveType = 'Annual' | 'Sick' | 'Casual' | 'Remote Work';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
}

export type PayrollStatus = 'Paid' | 'Pending' | 'Processing';

export interface PayrollRecord {
  id: string;
  employeeId: string;
  month: string;
  baseSalaryLkr: number;
  allowancesLkr: number;
  deductionsLkr: number;
  netPayLkr: number;
  status: PayrollStatus;
  paidDate?: string;
  /** Set when HR releases the payslip to the staff portal. */
  releasedAt?: string;
}

export type TaskStatus = 'To Do' | 'In Progress' | 'In Review' | 'Done';
export type TaskPriority = 'High' | 'Medium' | 'Low';

export interface ProjectTask {
  id: string;
  title: string;
  project: string;
  assigneeId: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  description: string;
}

export type HRAccessLevel = 'Admin' | 'HR Manager' | 'HR Executive';

export interface HRProfile {
  id: string;
  hrCode: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  location: string;
  shift: string;
  accessLevel: HRAccessLevel;
  registeredAt: string;
}

export type AuthSession =
  | { role: 'admin'; username: string }
  | { role: 'staff'; employeeId: string; username: string };

export type LoginMode = 'staff' | 'admin';

export type StaffTab = 'home' | 'tasks' | 'leave' | 'payslips';

export interface HRState {
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payroll: PayrollRecord[];
  tasks: ProjectTask[];
  hrProfiles: HRProfile[];
  activeHrId: string | null;
  clockedInSince: string | null;
  todayLoggedSeconds: number;
}

/** State as returned by GET /api/state (scoped to the signed-in user). */
export interface ServerState extends HRState {
  /** Today's date (YYYY-MM-DD) in the company's timezone. */
  today: string;
}
