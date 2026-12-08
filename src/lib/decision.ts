// "Kya mujhe aaj invest karna chahiye?" — a decision about the user's own room to invest,
// built only from their budget. Market conditions are shown separately and never mixed in.

import type { BudgetResult } from './budget';
import { rs } from './money';

export type Verdict =
  | 'start'
  | 'need_date'
  | 'bills_short'
  | 'goal_short'
  | 'emergency_short'
  | 'no_room'
  | 'set_reserve'
  | 'invest_ok';

export interface Decision {
  verdict: Verdict;
  /** Short answer shown as the headline. */
  headline: string;
  /** Supporting reasons, one line each. */
  reasons: string[];
  /** "Is mahine long-term investment ke liye Rs ___ tak gunjaish hai" */
  capacity: number;
}

export interface DecisionContext {
  hasAnyEntry: boolean;
  emergencySaved: number;
  /** Monthly essential spending estimate, if the user gave one. */
  monthlyEssentials: number;
}

export function investDecision(b: BudgetResult, ctx: DecisionContext): Decision {
  const capacityLine = `Is mahine long-term investment ke liye ${rs(b.investCapacity)} tak gunjaish hai.`;

  if (!ctx.hasAnyEntry) {
    return {
      verdict: 'start',
      headline: 'Pehle apna aaj ka balance add karein.',
      reasons: ['Sirf ek raqam kaafi hai — jaise "mere paas Rs 8,000 bache hain".'],
      capacity: 0,
    };
  }

  if (b.billsShortfall > 0) {
    return {
      verdict: 'bills_short',
      headline: `Pehle bills aur qist. In ke liye ${rs(b.billsShortfall)} ki kami hai.`,
      reasons: ['Zaroori adayigi poori hone tak nayi investment ke liye Rs 0.'],
      capacity: 0,
    };
  }

  const shortGoal = b.goalLines.find((l) => l.shortfall > 0);
  if (shortGoal) {
    const what = shortGoal.kind === 'fee' ? 'fee' : shortGoal.label;
    return {
      verdict: 'goal_short',
      headline: `Filhaal ${what} ko priority dein. Is dafa ke ${what} target mein ${rs(shortGoal.shortfall)} ki kami hai.`,
      reasons: ['Nayi investment ke liye Rs 0.'],
      capacity: 0,
    };
  }

  if (b.emergency.shortfall > 0) {
    return {
      verdict: 'emergency_short',
      headline: `Is dafa ki emergency bachat mein ${rs(b.emergency.shortfall)} ki kami hai.`,
      reasons: ['Emergency hissa poora hone tak nayi investment ke liye Rs 0.'],
      capacity: 0,
    };
  }

  if (b.daysStatus === 'uncertain' || b.daysStatus === 'missing') {
    return {
      verdict: 'need_date',
      headline: 'Agli income ki date uncertain hai. Pehle batayein ke yeh paisa kitne din chalana hai.',
      reasons: ['Din maloom hon to roz ka budget aur investment ki gunjaish dono saaf ho jaate hain.'],
      capacity: 0,
    };
  }

  if (b.daysStatus === 'passed') {
    return {
      verdict: 'need_date',
      headline: 'Agli income ki date guzar chuki hai. Nayi date daalein.',
      reasons: ['Purani date se roz ka budget ghalat ban sakta hai.'],
      capacity: 0,
    };
  }

  const reasons: string[] = [];
  if (ctx.monthlyEssentials > 0) {
    const months = ctx.emergencySaved / ctx.monthlyEssentials;
    if (months < 1) {
      reasons.push(
        `Emergency fund abhi ${months.toFixed(1)} mahine ke kharch jitna hai. Jab tak yeh kam az kam 3 mahine ka na ho, jaldi nikalne wale options (savings account, money market fund) zyada munasib hain.`,
      );
    }
  }

  if (b.investCapacity <= 0) {
    return {
      verdict: 'no_room',
      headline: 'Bills aur savings target cover hain, lekin apne kharch ke baad long-term ke liye abhi gunjaish nahi.',
      reasons: [capacityLine, ...reasons],
      capacity: 0,
    };
  }

  if (b.personalReserve <= 0) {
    return {
      verdict: 'set_reserve',
      headline: `Aapke bills aur is mahine ka savings target cover hain. ${rs(b.flexible)} flexible hain — pehle tay karein ke agli income tak apne kharch ke liye kitna rakhna hai.`,
      reasons: [capacityLine, ...reasons],
      capacity: b.investCapacity,
    };
  }

  return {
    verdict: 'invest_ok',
    headline: `Aapke bills aur is mahine ka savings target cover hain. Personal kharch ke ${rs(b.personalReserve)} alag rakhne ke baad, ${rs(b.investCapacity)} tak long-term ke liye available hain.`,
    reasons: [capacityLine, ...reasons],
    capacity: b.investCapacity,
  };
}
