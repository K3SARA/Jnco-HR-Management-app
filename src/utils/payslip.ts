import { CurrencyCode, Employee, PayrollRecord } from '../types';
import { COMPANY_INFO } from '../data/seedData';
import { escapeHtml, formatCurrency } from './formatters';

function buildPayslipHtml(rec: PayrollRecord, emp: Employee, currency: CurrencyCode): string {
  const e = escapeHtml;
  const money = (n: number) => e(formatCurrency(n, currency));
  const logoUrl = `${window.location.origin}/assets/title.png`;
  const title = `Payslip ${emp.empCode} ${rec.month}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${e(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: 'DM Sans', Arial, sans-serif; color: #090d16; margin: 0; padding: 32px; background: #fff; }
  .paper { max-width: 720px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; }
  .head { display: flex; justify-content: space-between; gap: 20px; border-bottom: 2px solid #0b1b3a; padding-bottom: 18px; margin-bottom: 18px; }
  .logo { height: 44px; }
  .muted { color: #475569; font-size: 11.5px; }
  .label { color: #64748b; display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; margin-bottom: 2px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; font-size: 13px; margin-bottom: 20px; }
  .mono { font-family: 'JetBrains Mono', Consolas, monospace; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 11px 12px; border-bottom: 1px solid #e2e8f0; text-align: left; }
  th { background: #f8fafc; color: #334155; font-size: 11.5px; text-transform: uppercase; letter-spacing: .05em; }
  .r { text-align: right; }
  .net td { background: #0b1b3a; color: #fff; font-weight: 700; }
  .foot { margin-top: 22px; font-size: 11px; color: #64748b; text-align: center; }
  @media print { body { padding: 0; } .paper { border: none; } }
</style>
</head>
<body>
  <div class="paper">
    <div class="head">
      <div>
        <img class="logo" src="${e(logoUrl)}" alt="${e(COMPANY_INFO.name)}" />
        <div class="muted" style="margin-top:6px">${e(COMPANY_INFO.address)}</div>
        <div class="muted">${e(COMPANY_INFO.email)} &bull; ${e(COMPANY_INFO.website)}</div>
      </div>
      <div style="text-align:right">
        <span class="label" style="color:#102a5c;font-weight:700">Pay Period</span>
        <div style="font-size:17px;font-weight:700">${e(rec.month)}</div>
        <div class="mono muted" style="margin-top:4px">Ref: ${e(rec.id.toUpperCase())}</div>
      </div>
    </div>

    <div class="grid">
      <div><span class="label">Employee Name</span><strong>${e(emp.name)}</strong></div>
      <div><span class="label">Employee ID</span><strong class="mono">${e(emp.empCode)}</strong></div>
      <div><span class="label">Role &amp; Department</span><strong>${e(emp.role)} (${e(emp.department)})</strong></div>
      <div><span class="label">Disbursement Status</span><strong>${e(rec.status)}${rec.paidDate ? ` (${e(rec.paidDate)})` : ''}</strong></div>
    </div>

    <table>
      <thead><tr><th>Earnings / Deductions</th><th class="r">Amount</th></tr></thead>
      <tbody>
        <tr><td>Basic Salary</td><td class="r mono">${money(rec.baseSalaryLkr)}</td></tr>
        <tr><td>Allowances &amp; Transport</td><td class="r mono">${money(rec.allowancesLkr)}</td></tr>
        <tr><td style="color:#475569">Statutory &amp; Tax Deductions</td><td class="r mono" style="color:#475569">-${money(rec.deductionsLkr)}</td></tr>
        <tr class="net"><td>Net Payable</td><td class="r mono">${money(rec.netPayLkr)}</td></tr>
      </tbody>
    </table>

    <div class="foot">This is a system-generated payslip from ${e(COMPANY_INFO.name)}${rec.releasedAt ? ` &bull; Released ${e(rec.releasedAt)}` : ''}.</div>
  </div>
  <script>
    window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 250); });
  </script>
</body>
</html>`;
}

/**
 * Opens a print-ready payslip in a new window and triggers the print dialog,
 * where the staff member picks "Save as PDF" to download it.
 * Falls back to downloading the payslip as an .html file if pop-ups are blocked.
 */
export function downloadPayslip(rec: PayrollRecord, emp: Employee, currency: CurrencyCode): void {
  const html = buildPayslipHtml(rec, emp, currency);
  const win = window.open('', '_blank');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    return;
  }
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `payslip-${emp.empCode}-${rec.month.replace(/\s+/g, '-')}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
