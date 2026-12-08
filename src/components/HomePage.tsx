import { useMemo, useState } from 'react';
import { currentMonth, useData } from '../data/store';
import type { Ledger } from '../data/useLedger';
import type { BudgetResult } from '../lib/budget';
import { formatDate, formatMonth } from '../lib/dates';
import type { Verdict } from '../lib/decision';
import { rs, signedRs } from '../lib/money';
import { portfolio, scenarioChange } from '../lib/portfolio';
import { marketClock } from '../lib/psx';
import { go } from './Shell';
import { Explain, Icon, MoneyInput, PnL } from './ui';

const TONE: Record<Verdict, { tone: 'good' | 'warn' | 'stop'; label: string }> = {
  invest_ok: { tone: 'good', label: 'Haan, kar sakte hain' },
  set_reserve: { tone: 'good', label: 'Haan, kar sakte hain' },
  no_room: { tone: 'warn', label: 'Is mahine nahi' },
  need_date: { tone: 'warn', label: 'Pehle ek baat batayein' },
  start: { tone: 'warn', label: 'Pehle hisaab add karein' },
  bills_short: { tone: 'stop', label: 'Abhi nahi' },
  goal_short: { tone: 'stop', label: 'Abhi nahi' },
  emergency_short: { tone: 'stop', label: 'Abhi nahi' },
};

const DAYS = ['Itwar', 'Peer', 'Mangal', 'Budh', 'Jumeraat', 'Juma', 'Hafta'];

export function MonthBanner({ ledger }: { ledger: Ledger }) {
  const { state, actions } = useData();
  const thisMonth = currentMonth();
  if (ledger.month !== thisMonth) {
    return (
      <div className="notice between" style={{ marginBottom: 16 }}>
        <span>
          Aap <strong>{formatMonth(ledger.month)}</strong> ka purana hisaab dekh rahe hain.
        </span>
        <button className="btn secondary small-btn" onClick={() => go('ghar')}>
          Is mahine par wapas
        </button>
      </div>
    );
  }
  if (ledger.row) return null;
  const prev = state.months.find((m) => m.month < thisMonth) ?? null;
  return (
    <div className="notice" style={{ marginBottom: 16 }}>
      <p>
        <strong>{formatMonth(thisMonth)}</strong> ka hisaab abhi shuru nahi hua.
      </p>
      <div className="row" style={{ marginTop: 10 }}>
        {prev ? (
          <button className="btn small-btn" onClick={() => actions.startMonth(thisMonth, prev)}>
            Naya mahina shuru karein
          </button>
        ) : null}
        <button className="btn secondary small-btn" onClick={() => go('update')}>
          Shuru se likhein
        </button>
      </div>
    </div>
  );
}

interface Slice {
  key: string;
  label: string;
  value: number;
  color: string;
}

const slices = (b: BudgetResult): Slice[] => [
  { key: 'goal', label: 'Fee / goal (is dafa)', value: b.goalsFunded, color: 'var(--s-goal)' },
  { key: 'emergency', label: 'Mushkil waqt ki bachat', value: b.emergency.funded, color: 'var(--s-emergency)' },
  { key: 'invest', label: 'Investment', value: b.investAmount, color: 'var(--s-invest)' },
  { key: 'spend', label: 'Kharch ke liye', value: b.spending, color: 'var(--s-spend)' },
];

/** Part-to-whole donut: where this period's money goes. The list beside it is the table view. */
function Donut({ b }: { b: BudgetResult }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const all = slices(b);
  const total = Math.max(b.afterExpenses, 0);
  const visible = all.filter((s) => s.value > 0);
  const r = 64;
  const c = 2 * Math.PI * r;
  const gap = visible.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <div className="donut" role="img" aria-label={visible.map((s) => `${s.label} ${rs(s.value)}`).join(', ') || 'Abhi koi raqam nahi'}>
        <svg viewBox="0 0 160 160" aria-hidden="true">
          <circle cx="80" cy="80" r={r} fill="none" stroke="rgba(15,34,48,0.08)" strokeWidth="18" />
          {total > 0
            ? visible.map((s) => {
                const len = (s.value / total) * c;
                const dash = Math.max(len - gap, 0.5);
                const el = (
                  <circle
                    key={s.key}
                    cx="80"
                    cy="80"
                    r={r}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="18"
                    strokeDasharray={`${dash} ${c - dash}`}
                    strokeDashoffset={-offset}
                    strokeLinecap="butt"
                    style={{ cursor: 'default' }}
                    onMouseMove={(e) => setTip({ x: e.clientX + 12, y: e.clientY + 14, text: `${s.label}: ${rs(s.value)} (${Math.round((s.value / total) * 100)}%)` })}
                    onMouseLeave={() => setTip(null)}
                  />
                );
                offset += len;
                return el;
              })
            : null}
        </svg>
        <div className="center">
          <span>
            <strong className="num">{rs(total)}</strong>
            <span className="small muted">kul bacha</span>
          </span>
        </div>
      </div>
      <div className="money-list">
        {all.map((s) => (
          <div className="money-row" key={s.key}>
            <span className="left">
              <span className="sw" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </span>
            <span className="num strong">{rs(s.value)}</span>
          </div>
        ))}
      </div>
      {tip ? (
        <div className="tip" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </div>
      ) : null}
    </div>
  );
}

export function HomePage({ ledger, now }: { ledger: Ledger; now: Date }) {
  const { state, actions } = useData();
  const { budget: b, plan, decision, why, profile } = ledger;
  const setPlan = (patch: Partial<typeof plan>) => actions.setPlan(ledger.month, { ...plan, ...patch });
  const pf = useMemo(() => portfolio(state.trades, state.quotes), [state.trades, state.quotes]);
  const clock = marketClock(now);
  const tone = TONE[decision.verdict];
  const isCurrent = ledger.month === currentMonth();
  const step = b.investCapacity >= 10_000 ? 1_000 : b.investCapacity >= 2_000 ? 100 : 50;
  const shortGoal = b.goalLines.find((l) => l.shortfall > 0);
  const greeting = profile.displayName ? `Assalam o Alaikum, ${profile.displayName}` : 'Assalam o Alaikum';
  const dayName = DAYS[new Date(`${ledger.today}T00:00:00Z`).getUTCDay()] ?? '';
  const open = pf.positions.filter((p) => p.quantity !== 0);
  const saveNow = b.goalsFunded + b.emergency.funded;
  const updateLink = () => go('update', { month: isCurrent ? null : ledger.month });

  const head = (
    <div className="page-head">
      <div>
        <h1>{greeting}</h1>
        <p>
          {dayName}, {formatDate(ledger.today)} · {formatMonth(ledger.month)} ka hisaab
        </p>
      </div>
      <div className="row head-actions">
        <button className="btn secondary" onClick={() => go('agla-qadam')}>
          Mera agla qadam
        </button>
        <button className="btn" onClick={updateLink}>
          <Icon name="edit" /> Hisaab update karein
        </button>
      </div>
    </div>
  );

  if (!ledger.hasEntry) {
    return (
      <>
        {head}
        <MonthBanner ledger={ledger} />
        <div className="hero" style={{ maxWidth: 560 }}>
          <p className="hero-label">Shuru karein</p>
          <p className="hero-num" style={{ fontSize: 28 }}>
            Aaj aap ke paas kitne paise hain?
          </p>
          <p style={{ opacity: 0.85 }}>Sirf ek raqam kaafi hai — jaise "mere paas Rs 8,000 bache hain". Baqi sab baad mein.</p>
          <button className="btn secondary" style={{ marginTop: 16 }} onClick={updateLink}>
            Pehli entry add karein
          </button>
        </div>
      </>
    );
  }

  const received = (id: string) => setPlan({ incomes: plan.incomes.map((i) => (i.id === id ? { ...i, status: 'received' as const } : i)) });

  return (
    <>
      {head}
      <MonthBanner ledger={ledger} />

      <div className="kpi-grid">
        <section className="hero kpi" aria-label="Kharch ke liye baqi">
          <div className="kpi-top">
            <span className="icon-dot">
              <Icon name="wallet" />
            </span>
          </div>
          <div>
            <p className="hero-label">Kharch ke liye baqi</p>
            <p className="hero-num num">{rs(b.spending)}</p>
            {b.daily !== null && b.days !== null ? (
              <p className="hero-daily">
                Roz <strong className="num">{rs(b.daily)}</strong>
                <span>
                  · {formatDate(plan.nextIncomeUncertain ? plan.lastUntilDate : plan.nextIncomeDate)} tak ({b.days} din)
                </span>
              </p>
            ) : (
              <p className="hero-daily">{b.daysStatus === 'passed' ? 'Agli income ki date guzar gayi — nayi likhein' : 'Agli income kab? Batayein to roz ka kharch banega'}</p>
            )}
          </div>
          <Explain>
            {why.spending} {why.daily}
          </Explain>
          <div className="hero-actions-mobile">
            <button className="btn" onClick={updateLink}>
              Hisaab update karein
            </button>
            <button className="btn ghost" onClick={() => go('agla-qadam')}>
              Mera agla qadam
            </button>
          </div>
        </section>

        <section className="card kpi">
          <div className="kpi-top">
            <span className="icon-dot">
              <Icon name="ledger" />
            </span>
            {b.afterExpenses < 0 ? <span className="badge stop">Kami</span> : null}
          </div>
          <div>
            <p className={`kpi-num num ${b.afterExpenses < 0 ? 'neg' : ''}`}>{rs(b.afterExpenses)}</p>
            <p className="kpi-label">Kharchon ke baad bacha</p>
            <p className="kpi-sub">{b.expectedIncome > 0 ? `+ ${rs(b.expectedIncome)} aane wala (abhi shamil nahi)` : 'Bills aur kharche nikal kar'}</p>
          </div>
          <Explain>{why.afterExpenses}</Explain>
        </section>

        <section className="card kpi">
          <div className="kpi-top">
            <span className="icon-dot">
              <Icon name="step" />
            </span>
            {b.goalsShortfall + b.emergency.shortfall > 0 ? <span className="badge stop">{rs(b.goalsShortfall + b.emergency.shortfall)} kam</span> : null}
          </div>
          <div>
            <p className="kpi-num num">{rs(saveNow)}</p>
            <p className="kpi-label">Is dafa bachana hai</p>
            <p className="kpi-sub">
              Fee/goal {rs(b.goalsFunded)} · Mushkil waqt {rs(b.emergency.funded)}
            </p>
          </div>
          <Explain>
            {why.goals} {why.emergency}
          </Explain>
        </section>

        <section className="card kpi">
          <div className="kpi-top">
            <span className="icon-dot">
              <Icon name="portfolio" />
            </span>
            {open.length > 0 && pf.missingDaily < open.length ? (
              <span className={`badge ${pf.dailyPnl >= 0 ? 'good' : 'stop'}`}>Aaj</span>
            ) : null}
          </div>
          <div>
            {open.length > 0 ? (
              <>
                <p className="kpi-num">{pf.missingDaily === open.length ? <PnL value={null} /> : <PnL value={pf.dailyPnl} />}</p>
                <p className="kpi-label">Investment par aaj</p>
                <p className="kpi-sub">
                  Shuru se: <PnL value={pf.missingTotal === pf.positions.length ? null : pf.totalPnl} />
                </p>
              </>
            ) : (
              <>
                <p className="kpi-num" style={{ fontSize: 20 }}>
                  Koi investment nahi
                </p>
                <p className="kpi-label">Investment par aaj</p>
                <p className="kpi-sub">
                  Misaal: {rs(1_000)} par ±2% = {signedRs(scenarioChange(1_000, 2), { decimals: false })} / {signedRs(scenarioChange(1_000, -2), { decimals: false })}
                </p>
              </>
            )}
          </div>
          <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => go('investment')}>
            {open.length > 0 ? 'Investment dekhein →' : 'Investment likhein →'}
          </button>
        </section>
      </div>

      {b.expectedEntries.length > 0 ? (
        <div className="notice" style={{ marginTop: 14 }}>
          {b.expectedEntries.map((e) => (
            <div className="between" key={e.id}>
              <span>
                <strong>Aane wali payment:</strong> {e.label || 'Payment'} <span className="num">{rs(e.amount)}</span>
                {e.expectedDate ? ` (${formatDate(e.expectedDate)})` : ''} — milne par hisaab mein judegi.
              </span>
              <button className="btn secondary small-btn" onClick={() => received(e.id)}>
                Mil gayi
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="home-grid" style={{ marginTop: 14 }}>
        <section className="card">
          <div className="card-head">
            <div>
              <p className="card-title">Yeh paisa kahan jaye?</p>
              <p className="card-sub">Is mahine ke {rs(Math.max(b.afterExpenses, 0))} ka hissa</p>
            </div>
          </div>
          <Donut b={b} />
          {shortGoal ? (
            <p className="small neg" style={{ marginTop: 10 }}>
              {shortGoal.label} ke liye is dafa {rs(shortGoal.needed)} chahiye — {rs(shortGoal.shortfall)} kam hain.
            </p>
          ) : null}
        </section>

        <section className={`card ${tone.tone}`}>
          <div className="card-head">
            <div>
              <p className="card-title">Kya abhi invest karoon?</p>
              <p className="card-sub">Sirf aap ke apne hisaab se</p>
            </div>
            <span className="status">
              <span className="dot" aria-hidden="true" />
              {tone.label}
            </span>
          </div>
          <p style={{ fontSize: 16.5, fontWeight: 600, lineHeight: 1.45 }}>{decision.headline}</p>
          {decision.reasons
            .filter((r) => !r.startsWith('Is mahine long-term'))
            .map((r) => (
              <p key={r} className="small" style={{ marginTop: 8, color: 'var(--ink-2)' }}>
                {r}
              </p>
            ))}

          {b.flexible > 0 && b.billsShortfall === 0 && b.goalsShortfall === 0 && b.emergency.shortfall === 0 ? (
            <div className="stack" style={{ marginTop: 16, gap: 14 }}>
              <MoneyInput
                label="Apne kharch ke liye kam az kam rakhein"
                value={plan.personalReserve}
                onChange={(v) => setPlan({ personalReserve: v })}
                hint="Yeh paisa investment mein nahi jayega."
              />
              <div className="field">
                <span>Investment ke liye alag karein</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(b.investCapacity, 0)}
                  step={step}
                  value={Math.min(b.investAmount, b.investCapacity)}
                  disabled={b.investCapacity <= 0}
                  aria-valuetext={rs(b.investAmount)}
                  onChange={(e) => setPlan({ investAmount: Number(e.target.value) })}
                />
                <div className="between small">
                  <span>
                    Alag: <strong className="num">{rs(b.investAmount)}</strong> / {rs(b.investCapacity)} tak
                  </span>
                  <span className="muted">
                    Kharch {rs(b.spending)}
                    {b.daily !== null ? ` · roz ${rs(b.daily)}` : ''}
                  </span>
                </div>
              </div>
            </div>
          ) : null}
          <Explain>{why.invest}</Explain>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn small-btn" onClick={() => go('investment', { tab: 'kahan' })}>
              Kahan invest karoon?
            </button>
          </div>
          <p className="tiny muted" style={{ marginTop: 12 }}>
            Market (PSX) abhi {clock.open ? 'khula hai' : 'band hai'}. Market ka haal is jawab ko nahi badalta.
          </p>
        </section>
      </div>

      <p className="footer-note">
        Yeh app aap ka apna hisaab dikhati hai. Yeh kisi khaas share ya fund ko khareedne ya bechne ka mashwara nahi deti — aisa mashwara sirf
        SECP-licensed advisor de sakta hai.
      </p>
    </>
  );
}
