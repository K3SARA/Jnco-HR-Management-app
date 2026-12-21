import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Employee, LeaveRequest, LeaveType } from '../types';
import { calculateDaysBetween, getInitials } from '../utils/formatters';

interface LeaveViewProps {
  employees: Employee[];
  leaveRequests: LeaveRequest[];
  onDecideLeave: (id: string, status: 'Approved' | 'Rejected') => void;
  onCreateLeave: (req: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => void;
}

export function LeaveView({
  employees,
  leaveRequests,
  onDecideLeave,
  onCreateLeave,
}: LeaveViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState<string>(employees[0]?.id ?? '');
  const [leaveType, setLeaveType] = useState<LeaveType>('Annual');
  const [startDate, setStartDate] = useState('2026-12-16');
  const [endDate, setEndDate] = useState('2026-12-17');
  const [reason, setReason] = useState('');
  const [dateError, setDateError] = useState('');

  const employeeById = new Map(employees.map((e) => [e.id, e]));
  const filtered = leaveRequests.filter((l) => statusFilter === 'ALL' || l.status === statusFilter);

  const pendingCount = leaveRequests.filter((l) => l.status === 'Pending').length;
  const approvedCount = leaveRequests.filter((l) => l.status === 'Approved').length;
  const totalDaysApproved = leaveRequests
    .filter((l) => l.status === 'Approved')
    .reduce((sum, l) => sum + l.days, 0);

  const computedDays = calculateDaysBetween(startDate, endDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !reason.trim()) return;
    if (!computedDays) {
      setDateError('Enter valid dates with the end date on or after the start date.');
      return;
    }
    onCreateLeave({
      employeeId,
      type: leaveType,
      startDate,
      endDate,
      days: computedDays,
      reason: reason.trim(),
    });
    setReason('');
    setDateError('');
    setModalOpen(false);
  };

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card featured">
          <span className="kpi-label">Pending Review</span>
          <div className="kpi-value">{pendingCount}</div>
          <span className="kpi-sub">Requests awaiting HR action</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Approved Requests</span>
          <div className="kpi-value">{approvedCount}</div>
          <span className="kpi-sub">Current quarter</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Approved Leave Days</span>
          <div className="kpi-value">{totalDaysApproved}d</div>
          <span className="kpi-sub">Across all leave types</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Team Availability</span>
          <div className="kpi-value">
            {employees.length
              ? Math.round(
                  (employees.filter((e) => e.status !== 'On Leave').length / employees.length) * 100
                )
              : 100}
            %
          </div>
          <span className="kpi-sub">Active workforce capacity</span>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-group">
          <select
            className="select-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter leave requests by status"
          >
            <option value="ALL">All Requests ({leaveRequests.length})</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={16} />
          New Leave Request
        </button>
      </div>

      <section className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Duration</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Decision</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((req) => {
                const emp = employeeById.get(req.employeeId);
                return (
                  <tr key={req.id}>
                    <td>
                      <div className="person-cell">
                        <div className="avatar">{emp ? getInitials(emp.name) : 'JN'}</div>
                        <div>
                          <div className="person-name">{emp?.name ?? 'Team Member'}</div>
                          <div className="person-sub">{emp?.department}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-navy">{req.type}</span>
                    </td>
                    <td>
                      <div className="mono" style={{ fontSize: '12.5px' }}>
                        {req.startDate} → {req.endDate}
                      </div>
                      <div className="person-sub">
                        {req.days} day{req.days > 1 ? 's' : ''}
                      </div>
                    </td>
                    <td style={{ maxWidth: '280px', color: 'var(--text-secondary)' }}>{req.reason}</td>
                    <td>
                      <span
                        className={`badge ${
                          req.status === 'Approved'
                            ? 'badge-dark'
                            : req.status === 'Pending'
                            ? 'badge-navy'
                            : 'badge-outline'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td>
                      {req.status === 'Pending' ? (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onDecideLeave(req.id, 'Approved')}
                          >
                            <Check size={14} /> Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => onDecideLeave(req.id, 'Rejected')}
                          >
                            <X size={14} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Reviewed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Submit Leave / Remote Request</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Employee</label>
                    <select
                      className="select-control"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                    >
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.empCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Leave Type</label>
                    <select
                      className="select-control"
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                    >
                      <option value="Annual">Annual</option>
                      <option value="Casual">Casual</option>
                      <option value="Sick">Sick</option>
                      <option value="Remote Work">Remote Work</option>
                    </select>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-field">
                    <label>Start Date</label>
                    <input
                      type="date"
                      className="input-control"
                      value={startDate}
                      onChange={(e) => { setStartDate(e.target.value); setDateError(''); }}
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
                      onChange={(e) => { setEndDate(e.target.value); setDateError(''); }}
                      required
                    />
                  </div>
                </div>

                {(!computedDays && startDate && endDate || dateError) && (
                  <div role="alert">{dateError || 'End date must be on or after the start date.'}</div>
                )}
                <div className="badge badge-navy" style={{ width: 'fit-content' }}>
                  Calculated Duration: {computedDays} day{computedDays > 1 ? 's' : ''}
                </div>

                <div className="form-field">
                  <label>Reason / Handover Notes *</label>
                  <textarea
                    className="textarea-control"
                    rows={3}
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide brief reason and coverage details..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
