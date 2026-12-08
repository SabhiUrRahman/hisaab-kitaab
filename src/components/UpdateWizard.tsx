import { useState, type ReactNode } from 'react';
import { currentMonth, useData } from '../data/store';
import type { Ledger } from '../data/useLedger';
import { goalDoneThisPeriod, periodKey, type Goal, type IncomeEntry, type MonthPlan, type Obligation } from '../lib/budget';
import { addDays, daysBetween } from '../lib/dates';
import { rs } from '../lib/money';
import { MonthBanner } from './HomePage';
import { go } from './Shell';
import { DateInput, Icon, MoneyInput, NumberInput } from './ui';

const EXPENSE_CHIPS = ['Kiraya / hostel', 'Rashan', 'Bijli / gas', 'Transport', 'University fee', 'Ghar walon ki madad', 'Qarz ki qist', 'Mobile / internet'];
const BILL_CHIPS = ['Bijli ka bill', 'Gas ka bill', 'Internet', 'Qist', 'Fee', 'Kiraya'];

type StepId = 'kind' | 'money' | 'bills' | 'income' | 'next' | 'goals' | 'emergency' | 'done';

function Choice({ selected, onClick, title, text }: { selected: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button type="button" className="choice" aria-pressed={selected} onClick={onClick}>
      <span className="radio" aria-hidden="true" />
      <span>
        <strong>{title}</strong>
        <span className="muted">{text}</span>
      </span>
    </button>
  );
}

function ObligationList({ items, onChange }: { items: Obligation[]; onChange: (items: Obligation[]) => void }) {
  const editable = items.filter((o) => o.kind !== 'set_aside');
  const asides = items.filter((o) => o.kind === 'set_aside');
  const update = (id: string, patch: Partial<Obligation>) => onChange(items.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  return (
    <div>
      {editable.map((o) => (
        <div className="entry" key={o.id}>
          <input
            className="wide"
            aria-label="Kis cheez ka"
            placeholder="Kis cheez ka?"
            value={o.label}
            onChange={(e) => update(o.id, { label: e.target.value, category: e.target.value, kind: /qist|qarz/i.test(e.target.value) ? 'qist' : 'expense' })}
          />
          <MoneyInput hideLabel label={`${o.label || 'Kharcha'} kitna`} value={o.amount} onChange={(amount) => update(o.id, { amount })} />
          <button className="icon-btn" aria-label={`${o.label || 'Yeh'} hatayein`} onClick={() => onChange(items.filter((x) => x.id !== o.id))}>
            <Icon name="trash" />
          </button>
        </div>
      ))}
      {asides.map((o) => (
        <div className="money-row" key={o.id}>
          <span className="muted">{o.label}</span>
          <span className="num">{rs(o.amount)}</span>
        </div>
      ))}
    </div>
  );
}

function addItem(items: Obligation[], label: string): Obligation[] {
  return [...items, { id: crypto.randomUUID(), label, category: label, amount: 0, kind: /qist|qarz/i.test(label) ? 'qist' : 'expense' }];
}

function GoalBox({ goal, ledger }: { goal: Goal; ledger: Ledger }) {
  const { actions } = useData();
  const line = ledger.budget.goalLines.find((l) => l.goalId === goal.id);
  const done = goalDoneThisPeriod(goal, ledger.plan);
  const save = (g: Goal) => actions.saveGoal(g);
  const key = periodKey(ledger.plan);
  const asideId = `setaside:${goal.id}:${key}`;

  function setAside() {
    if (!line || line.funded <= 0) return;
    const amount = line.funded;
    save({ ...goal, remaining: Math.max(goal.remaining - amount, 0), setAsideFor: key });
    const entry: Obligation = { id: asideId, label: `${goal.name || 'Goal'} ke liye alag kiya`, category: 'Goal', amount, kind: 'set_aside' };
    actions.setPlan(ledger.month, { ...ledger.plan, obligations: [...ledger.plan.obligations.filter((o) => o.id !== asideId), entry] });
  }

  function undo() {
    const entry = ledger.plan.obligations.find((o) => o.id === asideId);
    save({ ...goal, remaining: goal.remaining + (entry?.amount ?? 0), setAsideFor: null });
    actions.setPlan(ledger.month, { ...ledger.plan, obligations: ledger.plan.obligations.filter((o) => o.id !== asideId) });
  }

  return (
    <div className="goal-box stack" style={{ gap: 12 }}>
      <div className="grid-2">
        <label className="field">
          <span>Kis cheez ke liye?</span>
          <input value={goal.name} onChange={(e) => save({ ...goal, name: e.target.value, kind: /fee/i.test(e.target.value) ? 'fee' : goal.kind })} placeholder="Jaise: Semester fee" />
        </label>
        <MoneyInput label="Abhi kitne paise aur chahiye?" value={goal.remaining} onChange={(remaining) => save({ ...goal, remaining })} />
        <DateInput label="Kab tak chahiye?" value={goal.deadline} onChange={(deadline) => save({ ...goal, deadline })} />
        <label className="field">
          <span>Qisam</span>
          <select value={goal.kind} onChange={(e) => save({ ...goal, kind: e.target.value === 'fee' ? 'fee' : 'goal' })}>
            <option value="fee">Fee</option>
            <option value="goal">Koi aur cheez</option>
          </select>
        </label>
      </div>
      {line && line.needed > 0 ? (
        <div className="notice good between">
          <span>
            Is dafa alag rakhein: <strong className="num">{rs(line.needed)}</strong>
            {line.shortfall > 0 ? <span className="neg"> (abhi {rs(line.shortfall)} kam hain)</span> : null}
          </span>
          <button className="btn small-btn" disabled={line.funded <= 0} onClick={setAside}>
            Alag kar diya ✓
          </button>
        </div>
      ) : done ? (
        <div className="notice good between">
          <span>Is dafa ka hissa alag ho chuka ✓</span>
          <button className="link-btn" onClick={undo}>
            Wapas lein
          </button>
        </div>
      ) : goal.remaining > 0 && !goal.deadline && goal.manualOpportunities === null ? (
        <p className="small muted">"Kab tak chahiye" likhein, phir hum batayenge is dafa kitna alag rakhna hai.</p>
      ) : null}
      <details className="explain">
        <summary>Yeh hisaab kaise bana?</summary>
        <p>
          Baqi raqam ko utne hisson mein baanta jata hai jitni dafa deadline se pehle aap ke paas paise aayenge (aaj samet)
          {line?.opportunities ? ` — abhi ${line.opportunities} dafa` : ''}. Chahein to yeh ginti khud likhein:
        </p>
        <div style={{ maxWidth: 220, marginTop: 8 }}>
          <NumberInput
            label="Kitni dafa paise milenge (aaj samet)"
            value={goal.manualOpportunities}
            allowEmpty
            min={1}
            max={60}
            onChange={(v) => save({ ...goal, manualOpportunities: v === null || v < 1 ? null : Math.floor(v) })}
          />
        </div>
      </details>
      <button className="link-btn danger" style={{ alignSelf: 'flex-start' }} onClick={() => void actions.removeGoal(goal.id)}>
        Yeh goal hatayein
      </button>
    </div>
  );
}

export function UpdateWizard({ ledger }: { ledger: Ledger }) {
  const { state, actions } = useData();
  const { plan, budget: b, profile, today, decision } = ledger;
  const setPlan = (patch: Partial<MonthPlan>) => actions.setPlan(ledger.month, { ...plan, ...patch });
  const isCurrent = ledger.month === currentMonth();
  const steps: StepId[] = plan.mode === 'salary' ? ['kind', 'money', 'income', 'next', 'goals', 'emergency', 'done'] : ['kind', 'money', 'bills', 'income', 'next', 'goals', 'emergency', 'done'];
  const [index, setIndex] = useState(0);
  const i = Math.min(index, steps.length - 1);
  const step = steps[i] ?? 'kind';
  const next = () => {
    setIndex(Math.min(i + 1, steps.length - 1));
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    setIndex(Math.max(i - 1, 0));
    window.scrollTo({ top: 0 });
  };
  const newIncome = (status: IncomeEntry['status']): IncomeEntry => ({ id: crypto.randomUUID(), label: '', amount: 0, status, expectedDate: null });
  const updateIncome = (id: string, patch: Partial<IncomeEntry>) => setPlan({ incomes: plan.incomes.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const daysToLast = plan.lastUntilDate ? Math.max(daysBetween(today, plan.lastUntilDate), 0) : null;

  let body: ReactNode;
  let question = '';
  let help: ReactNode = null;

  switch (step) {
    case 'kind':
      question = 'Aap hisaab kaise likhna chahte hain?';
      help = 'Jo aasaan lage woh chunein. Baad mein badal sakte hain.';
      body = (
        <div className="stack-sm">
          <Choice
            selected={plan.mode === 'leftover'}
            onClick={() => setPlan({ mode: 'leftover' })}
            title="Mujhe pata hai mere paas kitne paise bache hain"
            text={'Jaise: "mere paas Rs 8,000 hain". Sab se aasaan.'}
          />
          <Choice selected={plan.mode === 'salary'} onClick={() => setPlan({ mode: 'salary' })} title="Meri salary se hisaab karein" text="Salary aur mahine ke kharche likh kar." />
          <p className="small muted" style={{ marginTop: 6 }}>
            Mahine ke beech mein hain? Pehla option behtar hai — jo salary pehle mil chuki, woh dobara nahi gini jayegi.
          </p>
        </div>
      );
      break;
    case 'money':
      if (plan.mode === 'leftover') {
        question = 'Aaj aap ke paas kitne paise hain?';
        help = 'Jo kharche ho chuke, un ke baad jo bacha hai — wallet, bank, JazzCash / Easypaisa sab mila kar.';
        body = <MoneyInput big label="Mere paas abhi hain" hideLabel value={plan.cashNow} onChange={(cashNow) => setPlan({ cashNow })} autoFocus />;
      } else {
        question = 'Is mahine salary kitni mili, aur kharche kya hain?';
        help = 'Haath mein aane wali salary (tax ke baad). Phir har kharcha likhein — neeche se jaldi chun sakte hain.';
        body = (
          <div className="stack">
            <MoneyInput big label="Salary (haath mein aayi)" value={plan.takeHome} onChange={(takeHome) => setPlan({ takeHome })} autoFocus />
            <div>
              <p className="strong" style={{ marginBottom: 8 }}>
                Mahine ke kharche
              </p>
              <div className="chips">
                {EXPENSE_CHIPS.map((c) => (
                  <button key={c} type="button" className="chip" onClick={() => setPlan({ obligations: addItem(plan.obligations, c) })}>
                    + {c}
                  </button>
                ))}
                <button type="button" className="chip" onClick={() => setPlan({ obligations: addItem(plan.obligations, '') })}>
                  + Apna kharcha
                </button>
              </div>
            </div>
            <ObligationList items={plan.obligations} onChange={(obligations) => setPlan({ obligations })} />
            <div className="notice between">
              <span>Kharchon ke baad bacha</span>
              <strong className={`num ${b.afterExpenses < 0 ? 'neg' : ''}`}>{rs(b.afterExpenses)}</strong>
            </div>
          </div>
        );
      }
      break;
    case 'bills':
      question = 'Koi bill ya qist jo abhi deni hai?';
      help = 'Sirf woh jo upar wali raqam se abhi nahi nikale — jaise bijli ka bill jo agle hafte dena hai. Koi nahi to "Aage" dabayein.';
      body = (
        <div className="stack">
          <div className="chips">
            {BILL_CHIPS.map((c) => (
              <button key={c} type="button" className="chip" onClick={() => setPlan({ obligations: addItem(plan.obligations, c) })}>
                + {c}
              </button>
            ))}
            <button type="button" className="chip" onClick={() => setPlan({ obligations: addItem(plan.obligations, '') })}>
              + Kuch aur
            </button>
          </div>
          <ObligationList items={plan.obligations} onChange={(obligations) => setPlan({ obligations })} />
          <div className="notice between">
            <span>Bills ke baad bacha</span>
            <strong className={`num ${b.afterExpenses < 0 ? 'neg' : ''}`}>{rs(b.afterExpenses)}</strong>
          </div>
        </div>
      );
      break;
    case 'income':
      question = 'Koi aur paisa mila ya aane wala hai?';
      help = 'Freelance, tuition, ghar se… Jo abhi aana hai, woh milne tak hisaab mein nahi judega. Koi nahi to "Aage" dabayein.';
      body = (
        <div className="stack">
          <div className="row">
            <button className="btn secondary small-btn" onClick={() => setPlan({ incomes: [...plan.incomes, newIncome('received')] })}>
              <Icon name="plus" /> Mil gaya
            </button>
            <button className="btn secondary small-btn" onClick={() => setPlan({ incomes: [...plan.incomes, newIncome('expected')] })}>
              <Icon name="plus" /> Abhi aana hai
            </button>
          </div>
          {plan.incomes.map((inc) => (
            <div className="entry income" key={inc.id}>
              <input className="wide" aria-label="Kahan se" placeholder="Kahan se? (jaise Fiverr client)" value={inc.label} onChange={(e) => updateIncome(inc.id, { label: e.target.value })} />
              <MoneyInput hideLabel label="Kitna" value={inc.amount} onChange={(amount) => updateIncome(inc.id, { amount })} />
              <select aria-label="Mil gaya ya aana hai" value={inc.status} onChange={(e) => updateIncome(inc.id, { status: e.target.value === 'expected' ? 'expected' : 'received' })}>
                <option value="received">Mil gaya</option>
                <option value="expected">Abhi aana hai</option>
              </select>
              <button className="icon-btn" aria-label="Hatayein" onClick={() => setPlan({ incomes: plan.incomes.filter((x) => x.id !== inc.id) })}>
                <Icon name="trash" />
              </button>
              {inc.status === 'expected' ? (
                <div className="wide" style={{ gridColumn: '1 / -1' }}>
                  <DateInput label="Kab tak milne ki ummeed hai?" value={inc.expectedDate} onChange={(expectedDate) => updateIncome(inc.id, { expectedDate })} />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      );
      break;
    case 'next':
      question = 'Agli salary ya paise kab aayenge?';
      help = 'Is se pata chalta hai ke roz kitna kharch kar sakte hain.';
      body = (
        <div className="stack">
          {!plan.nextIncomeUncertain ? (
            <DateInput
              label="Agli income ki tareekh"
              value={plan.nextIncomeDate}
              onChange={(nextIncomeDate) => {
                setPlan({ nextIncomeDate });
                if (nextIncomeDate && profile.incomePattern !== 'irregular') actions.updateProfile({ payday: Number(nextIncomeDate.slice(8, 10)) });
              }}
              hint={plan.nextIncomeDate ? `${Math.max(daysBetween(today, plan.nextIncomeDate), 0)} din baqi` : undefined}
            />
          ) : (
            <div className="field">
              <span>Yeh paise kitne din chalane hain?</span>
              <div className="chips">
                {[7, 10, 15, 20, 30].map((d) => (
                  <button key={d} type="button" className="chip" aria-pressed={daysToLast === d} onClick={() => setPlan({ lastUntilDate: addDays(today, d) })}>
                    {d} din
                  </button>
                ))}
              </div>
              <NumberInput label="Ya khud likhein (din)" value={daysToLast} allowEmpty min={1} max={120} onChange={(d) => setPlan({ lastUntilDate: d && d >= 1 ? addDays(today, Math.floor(d)) : null })} />
            </div>
          )}
          <label className="check">
            <input type="checkbox" checked={plan.nextIncomeUncertain} onChange={(e) => setPlan({ nextIncomeUncertain: e.target.checked })} />
            Pakka nahi pata (freelance / alag alag dates)
          </label>
          <div className="field">
            <span>Paise aam taur par kaise aate hain?</span>
            <div className="chips">
              {(
                [
                  ['monthly', 'Har mahine salary'],
                  ['pocket_money', 'Pocket money'],
                  ['irregular', 'Freelance / alag dates'],
                ] as const
              ).map(([v, l]) => (
                <button key={v} type="button" className="chip" aria-pressed={profile.incomePattern === v} onClick={() => actions.updateProfile({ incomePattern: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
      break;
    case 'goals':
      question = 'Kisi cheez ke liye paise jama kar rahe hain?';
      help = 'Jaise semester fee ya laptop. Hum batayenge ke is dafa kitna alag rakhna hai. Koi nahi to "Aage" dabayein.';
      body = (
        <div className="stack">
          {state.goals.map((g) => (
            <GoalBox key={g.id} goal={g} ledger={ledger} />
          ))}
          <button
            className="btn secondary"
            style={{ alignSelf: 'flex-start' }}
            onClick={() =>
              actions.saveGoal({
                id: crypto.randomUUID(),
                name: state.goals.some((g) => g.kind === 'fee') ? '' : 'University fee',
                kind: state.goals.some((g) => g.kind === 'fee') ? 'goal' : 'fee',
                remaining: 0,
                deadline: null,
                manualOpportunities: null,
                setAsideFor: null,
              })
            }
          >
            <Icon name="plus" /> Fee ya goal add karein
          </button>
        </div>
      );
      break;
    case 'emergency':
      question = 'Mushkil waqt ke liye is dafa kitna bachayein?';
      help = 'Bimari, phone kharab, job ka masla… Aam mashwara: dheere dheere 3 se 6 mahine ka kharch jama karein.';
      body = (
        <div className="stack">
          <div className="chips">
            {[0, 500, 1_000, 2_000, 5_000].map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={plan.emergencyContribution === v} onClick={() => setPlan({ emergencyContribution: v })}>
                {v === 0 ? 'Is dafa nahi' : rs(v)}
              </button>
            ))}
          </div>
          <MoneyInput label="Ya khud likhein" value={plan.emergencyContribution} onChange={(emergencyContribution) => setPlan({ emergencyContribution })} />
          <div className="grid-2">
            <MoneyInput label="Pehle se kitna jama hai?" value={profile.emergencySaved} onChange={(emergencySaved) => actions.updateProfile({ emergencySaved })} />
            <MoneyInput label="Mahine ka zaroori kharch (andaza)" value={profile.monthlyEssentials} onChange={(monthlyEssentials) => actions.updateProfile({ monthlyEssentials })} />
          </div>
          {profile.monthlyEssentials > 0 ? (
            <p className="small">
              Aap ki bachat <strong>{(profile.emergencySaved / profile.monthlyEssentials).toFixed(1)} mahine</strong> ka kharch chala sakti hai.
            </p>
          ) : null}
        </div>
      );
      break;
    case 'done':
      question = 'Ho gaya! Yeh raha aap ka hisaab';
      body = (
        <div className="stack">
          <div className="hero">
            <p className="hero-label">Kharch ke liye baqi</p>
            <p className="hero-num num">{rs(b.spending)}</p>
            {b.daily !== null ? (
              <p className="hero-daily">
                Roz ka kharch <strong className="num">{rs(b.daily)}</strong>
              </p>
            ) : null}
          </div>
          <div className="card flat">
            <p className="strong">Invest karoon?</p>
            <p style={{ marginTop: 4 }}>{decision.headline}</p>
          </div>
          <button className="btn block" onClick={() => go('ghar', { month: isCurrent ? null : ledger.month })}>
            Poora hisaab dekhein
          </button>
        </div>
      );
      break;
  }

  return (
    <div className="wizard">
      <MonthBanner ledger={ledger} />
      <div className="between">
        <span className="small muted">
          Sawal {i + 1} / {steps.length}
        </span>
        <button className="link-btn" onClick={() => go('ghar', { month: isCurrent ? null : ledger.month })}>
          Band karein
        </button>
      </div>
      <div className="progress" aria-hidden="true">
        {steps.map((s, n) => (
          <span key={s} className={n <= i ? 'done' : ''} />
        ))}
      </div>
      <h1 className="step-q">{question}</h1>
      {help ? <p className="step-help">{help}</p> : <div style={{ height: 16 }} />}
      {body}
      {step !== 'done' ? (
        <div className="wizard-nav">
          {i > 0 ? (
            <button className="btn secondary" onClick={back}>
              <Icon name="back" /> Peeche
            </button>
          ) : null}
          <button className="btn" onClick={next}>
            Aage <Icon name="next" />
          </button>
        </div>
      ) : null}
      {step !== 'done' && step !== 'kind' ? (
        <p className="small muted" style={{ marginTop: 14, textAlign: 'center' }}>
          Kharch ke liye baqi abhi: <strong className="num">{rs(b.spending)}</strong>
          {b.daily !== null ? ` · roz ${rs(b.daily)}` : ''} — har tabdeeli khud save hoti hai.
        </p>
      ) : null}
    </div>
  );
}
