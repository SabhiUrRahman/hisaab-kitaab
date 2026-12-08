import { useState } from 'react';
import { DEFAULT_PROFILE } from '../data/repo';
import { currentMonth, useData } from '../data/store';
import { emptyPlan, type MonthPlan } from '../lib/budget';
import { addDays, todayPKT } from '../lib/dates';
import { DateInput, MoneyInput } from './ui';

/** First sign-in: one question for a first useful result. Everything else can come later. */
export function Onboarding({ onSignOut }: { onSignOut: () => void }) {
  const { actions } = useData();
  const [cash, setCash] = useState(0);
  const [nextDate, setNextDate] = useState<string | null>(null);
  const [unknown, setUnknown] = useState(false);
  const [days, setDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayPKT();

  async function start() {
    setBusy(true);
    setError(null);
    const plan: MonthPlan = {
      ...emptyPlan(),
      cashNow: cash,
      nextIncomeDate: unknown ? null : nextDate,
      nextIncomeUncertain: unknown,
      lastUntilDate: unknown && days ? addDays(today, days) : null,
    };
    try {
      await actions.createAccount({ ...DEFAULT_PROFILE, payday: !unknown && nextDate ? Number(nextDate.slice(8, 10)) : null }, currentMonth(), plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: 14 }}>
      <div className="panel wizard" style={{ maxWidth: 680 }}>
        <div className="brand" style={{ padding: '0 0 24px' }}>
          <span className="logo">Rs</span>
          Hisaab Kitaab
        </div>
        <p className="muted">Khush aamdeed! Sirf ek sawal se shuru karte hain.</p>
        <h1 className="step-q" style={{ marginTop: 6 }}>
          Aaj aap ke paas kitne paise hain?
        </h1>
        <p className="step-help">Jo kharche ho chuke, un ke baad jo bacha hai — wallet, bank, JazzCash / Easypaisa sab mila kar.</p>
        <MoneyInput big hideLabel label="Mere paas abhi hain" value={cash} onChange={setCash} autoFocus />

        <div className="card flat stack" style={{ marginTop: 20 }}>
          <p className="strong">Agli salary ya paise kab aayenge? (optional)</p>
          {!unknown ? (
            <DateInput label="Tareekh" value={nextDate} onChange={setNextDate} hint="Is se roz ka kharch nikalta hai." />
          ) : (
            <div className="chips">
              {[7, 10, 15, 20, 30].map((d) => (
                <button key={d} type="button" className="chip" aria-pressed={days === d} onClick={() => setDays(d)}>
                  {d} din
                </button>
              ))}
            </div>
          )}
          <label className="check">
            <input type="checkbox" checked={unknown} onChange={(e) => setUnknown(e.target.checked)} />
            Pakka nahi pata
          </label>
        </div>

        {error ? (
          <div className="notice error" role="alert" style={{ marginTop: 16 }}>
            Save nahi hua: {error}
          </div>
        ) : null}

        <div className="wizard-nav">
          <button className="btn" disabled={cash <= 0 || busy} onClick={() => void start()}>
            {busy ? 'Save ho raha hai…' : 'Mera hisaab dikhayein'}
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 14, textAlign: 'center' }}>
          Salary se hisaab karna ho, ya fee aur goals likhne hon — yeh sab agli screen se "Hisaab update" mein.{' '}
          <button className="link-btn" onClick={onSignOut}>
            Sign out
          </button>
        </p>
      </div>
    </div>
  );
}
