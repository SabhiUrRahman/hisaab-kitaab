// Money helpers. Budget amounts are whole rupees; portfolio prices may carry paisa.

const MINUS = '−'; // typographic minus, so "−Rs 250" reads clearly

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const twoDp = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Round to the nearest paisa (2 decimals) without binary-float drift. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Whole rupees, never negative zero. */
export function wholeRupees(value: number): number {
  const r = Math.round(value);
  return r === 0 ? 0 : r;
}

function digits(abs: number, decimals: boolean): string {
  if (decimals && !Number.isInteger(round2(abs))) return twoDp.format(round2(abs));
  return whole.format(decimals ? round2(abs) : Math.round(abs));
}

/** "Rs 50,000" (negative values get a minus sign). */
export function rs(value: number, opts: { decimals?: boolean } = {}): string {
  const decimals = opts.decimals ?? false;
  const v = decimals ? round2(value) : wholeRupees(value);
  if (v < 0) return `${MINUS}Rs ${digits(Math.abs(v), decimals)}`;
  return `Rs ${digits(v, decimals)}`;
}

/** "+Rs 250" / "−Rs 250" / "Rs 0": profit or loss readable without colour. */
export function signedRs(value: number, opts: { decimals?: boolean } = {}): string {
  const decimals = opts.decimals ?? true;
  const v = decimals ? round2(value) : wholeRupees(value);
  if (v > 0) return `+Rs ${digits(v, decimals)}`;
  if (v < 0) return `${MINUS}Rs ${digits(Math.abs(v), decimals)}`;
  return 'Rs 0';
}

export function signedPct(value: number): string {
  const v = round2(value);
  if (v > 0) return `+${v.toFixed(2)}%`;
  if (v < 0) return `${MINUS}${Math.abs(v).toFixed(2)}%`;
  return '0.00%';
}

/**
 * Parse what a user types into an amount field: "50,000", "Rs 8000", "8k", "1.5 lakh".
 * Returns null when nothing usable was typed.
 */
export function parseAmount(input: string): number | null {
  const raw = input.trim().toLowerCase().replace(/rs\.?|pkr|,|\s/g, '');
  if (raw === '') return null;
  const m = /^(\d+(?:\.\d+)?)(k|lakh|lac|l)?$/.exec(raw);
  if (!m || m[1] === undefined) return null;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return null;
  const unit = m[2];
  const mult = unit === 'k' ? 1_000 : unit === 'lakh' || unit === 'lac' || unit === 'l' ? 100_000 : 1;
  return round2(base * mult);
}

/** Never let a stored or typed amount be negative or NaN. */
export function nonNegative(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
