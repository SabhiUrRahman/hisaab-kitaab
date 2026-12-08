// PSX regular-market clock in Pakistan time. This tells whether the market is open by the published
// timetable only; it does not know exchange holidays and does not carry any price data.

import { pktWallClock } from './dates';

export interface Session {
  /** Minutes after midnight, PKT. */
  start: number;
  end: number;
}

const MON_THU: Session[] = [{ start: 9 * 60 + 32, end: 15 * 60 + 30 }];

/** Regular market trading hours by weekday (0 = Sunday). Source and date: see PSX_HOURS_SOURCE. */
export const PSX_HOURS: Record<number, Session[]> = {
  0: [],
  1: MON_THU,
  2: MON_THU,
  3: MON_THU,
  4: MON_THU,
  5: [
    { start: 9 * 60 + 17, end: 12 * 60 },
    { start: 14 * 60 + 32, end: 16 * 60 + 30 },
  ],
  6: [],
};

/** Pre-open order sessions (orders accepted, no trading yet). */
export const PSX_PRE_OPEN: Record<number, Session[]> = {
  1: [{ start: 9 * 60 + 15, end: 9 * 60 + 30 }],
  2: [{ start: 9 * 60 + 15, end: 9 * 60 + 30 }],
  3: [{ start: 9 * 60 + 15, end: 9 * 60 + 30 }],
  4: [{ start: 9 * 60 + 15, end: 9 * 60 + 30 }],
  5: [
    { start: 9 * 60, end: 9 * 60 + 15 },
    { start: 14 * 60 + 15, end: 14 * 60 + 30 },
  ],
};

export const PSX_HOURS_SOURCE = {
  label: 'PSX — trading hours',
  url: 'https://www.psx.com.pk/psx/exchange/general/trading-hours',
  checked: '2026-12-08',
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function hhmm(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m < 10 ? `0${m}` : m} ${h < 12 ? 'AM' : 'PM'}`;
}

export function sessionsText(day: number): string {
  const s = PSX_HOURS[day] ?? [];
  if (s.length === 0) return 'Band';
  return s.map((x) => `${hhmm(x.start)}–${hhmm(x.end)}`).join(', ');
}

export interface MarketClock {
  open: boolean;
  /** e.g. "Khula hai — 3:30 PM par band hoga" */
  status: string;
  todayHours: string;
  weekday: string;
}

export function marketClock(now: Date = new Date()): MarketClock {
  const d = pktWallClock(now);
  const day = d.getUTCDay();
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  const sessions = PSX_HOURS[day] ?? [];
  const current = sessions.find((s) => mins >= s.start && mins < s.end);
  if (current) {
    return { open: true, status: `Khula hai — ${hhmm(current.end)} par band hoga`, todayHours: sessionsText(day), weekday: DAYS[day] ?? '' };
  }
  const later = sessions.find((s) => mins < s.start);
  const pre = (PSX_PRE_OPEN[day] ?? []).find((s) => mins >= s.start && mins < s.end);
  if (pre && later) {
    return { open: false, status: `Pre-open (sirf orders) — trading ${hhmm(later.start)} par`, todayHours: sessionsText(day), weekday: DAYS[day] ?? '' };
  }
  if (later) {
    return { open: false, status: `Band — aaj ${hhmm(later.start)} par khulega`, todayHours: sessionsText(day), weekday: DAYS[day] ?? '' };
  }
  for (let i = 1; i <= 7; i++) {
    const nd = (day + i) % 7;
    const first = (PSX_HOURS[nd] ?? [])[0];
    if (first) {
      return {
        open: false,
        status: `Band — agla session ${i === 1 ? 'kal' : DAYS[nd]} ${hhmm(first.start)}`,
        todayHours: sessionsText(day),
        weekday: DAYS[day] ?? '',
      };
    }
  }
  return { open: false, status: 'Band', todayHours: sessionsText(day), weekday: DAYS[day] ?? '' };
}
