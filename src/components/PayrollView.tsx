import { useState } from 'react';
import { CheckCircle2, FileText, Printer, Send, Undo2, X } from 'lucide-react';
import { CurrencyCode, Employee, PayrollRecord } from '../types';
import { formatCurrency, getInitials } from '../utils/formatters';
import { COMPANY_INFO } from '../data/seedData';

interface PayrollViewProps {
  employees: Employee[];
  payroll: PayrollRecord[];
  currency: CurrencyCode;
  onMarkPaid: (id: string) => void;
  onRunAllPending: () => void;
  onReleasePayslip: (id: string, released: boolean) => void;
  onReleaseAllPayslips: () => void;
}

export function PayrollView({
  employees,
  payroll,
  currency,
  onMarkPaid,
  onRunAllPending,
  onReleasePayslip,
  onReleaseAllPayslips,
}: PayrollViewProps) {
  const unreleasedCount = payroll.filter((p) => !p.releasedAt).length;
  const [selectedSlip, setSelectedSlip] = useState<PayrollRecord | null>(null);
  const employeeById = new Map(employees.map((e) => [e.id, e]));

  const totalGross = payroll.reduce((s, p) => s + p.baseSalaryLkr + p.allowancesLkr, 0);
  const totalDeductions = payroll.reduce((s, p) => s + p.deductionsLkr, 0);
  const totalNet = payroll.reduce((s, p) => s + p.netPayLkr, 0);
  const unpaidCount = payroll.filter((p) => p.status !== 'Paid').length;

  const slipEmployee = selectedSlip ? employeeById.get(selectedSlip.employeeId) : null;

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card featured">
          <span className="kpi-label">Net Payroll ({COMPANY_INFO.currentPayrollMonth})</span>
          <div className="kpi-value mono" style={{ fontSize: '23px' }}>
            {formatCurrency(totalNet, currency)}
          </div>
          <span className="kpi-sub">{payroll.length} active payroll profiles</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total Gross Earnings</span>
          <div className="kpi-value mono" style={{ fontSize: '22px' }}>
            {formatCurrency(totalGross, currency)}
          </div>
          <span className="kpi-sub">Base salary + allowances</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Statutory &amp; Deductions</span>
          <div className="kpi-value mono" style={{ fontSize: '22px' }}>
            {formatCurrency(totalDeductions, currency)}
          </div>
          <span className="kpi-sub">Tax, EPF &amp; adjustments</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Pending Disbursement</span>
          <div className="kpi-value">{unpaidCount}</div>
          <span className="kpi-sub">Employees awaiting payout</span>
        </div>
      </div>

      <div className="toolbar">
        <span className="badge badge-navy">Pay Cycle: {COMPANY_INFO.currentPayrollMonth}</span>
        <div className="filter-group">
          {unreleasedCount > 0 && (
            <button type="button" className="btn btn-outline" onClick={onReleaseAllPayslips}>
              <Send size={15} />
              Release All Payslips ({unreleasedCount})
            </button>
          )}
          {unpaidCount > 0 && (
            <button type="button" className="btn btn-primary" onClick={onRunAllPending}>
              <CheckCircle2 size={16} />
              Disburse All Pending ({unpaidCount})
            </button>
          )}
        </div>
      </div>

      <section className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Base Salary</th>
                <th>Allowances</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Status</th>
                <th>Staff Portal</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payroll.map((rec) => {
                const emp = employeeById.get(rec.employeeId);
                return (
                  <tr key={rec.id}>
                    <td>
                      <div className="person-cell">
                        <div className="avatar">{emp ? getInitials(emp.name) : 'JN'}</div>
                        <div>
                          <div className="person-name">{emp?.name ?? 'Team Member'}</div>
                          <div className="person-sub">
                            {emp?.empCode} • {emp?.department}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="mono">{formatCurrency(rec.baseSalaryLkr, currency)}</td>
                    <td className="mono">{formatCurrency(rec.allowancesLkr, currency)}</td>
                    <td className="mono" style={{ color: 'var(--text-muted)' }}>
                      -{formatCurrency(rec.deductionsLkr, currency)}
                    </td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {formatCurrency(rec.netPayLkr, currency)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          rec.status === 'Paid'
                            ? 'badge-dark'
                            : rec.status === 'Processing'
                            ? 'badge-navy'
                            : 'badge-outline'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td>
                      {rec.releasedAt ? (
                        <span className="badge badge-dark" title={`Released ${rec.releasedAt}`}>
                          Released
                        </span>
                      ) : (
                        <span className="badge badge-muted">Not released</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => onReleasePayslip(rec.id, !rec.releasedAt)}
                          title={
                            rec.releasedAt
                              ? 'Hide this payslip from the staff portal'
                              : 'Make this payslip downloadable in the staff portal'
                          }
                        >
                          {rec.releasedAt ? (
                            <>
                              <Undo2 size={13} /> Recall
                            </>
                          ) : (
                            <>
                              <Send size={13} /> Release
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setSelectedSlip(rec)}
                        >
                          <FileText size={13} /> Payslip
                        </button>
                        {rec.status !== 'Paid' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onMarkPaid(rec.id)}
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {selectedSlip && slipEmployee && (
        <div className="modal-backdrop" onClick={() => setSelectedSlip(null)}>
          <div className="modal-box" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Official Employee Pay Slip</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedSlip(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="payslip-paper">
                <div className="payslip-header">
                  <div>
                    <img
                      src="/assets/title.png"
                      alt="J&co. Software Solutions"
                      className="payslip-logo"
                    />
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '6px' }}>
                      {COMPANY_INFO.address}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#475569' }}>
                      {COMPANY_INFO.email} • {COMPANY_INFO.website}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#102a5c' }}>
                      Pay Period
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: 700 }}>{selectedSlip.month}</div>
                    <div className="mono" style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                      Ref: {selectedSlip.id.toUpperCase()}
                    </div>
                  </div>
                </div>

                <div className="form-grid-2" style={{ fontSize: '13px' }}>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>Employee Name</span>
                    <strong>{slipEmployee.name}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>Employee ID</span>
                    <strong className="mono">{slipEmployee.empCode}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>Role &amp; Department</span>
                    <strong>
                      {slipEmployee.role} ({slipEmployee.department})
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', display: 'block', fontSize: '11px' }}>Disbursement Status</span>
                    <strong>
                      {selectedSlip.status}
                      {selectedSlip.paidDate ? ` (${selectedSlip.paidDate})` : ''}
                    </strong>
                  </div>
                </div>

                <table className="data-table" style={{ border: '1px solid #e2e8f0' }}>
                  <thead>
                    <tr>
                      <th style={{ background: '#f8fafc', color: '#334155' }}>Earnings / Deductions</th>
                      <th style={{ background: '#f8fafc', color: '#334155', textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ color: '#090d16' }}>Basic Salary</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#090d16' }}>
                        {formatCurrency(selectedSlip.baseSalaryLkr, currency)}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ color: '#090d16' }}>Allowances &amp; Transport</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#090d16' }}>
                        {formatCurrency(selectedSlip.allowancesLkr, currency)}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ color: '#475569' }}>Statutory &amp; Tax Deductions</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#475569' }}>
                        -{formatCurrency(selectedSlip.deductionsLkr, currency)}
                      </td>
                    </tr>
                    <tr style={{ background: '#0b1b3a', color: '#ffffff' }}>
                      <td style={{ fontWeight: 700, color: '#ffffff' }}>Net Payable</td>
                      <td className="mono" style={{ textAlign: 'right', fontWeight: 700, color: '#ffffff' }}>
                        {formatCurrency(selectedSlip.netPayLkr, currency)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" onClick={() => setSelectedSlip(null)}>
                Close
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} /> Print Payslip
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
