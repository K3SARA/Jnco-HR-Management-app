import { useState } from 'react';
import { Eye, EyeOff, LogIn, ShieldCheck, UserRound } from 'lucide-react';
import { AdminAccount, AuthSession, Employee } from '../types';
import { DEFAULT_ADMIN_ACCOUNT } from '../data/seedData';

interface LoginViewProps {
  employees: Employee[];
  adminAccount: AdminAccount;
  onLogin: (session: AuthSession) => void;
}

type LoginMode = 'staff' | 'admin';

export function LoginView({ employees, adminAccount, onLogin }: LoginViewProps) {
  const [mode, setMode] = useState<LoginMode>('staff');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const usingDefaultAdmin =
    adminAccount.username === DEFAULT_ADMIN_ACCOUNT.username &&
    adminAccount.password === DEFAULT_ADMIN_ACCOUNT.password;

  const switchMode = (next: LoginMode) => {
    setMode(next);
    setError('');
    setPassword('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const user = username.trim().toLowerCase();
    if (!user || !password) {
      setError('Enter your username and password.');
      return;
    }

    if (mode === 'admin') {
      if (user === adminAccount.username.toLowerCase() && password === adminAccount.password) {
        onLogin({ role: 'admin' });
        return;
      }
      setError('Invalid HR admin username or password.');
      return;
    }

    const staff = employees.find(
      (emp) => emp.username && emp.password && emp.username.toLowerCase() === user
    );
    if (!staff || staff.password !== password) {
      setError('Invalid username or password. Contact HR if you need portal access.');
      return;
    }
    onLogin({ role: 'staff', employeeId: staff.id });
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <img src="/assets/logo.png" alt="J&co. Software Solutions" className="login-logo" />
          <span className="sidebar-portal-tag">
            <span className="sidebar-portal-dot" />
            HR &amp; Management
          </span>
        </div>

        <div className="login-body">
          <div>
            <h1 className="login-title">Sign in</h1>
            <p className="login-sub">
              {mode === 'staff'
                ? 'Staff portal — attendance, tasks, leave and payslips'
                : 'HR administration portal'}
            </p>
          </div>

          <div className="segmented" role="tablist" aria-label="Login type">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'staff'}
              className={mode === 'staff' ? 'active' : ''}
              onClick={() => switchMode('staff')}
            >
              <UserRound size={15} /> Staff
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'admin'}
              className={mode === 'admin' ? 'active' : ''}
              onClick={() => switchMode('admin')}
            >
              <ShieldCheck size={15} /> HR Admin
            </button>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-field">
              <label htmlFor="login-username">Username</label>
              <input
                id="login-username"
                className="input-control"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                autoFocus
              />
            </div>
            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <div className="password-wrap">
                <input
                  id="login-password"
                  className="input-control"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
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

            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary login-submit">
              <LogIn size={16} /> Sign in
            </button>
          </form>

          {mode === 'admin' && usingDefaultAdmin && (
            <p className="login-hint">
              Default HR login: <span className="mono">admin</span> / <span className="mono">admin123</span>.
              Change it under Company &amp; Settings.
            </p>
          )}
          {mode === 'staff' && (
            <p className="login-hint">Your login is created by HR when your staff profile is set up.</p>
          )}
        </div>
      </div>
    </div>
  );
}
