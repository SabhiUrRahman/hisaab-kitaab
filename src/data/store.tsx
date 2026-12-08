// The signed-in user's data, loaded once per session and saved back as they edit.
// Everything lives in memory only; signing out unmounts this provider, so nothing stays on screen.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { emptyPlan, type Goal, type MonthPlan } from '../lib/budget';
import { monthKey, todayPKT } from '../lib/dates';
import type { Quote, Trade } from '../lib/portfolio';
import { nextMonthPlan } from '../lib/sanitize';
import { DEFAULT_PROFILE, type MonthRow, type Profile, type RepoApi } from './repo';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface DataState {
  loading: boolean;
  loadError: string | null;
  profile: Profile | null;
  months: MonthRow[];
  goals: Goal[];
  trades: Trade[];
  quotes: Quote[];
  saveState: SaveState;
  saveError: string | null;
}

export interface DataActions {
  reload(): Promise<void>;
  createAccount(profile: Profile, month: string, plan: MonthPlan): Promise<void>;
  updateProfile(patch: Partial<Profile>): void;
  setPlan(month: string, plan: MonthPlan): void;
  startMonth(month: string, copyFrom: MonthRow | null): void;
  saveGoal(goal: Goal): void;
  removeGoal(id: string): Promise<void>;
  addTrade(t: Omit<Trade, 'id'>): Promise<void>;
  removeTrade(id: string): Promise<void>;
  saveQuote(q: { symbol: string; price: number; prevClose: number | null; sessionDate: string; mode: 'manual' | 'nav'; sourceNote: string }): Promise<void>;
  removeQuote(symbol: string): Promise<void>;
  deleteAllMyData(): Promise<void>;
}

interface Ctx {
  state: DataState;
  actions: DataActions;
  userId: string;
}

const DataContext = createContext<Ctx | null>(null);

export function useData(): Ctx {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData outside DataProvider');
  return ctx;
}

const INITIAL: DataState = {
  loading: true,
  loadError: null,
  profile: null,
  months: [],
  goals: [],
  trades: [],
  quotes: [],
  saveState: 'idle',
  saveError: null,
};

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function DataProvider({ repo, children }: { repo: RepoApi; children: ReactNode }) {
  const [state, setState] = useState<DataState>(INITIAL);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pending = useRef(0);
  // Latest profile, updated synchronously so quick successive edits never drop a field.
  const profileRef = useRef<Profile | null>(null);

  const track = useCallback(async (work: () => Promise<void>) => {
    pending.current++;
    setState((s) => ({ ...s, saveState: 'saving', saveError: null }));
    try {
      await work();
      pending.current--;
      if (pending.current === 0) setState((s) => ({ ...s, saveState: s.saveState === 'error' ? 'error' : 'saved' }));
    } catch (e) {
      pending.current--;
      setState((s) => ({ ...s, saveState: 'error', saveError: message(e) }));
      throw e;
    }
  }, []);

  const debounced = useCallback(
    (key: string, work: () => Promise<void>, ms = 700) => {
      const t = timers.current.get(key);
      if (t) clearTimeout(t);
      setState((s) => ({ ...s, saveState: 'saving' }));
      timers.current.set(
        key,
        setTimeout(() => {
          timers.current.delete(key);
          track(work).catch(() => undefined);
        }, ms),
      );
    },
    [track],
  );

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, loadError: null }));
    try {
      const [profile, months, goals, trades, quotes] = await Promise.all([
        repo.loadProfile(),
        repo.listMonths(),
        repo.listGoals(),
        repo.listTrades(),
        repo.listQuotes(),
      ]);
      profileRef.current = profile;
      setState((s) => ({ ...s, loading: false, profile, months, goals, trades, quotes }));
    } catch (e) {
      setState((s) => ({ ...s, loading: false, loadError: message(e) }));
    }
  }, [repo]);

  useEffect(() => {
    void reload();
    const pendingTimers = timers.current;
    return () => {
      for (const t of pendingTimers.values()) clearTimeout(t);
      pendingTimers.clear();
    };
  }, [reload]);

  // Warn before closing the tab while a save is still waiting.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (timers.current.size > 0 || pending.current > 0) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const actions = useMemo<DataActions>(() => {
    const putMonth = (month: string, plan: MonthPlan) =>
      setState((s) => {
        const others = s.months.filter((m) => m.month !== month);
        const row: MonthRow = { month, plan, updatedAt: new Date().toISOString() };
        return { ...s, months: [row, ...others].sort((a, b) => (a.month < b.month ? 1 : -1)) };
      });

    return {
      reload,
      async createAccount(profile, month, plan) {
        await track(async () => {
          await repo.saveProfile(profile);
          await repo.savePlan(month, plan);
        });
        profileRef.current = profile;
        setState((s) => ({ ...s, profile }));
        putMonth(month, plan);
      },
      updateProfile(patch) {
        const next = { ...(profileRef.current ?? DEFAULT_PROFILE), ...patch };
        profileRef.current = next;
        setState((s) => ({ ...s, profile: next }));
        debounced('profile', () => repo.saveProfile(next));
      },
      setPlan(month, plan) {
        putMonth(month, plan);
        debounced(`plan:${month}`, () => repo.savePlan(month, plan));
      },
      startMonth(month, copyFrom) {
        const plan = copyFrom ? nextMonthPlan(copyFrom.plan) : emptyPlan();
        putMonth(month, plan);
        void track(() => repo.savePlan(month, plan)).catch(() => undefined);
      },
      saveGoal(goal) {
        setState((s) => {
          const exists = s.goals.some((g) => g.id === goal.id);
          return { ...s, goals: exists ? s.goals.map((g) => (g.id === goal.id ? goal : g)) : [...s.goals, goal] };
        });
        debounced(`goal:${goal.id}`, () => repo.saveGoal(goal));
      },
      async removeGoal(id) {
        const t = timers.current.get(`goal:${id}`);
        if (t) {
          clearTimeout(t);
          timers.current.delete(`goal:${id}`);
        }
        await track(() => repo.deleteGoal(id));
        setState((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== id) }));
      },
      async addTrade(t) {
        await track(() => repo.addTrade(t));
        const trades = await repo.listTrades();
        setState((s) => ({ ...s, trades }));
      },
      async removeTrade(id) {
        await track(() => repo.deleteTrade(id));
        setState((s) => ({ ...s, trades: s.trades.filter((t) => t.id !== id) }));
      },
      async saveQuote(q) {
        await track(() => repo.saveQuote(q));
        const quotes = await repo.listQuotes();
        setState((s) => ({ ...s, quotes }));
      },
      async removeQuote(symbol) {
        await track(() => repo.deleteQuote(symbol));
        setState((s) => ({ ...s, quotes: s.quotes.filter((q) => q.symbol !== symbol) }));
      },
      async deleteAllMyData() {
        for (const t of timers.current.values()) clearTimeout(t);
        timers.current.clear();
        await track(() => repo.deleteAllMyData());
        profileRef.current = null;
        setState({ ...INITIAL, loading: false });
      },
    };
  }, [debounced, reload, repo, track]);

  const value = useMemo(() => ({ state, actions, userId: repo.userId }), [state, actions, repo.userId]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

/** Current month key in Pakistan time. */
export function currentMonth(now: Date = new Date()): string {
  return monthKey(todayPKT(now));
}
