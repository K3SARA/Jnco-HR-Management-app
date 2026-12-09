import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Pencil, Phone, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { HRAccessLevel, HRProfile } from '../types';
import { getInitials } from '../utils/formatters';

interface HRRegisterViewProps {
  hrProfiles: HRProfile[];
  activeHrId: string | null;
  onRegisterHr: (
    input: Omit<HRProfile, 'id' | 'hrCode' | 'registeredAt'>,
    options: { setAsActive: boolean; alsoAddEmployee: boolean }
  ) => void;
  onUpdateHr: (profile: HRProfile) => void;
  onDeleteHr: (id: string) => void;
  onSetActiveHr: (id: string) => void;
}

interface HRFormState {
  name: string;
  email: string;
  phone: string;
  role: string;
  location: string;
  shift: string;
  accessLevel: HRAccessLevel;
}

const INITIAL_FORM: HRFormState = {
  name: '',
  email: '',
  phone: '+94 77 ',
  role: 'HR Manager',
  location: 'Matale HQ',
  shift: '08:45 – 17:15',
  accessLevel: 'HR Manager',
};

export function HRRegisterView({
  hrProfiles,
  activeHrId,
  onRegisterHr,
  onUpdateHr,
  onDeleteHr,
  onSetActiveHr,
}: HRRegisterViewProps) {
  const [form, setForm] = useState<HRFormState>(INITIAL_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [setAsActive, setSetAsActive] = useState(true);
  const [alsoAddEmployee, setAlsoAddEmployee] = useState(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.role.trim()) return;

    if (editingId) {
      const existing = hrProfiles.find((h) => h.id === editingId);
      if (existing) {
        onUpdateHr({
          ...existing,
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          role: form.role.trim(),
          location: form.location.trim() || 'Matale HQ',
          shift: form.shift.trim() || '08:45 – 17:15',
          accessLevel: form.accessLevel,
        });
        setSavedNotice(`Updated HR profile for ${form.name.trim()}.`);
      }
      setEditingId(null);
    } else {
      onRegisterHr(
        {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          role: form.role.trim(),
          location: form.location.trim() || 'Matale HQ',
          shift: form.shift.trim() || '08:45 – 17:15',
          accessLevel: form.accessLevel,
        },
        { setAsActive, alsoAddEmployee }
      );
      setSavedNotice(`Registered ${form.name.trim()} to HR management.`);
    }

    setForm(INITIAL_FORM);
  };

  const handleEdit = (profile: HRProfile) => {
    setEditingId(profile.id);
    setForm({
      name: profile.name,
      email: profile.email,
      phone: profile.phone,
      role: profile.role,
      location: profile.location,
      shift: profile.shift,
      accessLevel: profile.accessLevel,
    });
    setSavedNotice(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
  };

  return (
    <div className="dashboard-grid-2">
      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-wrap">
            <h2>{editingId ? 'Edit HR Profile' : 'Register New HR'}</h2>
            <p>Create a new HR administrator or operations account for J&amp;co.</p>
          </div>
          <span className="badge badge-navy">
            <ShieldCheck size={13} /> HR Access
          </span>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {savedNotice && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '9px',
                  background: 'var(--brand-navy-soft)',
                  border: '1px solid var(--brand-navy-border)',
                  color: 'var(--badge-navy-text)',
                  fontSize: '13px',
                  fontWeight: 500,
                }}
              >
                <CheckCircle2 size={16} />
                <span>{savedNotice}</span>
              </div>
            )}

            <div className="form-grid-2">
              <div className="form-field">
                <label>Full Name *</label>
                <input
                  className="input-control"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter HR full name"
                />
              </div>
              <div className="form-field">
                <label>Work Email *</label>
                <input
                  type="email"
                  className="input-control"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="hr@jnco.tech"
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label>Phone Number</label>
                <input
                  className="input-control"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+94 77 000 0000"
                />
              </div>
              <div className="form-field">
                <label>HR Role / Title *</label>
                <input
                  className="input-control"
                  required
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  placeholder="e.g. HR Manager"
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label>Access Level</label>
                <select
                  className="select-control"
                  value={form.accessLevel}
                  onChange={(e) => setForm({ ...form, accessLevel: e.target.value as HRAccessLevel })}
                >
                  <option value="Admin">Admin</option>
                  <option value="HR Manager">HR Manager</option>
                  <option value="HR Executive">HR Executive</option>
                </select>
              </div>
              <div className="form-field">
                <label>Branch / Location</label>
                <input
                  className="input-control"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Matale HQ"
                />
              </div>
            </div>

            <div className="form-field">
              <label>Work Shift</label>
              <input
                className="input-control"
                value={form.shift}
                onChange={(e) => setForm({ ...form, shift: e.target.value })}
                placeholder="08:45 – 17:15"
              />
            </div>

            {!editingId && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--bg-surface-subtle)',
                  border: '1px solid var(--border-color)',
                  fontSize: '13px',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={setAsActive}
                    onChange={(e) => setSetAsActive(e.target.checked)}
                  />
                  <span>Set as active HR session</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={alsoAddEmployee}
                    onChange={(e) => setAlsoAddEmployee(e.target.checked)}
                  />
                  <span>Also add to Employee Directory (Operations &amp; HR)</span>
                </label>
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
              {editingId && (
                <button type="button" className="btn btn-outline" onClick={handleCancelEdit}>
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary">
                <UserPlus size={15} />
                {editingId ? 'Save Changes' : 'Register HR'}
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div className="panel-title-wrap">
            <h3>Registered HR Accounts</h3>
            <p>Manage authorized HR operators and active portal user</p>
          </div>
          <span className="badge badge-dark mono">{hrProfiles.length}</span>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {hrProfiles.length === 0 ? (
            <div
              style={{
                padding: '34px 16px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '13.5px',
                border: '1px dashed var(--border-strong)',
                borderRadius: '10px',
              }}
            >
              No HR accounts registered yet. Fill out the form to register a new HR user.
            </div>
          ) : (
            hrProfiles.map((profile) => {
              const isActive = profile.id === activeHrId;
              return (
                <article
                  key={profile.id}
                  style={{
                    border: isActive ? '1.5px solid var(--brand-navy)' : '1px solid var(--border-color)',
                    borderRadius: '11px',
                    padding: '14px',
                    background: 'var(--bg-surface-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div className="person-cell">
                      <div className="avatar">{getInitials(profile.name)}</div>
                      <div>
                        <div className="person-name">{profile.name}</div>
                        <div className="person-sub">
                          <span className="mono">{profile.hrCode}</span> • {profile.role}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      {isActive ? (
                        <span className="badge badge-dark">Active</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => onSetActiveHr(profile.id)}
                        >
                          Set Active
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Mail size={13} /> {profile.email}
                    </span>
                    {profile.phone && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Phone size={13} /> {profile.phone}
                      </span>
                    )}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <MapPin size={13} /> {profile.location}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '8px',
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <span className="badge badge-navy">{profile.accessLevel}</span>
                      <span className="mono" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        {profile.shift}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleEdit(profile)}
                        aria-label={`Edit ${profile.name}`}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onDeleteHr(profile.id)}
                        aria-label={`Remove ${profile.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
