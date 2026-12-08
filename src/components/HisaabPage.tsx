import { currentMonth, useData } from '../data/store';
import type { Ledger } from '../data/useLedger';
import { formatDate, formatMonth, formatTimePKT } from '../lib/dates';
import type { Verdict } from '../lib/decision';
import { rs } from '../lib/money';
import { marketClock, PSX_HOURS_SOURCE } from '../lib/psx';
import { AllocationBar } from './AllocationBar';
import { go } from './Shell';
import { Explain, MoneyInput } from './ui';

const VERDICT_KICKER: Record<Verdict, { text: string; tone: '' | 'wait' | 'stop' }> = {
  start: { text: 'Shuru karein', tone: 'wait' },
  need_date: { text: 'Pehle ek baat batayein', tone: 'wait' },
  bills_short: { text: 'Abhi nahi — bills pehle', tone: 'stop' },
  goal_short: { text: 'Abhi nahi — goal pehle', tone: 'stop' },
  emergency_short: { text: 'Abhi nahi — emergency pehle', tone: 'stop' },
  no_room: { text: 'Is mahine gunjaish nahi', tone: 'wait' },
  set_reserve: { text: 'Gunjaish hai — apna kharch tay karein', tone: '' },
  invest_ok: { text: 'Haan, itni gunjaish hai', tone: '' },
};

export function MonthBanner({ ledger }: { ledger: Ledger }) {
  const { state, actions } = useData();
  const thisMonth = currentMonth();
  if (ledger.month !== thisMonth) {
    return (
      <div className="month-banner">
        <span>
          Aap <strong>{formatMonth(ledger.month)}</strong> ka hisaab dekh rahe hain.
        </span>
        <button className="btn btn-line btn-sm" onClick={() => go('hisaab')}>
          Is mahine par wapas
        </button>
      </div>
    );
  }
  if (ledger.row) return null;
  const prev = state.months.find((m) => m.month < thisMonth) ?? null;
  return (
    <div className="month-banner">
      <span>
        <strong>{formatMonth(thisMonth)}</strong> ka hisaab abhi shuru nahi hua.
        {prev ? ` Pichhla hisaab ${formatMonth(prev.month)} ka hai.` : ''}
      </span>
      <span className="row">
        {prev ? (
          <button className="btn btn-sm" onClick={() => actions.startMonth(thisMonth, prev)}>
            {prev.plan.mode === 'salary' ? 'Pichhle mahine ke kharchon se shuru karein' : 'Naya mahina shuru karein'}
          </button>
        ) : null}
        <button className="btn btn-line btn-sm" onClick={() => go('update')}>
          Khaali shuru karein
        </button>
      </span>
    </div>
  );
}

function MarketPanel({ now }: { now: Date }) {
  const clock = marketClock(now);
  return (
    <section className="section" aria-labelledby="market-h">
      <div className="section-head">
        <h2 id="market-h">Market ka aaj ka haal</h2>
        <span className="tag manual">Manual mode</span>
      </div>
      <dl className="market">
        <dt>PSX</dt>
        <dd>
          <span className={`dot ${clock.open ? 'open' : ''}`} aria-hidden="true" />
          {clock.status}
          <div className="tiny muted">
            Aaj ({clock.weekday}): {clock.todayHours} · abhi {formatTimePKT(now)} PKT · chhuttiyan shamil nahi ·{' '}
            <a href={PSX_HOURS_SOURCE.url} target="_blank" rel="noreferrer">
              timings source
            </a>
          </div>
        </dd>
        <dt>KSE-100</dt>
        <dd>
          <span className="tag na">Data unavailable</span>
          <div className="tiny muted">Licensed PSX price feed abhi connected nahi, is liye index ya live prices nahi dikhaye jaate.</div>
        </dd>
        <dt>Aapke assets</dt>
        <dd className="small">
          Prices aap portfolio mein khud daalte hain — har price par "Manual price" aur uski date likhi hoti hai.{' '}
          <a href="#/portfolio">Portfolio</a>
        </dd>
      </dl>
      <p className="tiny muted" style={{ marginTop: 10 }}>
        Market ka haal aapki gunjaish nahi badalta. Upar wala jawab sirf aapke apne hisaab se bana hai.
      </p>
    </section>
  );
}

export function HisaabPage({ ledger, now }: { ledger: Ledger; now: Date }) {
  const { actions } = useData();
  const { budget: b, plan, decision, why, nearest } = ledger;
  const setPlan = (patch: Partial<typeof plan>) => actions.setPlan(ledger.month, { ...plan, ...patch });
  const kicker = VERDICT_KICKER[decision.verdict];
  const step = b.investCapacity >= 5_000 ? 500 : 100;

  if (!ledger.hasEntry) {
    return (
      <>
        <MonthBanner ledger={ledger} />
        <section className="section" style={{ marginTop: 0 }}>
          <p className="label">Kharch ke liye baqi</p>
          <p className="fig" style={{ fontSize: 40, fontWeight: 600, margin: '6px 0 10px' }}>
            —
          </p>
          <p className="page-sub">Is mahine ki koi entry nahi. Sirf ek raqam se shuru karein — jaise "mere paas Rs 8,000 bache hain".</p>
          <div className="row">
            <button className="btn" onClick={() => go('update', ledger.month === currentMonth() ? null : ledger.month)}>
              Apni pehli entry add karein
            </button>
            <button className="btn btn-line" onClick={() => go('agla-qadam')}>
              Mera agla qadam
            </button>
          </div>
        </section>
      </>
    );
  }

  const received = (id: string) =>
    setPlan({ incomes: plan.incomes.map((i) => (i.id === id ? { ...i, status: 'received' as const } : i)) });

  return (
    <>
      <MonthBanner ledger={ledger} />

      <section className="hero" aria-label="Khulasa">
        <div className="hero-main">
          <p className="label">Kharch ke liye baqi</p>
          <p className={`big ${b.spending === 0 && b.afterExpenses <= 0 ? 'neg' : ''}`}>{rs(b.spending)}</p>
          <p className="sub">
            {b.daily !== null && b.days !== null ? (
              <>
                Roz ka budget <strong className="num">{rs(b.daily)}</strong> · agli income tak {b.days} din
              </>
            ) : b.daysStatus === 'passed' ? (
              'Agli income ki date guzar chuki — nayi date daalein.'
            ) : (
              'Agli income ki date batayein to roz ka budget banega.'
            )}
          </p>
          <Explain>
            {why.spending} {why.daily}
          </Explain>
          <div className="mobile-first-actions">
            <button className="btn" onClick={() => go('update')}>
              Hisaab update karein
            </button>
            <button className="btn btn-line" onClick={() => go('agla-qadam')}>
              Mera agla qadam
            </button>
          </div>
        </div>
        <div className="hero-side">
          <div className="figure">
            <span className="label">Kharchon ke baad bacha</span>
            <span className={`fig ${b.afterExpenses < 0 ? 'neg' : ''}`}>{rs(b.afterExpenses)}</span>
            {b.expectedIncome > 0 ? <span className="note">+ {rs(b.expectedIncome)} expected (abhi shamil nahi)</span> : null}
            <Explain>{why.afterExpenses}</Explain>
          </div>
          <div className="figure">
            <span className="label">Is dafa ki zaroori saving</span>
            <span className="fig">{rs(b.goalsNeeded)}</span>
            {b.goalsShortfall > 0 ? <span className="note neg">Kami: {rs(b.goalsShortfall)}</span> : null}
            <Explain>{why.goals}</Explain>
          </div>
          <div className="figure">
            <span className="label">Emergency bachat (is dafa)</span>
            <span className="fig">{rs(b.emergency.funded)}</span>
            {ledger.profile.emergencySaved > 0 ? <span className="note">Ab tak jama: {rs(ledger.profile.emergencySaved)}</span> : null}
            <Explain>{why.emergency}</Explain>
          </div>
          <div className="figure">
            <span className="label">Qareebi goal</span>
            {nearest ? (
              <>
                <span className="fig">{rs(nearest.remaining)}</span>
                <span className="note">
                  {nearest.label}
                  {nearest.deadline ? ` · ${formatDate(nearest.deadline)} tak` : ''}
                </span>
                <Explain>
                  {nearest.label}: {rs(nearest.remaining)} baqi
                  {nearest.opportunities !== null ? `, ${nearest.opportunities} mauqe (aaj samet)` : ''}. Is dafa: {rs(nearest.needed)}
                  {nearest.done ? ' — alag ho chuka.' : '.'}
                </Explain>
              </>
            ) : (
              <>
                <span className="fig">—</span>
                <span className="note">
                  <a href="#/update">Fee ya goal add karein</a>
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {b.expectedEntries.length > 0 ? (
        <div className="notice" style={{ marginTop: 18 }}>
          <strong>Expected payment:</strong>{' '}
          {b.expectedEntries.map((e, i) => (
            <span key={e.id}>
              {i > 0 ? ' · ' : ''}
              {e.label || 'Payment'} <span className="num">{rs(e.amount)}</span>
              {e.expectedDate ? ` (${formatDate(e.expectedDate)})` : ''}{' '}
              <button className="btn-text" onClick={() => received(e.id)}>
                Mil gaya
              </button>
            </span>
          ))}
          <div className="tiny muted">Jab tak payment mil na jaye, yeh available raqam mein shamil nahi.</div>
        </div>
      ) : null}

      <div className="cols">
        <section className="section" aria-labelledby="breakdown-h">
          <div className="section-head">
            <h2 id="breakdown-h">Raqam ka breakdown</h2>
            <button className="btn btn-line btn-sm" onClick={() => go('update', ledger.month === currentMonth() ? null : ledger.month)}>
              Hisaab update karein
            </button>
          </div>
          <div className="table-scroll">
            <table className="ledger">
              <tbody>
                <tr>
                  <td>{plan.mode === 'salary' ? 'Take-home salary' : 'Aaj ka balance (kharchon ke baad)'}</td>
                  <td className="r num">{rs(b.base)}</td>
                </tr>
                {b.receivedIncome > 0 ? (
                  <tr>
                    <td>+ {plan.mode === 'salary' ? 'Doosri income (mil chuki)' : 'Baad mein mili income'}</td>
                    <td className="r num">{rs(b.receivedIncome)}</td>
                  </tr>
                ) : null}
                {b.obligationsTotal - b.setAsideTotal > 0 ? (
                  <tr>
                    <td>
                      − {plan.mode === 'salary' ? 'Kharche' : 'Abhi dene wale bills / qist'} ({plan.obligations.filter((o) => o.kind !== 'set_aside').length})
                    </td>
                    <td className="r num">{rs(-(b.obligationsTotal - b.setAsideTotal))}</td>
                  </tr>
                ) : null}
                {b.setAsideTotal > 0 ? (
                  <tr>
                    <td>− Goals ke liye pehle hi alag kiya</td>
                    <td className="r num">{rs(-b.setAsideTotal)}</td>
                  </tr>
                ) : null}
                <tr className="subtotal">
                  <td>Kharchon ke baad bacha</td>
                  <td className={`r num ${b.afterExpenses < 0 ? 'neg' : ''}`}>{rs(b.afterExpenses)}</td>
                </tr>
                {b.goalLines
                  .filter((l) => l.needed > 0)
                  .map((l) => (
                    <tr key={l.key} className="indent">
                      <td>
                        <span className="swatch" style={{ background: 'var(--s-goal)' }} aria-hidden="true" />− {l.label} (is dafa)
                        {l.shortfall > 0 ? <span className="neg small"> · kami {rs(l.shortfall)}</span> : null}
                      </td>
                      <td className="r num">{rs(-l.funded)}</td>
                    </tr>
                  ))}
                {b.emergency.needed > 0 ? (
                  <tr className="indent">
                    <td>
                      <span className="swatch" style={{ background: 'var(--s-emergency)' }} aria-hidden="true" />− Emergency bachat
                      {b.emergency.shortfall > 0 ? <span className="neg small"> · kami {rs(b.emergency.shortfall)}</span> : null}
                    </td>
                    <td className="r num">{rs(-b.emergency.funded)}</td>
                  </tr>
                ) : null}
                <tr className="subtotal">
                  <td>Flexible</td>
                  <td className="r num">{rs(b.flexible)}</td>
                </tr>
                <tr className="indent">
                  <td>
                    <span className="swatch" style={{ background: 'var(--s-invest)' }} aria-hidden="true" />− Investment ke liye alag
                  </td>
                  <td className="r num">{rs(-b.investAmount)}</td>
                </tr>
                <tr className="total">
                  <td>
                    <span className="swatch" style={{ background: 'var(--s-spend)' }} aria-hidden="true" />
                    Kharch ke liye baqi
                  </td>
                  <td className="r num">{rs(b.spending)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <AllocationBar b={b} />
          {b.billsShortfall > 0 ? (
            <div className="notice error" style={{ marginTop: 10 }}>
              Bills aur qist aapke paas maujood raqam se {rs(b.billsShortfall)} zyada hain.
            </div>
          ) : null}
        </section>

        <div>
          <section className="section" aria-labelledby="invest-h">
            <div className="section-head">
              <h2 id="invest-h">Abhi invest karoon?</h2>
              <a className="small" href="#/invest">
                Kahan invest kar sakta hoon?
              </a>
            </div>
            <div className={`verdict ${kicker.tone}`}>
              <span className="kicker">{kicker.text}</span>
              <h3>{decision.headline}</h3>
              {decision.reasons.length > 0 ? (
                <ul className="small">
                  {decision.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="capacity">
              <span>Long-term investment ki gunjaish (is mahine)</span>
              <span className="fig">{rs(b.investCapacity)}</span>
            </div>
            <Explain>{why.invest}</Explain>

            <div className="stack" style={{ marginTop: 14 }}>
              <MoneyInput
                label="Agli income tak apne kharch ke liye kam az kam"
                value={plan.personalReserve}
                onChange={(v) => setPlan({ personalReserve: v })}
                hint="Yeh raqam investment mein nahi jayegi."
              />
              <div className="field">
                <span>Is mahine investment ke liye alag karein</span>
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
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="num">{rs(b.investAmount)}</span>
                  <span className="small muted">
                    Kharch ke liye: <span className="num">{rs(b.spending)}</span>
                    {b.daily !== null ? (
                      <>
                        {' '}
                        · roz <span className="num">{rs(b.daily)}</span>
                      </>
                    ) : null}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <MarketPanel now={now} />
        </div>
      </div>

      <p className="footer-note">
        Yeh dashboard aapka apna hisaab dikhata hai; amounts code calculate karta hai. Yeh kisi khaas share, fund ya security ko khareedne ya
        bechne ka mashwara nahi — aisi personalized recommendation sirf SECP-licensed investment advisor de sakta hai, aur yeh feature tab tak
        band hai.
      </p>
    </>
  );
}
