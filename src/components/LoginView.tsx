import { useState } from 'react';
import { Eye, EyeOff, LogIn, ShieldCheck, UserRound } from 'lucide-react';
import { LoginMode } from '../types';
import { SantaWalker } from './SantaWalker';

interface LoginViewProps {
  /** Resolves to an error message, or null on success. */
  onLogin: (mode: LoginMode, username: string, password: string) => Promise<string | null>;
  /** Why the user is here, e.g. signed out after inactivity. */
  notice?: string | null;
}

export function LoginView({ onLogin, notice }: LoginViewProps) {
  const [mode, setMode] = useState<LoginMode>('staff');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (next: LoginMode) => {
    setMode(next);
    setError('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = username.trim().toLowerCase();
    if (!user || !password) {
      setError('Enter your username and password.');
      return;
    }
    setSubmitting(true);
    const message = await onLogin(mode, user, password);
    setSubmitting(false);
    if (message) setError(message);
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-brand">
          <SantaWalker />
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

          {notice && (
            <div className="form-warning" role="status">
              {notice}
            </div>
          )}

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

            <button type="submit" className="btn btn-primary login-submit" disabled={submitting}>
              <LogIn size={16} /> {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          {mode === 'staff' && (
            <p className="login-hint">Your login is created by HR when your staff profile is set up.</p>
          )}
        </div>
      </div>
    </div>
  );
}
