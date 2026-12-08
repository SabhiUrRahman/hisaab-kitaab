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
import { Explain, MoneyInput, PnL } from './ui';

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

const ROWS = (b: BudgetResult) => [
  { key: 'goal', label: 'Fee / goal ke liye (is dafa)', value: b.goalsFunded, color: 'var(--s-goal)' },
  { key: 'emergency', label: 'Mushkil waqt ki bachat', value: b.emergency.funded, color: 'var(--s-emergency)' },
  { key: 'invest', label: 'Investment ke liye', value: b.investAmount, color: 'var(--s-invest)' },
  { key: 'spend', label: 'Kharch ke liye', value: b.spending, color: 'var(--s-spend)' },
];

function WhereMoneyGoes({ b }: { b: BudgetResult }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const rows = ROWS(b);
  const total = Math.max(b.afterExpenses, 0);
  const visible = rows.filter((r) => r.value > 0);
  return (
    <>
      <div
        className="alloc-bar"
        role="img"
        aria-label={total > 0 ? visible.map((r) => `${r.label} ${rs(r.value)}`).join(', ') : 'Abhi koi raqam nahi'}
      >
        {total <= 0 || visible.length === 0 ? (
          <div className="alloc-empty" />
        ) : (
          visible.map((r) => (
            <div
              key={r.key}
              className="alloc-seg"
              style={{ flexGrow: r.value, flexBasis: 0, background: r.color }}
              onMouseMove={(e) => setTip({ x: e.clientX + 12, y: e.clientY + 14, text: `${r.label}: ${rs(r.value)}` })}
              onMouseLeave={() => setTip(null)}
            />
          ))
        )}
      </div>
      <div className="money-list" style={{ marginTop: 6 }}>
        {rows.map((r) => (
          <div className="money-row" key={r.key}>
            <span className="left">
              <span className="sw" style={{ background: r.color }} aria-hidden="true" />
              {r.label}
            </span>
            <span className="num strong">{rs(r.value)}</span>
          </div>
        ))}
      </div>
      {tip ? (
        <div className="tip" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </div>
      ) : null}
    </>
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

  if (!ledger.hasEntry) {
    return (
      <>
        <MonthBanner ledger={ledger} />
        <div className="hero">
          <p className="hero-label">{greeting}</p>
          <p className="hero-num" style={{ fontSize: 30 }}>
            Shuru karein: aaj aap ke paas kitne paise hain?
          </p>
          <p style={{ opacity: 0.9 }}>Sirf ek raqam kaafi hai — jaise "mere paas Rs 8,000 bache hain". Baqi sab baad mein.</p>
          <div className="hero-actions">
            <button className="btn" onClick={() => go('update', { month: isCurrent ? null : ledger.month })}>
              Pehli entry add karein
            </button>
            <button className="btn ghost" onClick={() => go('agla-qadam')}>
              Mera agla qadam
            </button>
          </div>
        </div>
      </>
    );
  }

  const received = (id: string) => setPlan({ incomes: plan.incomes.map((i) => (i.id === id ? { ...i, status: 'received' as const } : i)) });
  const open = pf.positions.filter((p) => p.quantity !== 0);

  return (
    <>
      <MonthBanner ledger={ledger} />
      <p className="muted" style={{ marginBottom: 10 }}>
        {greeting} · {formatMonth(ledger.month)} ka hisaab
      </p>

      <section className="hero" aria-label="Kharch ke liye baqi">
        <p className="hero-label">Kharch ke liye baqi</p>
        <p className="hero-num num">{rs(b.spending)}</p>
        {b.daily !== null && b.days !== null ? (
          <p className="hero-daily">
            Roz ka kharch <strong className="num">{rs(b.daily)}</strong>
            <span style={{ opacity: 0.85 }}>
              {formatDate(plan.nextIncomeUncertain ? plan.lastUntilDate : plan.nextIncomeDate)} tak ({b.days} din)
            </span>
          </p>
        ) : (
          <p className="hero-daily">{b.daysStatus === 'passed' ? 'Agli income ki date guzar gayi — nayi date likhein.' : 'Agli income kab aayegi? Batayein to roz ka kharch nikal aayega.'}</p>
        )}
        <Explain>
          {why.spending} {why.daily}
        </Explain>
        <div className="hero-actions">
          <button className="btn" onClick={() => go('update', { month: isCurrent ? null : ledger.month })}>
            Hisaab update karein
          </button>
          <button className="btn ghost" onClick={() => go('agla-qadam')}>
            Mera agla qadam
          </button>
        </div>
      </section>

      {b.expectedEntries.length > 0 ? (
        <div className="notice" style={{ marginTop: 16 }}>
          {b.expectedEntries.map((e) => (
            <div className="between" key={e.id}>
              <span>
                <strong>Aane wali payment:</strong> {e.label || 'Payment'} <span className="num">{rs(e.amount)}</span>
                {e.expectedDate ? ` (${formatDate(e.expectedDate)})` : ''} — mil jaye to hisaab mein judegi.
              </span>
              <button className="btn secondary small-btn" onClick={() => received(e.id)}>
                Mil gayi
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="home-grid" style={{ marginTop: 18 }}>
        <div className="stack">
          <section className="card">
            <p className="card-q">
              <span className="qn">1</span>Kharchon ke baad mere paas kitna bacha?
            </p>
            <p className={`answer num ${b.afterExpenses < 0 ? 'neg' : ''}`}>{rs(b.afterExpenses)}</p>
            <p className="answer-sub">
              {b.afterExpenses < 0 ? `Bills aap ke paas mojood paison se ${rs(b.billsShortfall)} zyada hain.` : 'Bills aur kharche nikal kar.'}
            </p>
            {b.expectedIncome > 0 ? <p className="small muted">Aane wali payment {rs(b.expectedIncome)} abhi shamil nahi.</p> : null}
            <Explain>{why.afterExpenses}</Explain>
          </section>

          <section className="card">
            <p className="card-q">
              <span className="qn">2</span>Yeh paisa kahan jaye?
            </p>
            <WhereMoneyGoes b={b} />
            {shortGoal ? (
              <p className="small neg" style={{ marginTop: 8 }}>
                {shortGoal.label} ke liye is dafa {rs(shortGoal.needed)} chahiye — {rs(shortGoal.shortfall)} kam hain.
              </p>
            ) : null}
            <Explain>
              {why.goals} {why.emergency}
            </Explain>
          </section>
        </div>

        <div className="stack">
          <section className={`card ${tone.tone}`}>
            <p className="card-q">
              <span className="qn">3</span>Kya abhi invest karoon?
            </p>
            <span className="status">
              <span className="dot" aria-hidden="true" />
              {tone.label}
            </span>
            <p style={{ marginTop: 12, fontSize: 17, fontWeight: 600, lineHeight: 1.45 }}>{decision.headline}</p>
            {decision.reasons.filter((r) => !r.startsWith('Is mahine long-term')).map((r) => (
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
                      Kharch: <span className="num">{rs(b.spending)}</span>
                      {b.daily !== null ? ` · roz ${rs(b.daily)}` : ''}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
            <Explain>{why.invest}</Explain>
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn secondary small-btn" onClick={() => go('investment', { tab: 'kahan' })}>
                Kahan invest karoon?
              </button>
            </div>
            <p className="tiny muted" style={{ marginTop: 12 }}>
              Market (PSX) abhi {clock.open ? 'khula hai' : 'band hai'}. Market ka haal is faisle ko nahi badalta — yeh sirf aap ke apne hisaab par hai.
            </p>
          </section>

          <section className="card">
            <p className="card-q">
              <span className="qn">4</span>Meri investment par aaj kitna faida ya nuqsan?
            </p>
            {open.length > 0 ? (
              <>
                <p className="answer">{pf.missingDaily === open.length ? <PnL value={null} /> : <PnL value={pf.dailyPnl} />}</p>
                <p className="answer-sub">
                  Kul faida/nuqsan: <PnL value={pf.missingTotal === pf.positions.length ? null : pf.totalPnl} /> · Abhi value:{' '}
                  <span className="num strong">{pf.missingValue === open.length ? '—' : rs(pf.marketValue)}</span>
                </p>
                {pf.missingDaily > 0 ? <p className="small muted">Kuch investments ki aaj ki qeemat nahi daali gayi.</p> : null}
              </>
            ) : (
              <>
                <p className="answer" style={{ fontSize: 22 }}>
                  Abhi koi investment nahi
                </p>
                <p className="answer-sub">
                  Misaal: {rs(1_000)} lagayein aur qeemat 2% upar jaye to {signedRs(scenarioChange(1_000, 2), { decimals: false })}, 2% neeche
                  jaye to {signedRs(scenarioChange(1_000, -2), { decimals: false })} (fees se pehle, sirf andaza).
                </p>
              </>
            )}
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn secondary small-btn" onClick={() => go('investment')}>
                {open.length > 0 ? 'Investment dekhein' : 'Investment likhein'}
              </button>
            </div>
          </section>
        </div>
      </div>

      <p className="footer-note">
        Yeh app aap ka apna hisaab dikhati hai. Yeh kisi khaas share ya fund ko khareedne ya bechne ka mashwara nahi deti — aisa mashwara sirf
        SECP-licensed advisor de sakta hai.
      </p>
    </>
  );
}
