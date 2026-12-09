import { useEffect, useState } from 'react';
import { Download, Play, Square } from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, Employee, HRProfile } from '../types';
import { downloadCsv, formatDuration, getInitials } from '../utils/formatters';
import { COMPANY_INFO } from '../data/seedData';

interface AttendanceViewProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  activeHr: HRProfile | null;
  clockedInSince: string | null;
  todayLoggedSeconds: number;
  onClockToggle: () => void;
  onUpdateAttendanceStatus: (recordId: string, status: AttendanceStatus) => void;
}

export function AttendanceView({
  employees,
  attendance,
  activeHr,
  clockedInSince,
  todayLoggedSeconds,
  onClockToggle,
  onUpdateAttendanceStatus,
}: AttendanceViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(todayLoggedSeconds);

  useEffect(() => {
    const computeElapsed = () => {
      if (!clockedInSince) return todayLoggedSeconds;
      const diffSec = Math.max(0, Math.floor((Date.now() - new Date(clockedInSince).getTime()) / 1000));
      return todayLoggedSeconds + diffSec;
    };
    setElapsedSeconds(computeElapsed());
    if (!clockedInSince) return;
    const timer = window.setInterval(() => setElapsedSeconds(computeElapsed()), 1000);
    return () => window.clearInterval(timer);
  }, [clockedInSince, todayLoggedSeconds]);

  const employeeById = new Map(employees.map((e) => [e.id, e]));
  const filtered = attendance.filter((rec) => statusFilter === 'ALL' || rec.status === statusFilter);

  const presentCount = attendance.filter((a) => a.status === 'Present').length;
  const remoteCount = attendance.filter((a) => a.status === 'Remote').length;
  const lateCount = attendance.filter((a) => a.status === 'Late').length;
  const awayCount = attendance.filter((a) => a.status === 'On Leave' || a.status === 'Absent').length;

  const handleExport = () => {
    const headers = ['Employee Code', 'Name', 'Department', 'Date', 'Check In', 'Check Out', 'Hours', 'Status'];
    const rows = filtered.map((rec) => {
      const emp = employeeById.get(rec.employeeId);
      return [
        emp?.empCode ?? '',
        emp?.name ?? '',
        emp?.department ?? '',
        rec.date,
        rec.checkIn,
        rec.checkOut,
        rec.workHours,
        rec.status,
      ];
    });
    downloadCsv(`jnco-attendance-${COMPANY_INFO.todayDate}.csv`, headers, rows);
  };

  return (
    <>
      <div className="shift-banner">
        <div>
          <span
            className="badge badge-outline"
            style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
          >
            Live Shift Tracker • {COMPANY_INFO.todayDate}
          </span>
          <h2 style={{ margin: '10px 0 4px', fontSize: '20px' }}>
            {clockedInSince
              ? activeHr
                ? `Shift Active — ${activeHr.name}`
                : 'Shift Active'
              : activeHr
              ? `Ready to Start Shift — ${activeHr.name}`
              : 'Daily Shift Tracker'}
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#b8cae8' }}>
            Matale HQ • Operations &amp; HR Management Portal
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
          <div>
            <span
              style={{
                display: 'block',
                fontSize: '11px',
                color: '#a8bce0',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              Logged Today
            </span>
            <span className="shift-timer mono">{formatDuration(elapsedSeconds)}</span>
          </div>

          <button
            type="button"
            className="btn"
            style={{
              background: '#ffffff',
              color: '#07090f',
              padding: '0 18px',
              height: '42px',
            }}
            onClick={onClockToggle}
          >
            {clockedInSince ? (
              <>
                <Square size={15} fill="currentColor" /> Clock Out
              </>
            ) : (
              <>
                <Play size={15} fill="currentColor" /> Clock In
              </>
            )}
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">On-Site Present</span>
          <div className="kpi-value">{presentCount}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Working Remote</span>
          <div className="kpi-value">{remoteCount}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Late Check-Ins</span>
          <div className="kpi-value">{lateCount}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">On Leave / Absent</span>
          <div className="kpi-value">{awayCount}</div>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-group">
          <select
            className="select-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter attendance by status"
          >
            <option value="ALL">All Attendance ({attendance.length})</option>
            <option value="Present">Present</option>
            <option value="Remote">Remote</option>
            <option value="Late">Late</option>
            <option value="On Leave">On Leave</option>
            <option value="Absent">Absent</option>
          </select>
        </div>

        <button type="button" className="btn btn-outline" onClick={handleExport}>
          <Download size={15} />
          Export CSV
        </button>
      </div>

      <section className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Hours</th>
                <th>Notes</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((rec) => {
                const emp = employeeById.get(rec.employeeId);
                return (
                  <tr key={rec.id}>
                    <td>
                      <div className="person-cell">
                        <div className="avatar">{emp ? getInitials(emp.name) : 'JN'}</div>
                        <div>
                          <div className="person-name">{emp?.name ?? 'Team Member'}</div>
                          <div className="person-sub">{emp?.department}</div>
                        </div>
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: '12.5px' }}>{rec.date}</td>
                    <td className="mono">{rec.checkIn}</td>
                    <td className="mono">{rec.checkOut}</td>
                    <td className="mono">{rec.workHours}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '12.5px' }}>{rec.notes ?? '—'}</td>
                    <td>
                      <select
                        className="select-control"
                        style={{ height: '32px', fontSize: '12.5px' }}
                        value={rec.status}
                        onChange={(e) =>
                          onUpdateAttendanceStatus(rec.id, e.target.value as AttendanceStatus)
                        }
                        aria-label={`Update attendance status for ${emp?.name ?? 'employee'}`}
                      >
                        <option value="Present">Present</option>
                        <option value="Remote">Remote</option>
                        <option value="Late">Late</option>
                        <option value="On Leave">On Leave</option>
                        <option value="Absent">Absent</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
