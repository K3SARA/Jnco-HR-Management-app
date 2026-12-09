import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { Employee, LeaveRequest, LeaveType } from '../../types';
import { calculateDaysBetween, toIsoDate, todayIso } from '../../utils/formatters';

interface StaffLeaveCalendarProps {
  employee: Employee;
  leaveRequests: LeaveRequest[];
  onCreateLeave: (req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => void;
  onWithdrawLeave: (id: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LEAVE_TYPES: LeaveType[] = ['Annual', 'Casual', 'Sick', 'Remote Work'];

/** 6-week grid of ISO dates starting on the Monday on/before the 1st of the month. */
function buildMonthGrid(year: number, month: number): string[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, i) =>
    toIsoDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  );
}

export function StaffLeaveCalendar({
  employee,
  leaveRequests,
  onCreateLeave,
  onWithdrawLeave,
}: StaffLeaveCalendarProps) {
  const today = todayIso();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  // Range selection on the calendar: first click = start, second click = end.
  const [selStart, setSelStart] = useState<string | null>(null);
  const [hoverDate, setHoverDate] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<LeaveType>('Annual');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState('');

  const grid = buildMonthGrid(cursor.year, cursor.month);
  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const leaveLeft = Math.max(0, employee.annualLeaveTotal - employee.annualLeaveUsed);
  const pendingAnnualDays = leaveRequests
    .filter((l) => l.status === 'Pending' && l.type === 'Annual')
    .reduce((s, l) => s + l.days, 0);
  const computedDays = calculateDaysBetween(startDate, endDate);
  const exceedsBalance = leaveType === 'Annual' && computedDays > leaveLeft - pendingAnnualDays;

  const overlapsExisting = leaveRequests.some(
    (l) => l.status !== 'Rejected' && l.startDate <= endDate && l.endDate >= startDate
  );

  const shiftMonth = (delta: number) => {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const openModal = (start: string, end: string) => {
    setStartDate(start);
    setEndDate(end);
    setReason('');
    setModalOpen(true);
  };

  const handleDayClick = (date: string) => {
    if (!selStart) {
      setSelStart(date);
      return;
    }
    const [a, b] = date < selStart ? [date, selStart] : [selStart, date];
    setSelStart(null);
    setHoverDate(null);
    openModal(a, b);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelStart(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || endDate < startDate) return;
    onCreateLeave({
      employeeId: employee.id,
      type: leaveType,
      startDate,
      endDate,
      days: computedDays,
      reason: reason.trim(),
    });
    closeModal();
  };

  // Preview range while picking the end date.
  const previewEnd = selStart ? hoverDate ?? selStart : null;
  const [rangeA, rangeB] =
    selStart && previewEnd ? (previewEnd < selStart ? [previewEnd, selStart] : [selStart, previewEnd]) : [null, null];

  const requestsOn = (date: string) =>
    leaveRequests.filter((l) => l.startDate <= date && l.endDate >= date);

  const sortedRequests = [...leaveRequests].sort((a, b) => b.startDate.localeCompare(a.startDate));

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card featured">
          <span className="kpi-label">Annual Leave Left</span>
          <div className="kpi-value">{leaveLeft}d</div>
          <span className="kpi-sub">
            of {employee.annualLeaveTotal} days • {employee.annualLeaveUsed} used
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Pending Requests</span>
          <div className="kpi-value">{leaveRequests.filter((l) => l.status === 'Pending').length}</div>
          <span className="kpi-sub">Awaiting HR approval</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Approved</span>
          <div className="kpi-value">{leaveRequests.filter((l) => l.status === 'Approved').length}</div>
          <span className="kpi-sub">
            {leaveRequests.filter((l) => l.status === 'Approved').reduce((s, l) => s + l.days, 0)} days total
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Rejected</span>
          <div className="kpi-value">{leaveRequests.filter((l) => l.status === 'Rejected').length}</div>
          <span className="kpi-sub">This year</span>
        </div>
      </div>

      <div className="leave-layout">
        <section className="panel">
          <div className="panel-header cal-header">
            <div className="cal-nav">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <ChevronLeft size={16} />
              </button>
              <h2 className="cal-month">{monthLabel}</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => shiftMonth(1)} aria-label="Next month">
                <ChevronRight size={16} />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const d = new Date();
                  setCursor({ year: d.getFullYear(), month: d.getMonth() });
                }}
              >
                Today
              </button>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openModal(today, today)}>
              <Plus size={15} /> Request Leave
            </button>
          </div>

          <div className="cal-hint">
            {selStart ? (
              <>
                Start: <strong className="mono">{selStart}</strong> — now click the last day of your leave.{' '}
                <button type="button" className="link-btn" onClick={() => setSelStart(null)}>
                  Cancel
                </button>
              </>
            ) : (
              'Click a start day, then an end day, to request leave. Click the same day twice for a single day.'
            )}
          </div>

          <div className="cal-grid" onMouseLeave={() => setHoverDate(null)}>
            {WEEKDAYS.map((w) => (
              <div key={w} className="cal-weekday">
                {w}
              </div>
            ))}
            {grid.map((date) => {
              const d = new Date(`${date}T00:00:00`);
              const inMonth = d.getMonth() === cursor.month;
              const weekend = d.getDay() === 0 || d.getDay() === 6;
              const inRange = rangeA && rangeB && date >= rangeA && date <= rangeB;
              const dayRequests = requestsOn(date);
              const classes = [
                'cal-day',
                inMonth ? '' : 'outside',
                weekend ? 'weekend' : '',
                date === today ? 'today' : '',
                inRange ? 'selecting' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={date}
                  type="button"
                  className={classes}
                  onClick={() => handleDayClick(date)}
                  onMouseEnter={() => selStart && setHoverDate(date)}
                  aria-label={`${date}${dayRequests.length ? `, ${dayRequests.map((r) => `${r.type} ${r.status}`).join(', ')}` : ''}`}
                >
                  <span className="cal-date">{d.getDate()}</span>
                  <span className="cal-events">
                    {dayRequests.map((r) => (
                      <span key={r.id} className={`cal-chip ${r.status.toLowerCase()}`} title={`${r.type} • ${r.status}\n${r.reason}`}>
                        {r.type === 'Remote Work' ? 'Remote' : r.type}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="cal-legend">
            <span><span className="cal-chip approved">Approved</span></span>
            <span><span className="cal-chip pending">Pending</span></span>
            <span><span className="cal-chip rejected">Rejected</span></span>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div className="panel-title-wrap">
              <h2>My Requests</h2>
              <p>HR decisions appear here instantly</p>
            </div>
          </div>
          <div className="panel-body leave-list">
            {sortedRequests.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '13px' }}>No leave requests yet.</p>
            ) : (
              sortedRequests.map((r) => (
                <div key={r.id} className="leave-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                    <span className="badge badge-navy">{r.type}</span>
                    <span
                      className={`badge ${
                        r.status === 'Approved' ? 'badge-dark' : r.status === 'Pending' ? 'badge-navy' : 'badge-outline'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: '12.5px' }}>
                    {r.startDate} → {r.endDate} • {r.days}d
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{r.reason}</div>
                  {r.status === 'Pending' && (
                    <button
                      type="button"
                      className="link-btn"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => onWithdrawLeave(r.id)}
                    >
                      Withdraw request
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Request Leave</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={closeModal} aria-label="Close modal">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-field">
                  <label>Leave Type</label>
                  <select
                    className="select-control"
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  >
                    {LEAVE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Start Date</label>
                    <input
                      type="date"
                      className="input-control"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (e.target.value > endDate) setEndDate(e.target.value);
                      }}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label>End Date</label>
                    <input
                      type="date"
                      className="input-control"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="badge badge-navy" style={{ width: 'fit-content' }}>
                  Duration: {computedDays} day{computedDays > 1 ? 's' : ''}
                </div>
                {exceedsBalance && (
                  <div className="form-warning">
                    This is more than your remaining annual leave ({Math.max(0, leaveLeft - pendingAnnualDays)} days after
                    pending requests). HR may reject it.
                  </div>
                )}
                {overlapsExisting && (
                  <div className="form-warning">These dates overlap a leave request you already have.</div>
                )}

                <div className="form-field">
                  <label>Reason / Handover Notes *</label>
                  <textarea
                    className="textarea-control"
                    rows={3}
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Brief reason and who covers your work..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit to HR
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
