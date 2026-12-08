// The delivery tests from the project brief (section 8), one `it` per row.
import { describe, expect, it } from 'vitest';
import { computeBudget, emptyPlan, goalInstallment, savingOpportunities, type Goal, type MonthPlan } from '../budget';
import { investDecision } from '../decision';
import { dailyPnl, positionFor, scenarioChange, type Quote, type Trade } from '../portfolio';
import { signedRs } from '../money';

const TODAY = '2026-12-08';
const IN_20_DAYS = '2026-12-28';
const schedule = { pattern: 'monthly' as const, payday: 28 };

function plan(p: Partial<MonthPlan>): MonthPlan {
  return { ...emptyPlan(), nextIncomeDate: IN_20_DAYS, ...p };
}

function fee(remaining: number, opportunities: number): Goal {
  return { id: 'fee', name: 'University fee', kind: 'fee', remaining, deadline: '2027-02-10', manualOpportunities: opportunities, setAsideFor: null };
}

const ctx = { hasAnyEntry: true, emergencySaved: 0, monthlyEssentials: 0 };

describe('Brief test 1: salary vs direct leftover', () => {
  it('Rs 50,000 salary with Rs 40,000 expenses leaves Rs 10,000, same as entering Rs 10,000 directly', () => {
    const salary = computeBudget(
      plan({
        mode: 'salary',
        takeHome: 50_000,
        obligations: [
          { id: 'a', label: 'Kiraya', category: 'kiraya', amount: 25_000, kind: 'expense' },
          { id: 'b', label: 'Rashan', category: 'rashan', amount: 15_000, kind: 'expense' },
        ],
      }),
      [],
      schedule,
      TODAY,
    );
    const direct = computeBudget(plan({ mode: 'leftover', cashNow: 10_000 }), [], schedule, TODAY);
    expect(salary.afterExpenses).toBe(10_000);
    expect(direct.afterExpenses).toBe(10_000);
    expect(salary.spending).toBe(direct.spending);
    expect(salary.daily).toBe(direct.daily);
  });
});

describe('Brief test 2: fee share this time', () => {
  it('Rs 18,000 fee left over three chances (today included) needs Rs 6,000 now', () => {
    expect(goalInstallment(18_000, 3)).toBe(6_000);
    const b = computeBudget(plan({ cashNow: 20_000 }), [fee(18_000, 3)], schedule, TODAY);
    expect(b.goalLines[0]?.needed).toBe(6_000);
  });

  it('counts the chances from the deadline and monthly payday when not given', () => {
    const g: Goal = { ...fee(18_000, 3), manualOpportunities: null, deadline: '2027-02-28' };
    // today + 28 Dec + 28 Jan + 28 Feb = 4 chances
    expect(savingOpportunities(g, plan({}), schedule, TODAY)).toBe(4);
    const g2: Goal = { ...g, deadline: '2027-01-30' };
    // today + 28 Dec + 28 Jan = 3 chances → Rs 6,000
    expect(savingOpportunities(g2, plan({}), schedule, TODAY)).toBe(3);
    expect(computeBudget(plan({ cashNow: 10_000 }), [g2], schedule, TODAY).goalLines[0]?.needed).toBe(6_000);
  });
});

describe('Brief test 3: flexible money and daily budget', () => {
  it('Rs 10,000 − Rs 6,000 fee − Rs 2,000 emergency = Rs 2,000 flexible, Rs 100 a day for 20 days', () => {
    const b = computeBudget(plan({ cashNow: 10_000, emergencyContribution: 2_000 }), [fee(18_000, 3)], schedule, TODAY);
    expect(b.goalsFunded).toBe(6_000);
    expect(b.emergency.funded).toBe(2_000);
    expect(b.flexible).toBe(2_000);
    expect(b.spending).toBe(2_000);
    expect(b.days).toBe(20);
    expect(b.daily).toBe(100);
  });
});

describe('Brief test 4: investing from the same Rs 2,000', () => {
  it('setting Rs 1,000 aside for investing leaves Rs 1,000 to spend, Rs 50 a day, no rupee counted twice', () => {
    const b = computeBudget(
      plan({ cashNow: 10_000, emergencyContribution: 2_000, investAmount: 1_000 }),
      [fee(18_000, 3)],
      schedule,
      TODAY,
    );
    expect(b.investAmount).toBe(1_000);
    expect(b.spending).toBe(1_000);
    expect(b.daily).toBe(50);
    const allocated = b.goalsFunded + b.emergency.funded + b.investAmount + b.spending;
    expect(allocated).toBe(b.afterExpenses);
  });

  it('cannot invest more than the room left after the personal reserve', () => {
    const b = computeBudget(
      plan({ cashNow: 10_000, emergencyContribution: 2_000, personalReserve: 1_000, investAmount: 5_000 }),
      [fee(18_000, 3)],
      schedule,
      TODAY,
    );
    expect(b.investCapacity).toBe(1_000);
    expect(b.investAmount).toBe(1_000);
    expect(b.spending).toBe(1_000);
    const d = investDecision(b, ctx);
    expect(d.verdict).toBe('invest_ok');
    expect(d.headline).toBe(
      'Aapke bills aur is mahine ka savings target cover hain. Personal kharch ke Rs 1,000 alag rakhne ke baad, Rs 1,000 tak long-term ke liye available hain.',
    );
  });
});

describe('Brief test 5: not enough for the fee', () => {
  it('Rs 4,000 against a Rs 6,000 fee target: Rs 2,000 short and Rs 0 for new investment', () => {
    const b = computeBudget(plan({ cashNow: 4_000, investAmount: 1_000 }), [fee(18_000, 3)], schedule, TODAY);
    expect(b.goalLines[0]?.needed).toBe(6_000);
    expect(b.goalLines[0]?.funded).toBe(4_000);
    expect(b.goalsShortfall).toBe(2_000);
    expect(b.investCapacity).toBe(0);
    expect(b.investAmount).toBe(0);
    const d = investDecision(b, ctx);
    expect(d.verdict).toBe('goal_short');
    expect(d.capacity).toBe(0);
    expect(d.headline).toBe('Filhaal fee ko priority dein. Is dafa ke fee target mein Rs 2,000 ki kami hai.');
  });
});

const prev: Quote = { symbol: 'ABC', price: 105, prevClose: 100, sessionDate: TODAY, mode: 'manual', source: 'Manual', recordedAt: null };
const oldShares: Trade = { id: 't1', symbol: 'ABC', assetName: 'ABC Ltd', assetType: 'psx_stock', side: 'buy', quantity: 20, price: 90, fees: 0, date: '2026-11-20' };

describe('Brief test 6: daily P&L with no trades', () => {
  it('20 shares, previous close Rs 100, latest Rs 105 → +Rs 100; latest Rs 98 → −Rs 40', () => {
    expect(dailyPnl([oldShares], prev)?.total).toBe(100);
    expect(dailyPnl([oldShares], { ...prev, price: 98 })?.total).toBe(-40);
    expect(signedRs(100)).toBe('+Rs 100');
    expect(signedRs(-40)).toBe('−Rs 40');
  });
});

describe('Brief test 7: daily P&L with a buy today', () => {
  it('20 old shares + 10 bought today at Rs 104, latest Rs 105 → +Rs 110 (Rs 100 old + Rs 10 new)', () => {
    const buyToday: Trade = { ...oldShares, id: 't2', quantity: 10, price: 104, date: TODAY };
    const r = dailyPnl([oldShares, buyToday], prev);
    expect(r?.total).toBe(110);
    expect(r?.breakdown.held).toBe(100);
    expect(r?.breakdown.boughtToday).toBe(10);
  });
});

describe('Scenario calculator', () => {
  it('Rs 1,000 at +2% is +Rs 20 and at −2% is −Rs 20, before fees', () => {
    expect(scenarioChange(1_000, 2)).toBe(20);
    expect(scenarioChange(1_000, -2)).toBe(-20);
  });
});

describe('Missing price is not zero', () => {
  it('shows Data unavailable (null) instead of Rs 0 when the previous close is missing', () => {
    const p = positionFor([oldShares], { ...prev, prevClose: null });
    expect(p.dailyPnl).toBeNull();
    expect(p.marketValue).toBe(2_100);
    expect(positionFor([oldShares], null).totalPnl).toBeNull();
  });
});
