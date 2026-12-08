import { useMemo } from 'react';
import { computeBudget, emptyPlan, explain, nearestGoal, type BudgetResult, type GoalLine, type MonthPlan } from '../lib/budget';
import { investDecision, type Decision } from '../lib/decision';
import { todayPKT } from '../lib/dates';
import { planHasEntry } from '../lib/sanitize';
import { DEFAULT_PROFILE, type MonthRow, type Profile } from './repo';
import { useData } from './store';

export interface Ledger {
  month: string;
  row: MonthRow | null;
  plan: MonthPlan;
  profile: Profile;
  today: string;
  budget: BudgetResult;
  decision: Decision;
  why: ReturnType<typeof explain>;
  nearest: GoalLine | null;
  hasEntry: boolean;
}

export function useLedger(month: string, now: Date): Ledger {
  const { state } = useData();
  const today = todayPKT(now);
  return useMemo(() => {
    const row = state.months.find((m) => m.month === month) ?? null;
    const plan = row?.plan ?? emptyPlan();
    const profile = state.profile ?? DEFAULT_PROFILE;
    const budget = computeBudget(plan, state.goals, { pattern: profile.incomePattern, payday: profile.payday }, today);
    const hasEntry = planHasEntry(plan);
    const decision = investDecision(budget, {
      hasAnyEntry: hasEntry,
      emergencySaved: profile.emergencySaved,
      monthlyEssentials: profile.monthlyEssentials,
    });
    return { month, row, plan, profile, today, budget, decision, why: explain(budget), nearest: nearestGoal(budget), hasEntry };
  }, [state.months, state.goals, state.profile, month, today]);
}
