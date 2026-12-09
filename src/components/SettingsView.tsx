import { useState } from 'react';
import { Download, ExternalLink, KeyRound, RotateCcw } from 'lucide-react';
import { Employee, HRState } from '../types';
import { COMPANY_INFO } from '../data/seedData';

interface AdminAccountInput {
  username: string;
  currentPassword: string;
  newPassword: string;
}

interface SettingsViewProps {
  state: HRState;
  employees: Employee[];
  adminUsername: string;
  onResetDemoData: () => void;
  /** Resolves to an error message, or null on success. */
  onUpdateAdminAccount: (input: AdminAccountInput) => Promise<string | null>;
}

function AdminLoginPanel({
  currentUsername,
  onSave,
}: {
  currentUsername: string;
  onSave: (input: AdminAccountInput) => Promise<string | null>;
}) {
  const [username, setUsername] = useState(currentUsername);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,}$/.test(user)) {
      setMessage({ kind: 'error', text: 'Username must be at least 3 characters (letters, numbers, . _ -).' });
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setMessage({ kind: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    setSaving(true);
    const error = await onSave({ username: user, currentPassword, newPassword });
    setSaving(false);
    if (error) {
      setMessage({ kind: 'error', text: error });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setMessage({ kind: 'ok', text: 'HR admin login updated.' });
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="panel-title-wrap">
          <h2>HR Admin Login</h2>
          <p>Credentials used to sign in to this HR portal</p>
        </div>
        <KeyRound size={18} color="var(--text-muted)" />
      </div>
      <form className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }} onSubmit={handleSubmit}>
        <div className="form-field">
          <label>Username</label>
          <input className="input-control" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
        </div>
        <div className="form-grid-2">
          <div className="form-field">
            <label>Current Password *</label>
            <input
              className="input-control"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <div className="form-field">
            <label>New Password</label>
            <input
              className="input-control"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep"
              autoComplete="new-password"
            />
          </div>
        </div>
        {message && <div className={message.kind === 'ok' ? 'form-success' : 'login-error'}>{message.text}</div>}
        <div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save Login'}
          </button>
        </div>
      </form>
    </section>
  );
}

export function SettingsView({
  state,
  employees,
  adminUsername,
  onResetDemoData,
  onUpdateAdminAccount,
}: SettingsViewProps) {
  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jnco-hr-backup-${COMPANY_INFO.todayDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="dashboard-grid-equal">
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-wrap">
            <h2>Organization Profile</h2>
            <p>Verified J&amp;co. Software Solutions corporate identity</p>
          </div>
          <a
            href={COMPANY_INFO.website}
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline btn-sm"
          >
            Visit Website <ExternalLink size={14} />
          </a>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              background: 'linear-gradient(135deg, #07090f 0%, #0e2550 100%)',
              borderRadius: '12px',
              padding: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
            }}
          >
            <img
              src="/assets/logo.png"
              alt="J&co. Software Solutions"
              style={{ height: '48px', width: 'auto' }}
            />
            <span
              className="badge badge-outline"
              style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
            >
              {employees.length} Active Staff
            </span>
          </div>

          <div className="form-grid-2" style={{ fontSize: '13.5px' }}>
            <div>
              <span className="meta-label">Company Name</span>
              <strong>{COMPANY_INFO.name}</strong>
            </div>
            <div>
              <span className="meta-label">Primary Domain</span>
              <strong className="mono">www.jnco.tech</strong>
            </div>
            <div>
              <span className="meta-label">Contact Email</span>
              <strong>{COMPANY_INFO.email}</strong>
            </div>
            <div>
              <span className="meta-label">Contact Phone</span>
              <strong className="mono">{COMPANY_INFO.phone}</strong>
            </div>
          </div>

          <div style={{ fontSize: '13.5px' }}>
            <span className="meta-label">Headquarters Address</span>
            <strong>{COMPANY_INFO.address}</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-wrap">
            <h2>HR Policies &amp; Data Controls</h2>
            <p>Cloud database backup &amp; reset tools</p>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div
            style={{
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px' }}>
              <span>Standard Work Hours</span>
              <strong className="mono">08:45 – 17:15 (8.5h)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px' }}>
              <span>Monthly Payroll Cut-off</span>
              <strong className="mono">25th of each month</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px' }}>
              <span>Default Annual Leave</span>
              <strong className="mono">18 – 21 days / year</strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>
            <button type="button" className="btn btn-primary" onClick={handleBackupJson}>
              <Download size={15} /> Export Workspace JSON
            </button>
            <button type="button" className="btn btn-outline" onClick={onResetDemoData}>
              <RotateCcw size={15} /> Reset to Demo Data
            </button>
          </div>
        </div>
      </section>

      <AdminLoginPanel currentUsername={adminUsername} onSave={onUpdateAdminAccount} />
    </div>
  );
}
