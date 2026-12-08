import { describe, expect, it } from 'vitest';
import { computeBudget, emptyPlan, type Goal } from '../budget';
import { daysBetween, todayPKT } from '../dates';
import { investDecision } from '../decision';
import { parseAmount, rs, signedRs } from '../money';
import { oneYearEstimate, OPTIONS, realReturn } from '../options';
import { dailyPnl, portfolio, positionFor, type Quote, type Trade } from '../portfolio';
import { marketClock } from '../psx';
import { nextMonthPlan, sanitizePlan } from '../sanitize';
import { monthlyEstimate, suggestIdeas } from '../sideIncome';

const TODAY = '2026-12-08';
const schedule = { pattern: 'monthly' as const, payday: 28 };
const ctx = { hasAnyEntry: true, emergencySaved: 0, monthlyEssentials: 0 };

describe('money formatting and parsing', () => {
  it('formats rupees with grouping and a real minus sign', () => {
    expect(rs(50_000)).toBe('Rs 50,000');
    expect(rs(-250)).toBe('−Rs 250');
    expect(signedRs(250)).toBe('+Rs 250');
    expect(signedRs(0)).toBe('Rs 0');
    expect(rs(104.5, { decimals: true })).toBe('Rs 104.50');
  });
  it('parses what people type', () => {
    expect(parseAmount('50,000')).toBe(50_000);
    expect(parseAmount('Rs 8000')).toBe(8_000);
    expect(parseAmount('8k')).toBe(8_000);
    expect(parseAmount('1.5 lakh')).toBe(150_000);
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('Pakistan time', () => {
  it('uses UTC+5 for today', () => {
    expect(todayPKT(new Date('2026-12-07T19:30:00Z'))).toBe('2026-12-08');
    expect(todayPKT(new Date('2026-12-07T18:59:00Z'))).toBe('2026-12-07');
    expect(daysBetween('2026-12-08', '2026-12-28')).toBe(20);
  });
  it('knows PSX regular hours in PKT', () => {
    // Tue 8 Dec 2026 10:00 PKT = 05:00 UTC
    expect(marketClock(new Date('2026-12-08T05:00:00Z')).open).toBe(true);
    // 4:00 PM PKT Tuesday — closed
    expect(marketClock(new Date('2026-12-08T11:00:00Z')).open).toBe(false);
    // Friday 1:00 PM PKT — lunch break
    expect(marketClock(new Date('2026-12-11T08:00:00Z')).open).toBe(false);
    // Friday 3:00 PM PKT — second session
    expect(marketClock(new Date('2026-12-11T10:00:00Z')).open).toBe(true);
    // Sunday
    expect(marketClock(new Date('2026-12-13T06:00:00Z')).open).toBe(false);
  });
});

describe('budget edge cases', () => {
  it('expected payments are shown but not counted until received', () => {
    const plan = {
      ...emptyPlan(),
      cashNow: 5_000,
      nextIncomeDate: '2026-12-28',
      incomes: [{ id: 'x', label: 'Client', amount: 15_000, status: 'expected' as const, expectedDate: '2026-12-20' }],
    };
    const b = computeBudget(plan, [], schedule, TODAY);
    expect(b.afterExpenses).toBe(5_000);
    expect(b.expectedIncome).toBe(15_000);
    const received = computeBudget({ ...plan, incomes: [{ ...plan.incomes[0]!, status: 'received' }] }, [], schedule, TODAY);
    expect(received.afterExpenses).toBe(20_000);
  });

  it('bills larger than cash show a shortfall and stop investing', () => {
    const plan = {
      ...emptyPlan(),
      cashNow: 3_000,
      nextIncomeDate: '2026-12-28',
      obligations: [{ id: 'b', label: 'Bijli', category: 'Bijli / gas', amount: 5_000, kind: 'expense' as const }],
    };
    const b = computeBudget(plan, [], schedule, TODAY);
    expect(b.billsShortfall).toBe(2_000);
    expect(b.spending).toBe(0);
    expect(investDecision(b, ctx).verdict).toBe('bills_short');
  });

  it('uncertain next income asks how long the money must last', () => {
    const b = computeBudget({ ...emptyPlan(), cashNow: 6_000, nextIncomeUncertain: true }, [], schedule, TODAY);
    expect(b.daily).toBeNull();
    const d = investDecision(b, ctx);
    expect(d.verdict).toBe('need_date');
    expect(d.headline).toBe('Agli income ki date uncertain hai. Pehle batayein ke yeh paisa kitne din chalana hai.');
    const lasting = computeBudget({ ...emptyPlan(), cashNow: 6_000, nextIncomeUncertain: true, lastUntilDate: '2026-12-23' }, [], schedule, TODAY);
    expect(lasting.days).toBe(15);
    expect(lasting.daily).toBe(400);
  });

  it('a goal share already set aside this period is not asked again', () => {
    const plan = { ...emptyPlan(), cashNow: 4_000, nextIncomeDate: '2026-12-28' };
    const goal: Goal = { id: 'g', name: 'Fee', kind: 'fee', remaining: 12_000, deadline: '2027-02-10', manualOpportunities: 3, setAsideFor: '2026-12-28' };
    const b = computeBudget(plan, [goal], schedule, TODAY);
    expect(b.goalLines[0]?.needed).toBe(0);
    expect(b.goalLines[0]?.done).toBe(true);
    expect(b.spending).toBe(4_000);
  });

  it('new month carries salary-mode expenses but not balances or choices', () => {
    const prev = sanitizePlan({
      mode: 'salary',
      takeHome: 50_000,
      investAmount: 2_000,
      obligations: [
        { id: 'a', label: 'Kiraya', category: 'Kiraya / hostel', amount: 20_000, kind: 'expense' },
        { id: 's', label: 'Fee ke liye alag kiya', category: 'Goal', amount: 6_000, kind: 'set_aside' },
      ],
    });
    const next = nextMonthPlan(prev);
    expect(next.takeHome).toBe(0);
    expect(next.investAmount).toBe(0);
    expect(next.obligations.map((o) => o.label)).toEqual(['Kiraya']);
  });

  it('sanitizes stored junk instead of crashing', () => {
    const p = sanitizePlan({ cashNow: -5, mode: 'x', obligations: [{ amount: 'NaN' }, null, { label: 'Ok', amount: 10 }], nextIncomeDate: '2026-02-31' });
    expect(p.cashNow).toBe(0);
    expect(p.mode).toBe('leftover');
    expect(p.obligations).toHaveLength(1);
    expect(p.nextIncomeDate).toBeNull();
  });
});

describe('portfolio edge cases', () => {
  const base: Trade = { id: '1', symbol: 'ABC', assetName: '', assetType: 'psx_stock', side: 'buy', quantity: 20, price: 90, fees: 10, date: '2026-11-01' };
  const q: Quote = { symbol: 'ABC', price: 105, prevClose: 100, sessionDate: TODAY, mode: 'manual', source: '', recordedAt: null };

  it('selling part of a holding today uses execution price and fees', () => {
    const sell: Trade = { ...base, id: '2', side: 'sell', quantity: 5, price: 103, fees: 5, date: TODAY };
    const r = dailyPnl([base, sell], q);
    // 15 held × +5 = 75; 5 sold × (103 − 100) − 5 = 10 → 85
    expect(r?.total).toBe(85);
    expect(r?.breakdown.held).toBe(75);
    expect(r?.breakdown.soldToday).toBe(10);
  });

  it('total P&L counts fees and realised sales', () => {
    const sell: Trade = { ...base, id: '2', side: 'sell', quantity: 10, price: 100, fees: 5, date: '2026-11-20' };
    const p = positionFor([base, sell], q);
    // value 10 × 105 = 1050; sales 995; purchases 1810 → +235
    expect(p.totalPnl).toBe(235);
    expect(p.quantity).toBe(10);
    expect(p.costBasis).toBe(905);
  });

  it('a summary leaves unpriced assets out and counts them', () => {
    const other: Trade = { ...base, id: '3', symbol: 'XYZ' };
    const s = portfolio([base, other], [q]);
    expect(s.missingDaily).toBe(1);
    expect(s.dailyPnl).toBe(100);
  });
});

describe('options and side income', () => {
  it('one-year estimate is amount × rate before tax', () => {
    const stsc = OPTIONS.find((o) => o.id === 'nss-stsc')!;
    const e = oneYearEstimate(10_000, stsc);
    expect(e.rows.find((r) => r.label === '12 mahine')?.beforeTax).toBe(1_214);
    expect(oneYearEstimate(5_000, stsc).belowMinimum).toBe(true);
    expect(realReturn(10.5, 9.74)).toBeCloseTo(0.69, 2);
  });

  it('suggests a booking-page demo for a WordPress developer with a laptop', () => {
    const ideas = suggestIdeas({ skills: ['wordpress'], hoursPerWeek: 10, device: 'laptop', budget: 0 });
    expect(ideas[0]?.id).toBe('salon-booking-page');
    expect(suggestIdeas({ skills: ['wordpress'], hoursPerWeek: 10, device: 'phone', budget: 0 })).toHaveLength(0);
    expect(suggestIdeas({ skills: ['maths'], hoursPerWeek: 4, device: 'phone', budget: 0 })[0]?.id).toBe('tuition-demo');
    expect(monthlyEstimate(6_000, 2)).toBe(12_000);
  });
});
