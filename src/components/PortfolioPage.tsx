import { useMemo, useState } from 'react';
import { useData } from '../data/store';
import type { Ledger } from '../data/useLedger';
import { formatDate, todayPKT } from '../lib/dates';
import { rs, signedRs } from '../lib/money';
import { normalizeSymbol, portfolio, QUOTE_MODE_LABEL, scenarioChange, type AssetType, type PositionResult, type Trade } from '../lib/portfolio';
import { DateInput, Explain, MoneyInput, NumberInput, PnL, Seg } from './ui';

const TYPE_LABEL: Record<AssetType, string> = {
  psx_stock: 'PSX share',
  mutual_fund: 'Mutual fund',
  etf: 'ETF',
  other: 'Doosra',
};

function sessionLabel(date: string | null, today: string): string {
  if (!date) return '';
  return date === today ? 'aaj' : formatDate(date);
}

function Scenario({ defaultAmount }: { defaultAmount: number }) {
  const [amount, setAmount] = useState(defaultAmount > 0 ? defaultAmount : 1_000);
  const [pct, setPct] = useState(2);
  const up = scenarioChange(amount, pct);
  const down = scenarioChange(amount, -pct);
  return (
    <section className="section" aria-labelledby="scenario-h">
      <div className="section-head">
        <h2 id="scenario-h">Agar main invest karoon?</h2>
        <span className="tag na">Scenario</span>
      </div>
      <div className="grid-fields">
        <MoneyInput label="Raqam" value={amount} onChange={setAmount} />
        <NumberInput label="Movement (%)" value={pct} onChange={(v) => setPct(Math.min(Math.abs(v ?? 0), 50))} step={0.5} max={50} />
      </div>
      <table className="ledger" style={{ marginTop: 12, maxWidth: 520 }}>
        <tbody>
          <tr>
            <td>Agar qeemat {pct}% upar jaye</td>
            <td className="r">
              <PnL value={up} />
            </td>
          </tr>
          <tr>
            <td>Agar qeemat {pct}% neeche jaye</td>
            <td className="r">
              <PnL value={down} />
            </td>
          </tr>
        </tbody>
      </table>
      <p className="tiny muted" style={{ marginTop: 8 }}>
        Yeh sirf scenario hai, fees aur tax se pehle — kal ka faida ya nuqsan koi nahi jaanta. Misal: {rs(1_000)} par +2% = {signedRs(20)}, −2% ={' '}
        {signedRs(-20)}.
      </p>
    </section>
  );
}

function PriceForm({ symbols, initial, onDone }: { symbols: string[]; initial: string; onDone: () => void }) {
  const { actions, state } = useData();
  const existing = state.quotes.find((q) => normalizeSymbol(q.symbol) === initial);
  const [symbol, setSymbol] = useState(initial);
  const [price, setPrice] = useState(existing?.price ?? 0);
  const [prev, setPrev] = useState(existing?.prevClose ?? 0);
  const [date, setDate] = useState<string | null>(existing?.sessionDate ?? todayPKT());
  const [mode, setMode] = useState<'manual' | 'nav'>(existing?.mode === 'nav' ? 'nav' : 'manual');
  const [note, setNote] = useState(existing?.source && existing.source !== 'Aap ne enter kiya' ? existing.source : '');
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!symbol || price <= 0 || !date) {
      setError('Symbol, price aur date zaroori hain.');
      return;
    }
    try {
      await actions.saveQuote({ symbol, price, prevClose: prev > 0 ? prev : null, sessionDate: date, mode, sourceNote: note });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="stack" style={{ padding: '14px 0', borderBottom: '1px solid var(--rule)' }}>
      <p className="label">Price update karein</p>
      <div className="grid-fields">
        <label className="field">
          <span>Asset</span>
          <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
            {symbols.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Qisam</span>
          <select value={mode} onChange={(e) => setMode(e.target.value === 'nav' ? 'nav' : 'manual')}>
            <option value="manual">Share / ETF price</option>
            <option value="nav">Mutual fund NAV</option>
          </select>
        </label>
        <MoneyInput decimals label={mode === 'nav' ? 'Latest NAV' : 'Latest price'} value={price} onChange={setPrice} />
        <MoneyInput
          decimals
          label={mode === 'nav' ? 'Pichhla NAV' : 'Pichhle session ka close'}
          value={prev}
          onChange={setPrev}
          hint="Khaali ho to roz ka P&L 'Data unavailable' rahega."
        />
        <DateInput label={mode === 'nav' ? 'NAV ki date' : 'Price kis session ki hai'} value={date} onChange={setDate} />
        <label className="field">
          <span>Kahan se dekhi (optional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Jaise: broker app, fund ki website" maxLength={160} />
        </label>
      </div>
      {error ? <div className="notice error">{error}</div> : null}
      <div className="row">
        <button className="btn btn-sm" onClick={() => void save()}>
          Price save karein
        </button>
        <button className="btn-text" onClick={onDone}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function TradeForm() {
  const { actions } = useData();
  const [assetType, setAssetType] = useState<AssetType>('psx_stock');
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [qty, setQty] = useState<number | null>(null);
  const [price, setPrice] = useState(0);
  const [fees, setFees] = useState(0);
  const [date, setDate] = useState<string | null>(todayPKT());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    const sym = normalizeSymbol(symbol);
    if (!sym || !qty || qty <= 0 || price <= 0 || !date) {
      setError('Symbol, quantity, price aur date zaroori hain.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await actions.addTrade({ symbol: sym, assetName: name, assetType, side, quantity: qty, price, fees, date });
      setSymbol('');
      setName('');
      setQty(null);
      setPrice(0);
      setFees(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section" aria-labelledby="trade-h">
      <div className="section-head">
        <h2 id="trade-h">Investment add karein</h2>
        <Seg
          label="Buy ya sell"
          value={side}
          onChange={setSide}
          options={[
            { value: 'buy', label: 'Buy' },
            { value: 'sell', label: 'Sell' },
          ]}
        />
      </div>
      <div className="grid-fields">
        <label className="field">
          <span>Asset ki qisam</span>
          <select value={assetType} onChange={(e) => setAssetType(e.target.value as AssetType)}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Symbol / short naam</span>
          <input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} placeholder="Jaise: ABC ya MMF-1" maxLength={20} />
        </label>
        <label className="field">
          <span>Poora naam (optional)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </label>
        <NumberInput label={assetType === 'mutual_fund' ? 'Units' : 'Quantity (shares)'} value={qty} onChange={setQty} step={assetType === 'mutual_fund' ? 0.0001 : 1} allowEmpty />
        <MoneyInput decimals label={assetType === 'mutual_fund' ? 'Price per unit (NAV)' : 'Price per share'} value={price} onChange={setPrice} />
        <MoneyInput decimals label="Fees / commission / tax (kul)" value={fees} onChange={setFees} />
        <DateInput label={side === 'buy' ? 'Kharidne ki date' : 'Bechne ki date'} value={date} onChange={setDate} />
      </div>
      {error ? (
        <div className="notice error" style={{ marginTop: 10 }}>
          {error}
        </div>
      ) : null}
      <button className="btn" style={{ marginTop: 14 }} disabled={busy} onClick={() => void add()}>
        {busy ? 'Save ho raha hai…' : side === 'buy' ? 'Buy record karein' : 'Sell record karein'}
      </button>
      <p className="tiny muted" style={{ marginTop: 8 }}>
        Account mein paisa jama karana ya nikalna yahan record nahi hota — woh faida ya nuqsan nahi hai.
      </p>
    </section>
  );
}

function DailyCell({ p, today }: { p: PositionResult; today: string }) {
  if (p.dailyPnl === null) return <PnL value={null} />;
  const br = p.dailyBreakdown;
  const parts: string[] = [];
  if (br) {
    if (br.held !== 0 || (br.boughtToday === 0 && br.soldToday === 0)) parts.push(`Pehle se: ${signedRs(br.held)}`);
    if (br.boughtToday !== 0) parts.push(`Is session khareede: ${signedRs(br.boughtToday)}`);
    if (br.soldToday !== 0) parts.push(`Is session beche: ${signedRs(br.soldToday)}`);
  }
  return (
    <span title={parts.join(' · ')}>
      <PnL value={p.dailyPnl} />
      <span className="tiny muted" style={{ display: 'block' }}>
        {sessionLabel(p.quote?.sessionDate ?? null, today)}
      </span>
      {parts.length > 1 ? (
        <span className="tiny muted" style={{ display: 'block' }}>
          {parts.join(' · ')}
        </span>
      ) : null}
    </span>
  );
}

export function PortfolioPage({ ledger, now }: { ledger: Ledger; now: Date }) {
  const { state, actions } = useData();
  const today = todayPKT(now);
  const summary = useMemo(() => portfolio(state.trades, state.quotes), [state.trades, state.quotes]);
  const [pricing, setPricing] = useState<string | null>(null);
  const symbols = summary.positions.map((p) => normalizeSymbol(p.symbol));
  const open = summary.positions.filter((p) => p.quantity !== 0);
  const sessionDates = [...new Set(open.map((p) => p.quote?.sessionDate).filter((d): d is string => Boolean(d)))];
  const dailyTitle = sessionDates.length === 1 && sessionDates[0] === today ? 'Aaj ka P&L' : 'Aakhri session ka P&L';
  const hasTrades = state.trades.length > 0;

  return (
    <>
      <h1 className="page-title">Mera portfolio</h1>
      <p className="page-sub">
        Apni investments khud record karein. Market data: <span className="tag manual">Manual</span> — licensed PSX feed connected nahi, is liye har
        price aap daalte hain aur us ki date saath likhi jaati hai.
      </p>

      {hasTrades ? (
        <>
          <section className="hero" aria-label="Portfolio khulasa">
            <div className="hero-main">
              <p className="label">Current portfolio value</p>
              <p className="big">{open.length === 0 ? rs(0) : summary.missingValue === open.length ? '—' : rs(summary.marketValue, { decimals: true })}</p>
              <p className="sub small">
                {summary.missingValue > 0 ? `${summary.missingValue} asset(s) ki price nahi — value mein shamil nahi.` : 'Har asset aapki daali hui aakhri price par.'}
              </p>
            </div>
            <div className="hero-side">
              <div className="figure">
                <span className="label">{dailyTitle}</span>
                <span className="fig">
                  {open.length > 0 && summary.missingDaily === open.length ? <PnL value={null} /> : <PnL value={summary.dailyPnl} />}
                </span>
                <span className="note">
                  {sessionDates.length > 1 ? `Sessions: ${sessionDates.map((d) => formatDate(d)).join(', ')}` : sessionDates[0] ? `Session: ${formatDate(sessionDates[0])}` : ''}
                  {summary.missingDaily > 0 && summary.missingDaily < open.length ? ` · ${summary.missingDaily} asset ka data unavailable` : ''}
                </span>
                <Explain>
                  Har asset: quantity × (latest − pichhla close). Jis din khareeda/becha, us din ki asal quantity, execution price aur fees shamil.
                  Deposit/withdrawal shamil nahi.
                </Explain>
              </div>
              <div className="figure">
                <span className="label">Ab tak ka total P&L</span>
                <span className="fig">
                  <PnL value={summary.missingTotal === summary.positions.length ? null : summary.totalPnl} />
                </span>
                <span className="note">{summary.missingTotal > 0 ? `${summary.missingTotal} asset ka data unavailable` : 'Fees shamil, beche hue bhi'}</span>
                <Explain>Value abhi + bechne se mila paisa − khareedne par laga paisa (fees samet).</Explain>
              </div>
            </div>
          </section>

          <section className="section" aria-labelledby="holdings-h">
            <div className="section-head">
              <h2 id="holdings-h">Holdings</h2>
            </div>
            <div className="table-scroll">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Asset</th>
                    <th className="r">Qty / units</th>
                    <th className="r">Avg cost</th>
                    <th className="r">Latest price</th>
                    <th className="r">Value</th>
                    <th className="r">{dailyTitle}</th>
                    <th className="r">Total P&L</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {summary.positions.map((p) => {
                    const sym = normalizeSymbol(p.symbol);
                    return (
                      <tr key={sym}>
                        <td>
                          <strong>{sym}</strong>
                          <span className="tiny muted" style={{ display: 'block' }}>
                            {p.assetName ? `${p.assetName} · ` : ''}
                            {TYPE_LABEL[p.assetType]}
                          </span>
                        </td>
                        <td className="r num">{p.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })}</td>
                        <td className="r num">{p.quantity > 0 ? rs(p.costBasis / p.quantity, { decimals: true }) : '—'}</td>
                        <td className="r">
                          {p.quote && p.quote.price !== null ? (
                            <>
                              <span className="num">{rs(p.quote.price, { decimals: true })}</span>
                              <span className="tiny muted" style={{ display: 'block' }}>
                                <span className="tag manual">{QUOTE_MODE_LABEL[p.quote.mode]}</span> {formatDate(p.quote.sessionDate)}
                              </span>
                              <span className="tiny muted" style={{ display: 'block' }}>
                                {p.quote.source}
                              </span>
                            </>
                          ) : (
                            <span className="tag na">Data unavailable</span>
                          )}
                        </td>
                        <td className="r num">{p.marketValue === null ? '—' : rs(p.marketValue, { decimals: true })}</td>
                        <td className="r">{p.quantity === 0 && p.dailyPnl === null ? '—' : <DailyCell p={p} today={today} />}</td>
                        <td className="r">
                          <PnL value={p.totalPnl} />
                        </td>
                        <td className="r">
                          <button className="btn-text" onClick={() => setPricing(sym)}>
                            Price
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pricing ? <PriceForm key={pricing} symbols={symbols} initial={pricing} onDone={() => setPricing(null)} /> : null}
            <p className="tiny muted" style={{ marginTop: 8 }}>
              Price ke bina P&L "Data unavailable" dikhta hai; {rs(0)} ka matlab waqai koi movement nahi. Mutual funds ke liye fund ka published NAV aur
              us ki date daalein.
            </p>
          </section>
        </>
      ) : (
        <div className="notice">Abhi koi investment record nahi. Neeche pehli buy add karein, ya scenario calculator se andaza lagayein.</div>
      )}

      <TradeForm />

      {hasTrades ? (
        <section className="section" aria-labelledby="tx-h">
          <div className="section-head">
            <h2 id="tx-h">Transactions</h2>
          </div>
          <div className="table-scroll">
            <table className="ledger">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Asset</th>
                  <th>Buy/Sell</th>
                  <th className="r">Qty</th>
                  <th className="r">Price</th>
                  <th className="r">Fees</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...state.trades].reverse().map((t: Trade) => (
                  <tr key={t.id}>
                    <td className="num">{formatDate(t.date)}</td>
                    <td>{t.symbol}</td>
                    <td>{t.side === 'buy' ? 'Buy' : 'Sell'}</td>
                    <td className="r num">{t.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })}</td>
                    <td className="r num">{rs(t.price, { decimals: true })}</td>
                    <td className="r num">{rs(t.fees, { decimals: true })}</td>
                    <td className="r">
                      <button
                        className="btn-text danger"
                        onClick={() => {
                          if (window.confirm(`${t.symbol} ki yeh entry delete karein?`)) void actions.removeTrade(t.id);
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <Scenario defaultAmount={ledger.budget.investAmount > 0 ? ledger.budget.investAmount : ledger.budget.investCapacity} />
    </>
  );
}
