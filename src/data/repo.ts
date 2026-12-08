// All reads and writes for the signed-in user. RLS guarantees the rows are the user's own;
// user_id is still set explicitly so a mistake can never write under someone else.

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Goal, MonthPlan } from '../lib/budget';
import { isIsoDate } from '../lib/dates';
import { nonNegative } from '../lib/money';
import type { AssetType, Quote, Trade } from '../lib/portfolio';
import { sanitizeGoal, sanitizePlan } from '../lib/sanitize';
import type { Device, Skill } from '../lib/sideIncome';
import type { IncomePattern } from '../lib/budget';

export interface Profile {
  displayName: string;
  incomePattern: IncomePattern;
  payday: number | null;
  emergencySaved: number;
  emergencyTarget: number;
  monthlyEssentials: number;
  shariahOnly: boolean;
  sideSkills: Skill[];
  sideHours: number;
  sideDevice: Device;
  sideBudget: number;
}

export const DEFAULT_PROFILE: Profile = {
  displayName: '',
  incomePattern: 'monthly',
  payday: null,
  emergencySaved: 0,
  emergencyTarget: 0,
  monthlyEssentials: 0,
  shariahOnly: false,
  sideSkills: [],
  sideHours: 5,
  sideDevice: 'phone',
  sideBudget: 0,
};

export interface MonthRow {
  month: string; // YYYY-MM
  plan: MonthPlan;
  updatedAt: string;
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const SKILLS: Skill[] = ['wordpress', 'web', 'design', 'maths', 'english', 'video', 'social', 'excel'];

/** Public surface of Repo, so a dev-only in-memory version can stand in for previews. */
export type RepoApi = Pick<Repo, keyof Repo>;

export class Repo {
  constructor(
    private readonly db: SupabaseClient,
    readonly userId: string,
  ) {}

  async loadProfile(): Promise<Profile | null> {
    const row = check(await this.db.from('profiles').select('*').eq('user_id', this.userId).maybeSingle()) as Record<string, unknown> | null;
    if (!row) return null;
    const pattern = row.income_pattern;
    const device = row.side_device;
    return {
      displayName: typeof row.display_name === 'string' ? row.display_name : '',
      incomePattern: pattern === 'irregular' || pattern === 'pocket_money' ? pattern : 'monthly',
      payday: typeof row.payday === 'number' ? row.payday : null,
      emergencySaved: nonNegative(row.emergency_saved),
      emergencyTarget: nonNegative(row.emergency_target),
      monthlyEssentials: nonNegative(row.monthly_essentials),
      shariahOnly: row.shariah_only === true,
      sideSkills: Array.isArray(row.side_skills) ? (row.side_skills.filter((s) => SKILLS.includes(s as Skill)) as Skill[]) : [],
      sideHours: nonNegative(row.side_hours),
      sideDevice: device === 'laptop' || device === 'both' ? device : 'phone',
      sideBudget: nonNegative(row.side_budget),
    };
  }

  async saveProfile(p: Profile): Promise<void> {
    check(
      await this.db.from('profiles').upsert(
        {
          user_id: this.userId,
          display_name: p.displayName.slice(0, 80),
          income_pattern: p.incomePattern,
          payday: p.payday,
          emergency_saved: p.emergencySaved,
          emergency_target: p.emergencyTarget,
          monthly_essentials: p.monthlyEssentials,
          shariah_only: p.shariahOnly,
          side_skills: p.sideSkills,
          side_hours: Math.min(Math.round(p.sideHours), 100),
          side_device: p.sideDevice,
          side_budget: p.sideBudget,
        },
        { onConflict: 'user_id' },
      ),
    );
  }

  async listMonths(): Promise<MonthRow[]> {
    const rows = check(
      await this.db.from('month_plans').select('month, plan, updated_at').eq('user_id', this.userId).order('month', { ascending: false }),
    ) as { month: string; plan: unknown; updated_at: string }[];
    return rows.map((r) => ({ month: r.month.slice(0, 7), plan: sanitizePlan(r.plan), updatedAt: r.updated_at }));
  }

  async savePlan(month: string, plan: MonthPlan): Promise<void> {
    check(
      await this.db
        .from('month_plans')
        .upsert({ user_id: this.userId, month: `${month}-01`, plan }, { onConflict: 'user_id,month' }),
    );
  }

  async deleteMonth(month: string): Promise<void> {
    check(await this.db.from('month_plans').delete().eq('user_id', this.userId).eq('month', `${month}-01`));
  }

  async listGoals(): Promise<Goal[]> {
    const rows = check(await this.db.from('goals').select('*').eq('user_id', this.userId).order('created_at')) as Record<string, unknown>[];
    return rows.map((r) =>
      sanitizeGoal({
        id: r.id,
        name: r.name,
        kind: r.kind,
        remaining: Number(r.remaining),
        deadline: r.deadline,
        manualOpportunities: r.manual_opportunities,
        setAsideFor: r.set_aside_for,
      }),
    );
  }

  async saveGoal(g: Goal): Promise<void> {
    check(
      await this.db.from('goals').upsert({
        id: g.id,
        user_id: this.userId,
        name: g.name.trim().slice(0, 80) || 'Goal',
        kind: g.kind,
        remaining: g.remaining,
        deadline: g.deadline,
        manual_opportunities: g.manualOpportunities,
        set_aside_for: g.setAsideFor,
      }),
    );
  }

  async deleteGoal(id: string): Promise<void> {
    check(await this.db.from('goals').delete().eq('user_id', this.userId).eq('id', id));
  }

  async listTrades(): Promise<Trade[]> {
    const rows = check(
      await this.db.from('trades').select('*').eq('user_id', this.userId).order('trade_date').order('created_at'),
    ) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      symbol: String(r.symbol),
      assetName: String(r.asset_name ?? ''),
      assetType: (['psx_stock', 'mutual_fund', 'etf', 'other'].includes(String(r.asset_type)) ? r.asset_type : 'other') as AssetType,
      side: r.side === 'sell' ? 'sell' : 'buy',
      quantity: Number(r.quantity),
      price: Number(r.price),
      fees: Number(r.fees),
      date: String(r.trade_date),
    }));
  }

  async addTrade(t: Omit<Trade, 'id'>): Promise<void> {
    check(
      await this.db.from('trades').insert({
        user_id: this.userId,
        symbol: t.symbol,
        asset_name: t.assetName.slice(0, 120),
        asset_type: t.assetType,
        side: t.side,
        quantity: t.quantity,
        price: t.price,
        fees: t.fees,
        trade_date: t.date,
      }),
    );
  }

  async deleteTrade(id: string): Promise<void> {
    check(await this.db.from('trades').delete().eq('user_id', this.userId).eq('id', id));
  }

  async listQuotes(): Promise<Quote[]> {
    const rows = check(await this.db.from('price_marks').select('*').eq('user_id', this.userId)) as Record<string, unknown>[];
    return rows.map((r) => ({
      symbol: String(r.symbol),
      price: r.price === null ? null : Number(r.price),
      prevClose: r.prev_close === null || r.prev_close === undefined ? null : Number(r.prev_close),
      sessionDate: isIsoDate(r.session_date) ? r.session_date : null,
      mode: r.mode === 'nav' ? 'nav' : 'manual',
      source: String(r.source_note ?? '') || (r.mode === 'nav' ? 'Fund NAV, aap ne enter kiya' : 'Aap ne enter kiya'),
      recordedAt: typeof r.recorded_at === 'string' ? r.recorded_at : null,
    }));
  }

  async saveQuote(q: { symbol: string; price: number; prevClose: number | null; sessionDate: string; mode: 'manual' | 'nav'; sourceNote: string }): Promise<void> {
    check(
      await this.db.from('price_marks').upsert(
        {
          user_id: this.userId,
          symbol: q.symbol,
          price: q.price,
          prev_close: q.prevClose,
          session_date: q.sessionDate,
          mode: q.mode,
          source_note: q.sourceNote.slice(0, 160),
          recorded_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,symbol' },
      ),
    );
  }

  async deleteQuote(symbol: string): Promise<void> {
    check(await this.db.from('price_marks').delete().eq('user_id', this.userId).eq('symbol', symbol));
  }

  /** Removes every record this user has. Their sign-in account itself stays. */
  async deleteAllMyData(): Promise<void> {
    for (const table of ['trades', 'price_marks', 'goals', 'month_plans', 'profiles']) {
      check(await this.db.from(table).delete().eq('user_id', this.userId));
    }
  }
}
