import { LogOut, Menu, Moon, Search, Sun, UserPlus } from 'lucide-react';
import { CurrencyCode, HRProfile, NavTab, ThemeMode } from '../types';
import { getInitials } from '../utils/formatters';

interface TopBarProps {
  activeTab: NavTab;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  currency: CurrencyCode;
  onToggleCurrency: () => void;
  onOpenMobileMenu: () => void;
  activeHr: HRProfile | null;
  onNavigate: (tab: NavTab) => void;
  onLogout: () => void;
}

const TAB_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Workforce pulse and daily operations',
  },
  employees: {
    title: 'Employees',
    subtitle: 'Team directory, roles, and profiles',
  },
  attendance: {
    title: 'Attendance',
    subtitle: 'Daily shift logs and time tracking',
  },
  leave: {
    title: 'Leave & Time-Off',
    subtitle: 'Requests, approvals, and leave balances',
  },
  payroll: {
    title: 'Payroll',
    subtitle: 'Monthly salary runs and payslips',
  },
  tasks: {
    title: 'Projects & Tasks',
    subtitle: 'Manage team tasks and deliverables',
  },
  'hr-register': {
    title: 'HR Registration',
    subtitle: 'Add new HR administrators and manage active HR access',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Organization profile and workspace data',
  },
};

export function TopBar({
  activeTab,
  globalSearch,
  onGlobalSearchChange,
  theme,
  onToggleTheme,
  currency,
  onToggleCurrency,
  onOpenMobileMenu,
  activeHr,
  onNavigate,
  onLogout,
}: TopBarProps) {
  const meta = TAB_TITLES[activeTab];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobileMenu}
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
        <div className="search-box">
          <Search size={15} className="search-box-icon" />
          <input
            type="search"
            className="search-input"
            placeholder="Search team or tasks..."
            value={globalSearch}
            onChange={(e) => onGlobalSearchChange(e.target.value)}
            aria-label="Search team or tasks"
          />
        </div>

        <button
          type="button"
          className="pill-toggle mono"
          onClick={onToggleCurrency}
          title="Switch display currency"
        >
          {currency}
        </button>

        <button
          type="button"
          className="pill-toggle"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Switch to Black & Navy dark theme' : 'Switch to White & Navy light theme'}
          aria-label="Toggle color theme"
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          <span>{theme === 'light' ? 'Black/Navy' : 'White/Navy'}</span>
        </button>

        {activeHr ? (
          <button
            type="button"
            className="admin-chip"
            onClick={() => onNavigate('hr-register')}
            title="Manage registered HR accounts"
            style={{ cursor: 'pointer' }}
          >
            <div className="admin-avatar">{getInitials(activeHr.name)}</div>
            <div className="admin-info" style={{ textAlign: 'left' }}>
              <span className="admin-name">{activeHr.name}</span>
              <span className="admin-role">{activeHr.role}</span>
            </div>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('hr-register')}
          >
            <UserPlus size={14} />
            <span>Register HR</span>
          </button>
        )}

        <button
          type="button"
          className="pill-toggle"
          onClick={onLogout}
          title="Sign out of the HR portal"
          aria-label="Sign out"
        >
          <LogOut size={15} />
        </button>
      </div>
    </header>
  );
}
