// The month's money, counted once: what is left after expenses, what this period's
// goals and emergency saving need, what stays flexible, and the daily spending budget.
// Every amount here is computed in code; the UI and any explanation only display it.

import { addMonthsClamped, daysBetween } from './dates';
import { nonNegative, rs } from './money';

export type EntryMode = 'leftover' | 'salary';
export type IncomePattern = 'monthly' | 'irregular' | 'pocket_money';

export interface Obligation {
  id: string;
  label: string;
  category: string;
  amount: number;
  /** expense = bill/essential, qist = loan instalment, set_aside = money already moved to a goal */
  kind: 'expense' | 'qist' | 'set_aside';
}

export interface IncomeEntry {
  id: string;
  label: string;
  amount: number;
  /** Expected payments are shown, but only count once they are received. */
  status: 'received' | 'expected';
  expectedDate: string | null;
}

export interface MonthPlan {
  version: 1;
  mode: EntryMode;
  /** Leftover mode: money in hand today after the expenses already paid. */
  cashNow: number;
  /** Salary mode: take-home salary received this month. */
  takeHome: number;
  incomes: IncomeEntry[];
  /**
   * Leftover mode: only bills/instalments still to pay that are NOT already subtracted from cashNow.
   * Salary mode: the month's relevant expenses.
   */
  obligations: Obligation[];
  nextIncomeDate: string | null;
  nextIncomeUncertain: boolean;
  /** When the next income date is unknown: the date this money has to last until. */
  lastUntilDate: string | null;
  emergencyContribution: number;
  /** Money the user wants to keep for their own spending before anything goes to investing. */
  personalReserve: number;
  /** Amount the user chose to set aside for long-term investing this period. */
  investAmount: number;
}

export interface Goal {
  id: string;
  name: string;
  kind: 'fee' | 'goal';
  /** Amount still to collect for this goal. */
  remaining: number;
  deadline: string | null;
  /** Optional: number of saving chances before the deadline, counting this one. */
  manualOpportunities: number | null;
  /** Period key in which this period's share was already set aside. */
  setAsideFor: string | null;
}

export interface IncomeSchedule {
  pattern: IncomePattern;
  /** Day of month the salary/pocket money usually comes. */
  payday: number | null;
}

export function emptyPlan(): MonthPlan {
  return {
    version: 1,
    mode: 'leftover',
    cashNow: 0,
    takeHome: 0,
    incomes: [],
    obligations: [],
    nextIncomeDate: null,
    nextIncomeUncertain: false,
    lastUntilDate: null,
    emergencyContribution: 0,
    personalReserve: 0,
    investAmount: 0,
  };
}

/** Identifies the current saving period: it ends at the next income (or the "last until" date). */
export function periodKey(plan: Pick<MonthPlan, 'nextIncomeDate' | 'nextIncomeUncertain' | 'lastUntilDate'>): string {
  if (!plan.nextIncomeUncertain && plan.nextIncomeDate) return plan.nextIncomeDate;
  return plan.lastUntilDate ? `until:${plan.lastUntilDate}` : 'open';
}

export function goalDoneThisPeriod(goal: Goal, plan: MonthPlan): boolean {
  return goal.setAsideFor !== null && goal.setAsideFor === periodKey(plan);
}

/**
 * Saving chances before the goal's deadline, counting money in hand today as one
 * (unless this period's share is already set aside). Null when it cannot be known.
 */
export function savingOpportunities(goal: Goal, plan: MonthPlan, schedule: IncomeSchedule, today: string): number | null {
  const done = goalDoneThisPeriod(goal, plan);
  if (goal.manualOpportunities !== null && goal.manualOpportunities >= 1) {
    return done ? Math.max(0, Math.floor(goal.manualOpportunities) - 1) : Math.floor(goal.manualOpportunities);
  }
  if (!goal.deadline) return null;
  const current = done ? 0 : 1;
  if (daysBetween(today, goal.deadline) < 0) return Math.max(current, 1); // overdue: everything now
  let future = 0;
  const next = plan.nextIncomeUncertain ? null : plan.nextIncomeDate;
  if (next && daysBetween(today, next) > 0) {
    if (schedule.pattern === 'irregular') {
      if (daysBetween(next, goal.deadline) >= 0) future = 1;
    } else {
      const day = schedule.payday ?? Number(next.slice(8, 10));
      let d = next;
      for (let i = 0; i < 120 && daysBetween(d, goal.deadline) >= 0; i++) {
        future++;
        d = addMonthsClamped(next, i + 1, day);
      }
    }
  }
  return current + future;
}

/** Ceil so that the shares add up to the full remaining amount. 18,000 over 3 chances = 6,000. */
export function goalInstallment(remaining: number, opportunities: number): number {
  const r = nonNegative(remaining);
  if (r === 0) return 0;
  if (opportunities < 1) return 0;
  return Math.ceil(r / Math.floor(opportunities));
}

export interface AllocationLine {
  key: string;
  label: string;
  needed: number;
  funded: number;
  shortfall: number;
}

export interface GoalLine extends AllocationLine {
  goalId: string;
  kind: Goal['kind'];
  opportunities: number | null;
  done: boolean;
  deadline: string | null;
  remaining: number;
}

export type DaysStatus = 'ok' | 'uncertain' | 'passed' | 'missing';

export interface BudgetResult {
  mode: EntryMode;
  base: number;
  receivedIncome: number;
  expectedIncome: number;
  expectedEntries: IncomeEntry[];
  obligationsTotal: number;
  setAsideTotal: number;
  /** Q1: what is really left after expenses (can be negative when bills exceed money). */
  afterExpenses: number;
  billsShortfall: number;
  goalLines: GoalLine[];
  goalsNeeded: number;
  goalsFunded: number;
  goalsShortfall: number;
  emergency: AllocationLine;
  /** Left after bills, this period's goal shares and emergency saving. */
  flexible: number;
  personalReserve: number;
  /** Long-term investing room: flexible minus the personal reserve. */
  investCapacity: number;
  /** The user's chosen investment amount, clamped to the room available. */
  investAmount: number;
  /** "Kharch ke liye baqi": flexible minus the investment set aside. */
  spending: number;
  days: number | null;
  daysStatus: DaysStatus;
  daily: number | null;
}

function fund(available: number, needed: number): { funded: number; shortfall: number; left: number } {
  const funded = Math.min(Math.max(available, 0), needed);
  return { funded, shortfall: needed - funded, left: Math.max(available, 0) - funded };
}

export function daysLeft(plan: MonthPlan, today: string): { days: number | null; status: DaysStatus } {
  if (!plan.nextIncomeUncertain) {
    if (!plan.nextIncomeDate) return { days: null, status: 'missing' };
    const d = daysBetween(today, plan.nextIncomeDate);
    return d >= 1 ? { days: d, status: 'ok' } : { days: null, status: 'passed' };
  }
  if (!plan.lastUntilDate) return { days: null, status: 'uncertain' };
  const d = daysBetween(today, plan.lastUntilDate);
  return d >= 1 ? { days: d, status: 'ok' } : { days: null, status: 'passed' };
}

function sortGoals(goals: Goal[]): Goal[] {
  return [...goals].sort((a, b) => {
    if (a.deadline && b.deadline) return a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0;
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return a.name.localeCompare(b.name);
  });
}

export function computeBudget(plan: MonthPlan, goals: Goal[], schedule: IncomeSchedule, today: string): BudgetResult {
  const base = plan.mode === 'salary' ? nonNegative(plan.takeHome) : nonNegative(plan.cashNow);
  const received = plan.incomes.filter((i) => i.status === 'received');
  const expected = plan.incomes.filter((i) => i.status === 'expected');
  const receivedIncome = received.reduce((s, i) => s + nonNegative(i.amount), 0);
  const expectedIncome = expected.reduce((s, i) => s + nonNegative(i.amount), 0);
  const obligationsTotal = plan.obligations.reduce((s, o) => s + nonNegative(o.amount), 0);
  const setAsideTotal = plan.obligations.filter((o) => o.kind === 'set_aside').reduce((s, o) => s + nonNegative(o.amount), 0);

  // Q1 — each rupee counted once: money in, minus what must be paid out.
  const afterExpenses = base + receivedIncome - obligationsTotal;
  const billsShortfall = afterExpenses < 0 ? -afterExpenses : 0;
  let left = Math.max(afterExpenses, 0);

  // Goals: this period's share, nearest deadline first.
  const goalLines: GoalLine[] = [];
  for (const g of sortGoals(goals)) {
    const done = goalDoneThisPeriod(g, plan);
    const opportunities = savingOpportunities(g, plan, schedule, today);
    const needed = done || opportunities === null ? 0 : goalInstallment(g.remaining, opportunities);
    const f = fund(left, needed);
    left = f.left;
    goalLines.push({
      key: `goal:${g.id}`,
      goalId: g.id,
      label: g.kind === 'fee' ? (g.name.trim() || 'Fee') : g.name,
      kind: g.kind,
      needed,
      funded: f.funded,
      shortfall: f.shortfall,
      opportunities,
      done,
      deadline: g.deadline,
      remaining: nonNegative(g.remaining),
    });
  }
  const goalsNeeded = goalLines.reduce((s, l) => s + l.needed, 0);
  const goalsFunded = goalLines.reduce((s, l) => s + l.funded, 0);
  const goalsShortfall = goalsNeeded - goalsFunded;

  const em = fund(left, nonNegative(plan.emergencyContribution));
  left = em.left;
  const emergency: AllocationLine = {
    key: 'emergency',
    label: 'Emergency bachat',
    needed: nonNegative(plan.emergencyContribution),
    funded: em.funded,
    shortfall: em.shortfall,
  };

  const flexible = left;
  const personalReserve = Math.min(nonNegative(plan.personalReserve), flexible);
  const investCapacity = Math.max(flexible - nonNegative(plan.personalReserve), 0);
  const investAmount = Math.min(nonNegative(plan.investAmount), investCapacity);
  const spending = flexible - investAmount;

  const { days, status } = daysLeft(plan, today);
  const daily = days !== null ? Math.floor(spending / days) : null;

  return {
    mode: plan.mode,
    base,
    receivedIncome,
    expectedIncome,
    expectedEntries: expected,
    obligationsTotal,
    setAsideTotal,
    afterExpenses,
    billsShortfall,
    goalLines,
    goalsNeeded,
    goalsFunded,
    goalsShortfall,
    emergency,
    flexible,
    personalReserve,
    investCapacity,
    investAmount,
    spending,
    days,
    daysStatus: status,
    daily,
  };
}

/** The nearest goal with money still to collect (for the top bar). */
export function nearestGoal(result: BudgetResult): GoalLine | null {
  return result.goalLines.find((l) => l.remaining > 0 && l.deadline !== null) ?? result.goalLines.find((l) => l.remaining > 0) ?? null;
}

/** Plain-language "Yeh hisaab kaise bana?" lines. Numbers come from the result, not re-computed. */
export function explain(result: BudgetResult): Record<'afterExpenses' | 'spending' | 'daily' | 'goals' | 'emergency' | 'invest', string> {
  const startLabel = result.mode === 'salary' ? `${rs(result.base)} take-home salary` : `${rs(result.base)} aaj ka balance`;
  const parts = [startLabel];
  if (result.receivedIncome > 0) parts.push(`+ ${rs(result.receivedIncome)} mili hui doosri income`);
  const bills = result.obligationsTotal - result.setAsideTotal;
  if (bills > 0) {
    parts.push(`− ${rs(bills)} ${result.mode === 'salary' ? 'kharche' : 'abhi dene wale bills/qist'}`);
  }
  if (result.setAsideTotal > 0) parts.push(`− ${rs(result.setAsideTotal)} goals ke liye pehle hi alag kiya`);
  const expectedNote = result.expectedIncome > 0 ? ` Expected payment ${rs(result.expectedIncome)} abhi shamil nahi — milne par add hogi.` : '';
  const afterExpenses = `${parts.join(' ')} = ${rs(result.afterExpenses)}.${expectedNote}`;

  const goalsTxt = result.goalLines
    .filter((l) => l.needed > 0 || l.done)
    .map((l) =>
      l.done
        ? `${l.label}: is dafa ka hissa pehle hi alag ho chuka`
        : `${l.label}: ${rs(l.remaining)} baqi ÷ ${l.opportunities ?? 1} mauqe (aaj samet) = ${rs(l.needed)}`,
    );
  const goals = goalsTxt.length > 0 ? `${goalsTxt.join('; ')}.` : 'Koi goal ya fee is dafa saving nahi maang rahi.';

  const emergency =
    result.emergency.needed > 0
      ? `Aap ne is dafa ${rs(result.emergency.needed)} emergency ke liye rakhne ka faisla kiya${result.emergency.shortfall > 0 ? `; sirf ${rs(result.emergency.funded)} cover hue` : ''}.`
      : 'Is dafa emergency ke liye koi raqam set nahi.';

  const spendParts = [`${rs(Math.max(result.afterExpenses, 0))} kharchon ke baad`];
  if (result.goalsFunded > 0) spendParts.push(`− ${rs(result.goalsFunded)} goals/fee`);
  if (result.emergency.funded > 0) spendParts.push(`− ${rs(result.emergency.funded)} emergency`);
  if (result.investAmount > 0) spendParts.push(`− ${rs(result.investAmount)} investment ke liye alag`);
  const spending = `${spendParts.join(' ')} = ${rs(result.spending)}.`;

  let daily: string;
  if (result.days !== null && result.daily !== null) {
    daily = `${rs(result.spending)} ÷ ${result.days} din (agli income tak) = ${rs(result.daily)} roz (neeche round kiya).`;
  } else if (result.daysStatus === 'passed') {
    daily = 'Agli income ki date guzar chuki hai — nayi date daalein.';
  } else {
    daily = 'Agli income ki date ya yeh paisa kitne din chalana hai, batayein — phir roz ka budget banega.';
  }

  const invest =
    result.investCapacity > 0
      ? `${rs(result.flexible)} bache hue − ${rs(result.personalReserve)} apne kharch ke liye = ${rs(result.investCapacity)} tak invest kar sakte hain.`
      : `Bills, goals, bachat aur apne kharch ke baad invest karne ke liye ${rs(0)} bachte hain.`;

  return { afterExpenses, spending, daily, goals, emergency, invest };
}
