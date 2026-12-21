import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AttendanceStatus,
  AuthSession,
  CurrencyCode,
  Employee,
  HRProfile,
  LeaveRequest,
  LoginMode,
  NavTab,
  ProjectTask,
  ServerState,
  TaskStatus,
  ThemeMode,
} from './types';
import { INITIAL_HR_STATE } from './data/seedData';
import { api, ApiError, getToken, setToken, subscribeToChanges } from './api';
import { clearActivity, getLastActivity, markActivity, useIdleTimeout } from './hooks/useIdleTimeout';
import { LoginView } from './components/LoginView';
import { StaffPortal } from './components/staff/StaffPortal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { EmployeesView } from './components/EmployeesView';
import { AttendanceView } from './components/AttendanceView';
import { LeaveView } from './components/LeaveView';
import { PayrollView } from './components/PayrollView';
import { TasksView } from './components/TasksView';
import { HRRegisterView } from './components/HRRegisterView';
import { SettingsView } from './components/SettingsView';

const THEME_KEY = 'jnco_hr_theme_v1';
const CURRENCY_KEY = 'jnco_hr_currency_v1';

const EMPTY_STATE: ServerState = {
  ...INITIAL_HR_STATE,
  employees: [],
  attendance: [],
  leaveRequests: [],
  payroll: [],
  tasks: [],
  hrProfiles: [],
  today: '',
};

type EmployeeInput = Omit<Employee, 'id' | 'empCode'>;

/** Sign out after this long without mouse/keyboard/touch activity. */
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;
const IDLE_MESSAGE = 'You were signed out after 10 minutes of inactivity. Please sign in again.';
const LOGIN_PATH = '/login';

/**
 * Check this tab's saved sign-in once at startup. One that has been idle too
 * long (e.g. the page is reloaded after the timeout) is discarded before loading.
 */
const STARTUP = (() => {
  if (!getToken()) return { live: false, expired: false };
  const last = getLastActivity();
  if (last !== null && Date.now() - last >= IDLE_TIMEOUT_MS) {
    setToken(null);
    clearActivity();
    return { live: false, expired: true };
  }
  return { live: true, expired: false };
})();

export function App() {
  const [state, setState] = useState<ServerState>(EMPTY_STATE);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [booting, setBooting] = useState(STARTUP.live);
  const [toast, setToast] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(STARTUP.expired ? IDLE_MESSAGE : null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [addEmployeeSignal, setAddEmployeeSignal] = useState(0);

  const [theme, setTheme] = useState<ThemeMode>(() =>
    localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  );
  const [currency, setCurrency] = useState<CurrencyCode>(() =>
    localStorage.getItem(CURRENCY_KEY) === 'USD' ? 'USD' : 'LKR'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(CURRENCY_KEY, currency);
  }, [currency]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const signOut = useCallback((notice: string | null = null) => {
    setToken(null);
    clearActivity();
    setSession(null);
    setState(EMPTY_STATE);
    setActiveTab('overview');
    setLoginNotice(notice);
  }, []);

  // Keep the address bar in step: signed-out visitors are always on /login.
  useEffect(() => {
    if (booting) return;
    const path = window.location.pathname;
    if (!session && path !== LOGIN_PATH) {
      window.history.replaceState(null, '', LOGIN_PATH);
    } else if (session && path === LOGIN_PATH) {
      window.history.replaceState(null, '', '/');
    }
  }, [session, booting]);

  useIdleTimeout(session !== null, IDLE_TIMEOUT_MS, () => signOut(IDLE_MESSAGE));

  /* --------------------------- Loading & live sync -------------------------- */

  // Only the latest refresh may write state (avoids an older response overwriting a newer one).
  const refreshSeq = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++refreshSeq.current;
    try {
      const [me, next] = await Promise.all([api.me(), api.state()]);
      if (seq !== refreshSeq.current) return;
      setSession(me.session);
      setState(next);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        signOut('Your session has ended. Please sign in again.');
      } else if (err instanceof ApiError) {
        setToast(err.message);
      }
    } finally {
      setBooting(false);
    }
  }, [signOut]);

  // Restore this tab's sign-in on reload (a new tab or visit has none, so it shows the login page).
  useEffect(() => {
    if (getToken()) void refresh();
  }, [refresh]);

  // Live updates from the server while signed in.
  const signedIn = session !== null;
  useEffect(() => {
    if (!signedIn) return;
    return subscribeToChanges(() => void refresh());
  }, [signedIn, refresh]);

  /** Run an API mutation, then refresh. Errors are shown as a toast; returns the error message. */
  const run = useCallback(
    async (action: () => Promise<unknown>): Promise<string | null> => {
      try {
        await action();
        await refresh();
        return null;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Something went wrong.';
        if (err instanceof ApiError && err.status === 401) {
          signOut('Your session has ended. Please sign in again.');
          return message;
        }
        setToast(message);
        await refresh();
        return message;
      }
    },
    [refresh, signOut]
  );

  /* --------------------------------- Auth ---------------------------------- */

  const handleLogin = async (mode: LoginMode, username: string, password: string): Promise<string | null> => {
    try {
      const result = await api.login(mode, username, password);
      setToken(result.token);
      markActivity();
      setLoginNotice(null);
      setSession(result.session);
      setActiveTab('overview');
      await refresh();
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Sign in failed.';
    }
  };

  /* ------------------------------- HR handlers ------------------------------ */

  /** Form-level save: returns an error message for the form instead of a toast. */
  const saveEmployee = async (action: () => Promise<unknown>): Promise<string | null> => {
    try {
      await action();
      await refresh();
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) signOut();
      return err instanceof Error ? err.message : 'Could not save employee.';
    }
  };

  const handleAddEmployee = (emp: EmployeeInput) => saveEmployee(() => api.post('/employees', emp));
  const handleUpdateEmployee = (emp: Employee) => saveEmployee(() => api.put(`/employees/${emp.id}`, emp));

  const handleDeleteEmployee = (id: string) => {
    const emp = state.employees.find((e) => e.id === id);
    if (!window.confirm(`Delete ${emp?.name ?? 'this employee'}? Their attendance, leave and payroll records will be deleted and their tasks will become unassigned.`)) {
      return;
    }
    void run(() => api.del(`/employees/${id}`));
  };

  const handleClockToggle = () => void run(() => api.post('/hr-clock/toggle'));

  const handleUpdateAttendanceStatus = (recordId: string, status: AttendanceStatus) =>
    void run(() => api.patch(`/attendance/${recordId}`, { status }));

  const handleDecideLeave = (id: string, status: 'Approved' | 'Rejected') =>
    void run(() => api.post(`/leave/${id}/decision`, { status }));

  const handleCreateLeave = (req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) =>
    void run(() => api.post('/leave', req));

  const handleMarkPayrollPaid = (id: string) => void run(() => api.post(`/payroll/${id}/paid`));
  const handleRunAllPendingPayroll = () => void run(() => api.post('/payroll/pay-all'));
  const handleReleasePayslip = (id: string, released: boolean) =>
    void run(() => api.post(`/payroll/${id}/release`, { released }));
  const handleReleaseAllPayslips = () => void run(() => api.post('/payroll/release-all'));

  const handleAddTask = (task: Omit<ProjectTask, 'id'>) => void run(() => api.post('/tasks', task));
  const handleMoveTaskStatus = (taskId: string, status: TaskStatus) => {
    // Optimistic update so the board feels instant; the refresh confirms it.
    setState((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)) }));
    void run(() => api.patch(`/tasks/${taskId}/status`, { status }));
  };

  const handleRegisterHr = (
    input: Omit<HRProfile, 'id' | 'hrCode' | 'registeredAt'>,
    options: { setAsActive: boolean; alsoAddEmployee: boolean }
  ) => void run(() => api.post('/hr-profiles', { ...input, options }));
  const handleUpdateHr = (updated: HRProfile) => void run(() => api.put(`/hr-profiles/${updated.id}`, updated));
  const handleDeleteHr = (id: string) => void run(() => api.del(`/hr-profiles/${id}`));
  const handleSetActiveHr = (id: string) => void run(() => api.post(`/hr-profiles/${id}/activate`));

  const handleResetDemoData = () => {
    if (
      !window.confirm(
        'Reset the workspace? This permanently deletes ALL employees, attendance, leave, payroll, tasks and staff logins, and restores the demo data. The HR admin login is kept.'
      )
    ) {
      return;
    }
    void run(() => api.post('/reset'));
  };

  const handleUpdateAdminAccount = async (input: {
    username: string;
    currentPassword: string;
    newPassword: string;
  }): Promise<string | null> => {
    try {
      const result = await api.put<{ ok: true; token?: string }>('/admin-account', input);
      if (result.token) setToken(result.token);
      await refresh();
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Could not update the login.';
    }
  };

  /* ------------------------------ Staff handlers ---------------------------- */

  const handleStaffCheckIn = () => void run(() => api.post('/attendance/check-in'));
  const handleStaffCheckOut = () => void run(() => api.post('/attendance/check-out'));
  const handleWithdrawLeave = (id: string) => void run(() => api.del(`/leave/${id}`));

  /* --------------------------------- Render --------------------------------- */

  const toastEl = toast && (
    <div className="toast" role="alert" onClick={() => setToast(null)}>
      {toast}
    </div>
  );

  if (booting) {
    return (
      <div className="login-screen">
        <div className="boot-spinner" aria-label="Loading" />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <LoginView onLogin={handleLogin} notice={loginNotice} />
        {toastEl}
      </>
    );
  }

  if (session.role === 'staff') {
    const staffEmployee = state.employees.find((e) => e.id === session.employeeId);
    if (!staffEmployee) {
      return (
        <div className="login-screen">
          <div className="boot-spinner" aria-label="Loading" />
        </div>
      );
    }
    return (
      <>
        <StaffPortal
          employee={staffEmployee}
          today={state.today}
          attendance={state.attendance}
          tasks={state.tasks}
          leaveRequests={state.leaveRequests}
          payroll={state.payroll}
          currency={currency}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onCheckIn={handleStaffCheckIn}
          onCheckOut={handleStaffCheckOut}
          onUpdateTaskStatus={handleMoveTaskStatus}
          onCreateLeave={handleCreateLeave}
          onWithdrawLeave={handleWithdrawLeave}
          onLogout={() => signOut()}
        />
        {toastEl}
      </>
    );
  }

  const pendingLeavesCount = state.leaveRequests.filter((l) => l.status === 'Pending').length;
  const openTasksCount = state.tasks.filter((t) => t.status !== 'Done').length;
  const activeHr = state.hrProfiles.find((h) => h.id === state.activeHrId) ?? null;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingLeavesCount={pendingLeavesCount}
        openTasksCount={openTasksCount}
        hrCount={state.hrProfiles.length}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="main-area">
        <TopBar
          activeTab={activeTab}
          globalSearch={globalSearch}
          onGlobalSearchChange={setGlobalSearch}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          currency={currency}
          onToggleCurrency={() => setCurrency((c) => (c === 'LKR' ? 'USD' : 'LKR'))}
          onOpenMobileMenu={() => setMobileOpen(true)}
          activeHr={activeHr}
          onNavigate={setActiveTab}
          onLogout={() => signOut()}
        />

        <main className="page-content">
          {activeTab === 'overview' && (
            <DashboardView
              employees={state.employees}
              attendance={state.attendance}
              leaveRequests={state.leaveRequests}
              payroll={state.payroll}
              tasks={state.tasks}
              currency={currency}
              onNavigate={setActiveTab}
              onOpenAddEmployee={() => {
                setActiveTab('employees');
                setAddEmployeeSignal((n) => n + 1);
              }}
              onDecideLeave={handleDecideLeave}
            />
          )}

          {activeTab === 'employees' && (
            <EmployeesView
              employees={state.employees}
              globalSearch={globalSearch}
              currency={currency}
              onAddEmployee={handleAddEmployee}
              onUpdateEmployee={handleUpdateEmployee}
              onDeleteEmployee={handleDeleteEmployee}
              showAddModalSignal={addEmployeeSignal}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceView
              employees={state.employees}
              attendance={state.attendance}
              activeHr={activeHr}
              clockedInSince={state.clockedInSince}
              todayLoggedSeconds={state.todayLoggedSeconds}
              onClockToggle={handleClockToggle}
              onUpdateAttendanceStatus={handleUpdateAttendanceStatus}
            />
          )}

          {activeTab === 'leave' && (
            <LeaveView
              employees={state.employees}
              leaveRequests={state.leaveRequests}
              onDecideLeave={handleDecideLeave}
              onCreateLeave={handleCreateLeave}
            />
          )}

          {activeTab === 'payroll' && (
            <PayrollView
              employees={state.employees}
              payroll={state.payroll}
              currency={currency}
              onMarkPaid={handleMarkPayrollPaid}
              onRunAllPending={handleRunAllPendingPayroll}
              onReleasePayslip={handleReleasePayslip}
              onReleaseAllPayslips={handleReleaseAllPayslips}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              employees={state.employees}
              tasks={state.tasks}
              globalSearch={globalSearch}
              onAddTask={handleAddTask}
              onMoveTaskStatus={handleMoveTaskStatus}
            />
          )}

          {activeTab === 'hr-register' && (
            <HRRegisterView
              hrProfiles={state.hrProfiles}
              activeHrId={state.activeHrId}
              onRegisterHr={handleRegisterHr}
              onUpdateHr={handleUpdateHr}
              onDeleteHr={handleDeleteHr}
              onSetActiveHr={handleSetActiveHr}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              employees={state.employees}
              adminUsername={session.username}
              onResetDemoData={handleResetDemoData}
              onUpdateAdminAccount={handleUpdateAdminAccount}
            />
          )}
        </main>
      </div>
      {toastEl}
    </div>
  );
}

export default App;
