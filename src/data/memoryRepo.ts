// Development-only stand-in for Repo: keeps data in memory so the UI can be previewed without Supabase.
// Loaded only by `npm run dev` with ?demo in the URL; production builds never include it.
import type { Goal, MonthPlan } from '../lib/budget';
import { addDays, monthKey, todayPKT } from '../lib/dates';
import type { Quote, Trade } from '../lib/portfolio';
import { DEFAULT_PROFILE, type MonthRow, type Profile, type RepoApi } from './repo';

export function memoryRepo(seed: boolean): RepoApi {
  const today = todayPKT();
  const month = monthKey(today);
  let profile: Profile | null = seed ? { ...DEFAULT_PROFILE, displayName: 'Demo', payday: 28, monthlyEssentials: 30_000, emergencySaved: 15_000 } : null;
  const plan: MonthPlan = {
    version: 1,
    mode: 'leftover',
    cashNow: 10_000,
    takeHome: 0,
    incomes: [{ id: 'i1', label: 'Fiverr client', amount: 12_000, status: 'expected', expectedDate: addDays(today, 6) }],
    obligations: [],
    nextIncomeDate: addDays(today, 20),
    nextIncomeUncertain: false,
    lastUntilDate: null,
    emergencyContribution: 2_000,
    personalReserve: 1_000,
    investAmount: 0,
  };
  let months: MonthRow[] = seed ? [{ month, plan, updatedAt: new Date().toISOString() }] : [];
  let goals: Goal[] = seed
    ? [{ id: 'g1', name: 'Semester fee', kind: 'fee', remaining: 18_000, deadline: addDays(today, 70), manualOpportunities: 3, setAsideFor: null }]
    : [];
  let trades: Trade[] = seed
    ? [
        { id: 't1', symbol: 'ABC', assetName: 'Demo share', assetType: 'psx_stock', side: 'buy', quantity: 20, price: 92, fees: 25, date: addDays(today, -30) },
        { id: 't2', symbol: 'ABC', assetName: 'Demo share', assetType: 'psx_stock', side: 'buy', quantity: 10, price: 104, fees: 0, date: today },
        { id: 't3', symbol: 'MMF', assetName: 'Demo money market fund', assetType: 'mutual_fund', side: 'buy', quantity: 50.1234, price: 100.5, fees: 0, date: addDays(today, -12) },
      ]
    : [];
  let quotes: Quote[] = seed
    ? [{ symbol: 'ABC', price: 105, prevClose: 100, sessionDate: today, mode: 'manual', source: 'Aap ne enter kiya', recordedAt: new Date().toISOString() }]
    : [];
  const wait = () => new Promise((r) => setTimeout(r, 120));
  return {
    userId: 'demo',
    async loadProfile() {
      await wait();
      return profile;
    },
    async saveProfile(p) {
      await wait();
      profile = p;
    },
    async listMonths() {
      return months;
    },
    async savePlan(m, p) {
      await wait();
      months = [{ month: m, plan: p, updatedAt: new Date().toISOString() }, ...months.filter((x) => x.month !== m)];
    },
    async deleteMonth(m) {
      months = months.filter((x) => x.month !== m);
    },
    async listGoals() {
      return goals;
    },
    async saveGoal(g) {
      goals = goals.some((x) => x.id === g.id) ? goals.map((x) => (x.id === g.id ? g : x)) : [...goals, g];
    },
    async deleteGoal(id) {
      goals = goals.filter((g) => g.id !== id);
    },
    async listTrades() {
      return trades;
    },
    async addTrade(t) {
      trades = [...trades, { ...t, id: crypto.randomUUID() }];
    },
    async deleteTrade(id) {
      trades = trades.filter((t) => t.id !== id);
    },
    async listQuotes() {
      return quotes;
    },
    async saveQuote(q) {
      quotes = [
        ...quotes.filter((x) => x.symbol !== q.symbol),
        { symbol: q.symbol, price: q.price, prevClose: q.prevClose, sessionDate: q.sessionDate, mode: q.mode, source: q.sourceNote || 'Aap ne enter kiya', recordedAt: new Date().toISOString() },
      ];
    },
    async deleteQuote(symbol) {
      quotes = quotes.filter((q) => q.symbol !== symbol);
    },
    async deleteAllMyData() {
      profile = null;
      months = [];
      goals = [];
      trades = [];
      quotes = [];
    },
  };
}
