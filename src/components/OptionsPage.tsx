import { useState } from 'react';
import { useData } from '../data/store';
import type { Ledger } from '../data/useLedger';
import { formatDate } from '../lib/dates';
import { rs, signedRs } from '../lib/money';
import { MARKET_FACTS, OPTIONS, oneYearEstimate, realReturn, SRC, type InvestOption, type Source } from '../lib/options';
import { scenarioChange } from '../lib/portfolio';
import { MoneyInput } from './ui';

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

const RISK = ['', 'Bahut kam', 'Kam', 'Zyada', 'Sab se zyada'];

function OptionRow({ o, amount }: { o: InvestOption; amount: number }) {
  const est = oneYearEstimate(amount, o);
  return (
    <tr>
      <td style={{ minWidth: 200 }}>
        <strong>{o.name}</strong>
        {o.shariah ? (
          <span style={{ display: 'block', marginTop: 2 }}>
            <span className="tag live">Shariah-compliant</span>{' '}
            {o.shariahSource ? (
              <a className="tiny" href={o.shariahSource.url} target="_blank" rel="noreferrer">
                classification
              </a>
            ) : null}
          </span>
        ) : null}
        <div style={{ marginTop: 4 }}>
          <SourceLinks sources={o.sources} />
        </div>
      </td>
      <td className="small" style={{ minWidth: 150 }}>
        {o.liquidity}
      </td>
      <td className="small" style={{ minWidth: 150 }}>
        <strong>{RISK[o.riskLevel]}.</strong> {o.risk}
      </td>
      <td className="small" style={{ minWidth: 180 }}>
        {o.fees}
      </td>
      <td className="small" style={{ minWidth: 120 }}>
        {o.horizon}
        {o.minimum > 0 ? <div className="tiny muted">Minimum {rs(o.minimum)}</div> : null}
      </td>
      <td className="small" style={{ minWidth: 190 }}>
        {est.rows.length > 0 ? (
          <>
            {est.rows.map((r) => (
              <div key={r.label}>
                {r.label}: <span className="num">{r.pct.toFixed(2)}%</span>
                {amount > 0 ? (
                  <>
                    {' '}
                    → <span className="num">{signedRs(r.beforeTax, { decimals: false })}</span>
                    <span className="tiny muted"> /saal, tax se pehle{r.fixed ? '' : ', guarantee nahi'}</span>
                  </>
                ) : null}
              </div>
            ))}
            {est.belowMinimum && amount > 0 ? <div className="tiny neg">Aapki raqam minimum se kam hai.</div> : null}
          </>
        ) : amount > 0 && o.group === 'equity' ? (
          <div>
            Scenario ±10%: <span className="num">{signedRs(scenarioChange(amount, 10), { decimals: false })}</span> /{' '}
            <span className="num">{signedRs(scenarioChange(amount, -10), { decimals: false })}</span>
            <div className="tiny muted">Sirf misaal — asal result is se bahut alag ho sakta hai.</div>
          </div>
        ) : (
          <span className="muted">—</span>
        )}
        {o.rateNote ? <div className="tiny muted" style={{ marginTop: 4 }}>{o.rateNote}</div> : null}
      </td>
    </tr>
  );
}

export function OptionsPage({ ledger }: { ledger: Ledger }) {
  const { state, actions } = useData();
  const shariahOnly = state.profile?.shariahOnly ?? false;
  const [amount, setAmount] = useState(ledger.budget.investAmount > 0 ? ledger.budget.investAmount : ledger.budget.investCapacity);
  const list = OPTIONS.filter((o) => !shariahOnly || o.shariah || o.group === 'equity');
  const { policyRate, cpi } = MARKET_FACTS;

  return (
    <>
      <h1 className="page-title">Kahan invest kar sakta hoon?</h1>
      <p className="page-sub">
        Pakistan ke aam options ka muqabla — paisa kitni jaldi nikalta hai, nuqsan ka kya risk hai, fees kya hain, aur kis muddat ke goal ke liye
        hai. Yeh aam maloomat hai, kisi khaas fund ya share ka mashwara nahi.
      </p>

      <section className="section" style={{ marginTop: 0 }}>
        <div className="grid-fields" style={{ alignItems: 'end' }}>
          <MoneyInput
            label="Kitni raqam ka muqabla karein"
            value={amount}
            onChange={setAmount}
            hint={`Is mahine aapki long-term gunjaish: ${rs(ledger.budget.investCapacity)}`}
          />
          <label className="check" style={{ paddingBottom: 10 }}>
            <input type="checkbox" checked={shariahOnly} onChange={(e) => actions.updateProfile({ shariahOnly: e.target.checked })} />
            Sirf Shariah-compliant options
          </label>
        </div>
        <div className="notice" style={{ marginTop: 14 }}>
          SBP policy rate <span className="num">{policyRate.pct}%</span> ({formatDate(policyRate.effective)} se; agla faisla{' '}
          {formatDate(policyRate.nextReview)}) · Mehngai (CPI) <span className="num">{cpi.pct}%</span> saalana ({cpi.month}). Kisi option ka asal
          (inflation ke baad) faida taqreeban rate − inflation hota hai: misal 10.5% par asal faida ≈{' '}
          <span className="num">{realReturn(10.5, cpi.pct).toFixed(2)}%</span>.
          <div style={{ marginTop: 4 }}>
            <SourceLinks sources={[policyRate.source, cpi.source]} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="table-scroll">
          <table className="ledger">
            <thead>
              <tr>
                <th>Option</th>
                <th>Paisa kab nikle</th>
                <th>Loss ka risk</th>
                <th>Fees / tax</th>
                <th>Kis muddat ke liye</th>
                <th>Rate · aapki raqam par</th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => (
                <OptionRow key={o.id} o={o} amount={amount} />
              ))}
            </tbody>
          </table>
        </div>
        {shariahOnly ? (
          <p className="tiny muted" style={{ marginTop: 8 }}>
            Equity options mein Shariah-compliant shares aur funds bhi hain: shares ke liye KMI All Share Index (PSX aur Meezan Bank, SECP ki screening
            methodology), funds ke liye MUFAP ki Shariah-compliant categories.
          </p>
        ) : null}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Aam usool</h2>
        </div>
        <ul className="small" style={{ margin: 0, paddingLeft: 18, maxWidth: '80ch' }}>
          <li>Pehle emergency fund: 3–6 mahine ka kharch (freelancers ke liye zyada), jaldi nikalne wali jagah — savings account ya money market fund.</li>
          <li>Jo paisa 1 saal ke andar chahiye (jaise fee), woh shares mein na lagayein.</li>
          <li>Shares/equity funds sirf 5+ saal ke liye; chhoti raqam se shuru karke har mahine thora thora lagana (fixed amount) ek aam tareeqa hai.</li>
          <li>Kisi ki tip ya afwah par ek company mein saara paisa na lagayein.</li>
          <li>Rates badalte rehte hain — invest karne se pehle source par taaza rate check karein.</li>
        </ul>
      </section>

      <p className="footer-note">
        Kisi khaas security (share, fund) ko khareedne ya bechne ki personalized recommendation dene ke liye SECP licence zaroori hai — investment
        adviser (NBFC Rules 2003 / NBFC &amp; NE Regulations 2008) ya registered research analyst (Research Analyst Regulations 2015). Yeh dashboard
        aisa licence nahi rakhta, is liye yeh feature band hai. <SourceLinks sources={[SRC.secpAdviser, SRC.secpRa]} />
      </p>
    </>
  );
}
