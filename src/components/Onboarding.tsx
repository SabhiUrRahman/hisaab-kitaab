import { useState } from 'react';
import { DEFAULT_PROFILE } from '../data/repo';
import { currentMonth, useData } from '../data/store';
import { emptyPlan, type MonthPlan } from '../lib/budget';
import { addDays, todayPKT } from '../lib/dates';
import { rs } from '../lib/money';
import { DateInput, MoneyInput, NumberInput } from './ui';

/** First sign-in: only what is needed for a first useful result. Everything else can come later. */
export function Onboarding({ onSignOut }: { onSignOut: () => void }) {
  const { actions } = useData();
  const [mode, setMode] = useState<'leftover' | 'salary'>('leftover');
  const [cash, setCash] = useState(0);
  const [salary, setSalary] = useState(0);
  const [expenses, setExpenses] = useState(0);
  const [nextDate, setNextDate] = useState<string | null>(null);
  const [unknownDate, setUnknownDate] = useState(false);
  const [days, setDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = todayPKT();
  const ready = mode === 'leftover' ? cash > 0 : salary > 0;

  async function start() {
    setBusy(true);
    setError(null);
    const plan: MonthPlan = {
      ...emptyPlan(),
      mode,
      cashNow: mode === 'leftover' ? cash : 0,
      takeHome: mode === 'salary' ? salary : 0,
      obligations: mode === 'salary' && expenses > 0 ? [{ id: crypto.randomUUID(), label: 'Mahine ke kharche', category: 'other', amount: expenses, kind: 'expense' }] : [],
      nextIncomeDate: unknownDate ? null : nextDate,
      nextIncomeUncertain: unknownDate,
      lastUntilDate: unknownDate && days ? addDays(today, days) : null,
    };
    const payday = !unknownDate && nextDate ? Number(nextDate.slice(8, 10)) : null;
    try {
      await actions.createAccount({ ...DEFAULT_PROFILE, payday }, currentMonth(), plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div className="onboard">
      <p className="label">Pehla qadam</p>
      <h1 className="page-title" style={{ fontSize: 28, marginTop: 6 }}>
        Aaj aap ke paas kitne paise hain?
      </h1>
      <p className="page-sub">Bas itna kaafi hai. Goals, fee, portfolio aur baqi cheezein baad mein add kar sakte hain.</p>

      <div className="section" style={{ marginTop: 0 }}>
        {mode === 'leftover' ? (
          <div className="stack">
            <MoneyInput
              label="Mere paas kharchon ke baad itna bacha hai"
              value={cash}
              onChange={setCash}
              autoFocus
              hint="Jaise Rs 8,000. Jo bills abhi dene hain, woh agle page par alag add ho sakte hain."
            />
            <button type="button" className="btn-text" style={{ alignSelf: 'flex-start' }} onClick={() => setMode('salary')}>
              Ya: meri salary se hisaab nikalein
            </button>
          </div>
        ) : (
          <div className="stack">
            <div className="grid-fields">
              <MoneyInput label="Is mahine ki take-home salary" value={salary} onChange={setSalary} autoFocus />
              <MoneyInput label="Mahine ke kharche (kul andaza)" value={expenses} onChange={setExpenses} hint="Kiraya, rashan, bijli, transport, fee… baad mein alag alag likh sakte hain." />
            </div>
            {salary > 0 ? (
              <p className="small">
                Kharchon ke baad: <span className="num">{rs(salary - expenses)}</span>
              </p>
            ) : null}
            <p className="tiny muted">Mahine ke beech mein hain aur salary mil chuki hai? To aaj ka balance wala option behtar hai — pehle mili salary dobara add nahi hoti.</p>
            <button type="button" className="btn-text" style={{ alignSelf: 'flex-start' }} onClick={() => setMode('leftover')}>
              Wapas: sirf bachi raqam enter karein
            </button>
          </div>
        )}
      </div>

      <div className="section">
        <div className="stack">
          <p className="label">Agli income (optional)</p>
          {!unknownDate ? (
            <DateInput label="Agli salary / pocket money / payment kab aayegi?" value={nextDate} onChange={setNextDate} hint="Is se roz ka budget banta hai." />
          ) : (
            <NumberInput label="Yeh paisa kitne din chalana hai?" value={days} onChange={setDays} min={1} max={120} allowEmpty />
          )}
          <label className="check small">
            <input type="checkbox" checked={unknownDate} onChange={(e) => setUnknownDate(e.target.checked)} />
            Date pakki nahi (freelance / alag alag dates)
          </label>
        </div>
      </div>

      {error ? (
        <div className="notice error" role="alert" style={{ marginTop: 18 }}>
          Save nahi hua: {error}
        </div>
      ) : null}

      <div className="row" style={{ marginTop: 28 }}>
        <button className="btn" disabled={!ready || busy} onClick={() => void start()}>
          {busy ? 'Save ho raha hai…' : 'Mera hisaab dikhayein'}
        </button>
        <button className="btn-text" onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </div>
  );
}
