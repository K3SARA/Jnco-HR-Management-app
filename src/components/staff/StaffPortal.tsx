import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Download,
  Home,
  KanbanSquare,
  LogOut,
  Menu,
  Moon,
  Play,
  Square,
  Sun,
  Wallet,
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  AttendanceRecord,
  CurrencyCode,
  Employee,
  LeaveRequest,
  PayrollRecord,
  ProjectTask,
  StaffTab,
  TaskStatus,
  ThemeMode,
} from '../../types';
import { formatCurrency, formatDuration, getInitials, todayIso } from '../../utils/formatters';
import { downloadPayslip } from '../../utils/payslip';
import { COMPANY_INFO } from '../../data/seedData';
import { StaffLeaveCalendar } from './StaffLeaveCalendar';

interface StaffPortalProps {
  employee: Employee;
  /** Today (YYYY-MM-DD) in the company timezone, from the server. */
  today: string;
  attendance: AttendanceRecord[];
  tasks: ProjectTask[];
  leaveRequests: LeaveRequest[];
  payroll: PayrollRecord[];
  currency: CurrencyCode;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onCreateLeave: (req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => void;
  onWithdrawLeave: (id: string) => void;
  onLogout: () => void;
}

const TASK_COLUMNS: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Done'];

const TAB_META: Record<StaffTab, { title: string; subtitle: string }> = {
  home: { title: 'My Day', subtitle: 'Check in, check out and your attendance history' },
  tasks: { title: 'My Tasks', subtitle: 'Tasks assigned to you — status updates sync to HR instantly' },
  leave: { title: 'Leave Calendar', subtitle: 'Pick dates on the calendar to request leave' },
  payslips: { title: 'My Payslips', subtitle: 'Payslips released by HR' },
};

export function StaffPortal({
  employee,
  today,
  attendance,
  tasks,
  leaveRequests,
  payroll,
  currency,
  theme,
  onToggleTheme,
  onCheckIn,
  onCheckOut,
  onUpdateTaskStatus,
  onCreateLeave,
  onWithdrawLeave,
  onLogout,
}: StaffPortalProps) {
  const [tab, setTab] = useState<StaffTab>('home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const openTasks = tasks.filter((t) => t.status !== 'Done').length;
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'Pending').length;
  const releasedSlips = payroll.filter((p) => p.releasedAt);

  const navItems: { id: StaffTab; label: string; icon: typeof Home; badge?: number }[] = [
    { id: 'home', label: 'Check In / Out', icon: Home },
    { id: 'tasks', label: 'My Tasks', icon: KanbanSquare, badge: openTasks || undefined },
    { id: 'leave', label: 'Leave Calendar', icon: CalendarDays, badge: pendingLeaves || undefined },
    { id: 'payslips', label: 'Payslips', icon: Wallet, badge: releasedSlips.length || undefined },
  ];

  const meta = TAB_META[tab];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Staff Navigation">
        <div className="sidebar-brand">
          <div className="sidebar-logo-wrap">
            <img src="/assets/logo.png" alt="J&co. Software Solutions" className="sidebar-logo-img" />
            {mobileOpen && (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                style={{ color: '#ffffff' }}
              >
                <X size={18} />
              </button>
            )}
          </div>
          <span className="sidebar-portal-tag">
            <span className="sidebar-portal-dot" />
            Staff Portal
          </span>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">My Workspace</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${tab === item.id ? 'active' : ''}`}
                onClick={() => {
                  setTab(item.id);
                  setMobileOpen(false);
                }}
              >
                <span className="nav-item-left">
                  <Icon size={17} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-link-card staff-logout" onClick={onLogout}>
            <div style={{ textAlign: 'left' }}>
              <strong>Sign out</strong>
              <span className="sidebar-link-sub">{employee.username}</span>
            </div>
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>
            <div className="page-title-block">
              <h1>{meta.title}</h1>
              <p>{meta.subtitle}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="pill-toggle"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
            <div className="admin-chip">
              <div className="admin-avatar">{getInitials(employee.name)}</div>
              <div className="admin-info" style={{ textAlign: 'left' }}>
                <span className="admin-name">{employee.name}</span>
                <span className="admin-role">
                  {employee.empCode} • {employee.role}
                </span>
              </div>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={onLogout}>
              <LogOut size={14} /> <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="page-content">
          {tab === 'home' && (
            <StaffHome
              today={today || todayIso()}
              employee={employee}
              attendance={attendance}
              openTasks={openTasks}
              pendingLeaves={pendingLeaves}
              onCheckIn={onCheckIn}
              onCheckOut={onCheckOut}
              onNavigate={setTab}
            />
          )}
          {tab === 'tasks' && <StaffTasks today={today || todayIso()} tasks={tasks} onUpdateTaskStatus={onUpdateTaskStatus} />}
          {tab === 'leave' && (
            <StaffLeaveCalendar
              employee={employee}
              leaveRequests={leaveRequests}
              onCreateLeave={onCreateLeave}
              onWithdrawLeave={onWithdrawLeave}
            />
          )}
          {tab === 'payslips' && (
            <StaffPayslips employee={employee} payslips={releasedSlips} currency={currency} />
          )}
        </main>
      </div>
    </div>
  );
}

/* ---------------------------------- Home ---------------------------------- */

interface StaffHomeProps {
  today: string;
  employee: Employee;
  attendance: AttendanceRecord[];
  openTasks: number;
  pendingLeaves: number;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onNavigate: (tab: StaffTab) => void;
}

function StaffHome({
  today,
  employee,
  attendance,
  openTasks,
  pendingLeaves,
  onCheckIn,
  onCheckOut,
  onNavigate,
}: StaffHomeProps) {
  const todayRec = attendance.find((a) => a.date === today);
  const checkedIn = Boolean(todayRec?.checkInAt);
  const checkedOut = Boolean(todayRec?.checkOutAt);
  const onShift = checkedIn && !checkedOut;

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  let elapsed = 0;
  if (todayRec?.checkInAt) {
    const start = new Date(todayRec.checkInAt).getTime();
    const end = todayRec.checkOutAt ? new Date(todayRec.checkOutAt).getTime() : now;
    elapsed = Math.max(0, Math.floor((end - start) / 1000));
  }

  const history = [...attendance].sort((a, b) => b.date.localeCompare(a.date));
  const leaveLeft = Math.max(0, employee.annualLeaveTotal - employee.annualLeaveUsed);
  const clockLabel = new Date(now).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <>
      <div className="shift-banner">
        <div>
          <span
            className="badge badge-outline"
            style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
          >
            {today} • {clockLabel}
          </span>
          <h2 style={{ margin: '10px 0 4px', fontSize: '20px' }}>
            {checkedOut
              ? `Shift completed — see you tomorrow, ${employee.name.split(' ')[0]}`
              : onShift
              ? `You're checked in, ${employee.name.split(' ')[0]}`
              : `Good to see you, ${employee.name.split(' ')[0]}`}
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#b8cae8' }}>
            {checkedIn
              ? `Checked in at ${todayRec?.checkIn}${checkedOut ? ` • Checked out at ${todayRec?.checkOut}` : ''}`
              : 'Standard hours 08:45 – 17:15 • Check-ins after 09:00 are marked late'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
          <div>
            <span className="shift-label">Worked Today</span>
            <span className="shift-timer mono">{formatDuration(elapsed)}</span>
          </div>
          {checkedOut ? (
            <span className="btn shift-btn" aria-disabled="true" style={{ opacity: 0.8, cursor: 'default' }}>
              <CheckCircle2 size={15} /> Done for today
            </span>
          ) : onShift ? (
            <button type="button" className="btn shift-btn" onClick={onCheckOut}>
              <Square size={15} fill="currentColor" /> Check Out
            </button>
          ) : (
            <button type="button" className="btn shift-btn" onClick={onCheckIn}>
              <Play size={15} fill="currentColor" /> Check In
            </button>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card featured">
          <span className="kpi-label">Today's Status</span>
          <div className="kpi-value" style={{ fontSize: '24px' }}>
            {todayRec?.checkInAt ? todayRec.status : 'Not checked in'}
          </div>
          <span className="kpi-sub">{employee.location}</span>
        </div>
        <button type="button" className="kpi-card kpi-link" onClick={() => onNavigate('tasks')}>
          <span className="kpi-label">Open Tasks</span>
          <div className="kpi-value">{openTasks}</div>
          <span className="kpi-sub">Assigned to you</span>
        </button>
        <button type="button" className="kpi-card kpi-link" onClick={() => onNavigate('leave')}>
          <span className="kpi-label">Annual Leave Left</span>
          <div className="kpi-value">
            {leaveLeft}
            <span style={{ fontSize: '15px', color: 'var(--text-muted)' }}> / {employee.annualLeaveTotal}d</span>
          </div>
          <span className="kpi-sub">{pendingLeaves} request{pendingLeaves === 1 ? '' : 's'} pending</span>
        </button>
        <div className="kpi-card">
          <span className="kpi-label">Days Logged</span>
          <div className="kpi-value">{attendance.filter((a) => a.checkInAt).length}</div>
          <span className="kpi-sub">Via staff portal</span>
        </div>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-wrap">
            <h2>My Attendance History</h2>
            <p>Records are shared with HR in real time</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Hours</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    No attendance records yet. Check in to start your first one.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id}>
                    <td className="mono" style={{ fontSize: '12.5px' }}>{rec.date}</td>
                    <td className="mono">{rec.checkIn}</td>
                    <td className="mono">{rec.checkOut}</td>
                    <td className="mono">{rec.checkInAt && !rec.checkOutAt ? 'In progress' : rec.workHours}</td>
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------- Tasks --------------------------------- */

function StaffTasks({
  today,
  tasks,
  onUpdateTaskStatus,
}: {
  today: string;
  tasks: ProjectTask[];
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
}) {
  const priorityBadge = (p: ProjectTask['priority']) =>
    p === 'High' ? 'badge-dark' : p === 'Medium' ? 'badge-navy' : 'badge-outline';

  if (tasks.length === 0) {
    return (
      <section className="panel">
        <div className="panel-body empty-state">
          <KanbanSquare size={28} color="var(--text-muted)" />
          <div style={{ fontSize: '15px', fontWeight: 600 }}>No tasks assigned yet</div>
          <p>When HR assigns you a task it will appear here automatically.</p>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="toolbar">
        <div className="filter-group">
          <span className="badge badge-navy">{tasks.length} Assigned</span>
          <span className="badge badge-outline">{tasks.filter((t) => t.status === 'Done').length} Completed</span>
        </div>
        <span className="live-pill">
          <span className="sidebar-portal-dot" /> Live-synced with HR
        </span>
      </div>

      <div className="kanban-grid">
        {TASK_COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col);
          return (
            <div key={col} className="kanban-col">
              <div className="kanban-col-header">
                <span>{col}</span>
                <span className="badge badge-muted mono">{colTasks.length}</span>
              </div>
              {colTasks.map((task) => {
                const overdue = task.status !== 'Done' && task.dueDate < today;
                return (
                  <article key={task.id} className="task-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <span className={`badge ${priorityBadge(task.priority)}`}>{task.priority}</span>
                      <span
                        className="mono"
                        style={{
                          fontSize: '11px',
                          color: overdue ? 'var(--danger-text)' : 'var(--text-muted)',
                          fontWeight: overdue ? 700 : 400,
                        }}
                      >
                        {overdue ? 'Overdue • ' : 'Due '}
                        {task.dueDate}
                      </span>
                    </div>
                    <div className="task-title">{task.title}</div>
                    <div className="task-project">{task.project}</div>
                    {task.description && <p className="task-desc">{task.description}</p>}
                    <div className="form-field" style={{ paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
                      <label htmlFor={`st-${task.id}`} style={{ fontSize: '11px' }}>Update status</label>
                      <select
                        id={`st-${task.id}`}
                        className="select-control"
                        style={{ height: '32px', fontSize: '12.5px' }}
                        value={task.status}
                        onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                      >
                        {TASK_COLUMNS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </article>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );
}

/* -------------------------------- Payslips -------------------------------- */

function StaffPayslips({
  employee,
  payslips,
  currency,
}: {
  employee: Employee;
  payslips: PayrollRecord[];
  currency: CurrencyCode;
}) {
  const sorted = [...payslips].sort((a, b) => (b.releasedAt ?? '').localeCompare(a.releasedAt ?? ''));

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="panel-title-wrap">
          <h2>Released Payslips</h2>
          <p>Download opens the payslip — choose “Save as PDF” in the print dialog</p>
        </div>
        <span className="badge badge-navy">Current cycle: {COMPANY_INFO.currentPayrollMonth}</span>
      </div>
      {sorted.length === 0 ? (
        <div className="panel-body empty-state">
          <Wallet size={28} color="var(--text-muted)" />
          <div style={{ fontSize: '15px', fontWeight: 600 }}>No payslips released yet</div>
          <p>Your payslip will appear here as soon as HR releases it.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Pay Period</th>
                <th>Gross</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Status</th>
                <th>Released</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((rec) => (
                <tr key={rec.id}>
                  <td style={{ fontWeight: 600 }}>{rec.month}</td>
                  <td className="mono">{formatCurrency(rec.baseSalaryLkr + rec.allowancesLkr, currency)}</td>
                  <td className="mono" style={{ color: 'var(--text-muted)' }}>
                    -{formatCurrency(rec.deductionsLkr, currency)}
                  </td>
                  <td className="mono" style={{ fontWeight: 700 }}>{formatCurrency(rec.netPayLkr, currency)}</td>
                  <td>
                    <span className={`badge ${rec.status === 'Paid' ? 'badge-dark' : 'badge-navy'}`}>{rec.status}</span>
                  </td>
                  <td className="mono" style={{ fontSize: '12.5px' }}>{rec.releasedAt}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => downloadPayslip(rec, employee, currency)}
                    >
                      <Download size={13} /> Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
