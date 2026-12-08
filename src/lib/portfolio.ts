// Portfolio maths from the user's own trade records.
// Daily P&L = value now − value at the previous close − net cash paid into trades that day.
// Deposits and withdrawals never enter these formulas, so they are never counted as profit or loss.

import { round2 } from './money';

export type AssetType = 'psx_stock' | 'mutual_fund' | 'etf' | 'other';

export interface Trade {
  id: string;
  symbol: string;
  assetName: string;
  assetType: AssetType;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  fees: number;
  /** Trade date YYYY-MM-DD (Pakistan time). */
  date: string;
}

/**
 * How a price was obtained. Only 'live' and 'delayed' would come from a licensed feed;
 * this app currently has none, so prices are 'manual' (typed by the user) or 'nav' (fund NAV typed by the user).
 */
export type QuoteMode = 'live' | 'delayed' | 'last_close' | 'manual' | 'nav';

export interface Quote {
  symbol: string;
  price: number | null;
  /** Close of the trading session before `sessionDate` (or previous NAV). */
  prevClose: number | null;
  /** The session/NAV date the price belongs to. */
  sessionDate: string | null;
  mode: QuoteMode;
  source: string;
  /** When the price was recorded (ISO instant). */
  recordedAt: string | null;
}

export interface DailyBreakdown {
  /** Shares held from before the session and still held at its end. */
  held: number;
  /** Shares bought during the session (price now vs execution price, minus fees). */
  boughtToday: number;
  /** Shares sold during the session (execution price vs previous close, minus fees). */
  soldToday: number;
}

export interface PositionResult {
  symbol: string;
  assetName: string;
  assetType: AssetType;
  quantity: number;
  /** Average-cost basis of the units still held, fees included. */
  costBasis: number;
  marketValue: number | null;
  /** Session P&L; null = "Data unavailable". */
  dailyPnl: number | null;
  dailyBreakdown: DailyBreakdown | null;
  /** Realised + unrealised since the first trade; null when no reliable price. */
  totalPnl: number | null;
  realizedPnl: number;
  quote: Quote | null;
}

const EPS = 1e-9;

function sortTrades(trades: Trade[]): Trade[] {
  return [...trades].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.side === b.side ? 0 : a.side === 'buy' ? -1 : 1));
}

/** Units held at the end of every trade up to and including `onOrBefore` (or before it, if `strictlyBefore`). */
export function quantityAt(trades: Trade[], date: string, strictlyBefore: boolean): number {
  let q = 0;
  for (const t of trades) {
    const include = strictlyBefore ? t.date < date : t.date <= date;
    if (include) q += t.side === 'buy' ? t.quantity : -t.quantity;
  }
  return round2(q * 10_000) / 10_000;
}

/**
 * Session P&L for one asset.
 *   quantity unchanged all day: qty × (latest − previous close)
 *   with trades that day:       qtyEnd × latest − qtyStart × prevClose − Σbuys(q×p + fee) + Σsells(q×p − fee)
 */
export function dailyPnl(trades: Trade[], quote: Quote | null): { total: number; breakdown: DailyBreakdown } | null {
  if (!quote || quote.price === null || quote.prevClose === null || !quote.sessionDate) return null;
  const session = quote.sessionDate;
  const price = quote.price;
  const prev = quote.prevClose;
  const qtyStart = quantityAt(trades, session, true);
  const today = trades.filter((t) => t.date === session);

  let buyCash = 0;
  let sellCash = 0;
  let boughtQty = 0;
  let soldQty = 0;
  let boughtToday = 0;
  let soldToday = 0;
  for (const t of today) {
    if (t.side === 'buy') {
      buyCash += t.quantity * t.price + t.fees;
      boughtQty += t.quantity;
      boughtToday += t.quantity * (price - t.price) - t.fees;
    } else {
      sellCash += t.quantity * t.price - t.fees;
      soldQty += t.quantity;
      soldToday += t.quantity * (t.price - prev) - t.fees;
    }
  }
  const qtyEnd = qtyStart + boughtQty - soldQty;
  const total = qtyEnd * price - qtyStart * prev - buyCash + sellCash;
  const heldQty = Math.max(qtyStart - soldQty, 0);
  const held = heldQty * (price - prev);
  return {
    total: round2(total),
    breakdown: { held: round2(held), boughtToday: round2(boughtToday), soldToday: round2(soldToday) },
  };
}

/** Position, cost basis (average cost) and P&L for one symbol. */
export function positionFor(tradesForSymbol: Trade[], quote: Quote | null): PositionResult {
  const trades = sortTrades(tradesForSymbol);
  const first = trades[0];
  let qty = 0;
  let basis = 0;
  let realized = 0;
  let buyCash = 0;
  let sellCash = 0;
  for (const t of trades) {
    if (t.side === 'buy') {
      qty += t.quantity;
      basis += t.quantity * t.price + t.fees;
      buyCash += t.quantity * t.price + t.fees;
    } else {
      const avg = qty > EPS ? basis / qty : 0;
      const q = Math.min(t.quantity, Math.max(qty, 0));
      realized += t.quantity * t.price - t.fees - q * avg;
      basis -= q * avg;
      qty -= t.quantity;
      sellCash += t.quantity * t.price - t.fees;
    }
  }
  if (Math.abs(qty) < EPS) {
    qty = 0;
    basis = 0;
  }
  const hasPrice = quote !== null && quote.price !== null;
  const marketValue = hasPrice ? round2(qty * (quote.price as number)) : null;
  // Total P&L is independent of the cost method: value now + all sale proceeds − all purchase costs.
  const totalPnl = hasPrice ? round2(qty * (quote.price as number) + sellCash - buyCash) : qty === 0 && trades.length > 0 ? round2(sellCash - buyCash) : null;
  const daily = dailyPnl(trades, quote);
  return {
    symbol: first?.symbol ?? quote?.symbol ?? '',
    assetName: first?.assetName ?? '',
    assetType: first?.assetType ?? 'other',
    quantity: round2(qty * 10_000) / 10_000,
    costBasis: round2(basis),
    marketValue,
    dailyPnl: daily ? daily.total : null,
    dailyBreakdown: daily ? daily.breakdown : null,
    totalPnl,
    realizedPnl: round2(realized),
    quote,
  };
}

export interface PortfolioSummary {
  positions: PositionResult[];
  marketValue: number;
  dailyPnl: number;
  totalPnl: number;
  /** Positions whose value / daily / total could not be priced and are left out of the sums. */
  missingValue: number;
  missingDaily: number;
  missingTotal: number;
}

export function normalizeSymbol(symbol: string): string {
  return symbol.trim().toUpperCase();
}

export function portfolio(trades: Trade[], quotes: Quote[]): PortfolioSummary {
  const bySymbol = new Map<string, Trade[]>();
  for (const t of trades) {
    const key = normalizeSymbol(t.symbol);
    const list = bySymbol.get(key) ?? [];
    list.push(t);
    bySymbol.set(key, list);
  }
  const quoteBy = new Map(quotes.map((q) => [normalizeSymbol(q.symbol), q]));
  const positions = [...bySymbol.entries()]
    .map(([sym, list]) => positionFor(list, quoteBy.get(sym) ?? null))
    .sort((a, b) => a.symbol.localeCompare(b.symbol));

  let marketValue = 0;
  let daily = 0;
  let total = 0;
  let missingValue = 0;
  let missingDaily = 0;
  let missingTotal = 0;
  for (const p of positions) {
    const open = p.quantity !== 0;
    if (open) {
      if (p.marketValue === null) missingValue++;
      else marketValue += p.marketValue;
    }
    if (p.dailyPnl === null) {
      if (open) missingDaily++;
    } else daily += p.dailyPnl;
    if (p.totalPnl === null) missingTotal++;
    else total += p.totalPnl;
  }
  return {
    positions,
    marketValue: round2(marketValue),
    dailyPnl: round2(daily),
    totalPnl: round2(total),
    missingValue,
    missingDaily,
    missingTotal,
  };
}

/** "Agar main invest karoon?" — a scenario, before fees. Never a forecast. */
export function scenarioChange(amount: number, percent: number): number {
  return round2((amount * percent) / 100);
}

export const QUOTE_MODE_LABEL: Record<QuoteMode, string> = {
  live: 'Live',
  delayed: 'Delayed',
  last_close: 'Last close',
  manual: 'Manual price',
  nav: 'NAV (manual)',
};
