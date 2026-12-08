// Turn stored JSON back into typed values, dropping anything malformed instead of crashing.

import { emptyPlan, type Goal, type IncomeEntry, type MonthPlan, type Obligation } from './budget';
import { isIsoDate } from './dates';
import { nonNegative } from './money';

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.slice(0, 200) : fallback;
}

function dateOrNull(v: unknown): string | null {
  return isIsoDate(v) ? v : null;
}

function rec(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function id(v: unknown): string {
  const s = str(v);
  return s !== '' ? s : crypto.randomUUID();
}

function obligation(v: unknown): Obligation | null {
  const o = rec(v);
  const kind = o.kind === 'qist' || o.kind === 'set_aside' ? o.kind : 'expense';
  const amount = nonNegative(o.amount);
  const label = str(o.label);
  if (label === '' && amount === 0) return null;
  return { id: id(o.id), label, category: str(o.category, 'other'), amount, kind };
}

function income(v: unknown): IncomeEntry | null {
  const o = rec(v);
  const amount = nonNegative(o.amount);
  const label = str(o.label);
  if (label === '' && amount === 0) return null;
  return {
    id: id(o.id),
    label,
    amount,
    status: o.status === 'expected' ? 'expected' : 'received',
    expectedDate: dateOrNull(o.expectedDate),
  };
}

export function sanitizePlan(raw: unknown): MonthPlan {
  const o = rec(raw);
  const base = emptyPlan();
  return {
    version: 1,
    mode: o.mode === 'salary' ? 'salary' : 'leftover',
    cashNow: nonNegative(o.cashNow),
    takeHome: nonNegative(o.takeHome),
    incomes: Array.isArray(o.incomes) ? o.incomes.map(income).filter((x): x is IncomeEntry => x !== null) : base.incomes,
    obligations: Array.isArray(o.obligations)
      ? o.obligations.map(obligation).filter((x): x is Obligation => x !== null)
      : base.obligations,
    nextIncomeDate: dateOrNull(o.nextIncomeDate),
    nextIncomeUncertain: o.nextIncomeUncertain === true,
    lastUntilDate: dateOrNull(o.lastUntilDate),
    emergencyContribution: nonNegative(o.emergencyContribution),
    personalReserve: nonNegative(o.personalReserve),
    investAmount: nonNegative(o.investAmount),
  };
}

export function sanitizeGoal(raw: unknown): Goal {
  const o = rec(raw);
  const opp = Number(o.manualOpportunities);
  return {
    id: id(o.id),
    name: str(o.name, 'Goal'),
    kind: o.kind === 'fee' ? 'fee' : 'goal',
    remaining: nonNegative(o.remaining),
    deadline: dateOrNull(o.deadline),
    manualOpportunities: Number.isFinite(opp) && opp >= 1 ? Math.floor(opp) : null,
    setAsideFor: typeof o.setAsideFor === 'string' ? o.setAsideFor : null,
  };
}

/** True when the plan holds at least one number the user entered. */
export function planHasEntry(plan: MonthPlan): boolean {
  return plan.cashNow > 0 || plan.takeHome > 0 || plan.incomes.length > 0 || plan.obligations.length > 0;
}

/**
 * Start a new month from the previous one: recurring expenses and the income schedule carry over,
 * balances and this period's choices do not (so no rupee is carried twice).
 */
export function nextMonthPlan(prev: MonthPlan): MonthPlan {
  return {
    ...emptyPlan(),
    mode: prev.mode,
    // Salary-mode expenses repeat every month; leftover-mode bills were one-off and are paid by now.
    obligations:
      prev.mode === 'salary'
        ? prev.obligations.filter((o) => o.kind !== 'set_aside').map((o) => ({ ...o, id: crypto.randomUUID() }))
        : [],
    emergencyContribution: prev.emergencyContribution,
    personalReserve: prev.personalReserve,
  };
}
