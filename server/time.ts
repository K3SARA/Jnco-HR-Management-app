/**
 * Company-local date/time. Railway servers run in UTC, so "today" and the
 * 09:00 late cutoff must be computed in the company's timezone.
 */
export const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Colombo';

function parts(d: Date) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(d)) map[p.type] = p.value;
  return map;
}

/** YYYY-MM-DD in the company timezone. */
export function localDate(d: Date = new Date()): string {
  const p = parts(d);
  return `${p.year}-${p.month}-${p.day}`;
}

/** HH:MM (24h) in the company timezone. */
export function localTime(d: Date = new Date()): string {
  const p = parts(d);
  return `${p.hour}:${p.minute}`;
}

/** Check-ins after this local time are marked Late. */
export const LATE_AFTER = process.env.LATE_AFTER || '09:00';
