import { useMemo, useState } from 'react';
import { useData } from '../data/store';
import type { Ledger } from '../data/useLedger';
import { formatDate, formatTimePKT, todayPKT } from '../lib/dates';
import { rs, signedRs } from '../lib/money';
import { MARKET_FACTS, OPTIONS, oneYearEstimate, realReturn, SRC, type InvestOption, type Source } from '../lib/options';
import { normalizeSymbol, portfolio, scenarioChange, type AssetType, type PositionResult } from '../lib/portfolio';
import { marketClock, PSX_HOURS_SOURCE } from '../lib/psx';
import { go } from './Shell';
import { DateInput, Explain, Icon, MoneyInput, NumberInput, PnL, Seg } from './ui';

type Tab = 'meri' | 'kahan' | 'agar';

const TYPE_LABEL: Record<AssetType, string> = {
  psx_stock: 'Share (PSX)',
  mutual_fund: 'Mutual fund',
  etf: 'ETF',
  other: 'Kuch aur',
};

function SourceLinks({ sources }: { sources: Source[] }) {
  return (
    <span className="tiny muted">
      Source:{' '}
      {sources.map((s, i) => (
        <span key={s.url}>
          {i > 0 ? ' · ' : ''}
          <a href={s.url} target="_blank" rel="noreferrer">
            {s.label}
          </a>{' '}
          ({/^\d{4}-\d{2}-\d{2}$/.test(s.date) ? formatDate(s.date) : s.date})
        </span>
      ))}
    </span>
  );
}

/* ---------------- Meri investment ---------------- */

function PriceForm({ symbol, onDone }: { symbol: string; onDone: () => void }) {
  const { actions, state } = useData();
  const existing = state.quotes.find((q) => normalizeSymbol(q.symbol) === symbol);
  const trade = state.trades.find((t) => normalizeSymbol(t.symbol) === symbol);
  const isFund = trade?.assetType === 'mutual_fund';
  const [price, setPrice] = useState(existing?.price ?? 0);
  const [prev, setPrev] = useState(existing?.prevClose ?? 0);
  const [date, setDate] = useState<string | null>(existing?.sessionDate ?? todayPKT());
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (price <= 0 || !date) return setError('Qeemat aur tareekh likhein.');
    try {
      await actions.saveQuote({ symbol, price, prevClose: prev > 0 ? prev : null, sessionDate: date, mode: isFund ? 'nav' : 'manual', sourceNote: '' });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="stack" style={{ marginTop: 14, gap: 12 }}>
      <div className="grid-2">
        <MoneyInput decimals label={isFund ? 'Aaj ka NAV (unit ki qeemat)' : 'Aaj ki qeemat (1 share)'} value={price} onChange={setPrice} />
        <MoneyInput
          decimals
          label={isFund ? 'Pichhla NAV' : 'Kal band hone par qeemat'}
          value={prev}
          onChange={setPrev}
          hint="Is se aaj ka faida/nuqsan nikalta hai. Na pata ho to khaali chhorein."
        />
        <DateInput label="Yeh qeemat kis din ki hai?" value={date} onChange={setDate} />
      </div>
      {error ? <div className="notice error">{error}</div> : null}
      <div className="row">
        <button className="btn small-btn" onClick={() => void save()}>
          Qeemat save karein
        </button>
        <button className="link-btn" onClick={onDone}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function HoldingCard({ p, today }: { p: PositionResult; today: string }) {
  const [pricing, setPricing] = useState(false);
  const sym = normalizeSymbol(p.symbol);
  const unit = p.assetType === 'mutual_fund' ? 'units' : 'shares';
  const br = p.dailyBreakdown;
  return (
    <div className="card flat">
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h3>{p.assetName || sym}</h3>
          <p className="small muted">
            {sym} · {TYPE_LABEL[p.assetType]} · {p.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })} {unit}
          </p>
        </div>
        <button className="btn secondary small-btn" onClick={() => setPricing((v) => !v)}>
          Qeemat update
        </button>
      </div>
      <div className="grid-2" style={{ marginTop: 14 }}>
        <div>
          <p className="small muted">{p.quote?.sessionDate === today ? 'Aaj' : p.quote?.sessionDate ? `${formatDate(p.quote.sessionDate)} ko` : 'Aaj'}</p>
          <p className="answer" style={{ fontSize: 24 }}>
            {p.quantity === 0 && p.dailyPnl === null ? '—' : <PnL value={p.dailyPnl} unavailable="Qeemat nahi daali" />}
          </p>
          {br && (br.boughtToday !== 0 || br.soldToday !== 0) ? (
            <p className="tiny muted">
              Purane: {signedRs(br.held)}
              {br.boughtToday !== 0 ? ` · Naye: ${signedRs(br.boughtToday)}` : ''}
              {br.soldToday !== 0 ? ` · Beche: ${signedRs(br.soldToday)}` : ''}
            </p>
          ) : null}
        </div>
        <div>
          <p className="small muted">Shuru se ab tak</p>
          <p className="answer" style={{ fontSize: 24 }}>
            <PnL value={p.totalPnl} unavailable="Qeemat nahi daali" />
          </p>
        </div>
      </div>
      <p className="small" style={{ marginTop: 10 }}>
        {p.quote && p.quote.price !== null ? (
          <>
            Qeemat <strong className="num">{rs(p.quote.price, { decimals: true })}</strong>{' '}
            <span className="tag manual">{p.quote.mode === 'nav' ? 'NAV — aap ne daala' : 'Aap ne daali'}</span> {formatDate(p.quote.sessionDate)} · Value{' '}
            <strong className="num">{p.marketValue === null ? '—' : rs(p.marketValue)}</strong>
          </>
        ) : (
          <span className="muted">Abhi qeemat nahi daali, is liye faida/nuqsan "Data unavailable" hai.</span>
        )}
      </p>
      {pricing ? <PriceForm symbol={sym} onDone={() => setPricing(false)} /> : null}
    </div>
  );
}

function AddInvestment() {
  const { actions } = useData();
  const [open, setOpen] = useState(false);
  const [assetType, setAssetType] = useState<AssetType>('psx_stock');
  const [name, setName] = useState('');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [qty, setQty] = useState<number | null>(null);
  const [price, setPrice] = useState(0);
  const [fees, setFees] = useState(0);
  const [date, setDate] = useState<string | null>(todayPKT());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <button className="btn" onClick={() => setOpen(true)}>
        <Icon name="plus" /> Investment likhein
      </button>
    );
  }

  async function add() {
    const symbol = normalizeSymbol(name).replace(/[^A-Z0-9.-]/g, '').slice(0, 20);
    if (!symbol || !qty || qty <= 0 || price <= 0 || !date) return setError('Naam, kitne, qeemat aur tareekh likhein.');
    setBusy(true);
    setError(null);
    try {
      await actions.addTrade({ symbol, assetName: name.trim(), assetType, side, quantity: qty, price, fees, date });
      setOpen(false);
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
    <div className="card">
      <div className="between">
        <h2>Nayi entry</h2>
        <Seg
          label="Khareeda ya becha"
          value={side}
          onChange={setSide}
          options={[
            { value: 'buy', label: 'Khareeda' },
            { value: 'sell', label: 'Becha' },
          ]}
        />
      </div>
      <div className="stack" style={{ marginTop: 14 }}>
        <div className="field">
          <span>Kya {side === 'buy' ? 'khareeda' : 'becha'}?</span>
          <div className="chips">
            {(Object.keys(TYPE_LABEL) as AssetType[]).map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={assetType === t} onClick={() => setAssetType(t)}>
                {TYPE_LABEL[t]}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Naam ya symbol</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jaise: OGDC ya fund ka naam" maxLength={60} />
          <span className="hint">Ek hi cheez ke liye har dafa yahi naam likhein.</span>
        </label>
        <div className="grid-2">
          <NumberInput label={assetType === 'mutual_fund' ? 'Kitne units' : 'Kitne shares'} value={qty} onChange={setQty} step={assetType === 'mutual_fund' ? 0.0001 : 1} allowEmpty />
          <MoneyInput decimals label={assetType === 'mutual_fund' ? 'Ek unit ki qeemat' : 'Ek share ki qeemat'} value={price} onChange={setPrice} />
          <MoneyInput decimals label="Fees / commission (kul)" value={fees} onChange={setFees} />
          <DateInput label="Kis din?" value={date} onChange={setDate} />
        </div>
        {error ? <div className="notice error">{error}</div> : null}
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => void add()}>
            {busy ? 'Save ho raha hai…' : 'Save karein'}
          </button>
          <button className="link-btn" onClick={() => setOpen(false)}>
            Cancel
          </button>
        </div>
        <p className="tiny muted">Account mein paisa daalna ya nikalna yahan nahi likhte — woh faida ya nuqsan nahi hota.</p>
      </div>
    </div>
  );
}

function MyInvestments({ now }: { now: Date }) {
  const { state, actions } = useData();
  const today = todayPKT(now);
  const pf = useMemo(() => portfolio(state.trades, state.quotes), [state.trades, state.quotes]);
  const open = pf.positions.filter((p) => p.quantity !== 0);

  return (
    <div className="stack">
      {pf.positions.length > 0 ? (
        <div className="grid-2">
          <div className="card">
            <p className="card-q">Aaj ka faida / nuqsan</p>
            <p className="answer">{open.length > 0 && pf.missingDaily === open.length ? <PnL value={null} /> : <PnL value={pf.dailyPnl} />}</p>
            <Explain>
              Har cheez: kitne shares × (aaj ki qeemat − kal ki qeemat). Aaj jo khareeda ya becha, us ki asal qeemat aur fees ginti mein hain. Account
              mein paisa daalna ya nikalna faida/nuqsan nahi.
            </Explain>
          </div>
          <div className="card">
            <p className="card-q">Shuru se ab tak</p>
            <p className="answer">
              <PnL value={pf.missingTotal === pf.positions.length ? null : pf.totalPnl} />
            </p>
            <p className="answer-sub">
              Abhi value: <strong className="num">{open.length > 0 && pf.missingValue === open.length ? '—' : rs(pf.marketValue)}</strong>
            </p>
          </div>
        </div>
      ) : (
        <div className="notice">Abhi koi investment nahi likhi. Jab kuch khareedein, yahan likh dein — aaj ka faida/nuqsan khud nikal aayega.</div>
      )}

      {pf.positions.map((p) => (
        <HoldingCard key={normalizeSymbol(p.symbol)} p={p} today={today} />
      ))}

      <AddInvestment />

      {state.trades.length > 0 ? (
        <details className="explain card flat">
          <summary>Purani entries ({state.trades.length})</summary>
          <div className="table-scroll" style={{ marginTop: 10 }}>
            <table className="simple">
              <thead>
                <tr>
                  <th>Din</th>
                  <th>Naam</th>
                  <th />
                  <th className="r">Kitne</th>
                  <th className="r">Qeemat</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...state.trades].reverse().map((t) => (
                  <tr key={t.id}>
                    <td>{formatDate(t.date)}</td>
                    <td>{t.assetName || t.symbol}</td>
                    <td>{t.side === 'buy' ? 'Khareeda' : 'Becha'}</td>
                    <td className="r num">{t.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })}</td>
                    <td className="r num">{rs(t.price, { decimals: true })}</td>
                    <td className="r">
                      <button
                        className="link-btn danger"
                        onClick={() => {
                          if (window.confirm('Yeh entry delete karein?')) void actions.removeTrade(t.id);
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
        </details>
      ) : null}
    </div>
  );
}

/* ---------------- Kahan invest karoon ---------------- */

function RiskDots({ level }: { level: number }) {
  const cls = level <= 1 ? 'low' : level >= 3 ? 'high' : '';
  return (
    <span className={`risk-dots ${cls}`} aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <i key={n} className={n <= level ? 'on' : ''} />
      ))}
    </span>
  );
}

function OptionCard({ o, amount }: { o: InvestOption; amount: number }) {
  const est = oneYearEstimate(amount, o);
  return (
    <div className="card option-card">
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <h3>{o.name}</h3>
        {o.shariah ? <span className="tag good">Shariah-compliant</span> : null}
      </div>
      <div className="facts">
        <div className="fact">
          <p className="k">Paisa kab nikal sakta hai</p>
          <p className="v">{o.liquidity}</p>
        </div>
        <div className="fact">
          <p className="k">Nuqsan ka khatra</p>
          <p className="v">
            <RiskDots level={o.riskLevel} />
            {o.risk}
          </p>
        </div>
        <div className="fact">
          <p className="k">Kharcha aur tax</p>
          <p className="v">{o.fees}</p>
        </div>
        <div className="fact">
          <p className="k">Kitne arse ke liye</p>
          <p className="v">
            {o.horizon}
            {o.minimum > 0 ? <span className="muted"> · kam az kam {rs(o.minimum)}</span> : null}
          </p>
        </div>
      </div>
      <div className="notice" style={{ marginTop: 14 }}>
        {est.rows.length > 0 ? (
          est.rows.map((r) => (
            <p key={r.label}>
              {r.label}: <strong className="num">{r.pct.toFixed(2)}%</strong> saalana
              {amount > 0 ? (
                <>
                  {' '}
                  → aap ke {rs(amount)} par 1 saal mein lagbhag <strong className="num">{signedRs(r.beforeTax, { decimals: false })}</strong>
                  <span className="muted small"> (tax se pehle{r.fixed ? '' : ', pakka nahi'})</span>
                </>
              ) : null}
            </p>
          ))
        ) : amount > 0 && o.group === 'equity' ? (
          <p>
            Koi pakka rate nahi. Misaal: 10% upar = <strong className="num">{signedRs(scenarioChange(amount, 10), { decimals: false })}</strong>, 10% neeche ={' '}
            <strong className="num">{signedRs(scenarioChange(amount, -10), { decimals: false })}</strong> — asal result bilkul alag ho sakta hai.
          </p>
        ) : (
          <p className="muted">{o.rateNote ?? 'Rate har jagah alag hai.'}</p>
        )}
        {est.belowMinimum && amount > 0 ? <p className="small neg">Aap ki raqam is ke minimum se kam hai.</p> : null}
      </div>
      {o.rateNote && est.rows.length > 0 ? <p className="tiny muted" style={{ marginTop: 8 }}>{o.rateNote}</p> : null}
      <div style={{ marginTop: 8 }}>
        <SourceLinks sources={o.shariahSource && o.shariah ? [...o.sources, o.shariahSource].filter((s, i, a) => a.findIndex((x) => x.url === s.url) === i) : o.sources} />
      </div>
    </div>
  );
}

function WhereToInvest({ ledger }: { ledger: Ledger }) {
  const { state, actions } = useData();
  const shariahOnly = state.profile?.shariahOnly ?? false;
  const [amount, setAmount] = useState(ledger.budget.investAmount > 0 ? ledger.budget.investAmount : ledger.budget.investCapacity);
  const list = OPTIONS.filter((o) => !shariahOnly || o.shariah || o.group === 'equity');
  const { policyRate, cpi } = MARKET_FACTS;
  return (
    <div className="stack">
      <div className="card">
        <div className="grid-2" style={{ alignItems: 'end' }}>
          <MoneyInput label="Kitne paison ka muqabla karein?" value={amount} onChange={setAmount} hint={`Is mahine aap ${rs(ledger.budget.investCapacity)} tak invest kar sakte hain.`} />
          <label className="check" style={{ paddingBottom: 12 }}>
            <input type="checkbox" checked={shariahOnly} onChange={(e) => actions.updateProfile({ shariahOnly: e.target.checked })} />
            Sirf Shariah-compliant
          </label>
        </div>
        <p className="small" style={{ marginTop: 14 }}>
          Mehngai (inflation) abhi <strong>{cpi.pct}%</strong> saalana hai ({cpi.month}). Agar paisa {cpi.pct}% se kam barhe to asal mein qeemat kam hoti
          hai — misaal: 10.5% par asal faida sirf {realReturn(10.5, cpi.pct).toFixed(1)}%. SBP rate {policyRate.pct}% ({formatDate(policyRate.effective)} se;
          agla faisla {formatDate(policyRate.nextReview)}).
        </p>
        <div style={{ marginTop: 6 }}>
          <SourceLinks sources={[cpi.source, policyRate.source]} />
        </div>
      </div>

      <div className="notice warn">
        <strong>Seedha usool:</strong> jo paisa 1 saal ke andar chahiye (jaise fee) woh shares mein na lagayein. Pehle mushkil waqt ki bachat (3–6 mahine
        ka kharch) savings account ya money market fund mein rakhein. Shares sirf 5+ saal ke liye.
      </div>

      {list.map((o) => (
        <OptionCard key={o.id} o={o} amount={amount} />
      ))}

      {shariahOnly ? (
        <p className="small muted">
          Shares aur equity funds mein bhi Shariah-compliant options hain: shares ke liye KMI All Share Index (PSX aur Meezan Bank, SECP ki screening), funds ke
          liye MUFAP ki Shariah-compliant categories.
        </p>
      ) : null}

      <p className="footer-note">
        Kisi khaas share ya fund ko khareedne/bechne ka zaati mashwara sirf SECP-licensed investment adviser ya registered research analyst de sakta hai. Yeh
        app aisa mashwara nahi deti. <SourceLinks sources={[SRC.secpAdviser, SRC.secpRa]} />
      </p>
    </div>
  );
}

/* ---------------- Agar invest karoon ---------------- */

function WhatIf({ ledger }: { ledger: Ledger }) {
  const start = ledger.budget.investAmount > 0 ? ledger.budget.investAmount : ledger.budget.investCapacity > 0 ? ledger.budget.investCapacity : 1_000;
  const [amount, setAmount] = useState(start);
  const [pct, setPct] = useState(2);
  return (
    <div className="card stack">
      <h2>Agar main invest karoon?</h2>
      <p className="muted">Yeh sirf misaal hai — koi nahi jaanta kal qeemat upar jayegi ya neeche.</p>
      <div className="grid-2">
        <MoneyInput label="Kitne paise" value={amount} onChange={setAmount} />
        <div className="field">
          <span>Qeemat kitni badle?</span>
          <div className="chips">
            {[1, 2, 5, 10].map((p) => (
              <button key={p} type="button" className="chip" aria-pressed={pct === p} onClick={() => setPct(p)}>
                {p}%
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="grid-2">
        <div className="card good flat">
          <p className="small">Agar {pct}% upar jaye</p>
          <p className="answer">
            <PnL value={scenarioChange(amount, pct)} />
          </p>
        </div>
        <div className="card stop flat">
          <p className="small">Agar {pct}% neeche jaye</p>
          <p className="answer">
            <PnL value={scenarioChange(amount, -pct)} />
          </p>
        </div>
      </div>
      <p className="small muted">Fees aur tax se pehle. Misaal: {rs(1_000)} par +2% = +Rs 20, −2% = −Rs 20.</p>
    </div>
  );
}

export function InvestmentPage({ ledger, now, tab }: { ledger: Ledger; now: Date; tab: string | null }) {
  const current: Tab = tab === 'kahan' || tab === 'agar' ? tab : 'meri';
  const clock = marketClock(now);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Investment</h1>
          <p>Apni investment ka hisaab, aur kahan lagayein us ka muqabla.</p>
        </div>
      </div>
      <div style={{ marginBottom: 16 }}>
        <Seg<Tab>
          label="Investment sections"
          value={current}
          onChange={(t) => go('investment', { tab: t === 'meri' ? undefined : t })}
          options={[
            { value: 'meri', label: 'Meri investment' },
            { value: 'kahan', label: 'Kahan invest karoon?' },
            { value: 'agar', label: 'Agar invest karoon?' },
          ]}
        />
      </div>
      <div className="notice" style={{ marginBottom: 16 }}>
        <strong>Market (PSX):</strong> {clock.status} · abhi {formatTimePKT(now)} (Pakistan time). Qeematein aap khud likhte hain{' '}
        <span className="tag manual">Manual</span> — live PSX data ke liye licence chahiye.{' '}
        <a href={PSX_HOURS_SOURCE.url} target="_blank" rel="noreferrer" className="small">
          Timings
        </a>
      </div>
      {current === 'meri' ? <MyInvestments now={now} /> : current === 'kahan' ? <WhereToInvest ledger={ledger} /> : <WhatIf ledger={ledger} />}
    </>
  );
}
