// Date helpers. Every "today" in the app is Pakistan time (PKT = UTC+5, no daylight saving).

export const PKT_OFFSET_MINUTES = 5 * 60;
const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A Date shifted so its UTC fields read as Pakistan wall-clock time. */
export function pktWallClock(now: Date = new Date()): Date {
  return new Date(now.getTime() + PKT_OFFSET_MINUTES * 60_000);
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Today's date in Pakistan as YYYY-MM-DD. */
export function todayPKT(now: Date = new Date()): string {
  const d = pktWallClock(now);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Month key YYYY-MM for a YYYY-MM-DD date. */
export function monthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === value;
}

function toUtcMs(isoDate: string): number {
  return Date.parse(`${isoDate}T00:00:00Z`);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). 8 Dec → 28 Dec = 20. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

export function addDays(isoDate: string, days: number): string {
  return new Date(toUtcMs(isoDate) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Same day-of-month next month, clamped to the month's last day (31 Jan → 28/29 Feb). */
export function addMonthsClamped(isoDate: string, months: number, dayOfMonth?: number): string {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const targetDay = dayOfMonth ?? d;
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(targetDay, lastDay));
  return first.toISOString().slice(0, 10);
}

/** "8 Dec 2026" */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate || !isIsoDate(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Dec 2026" for a YYYY-MM key. */
export function formatMonth(key: string): string {
  const [y, m] = key.split('-').map(Number) as [number, number];
  return `${MONTHS[m - 1]} ${y}`;
}

/** "3:30 PM" Pakistan time for an instant. */
export function formatTimePKT(now: Date): string {
  const d = pktWallClock(now);
  const h = d.getUTCHours();
  const mins = pad(d.getUTCMinutes());
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mins} ${h < 12 ? 'AM' : 'PM'}`;
}
