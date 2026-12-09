import {
  Users,
  CheckCircle2,
  CalendarClock,
  Wallet,
  ArrowRight,
  Plus,
  Check,
  X,
} from 'lucide-react';
import {
  AttendanceRecord,
  CurrencyCode,
  DepartmentName,
  Employee,
  LeaveRequest,
  NavTab,
  PayrollRecord,
  ProjectTask,
} from '../types';
import { formatCurrency, getInitials } from '../utils/formatters';
import { COMPANY_INFO } from '../data/seedData';

interface DashboardViewProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payroll: PayrollRecord[];
  tasks: ProjectTask[];
  currency: CurrencyCode;
  onNavigate: (tab: NavTab) => void;
  onOpenAddEmployee: () => void;
  onDecideLeave: (id: string, status: 'Approved' | 'Rejected') => void;
}

const DEPARTMENTS: DepartmentName[] = [
  'Engineering',
  'POS & Integrations',
  'Design & UX',
  'Operations & HR',
  'Client Success',
];

export function DashboardView({
  employees,
  attendance,
  leaveRequests,
  payroll,
  tasks,
  currency,
  onNavigate,
  onOpenAddEmployee,
  onDecideLeave,
}: DashboardViewProps) {
  const activeOrRemoteCount = employees.filter((e) => e.status !== 'On Leave').length;
  const presentTodayCount = attendance.filter(
    (a) => a.status === 'Present' || a.status === 'Remote' || a.status === 'Late'
  ).length;
  const attendancePct = employees.length ? Math.round((presentTodayCount / employees.length) * 100) : 0;
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'Pending');
  const totalPayrollLkr = payroll.reduce((sum, p) => sum + p.netPayLkr, 0);
  const activeTasks = tasks.filter((t) => t.status !== 'Done');

  const employeeById = new Map(employees.map((e) => [e.id, e]));

  return (
    <>
      <div className="toolbar">
        <div>
          <span className="badge badge-navy">{COMPANY_INFO.currentPayrollMonth} Cycle</span>
        </div>
        <div className="filter-group">
          <button type="button" className="btn btn-outline" onClick={() => onNavigate('payroll')}>
            Review Payroll
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenAddEmployee}>
            <Plus size={16} />
            Add Employee
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="kpi-card featured">
          <div className="kpi-top">
            <span className="kpi-label">Total Team Members</span>
            <span className="kpi-icon">
              <Users size={18} />
            </span>
          </div>
          <div className="kpi-value">{employees.length}</div>
          <div className="kpi-sub">
            <span>{activeOrRemoteCount} active &amp; remote</span>
            <span>•</span>
            <span>{employees.length - activeOrRemoteCount} on leave</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Attendance Today</span>
            <span className="kpi-icon">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <div className="kpi-value">{attendancePct}%</div>
          <div className="kpi-sub">
            <span>
              {presentTodayCount} of {employees.length} checked in
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Pending Leave Requests</span>
            <span className="kpi-icon">
              <CalendarClock size={18} />
            </span>
          </div>
          <div className="kpi-value">{pendingLeaves.length}</div>
          <div className="kpi-sub">
            <span>Awaiting HR approval</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Monthly Net Payroll</span>
            <span className="kpi-icon">
              <Wallet size={18} />
            </span>
          </div>
          <div className="kpi-value mono" style={{ fontSize: '23px' }}>
            {formatCurrency(totalPayrollLkr, currency)}
          </div>
          <div className="kpi-sub">
            <span>{payroll.filter((p) => p.status === 'Paid').length} of {payroll.length} disbursed</span>
          </div>
        </div>
      </div>

      {/* Department Distribution & Pending Leave Approvals */}
      <div className="dashboard-grid-2">
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-wrap">
              <h2>Department Headcount</h2>
              <p>Distribution across J&amp;co. engineering &amp; operations units</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('employees')}
            >
              View Directory <ArrowRight size={14} />
            </button>
          </div>
          <div className="panel-body">
            <div className="dept-bar-list">
              {DEPARTMENTS.map((dept) => {
                const count = employees.filter((e) => e.department === dept).length;
                const pct = employees.length ? Math.round((count / employees.length) * 100) : 0;
                return (
                  <div key={dept} className="dept-bar-item">
                    <div className="dept-bar-meta">
                      <span>{dept}</span>
                      <span className="mono" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        {count} staff ({pct}%)
                      </span>
                    </div>
                    <div className="dept-bar-track">
                      <div className="dept-bar-fill" style={{ width: `${Math.max(pct, 6)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-wrap">
              <h2>Pending Approvals</h2>
              <p>Quick-action leave &amp; remote work requests</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('leave')}>
              All Requests <ArrowRight size={14} />
            </button>
          </div>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {pendingLeaves.length === 0 ? (
              <div style={{ padding: '26px 10px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13.5px' }}>
                All leave requests are reviewed and up to date.
              </div>
            ) : (
              pendingLeaves.map((req) => {
                const emp = employeeById.get(req.employeeId);
                return (
                  <div
                    key={req.id}
                    style={{
                      border: '1px solid var(--border-color)',
                      borderRadius: '10px',
                      padding: '12px 14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      background: 'var(--bg-surface-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div className="person-cell">
                        <div className="avatar" style={{ width: '32px', height: '32px', fontSize: '11px' }}>
                          {emp ? getInitials(emp.name) : 'JN'}
                        </div>
                        <div>
                          <div className="person-name" style={{ fontSize: '13.5px' }}>
                            {emp?.name ?? 'Team Member'}
                          </div>
                          <div className="person-sub">
                            {req.type} • {req.days} day{req.days > 1 ? 's' : ''} ({req.startDate})
                          </div>
                        </div>
                      </div>
                      <span className="badge badge-navy">{req.status}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{req.reason}</span>
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onDecideLeave(req.id, 'Approved')}
                          title="Approve request"
                        >
                          <Check size={14} /> Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => onDecideLeave(req.id, 'Rejected')}
                          title="Reject request"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Active Projects & Recent Attendance */}
      <div className="dashboard-grid-equal">
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-wrap">
              <h3>Active Tasks</h3>
              <p>{activeTasks.length} open tasks</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('tasks')}>
              Task Board <ArrowRight size={14} />
            </button>
          </div>
          {activeTasks.length === 0 ? (
            <div
              className="panel-body"
              style={{
                padding: '32px 20px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '13.5px',
              }}
            >
              No open tasks right now.{' '}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--brand-navy)', fontWeight: 600 }}
                onClick={() => onNavigate('tasks')}
              >
                Add a task
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Owner</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeTasks.slice(0, 4).map((task) => {
                    const owner = employeeById.get(task.assigneeId);
                    return (
                      <tr key={task.id}>
                        <td>
                          <div className="person-name" style={{ fontSize: '13px' }}>{task.title}</div>
                          <div className="person-sub">{task.project}</div>
                        </td>
                        <td style={{ fontSize: '13px' }}>{owner?.name ?? 'Unassigned'}</td>
                        <td>
                          <span className={`badge ${task.status === 'In Progress' ? 'badge-dark' : 'badge-navy'}`}>
                            {task.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-wrap">
              <h3>Today&apos;s Attendance Log</h3>
              <p>{COMPANY_INFO.todayDate} shift check-ins</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('attendance')}>
              Full Log <ArrowRight size={14} />
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Check In</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {attendance.slice(0, 4).map((rec) => {
                  const emp = employeeById.get(rec.employeeId);
                  return (
                    <tr key={rec.id}>
                      <td>
                        <div className="person-name" style={{ fontSize: '13px' }}>{emp?.name ?? 'Staff'}</div>
                        <div className="person-sub">{emp?.department}</div>
                      </td>
                      <td className="mono" style={{ fontSize: '12.5px' }}>{rec.checkIn}</td>
                      <td>
                        <span
                          className={`badge ${
                            rec.status === 'Present'
                              ? 'badge-dark'
                              : rec.status === 'Remote'
                              ? 'badge-navy'
                              : 'badge-outline'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
