import {
  LayoutDashboard,
  Users,
  Clock,
  CalendarDays,
  Wallet,
  KanbanSquare,
  UserPlus,
  Settings,
  ExternalLink,
  X,
} from 'lucide-react';
import { NavTab } from '../types';
import { COMPANY_INFO } from '../data/seedData';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingLeavesCount: number;
  openTasksCount: number;
  hrCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  pendingLeavesCount,
  openTasksCount,
  hrCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'employees', label: 'Employees', icon: Users },
    { id: 'attendance', label: 'Attendance', icon: Clock },
    { id: 'leave', label: 'Leave & Time Off', icon: CalendarDays, badge: pendingLeavesCount || undefined },
    { id: 'payroll', label: 'Payroll', icon: Wallet },
    { id: 'tasks', label: 'Projects & Tasks', icon: KanbanSquare, badge: openTasksCount || undefined },
    { id: 'hr-register', label: 'HR Register', icon: UserPlus, badge: hrCount || undefined },
    { id: 'settings', label: 'Company & Settings', icon: Settings },
  ];

  const handleNav = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`sidebar-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Primary Navigation">
        <div className="sidebar-brand">
          <div className="sidebar-logo-wrap">
            <img
              src="/assets/logo.png"
              alt="J&co. Software Solutions"
              className="sidebar-logo-img"
            />
            {mobileOpen && (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                style={{ color: '#ffffff' }}
              >
                <X size={18} />
              </button>
            )}
          </div>
          <span className="sidebar-portal-tag">
            <span className="sidebar-portal-dot" />
            HR &amp; Management
          </span>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Workspace</div>
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => handleNav(item.id)}
              >
                <span className="nav-item-left">
                  <Icon size={17} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
              </button>
            );
          })}

          <div className="sidebar-section-label">Operations</div>
          {navItems.slice(5).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => handleNav(item.id)}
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
          <a
            href={COMPANY_INFO.website}
            target="_blank"
            rel="noreferrer"
            className="sidebar-link-card"
          >
            <div>
              <strong>jnco.tech</strong>
              <span className="sidebar-link-sub">Official Company Website</span>
            </div>
            <ExternalLink size={15} />
          </a>
        </div>
      </aside>
    </>
  );
}
