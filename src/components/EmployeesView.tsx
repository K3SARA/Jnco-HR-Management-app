import { useState } from 'react';
import {
  Plus,
  LayoutGrid,
  List,
  Mail,
  Phone,
  MapPin,
  X,
  Pencil,
  Trash2,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  CurrencyCode,
  DepartmentName,
  Employee,
  EmployeeStatus,
  EmploymentType,
} from '../types';
import { formatCurrency, getInitials } from '../utils/formatters';

interface EmployeesViewProps {
  employees: Employee[];
  globalSearch: string;
  currency: CurrencyCode;
  /** Resolve to an error message, or null on success. */
  onAddEmployee: (emp: Omit<Employee, 'id' | 'empCode'>) => Promise<string | null>;
  onUpdateEmployee: (emp: Employee) => Promise<string | null>;
  onDeleteEmployee: (id: string) => void;
  showAddModalSignal: number;
}

const DEPARTMENTS: DepartmentName[] = [
  'Engineering',
  'POS & Integrations',
  'Design & UX',
  'Operations & HR',
  'Client Success',
];

const EMPTY_FORM: Omit<Employee, 'id' | 'empCode'> = {
  name: '',
  email: '',
  phone: '+94 77 ',
  role: '',
  department: 'Engineering',
  status: 'Active',
  employmentType: 'Full-Time',
  joinDate: '2026-12-07',
  location: 'Matale HQ',
  manager: 'Janith Jayasinghe',
  baseSalaryLkr: 180000,
  allowancesLkr: 20000,
  deductionsLkr: 10000,
  annualLeaveTotal: 18,
  annualLeaveUsed: 0,
  skills: ['TypeScript', 'React'],
  username: '',
  password: '',
};

export function EmployeesView({
  employees,
  globalSearch,
  currency,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  showAddModalSignal,
}: EmployeesViewProps) {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Employee, 'id' | 'empCode'>>(EMPTY_FORM);
  const [skillsText, setSkillsText] = useState('TypeScript, React');
  const [lastSignal, setLastSignal] = useState(showAddModalSignal);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  if (showAddModalSignal !== lastSignal) {
    setLastSignal(showAddModalSignal);
    setEditingId(null);
    setFormError('');
    setForm(EMPTY_FORM);
    setSkillsText('TypeScript, React');
    setModalOpen(true);
  }

  const query = globalSearch.trim().toLowerCase();
  const filtered = employees.filter((e) => {
    const matchesSearch =
      !query ||
      e.name.toLowerCase().includes(query) ||
      e.role.toLowerCase().includes(query) ||
      e.empCode.toLowerCase().includes(query) ||
      e.email.toLowerCase().includes(query) ||
      e.department.toLowerCase().includes(query);
    const matchesDept = deptFilter === 'ALL' || e.department === deptFilter;
    const matchesStatus = statusFilter === 'ALL' || e.status === statusFilter;
    return matchesSearch && matchesDept && matchesStatus;
  });

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSkillsText('TypeScript, React');
    setFormError('');
    setShowPassword(false);
    setModalOpen(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingId(emp.id);
    const { id: _id, empCode: _code, ...rest } = emp;
    const { hasPortalLogin: _hasLogin, ...editable } = rest;
    setForm({ ...editable, username: editable.username ?? '', password: '' });
    setSkillsText(emp.skills.join(', '));
    setFormError('');
    setShowPassword(false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.name.trim() || !form.role.trim() || !form.email.trim()) return;
    const parsedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    // Staff portal credentials: username blank = no portal access.
    // When editing someone who already has a login, a blank password keeps the current one.
    const username = (form.username ?? '').trim().toLowerCase();
    const password = form.password ?? '';
    const existingLogin = editingId
      ? Boolean(employees.find((emp) => emp.id === editingId)?.hasPortalLogin)
      : false;
    if (username && !password && !existingLogin) {
      setFormError('Set a password for this login, or clear the username to disable portal access.');
      return;
    }
    if (!username && password) {
      setFormError('Enter a username for this login.');
      return;
    }
    if (username && !/^[a-z0-9._-]{3,}$/.test(username)) {
      setFormError('Username must be at least 3 characters: letters, numbers, dot, dash or underscore.');
      return;
    }
    if (password && password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (
      username &&
      employees.some((emp) => emp.id !== editingId && emp.username?.toLowerCase() === username)
    ) {
      setFormError(`Username "${username}" is already used by another staff member.`);
      return;
    }
    const credentials = { username, password };

    setSaving(true);
    let error: string | null = null;
    if (editingId) {
      const existing = employees.find((item) => item.id === editingId);
      if (existing) {
        const updated: Employee = {
          ...existing,
          ...form,
          ...credentials,
          skills: parsedSkills,
        };
        error = await onUpdateEmployee(updated);
        if (!error && selectedEmployee?.id === editingId) {
          setSelectedEmployee({ ...updated, password: undefined, hasPortalLogin: Boolean(username) });
        }
      }
    } else {
      error = await onAddEmployee({
        ...form,
        ...credentials,
        skills: parsedSkills,
      });
    }
    setSaving(false);
    if (error) {
      setFormError(error);
      return;
    }
    setModalOpen(false);
  };

  const statusBadgeClass = (status: EmployeeStatus) => {
    if (status === 'Active') return 'badge-dark';
    if (status === 'Remote') return 'badge-navy';
    return 'badge-outline';
  };

  return (
    <>
      <div className="toolbar">
        <div className="filter-group">
          <select
            className="select-control"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
          >
            <option value="ALL">All Departments ({employees.length})</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            className="select-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Remote">Remote</option>
            <option value="On Leave">On Leave</option>
          </select>
        </div>

        <div className="filter-group">
          <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '9px', overflow: 'hidden' }}>
            <button
              type="button"
              className={`btn-sm ${viewMode === 'table' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 0, border: 'none' }}
              onClick={() => setViewMode('table')}
              aria-label="Table view"
            >
              <List size={15} />
            </button>
            <button
              type="button"
              className={`btn-sm ${viewMode === 'grid' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ borderRadius: 0, border: 'none' }}
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
            >
              <LayoutGrid size={15} />
            </button>
          </div>

          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            Add Employee
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <section className="panel">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>ID</th>
                  <th>Department</th>
                  <th>Type</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Portal Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      No employees match your current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((emp) => (
                    <tr
                      key={emp.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedEmployee(emp)}
                    >
                      <td>
                        <div className="person-cell">
                          <div className="avatar">{getInitials(emp.name)}</div>
                          <div>
                            <div className="person-name">{emp.name}</div>
                            <div className="person-sub">{emp.role}</div>
                          </div>
                        </div>
                      </td>
                      <td className="mono" style={{ fontSize: '12.5px' }}>{emp.empCode}</td>
                      <td>{emp.department}</td>
                      <td>
                        <span className="badge badge-muted">{emp.employmentType}</span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{emp.location}</td>
                      <td>
                        <span className={`badge ${statusBadgeClass(emp.status)}`}>{emp.status}</span>
                      </td>
                      <td>
                        {emp.hasPortalLogin ? (
                          <span className="badge badge-navy mono">{emp.username}</span>
                        ) : (
                          <span className="badge badge-muted">Not set</span>
                        )}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditModal(emp)}
                            title="Edit employee"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              onDeleteEmployee(emp.id);
                              if (selectedEmployee?.id === emp.id) setSelectedEmployee(null);
                            }}
                            title="Remove employee"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="cards-grid-3">
          {filtered.map((emp) => (
            <article
              key={emp.id}
              className="employee-card"
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedEmployee(emp)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                <div className="person-cell">
                  <div className="avatar">{getInitials(emp.name)}</div>
                  <div>
                    <div className="person-name">{emp.name}</div>
                    <div className="person-sub">{emp.role}</div>
                  </div>
                </div>
                <span className={`badge ${statusBadgeClass(emp.status)}`}>{emp.status}</span>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <span className="badge badge-navy">{emp.department}</span>
                <span className="badge badge-muted mono">{emp.empCode}</span>
              </div>

              <div className="employee-card-meta">
                <div>
                  <span className="meta-label">Location</span>
                  <span>{emp.location}</span>
                </div>
                <div>
                  <span className="meta-label">Leave Remaining</span>
                  <span className="mono">
                    {Math.max(0, emp.annualLeaveTotal - emp.annualLeaveUsed)} / {emp.annualLeaveTotal}d
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Slide-over Profile Drawer */}
      {selectedEmployee && (
        <div className="drawer-backdrop" onClick={() => setSelectedEmployee(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Employee Profile</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedEmployee(null)}
                aria-label="Close drawer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ gap: '18px' }}>
              <div className="person-cell" style={{ gap: '14px' }}>
                <div className="avatar avatar-lg">{getInitials(selectedEmployee.name)}</div>
                <div>
                  <div className="person-name" style={{ fontSize: '18px' }}>{selectedEmployee.name}</div>
                  <div className="person-sub" style={{ fontSize: '13.5px' }}>{selectedEmployee.role}</div>
                  <div style={{ display: 'flex', gap: '6px', marginTop: '7px' }}>
                    <span className="badge badge-navy">{selectedEmployee.department}</span>
                    <span className={`badge ${statusBadgeClass(selectedEmployee.status)}`}>
                      {selectedEmployee.status}
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  fontSize: '13.5px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <Mail size={15} color="var(--text-muted)" />
                  <span>{selectedEmployee.email}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <Phone size={15} color="var(--text-muted)" />
                  <span className="mono">{selectedEmployee.phone}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                  <MapPin size={15} color="var(--text-muted)" />
                  <span>{selectedEmployee.location}</span>
                </div>
              </div>

              <div className="form-grid-2">
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <span className="meta-label">Employee Code</span>
                  <strong className="mono">{selectedEmployee.empCode}</strong>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <span className="meta-label">Joined Date</span>
                  <strong className="mono">{selectedEmployee.joinDate}</strong>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <span className="meta-label">Reporting Manager</span>
                  <strong>{selectedEmployee.manager}</strong>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <span className="meta-label">Gross Monthly</span>
                  <strong className="mono">
                    {formatCurrency(selectedEmployee.baseSalaryLkr + selectedEmployee.allowancesLkr, currency)}
                  </strong>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', gridColumn: '1 / -1' }}>
                  <span className="meta-label">Staff Portal Login</span>
                  {selectedEmployee.hasPortalLogin ? (
                    <strong className="mono">{selectedEmployee.username}</strong>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                      Not set — edit the profile to create a login
                    </span>
                  )}
                </div>
              </div>

              <div>
                <span className="meta-label" style={{ marginBottom: '8px' }}>Skills &amp; Stack</span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {selectedEmployee.skills.map((skill) => (
                    <span key={skill} className="badge badge-outline">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => openEditModal(selectedEmployee)}
                >
                  <Pencil size={15} /> Edit Profile
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Add/Edit Employee Modal */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingId ? 'Edit Employee' : 'Add New Team Member'}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Full Name *</label>
                    <input
                      className="input-control"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Amal Silva"
                    />
                  </div>
                  <div className="form-field">
                    <label>Job Title *</label>
                    <input
                      className="input-control"
                      required
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      placeholder="e.g. Backend Engineer"
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Work Email *</label>
                    <input
                      type="email"
                      className="input-control"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="name@jnco.tech"
                    />
                  </div>
                  <div className="form-field">
                    <label>Phone</label>
                    <input
                      className="input-control"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Department</label>
                    <select
                      className="select-control"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value as DepartmentName })}
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Status</label>
                    <select
                      className="select-control"
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value as EmployeeStatus })}
                    >
                      <option value="Active">Active</option>
                      <option value="Remote">Remote</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Employment Type</label>
                    <select
                      className="select-control"
                      value={form.employmentType}
                      onChange={(e) =>
                        setForm({ ...form, employmentType: e.target.value as EmploymentType })
                      }
                    >
                      <option value="Full-Time">Full-Time</option>
                      <option value="Contract">Contract</option>
                      <option value="Intern">Intern</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Office / Location</label>
                    <input
                      className="input-control"
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Base Salary (LKR)</label>
                    <input
                      type="number"
                      min={0}
                      className="input-control"
                      value={form.baseSalaryLkr}
                      onChange={(e) => setForm({ ...form, baseSalaryLkr: Number(e.target.value) })}
                    />
                  </div>
                  <div className="form-field">
                    <label>Allowances (LKR)</label>
                    <input
                      type="number"
                      min={0}
                      className="input-control"
                      value={form.allowancesLkr}
                      onChange={(e) => setForm({ ...form, allowancesLkr: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="form-field">
                  <label>Skills (comma-separated)</label>
                  <input
                    className="input-control"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="TypeScript, React, Operations"
                  />
                </div>

                <div className="credentials-box">
                  <div className="credentials-head">
                    <KeyRound size={15} />
                    <strong>Staff Portal Login</strong>
                    <span className="person-sub" style={{ marginLeft: 'auto' }}>
                      Leave both blank to disable portal access
                    </span>
                  </div>
                  <div className="form-grid-2">
                    <div className="form-field">
                      <label>Username</label>
                      <input
                        className="input-control"
                        autoComplete="off"
                        value={form.username ?? ''}
                        onChange={(e) => {
                          setForm({ ...form, username: e.target.value });
                          setFormError('');
                        }}
                        placeholder="e.g. amal.silva"
                      />
                    </div>
                    <div className="form-field">
                      <label>Password</label>
                      <div className="password-wrap">
                        <input
                          className="input-control"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={form.password ?? ''}
                          onChange={(e) => {
                            setForm({ ...form, password: e.target.value });
                            setFormError('');
                          }}
                          placeholder={
                            editingId && employees.find((emp) => emp.id === editingId)?.hasPortalLogin
                              ? 'Leave blank to keep current'
                              : 'Min. 6 characters'
                          }
                        />
                        <button
                          type="button"
                          className="password-toggle"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {formError && (
                  <div className="login-error" role="alert">
                    {formError}
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
