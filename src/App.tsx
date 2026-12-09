import { useEffect, useRef, useState } from 'react';
import {
  AdminAccount,
  AttendanceRecord,
  AttendanceStatus,
  AuthSession,
  CurrencyCode,
  Employee,
  HRProfile,
  HRState,
  LeaveRequest,
  NavTab,
  ProjectTask,
  TaskStatus,
  ThemeMode,
} from './types';
import { COMPANY_INFO, DEFAULT_ADMIN_ACCOUNT, INITIAL_HR_STATE } from './data/seedData';
import { formatWorkHours, toHHMM, todayIso } from './utils/formatters';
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

const STORAGE_KEY = 'jnco_hr_state_v2';
const THEME_KEY = 'jnco_hr_theme_v1';
const CURRENCY_KEY = 'jnco_hr_currency_v1';
/** Per-tab session, so HR and a staff member can be signed in side by side. */
const SESSION_KEY = 'jnco_hr_session_v1';

/** Late if checking in after this time (HH:MM, 24h). */
const LATE_AFTER = '09:00';

function parseState(raw: string | null): HRState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<HRState>;
    if (!Array.isArray(parsed.employees)) return null;
    return {
      ...INITIAL_HR_STATE,
      ...parsed,
      hrProfiles: Array.isArray(parsed.hrProfiles) ? parsed.hrProfiles : [],
      activeHrId: parsed.activeHrId ?? null,
      adminAccount: parsed.adminAccount?.username ? parsed.adminAccount : { ...DEFAULT_ADMIN_ACCOUNT },
    };
  } catch {
    return null;
  }
}

function loadInitialState(): HRState {
  return parseState(localStorage.getItem(STORAGE_KEY)) ?? INITIAL_HR_STATE;
}

function loadSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed.role === 'admin') return parsed;
    if (parsed.role === 'staff' && typeof parsed.employeeId === 'string') return parsed;
    return null;
  } catch {
    return null;
  }
}

export function App() {
  const [state, setState] = useState<HRState>(loadInitialState);
  const [session, setSession] = useState<AuthSession | null>(loadSession);
  const lastSerialized = useRef<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [addEmployeeSignal, setAddEmployeeSignal] = useState(0);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    const saved = localStorage.getItem(CURRENCY_KEY);
    return saved === 'USD' ? 'USD' : 'LKR';
  });

  useEffect(() => {
    const serialized = JSON.stringify(state);
    if (serialized === lastSerialized.current) return;
    lastSerialized.current = serialized;
    localStorage.setItem(STORAGE_KEY, serialized);
  }, [state]);

  // Live sync: any change saved by another tab/window (e.g. a staff member
  // updating a task or checking in) is pulled into this one immediately.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || e.newValue === null) return;
      if (e.newValue === lastSerialized.current) return;
      const next = parseState(e.newValue);
      if (!next) return;
      lastSerialized.current = e.newValue;
      setState(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  }, [session]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(CURRENCY_KEY, currency);
  }, [currency]);

  const handleAddEmployee = (empInput: Omit<Employee, 'id' | 'empCode'>) => {
    const nextNum = state.employees.length + 1;
    const newId = `emp-${Date.now()}`;
    const empCode = `JN-${String(nextNum).padStart(3, '0')}`;
    const newEmployee: Employee = { ...empInput, id: newId, empCode };
    const netPayLkr = Math.max(0, newEmployee.baseSalaryLkr + newEmployee.allowancesLkr - newEmployee.deductionsLkr);

    setState((prev) => ({
      ...prev,
      employees: [newEmployee, ...prev.employees],
      attendance: [
        {
          id: `att-${Date.now()}`,
          employeeId: newId,
          date: COMPANY_INFO.todayDate,
          checkIn: newEmployee.status === 'On Leave' ? '—' : '09:00',
          checkOut: '—',
          workHours: newEmployee.status === 'On Leave' ? '0h 00m' : '8h 00m',
          status:
            newEmployee.status === 'Remote'
              ? 'Remote'
              : newEmployee.status === 'On Leave'
              ? 'On Leave'
              : 'Present',
          notes: 'New onboarding record',
        },
        ...prev.attendance,
      ],
      payroll: [
        {
          id: `pay-${Date.now()}`,
          employeeId: newId,
          month: COMPANY_INFO.currentPayrollMonth,
          baseSalaryLkr: newEmployee.baseSalaryLkr,
          allowancesLkr: newEmployee.allowancesLkr,
          deductionsLkr: newEmployee.deductionsLkr,
          netPayLkr,
          status: 'Pending',
        },
        ...prev.payroll,
      ],
    }));
  };

  const handleUpdateEmployee = (updated: Employee) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) => (e.id === updated.id ? updated : e)),
      payroll: prev.payroll.map((p) =>
        p.employeeId === updated.id
          ? {
              ...p,
              baseSalaryLkr: updated.baseSalaryLkr,
              allowancesLkr: updated.allowancesLkr,
              deductionsLkr: updated.deductionsLkr,
              netPayLkr: Math.max(0, updated.baseSalaryLkr + updated.allowancesLkr - updated.deductionsLkr),
            }
          : p
      ),
    }));
  };

  const handleDeleteEmployee = (id: string) => {
    setState((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== id),
      attendance: prev.attendance.filter((a) => a.employeeId !== id),
      leaveRequests: prev.leaveRequests.filter((l) => l.employeeId !== id),
      payroll: prev.payroll.filter((p) => p.employeeId !== id),
    }));
  };

  const handleClockToggle = () => {
    setState((prev) => {
      if (!prev.clockedInSince) {
        return { ...prev, clockedInSince: new Date().toISOString() };
      }
      const elapsed = Math.max(
        0,
        Math.floor((Date.now() - new Date(prev.clockedInSince).getTime()) / 1000)
      );
      return {
        ...prev,
        clockedInSince: null,
        todayLoggedSeconds: prev.todayLoggedSeconds + elapsed,
      };
    });
  };

  const handleUpdateAttendanceStatus = (recordId: string, status: AttendanceStatus) => {
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((rec) =>
        rec.id === recordId ? { ...rec, status } : rec
      ),
    }));
  };

  const handleDecideLeave = (id: string, status: 'Approved' | 'Rejected') => {
    setState((prev) => {
      const target = prev.leaveRequests.find((l) => l.id === id);
      const shouldIncrement = target && target.status === 'Pending' && status === 'Approved';
      return {
        ...prev,
        leaveRequests: prev.leaveRequests.map((l) => (l.id === id ? { ...l, status } : l)),
        employees: shouldIncrement
          ? prev.employees.map((e) =>
              e.id === target.employeeId
                ? {
                    ...e,
                    annualLeaveUsed:
                      target.type === 'Remote Work' ? e.annualLeaveUsed : e.annualLeaveUsed + target.days,
                  }
                : e
            )
          : prev.employees,
      };
    });
  };

  const handleCreateLeave = (req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => {
    const newReq: LeaveRequest = {
      ...req,
      id: `lv-${Date.now()}`,
      status: 'Pending',
      submittedAt: todayIso(),
    };
    setState((prev) => ({
      ...prev,
      leaveRequests: [newReq, ...prev.leaveRequests],
    }));
  };

  const handleMarkPayrollPaid = (id: string) => {
    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((p) =>
        p.id === id ? { ...p, status: 'Paid', paidDate: COMPANY_INFO.todayDate } : p
      ),
    }));
  };

  const handleRunAllPendingPayroll = () => {
    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((p) =>
        p.status !== 'Paid' ? { ...p, status: 'Paid', paidDate: COMPANY_INFO.todayDate } : p
      ),
    }));
  };

  const handleAddTask = (task: Omit<ProjectTask, 'id'>) => {
    setState((prev) => ({
      ...prev,
      tasks: [{ ...task, id: `tsk-${Date.now()}` }, ...prev.tasks],
    }));
  };

  const handleMoveTaskStatus = (taskId: string, status: TaskStatus) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
    }));
  };

  const handleResetDemoData = () => {
    // Keep the current HR admin login so a reset never locks HR out.
    setState((prev) => ({ ...INITIAL_HR_STATE, adminAccount: prev.adminAccount }));
  };

  const handleUpdateAdminAccount = (account: AdminAccount) => {
    setState((prev) => ({ ...prev, adminAccount: account }));
  };

  const handleReleasePayslip = (id: string, released: boolean) => {
    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((p) =>
        p.id === id ? { ...p, releasedAt: released ? todayIso() : undefined } : p
      ),
    }));
  };

  const handleReleaseAllPayslips = () => {
    const today = todayIso();
    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((p) => (p.releasedAt ? p : { ...p, releasedAt: today })),
    }));
  };

  /* ------------------------------ Staff actions ----------------------------- */

  const handleStaffCheckIn = (employeeId: string) => {
    setState((prev) => {
      const emp = prev.employees.find((e) => e.id === employeeId);
      if (!emp) return prev;
      const now = new Date();
      const today = todayIso();
      const existing = prev.attendance.find((a) => a.employeeId === employeeId && a.date === today);
      if (existing?.checkInAt) return prev; // already checked in today

      const checkIn = toHHMM(now);
      const status: AttendanceStatus =
        emp.status === 'Remote' ? 'Remote' : checkIn > LATE_AFTER ? 'Late' : 'Present';
      const record: AttendanceRecord = {
        id: existing?.id ?? `att-${now.getTime()}`,
        employeeId,
        date: today,
        checkIn,
        checkOut: '—',
        workHours: '0h 00m',
        status,
        notes: 'Staff portal check-in',
        checkInAt: now.toISOString(),
      };
      return {
        ...prev,
        attendance: existing
          ? prev.attendance.map((a) => (a.id === existing.id ? record : a))
          : [record, ...prev.attendance],
      };
    });
  };

  const handleStaffCheckOut = (employeeId: string) => {
    setState((prev) => {
      const today = todayIso();
      const now = new Date();
      return {
        ...prev,
        attendance: prev.attendance.map((a) => {
          if (a.employeeId !== employeeId || a.date !== today || !a.checkInAt || a.checkOutAt) return a;
          const seconds = Math.max(0, Math.floor((now.getTime() - new Date(a.checkInAt).getTime()) / 1000));
          return {
            ...a,
            checkOut: toHHMM(now),
            checkOutAt: now.toISOString(),
            workHours: formatWorkHours(seconds),
          };
        }),
      };
    });
  };

  const handleWithdrawLeave = (id: string) => {
    setState((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.filter((l) => !(l.id === id && l.status === 'Pending')),
    }));
  };

  const handleLogout = () => {
    setSession(null);
    setActiveTab('overview');
  };

  const handleRegisterHr = (
    input: Omit<HRProfile, 'id' | 'hrCode' | 'registeredAt'>,
    options: { setAsActive: boolean; alsoAddEmployee: boolean }
  ) => {
    const now = Date.now();
    const hrCode = `HR-${String(state.hrProfiles.length + 1).padStart(3, '0')}`;
    const newHr: HRProfile = {
      ...input,
      id: `hr-${now}`,
      hrCode,
      registeredAt: COMPANY_INFO.todayDate,
    };

    setState((prev) => {
      let nextEmployees = prev.employees;
      let nextAttendance = prev.attendance;
      let nextPayroll = prev.payroll;

      if (options.alsoAddEmployee) {
        const empId = `emp-${now}`;
        const empCode = `JN-${String(prev.employees.length + 1).padStart(3, '0')}`;
        const newEmp: Employee = {
          id: empId,
          empCode,
          name: newHr.name,
          email: newHr.email,
          phone: newHr.phone,
          role: newHr.role,
          department: 'Operations & HR',
          status: 'Active',
          employmentType: 'Full-Time',
          joinDate: COMPANY_INFO.todayDate,
          location: newHr.location,
          manager: 'Board / Executive',
          baseSalaryLkr: 220000,
          allowancesLkr: 25000,
          deductionsLkr: 14000,
          annualLeaveTotal: 21,
          annualLeaveUsed: 0,
          skills: ['HR Operations', 'People Management'],
        };
        nextEmployees = [newEmp, ...prev.employees];
        nextAttendance = [
          {
            id: `att-${now}`,
            employeeId: empId,
            date: COMPANY_INFO.todayDate,
            checkIn: '08:45',
            checkOut: '—',
            workHours: '8h 00m',
            status: 'Present',
            notes: 'HR onboarding',
          },
          ...prev.attendance,
        ];
        nextPayroll = [
          {
            id: `pay-${now}`,
            employeeId: empId,
            month: COMPANY_INFO.currentPayrollMonth,
            baseSalaryLkr: newEmp.baseSalaryLkr,
            allowancesLkr: newEmp.allowancesLkr,
            deductionsLkr: newEmp.deductionsLkr,
            netPayLkr: newEmp.baseSalaryLkr + newEmp.allowancesLkr - newEmp.deductionsLkr,
            status: 'Pending',
          },
          ...prev.payroll,
        ];
      }

      return {
        ...prev,
        hrProfiles: [newHr, ...prev.hrProfiles],
        activeHrId: options.setAsActive ? newHr.id : prev.activeHrId,
        employees: nextEmployees,
        attendance: nextAttendance,
        payroll: nextPayroll,
      };
    });
  };

  const handleUpdateHr = (updated: HRProfile) => {
    setState((prev) => ({
      ...prev,
      hrProfiles: prev.hrProfiles.map((h) => (h.id === updated.id ? updated : h)),
    }));
  };

  const handleDeleteHr = (id: string) => {
    setState((prev) => {
      const remaining = prev.hrProfiles.filter((h) => h.id !== id);
      return {
        ...prev,
        hrProfiles: remaining,
        activeHrId: prev.activeHrId === id ? (remaining[0]?.id ?? null) : prev.activeHrId,
      };
    });
  };

  const handleSetActiveHr = (id: string) => {
    setState((prev) => ({
      ...prev,
      activeHrId: id,
    }));
  };

  const pendingLeavesCount = state.leaveRequests.filter((l) => l.status === 'Pending').length;
  const openTasksCount = state.tasks.filter((t) => t.status !== 'Done').length;
  const activeHr = state.hrProfiles.find((h) => h.id === state.activeHrId) ?? null;

  // A staff session stays valid only while the employee exists and still has a login.
  const staffEmployee =
    session?.role === 'staff'
      ? state.employees.find((e) => e.id === session.employeeId && e.username && e.password) ?? null
      : null;

  if (!session || (session.role === 'staff' && !staffEmployee)) {
    return (
      <LoginView
        employees={state.employees}
        adminAccount={state.adminAccount}
        onLogin={(s) => {
          setSession(s);
          setActiveTab('overview');
        }}
      />
    );
  }

  if (session.role === 'staff' && staffEmployee) {
    const empId = staffEmployee.id;
    return (
      <StaffPortal
        employee={staffEmployee}
        attendance={state.attendance.filter((a) => a.employeeId === empId)}
        tasks={state.tasks.filter((t) => t.assigneeId === empId)}
        leaveRequests={state.leaveRequests.filter((l) => l.employeeId === empId)}
        payroll={state.payroll.filter((p) => p.employeeId === empId)}
        currency={currency}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onCheckIn={() => handleStaffCheckIn(empId)}
        onCheckOut={() => handleStaffCheckOut(empId)}
        onUpdateTaskStatus={(taskId, status) => {
          // Staff may only move their own tasks.
          if (state.tasks.some((t) => t.id === taskId && t.assigneeId === empId)) {
            handleMoveTaskStatus(taskId, status);
          }
        }}
        onCreateLeave={(req) => handleCreateLeave({ ...req, employeeId: empId })}
        onWithdrawLeave={(id) => {
          if (state.leaveRequests.some((l) => l.id === id && l.employeeId === empId)) {
            handleWithdrawLeave(id);
          }
        }}
        onLogout={handleLogout}
      />
    );
  }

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
          onLogout={handleLogout}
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
              onResetDemoData={handleResetDemoData}
              onUpdateAdminAccount={handleUpdateAdminAccount}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
