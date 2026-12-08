import { useId } from 'react';
import { currentMonth, useData } from '../data/store';
import type { Ledger } from '../data/useLedger';
import { goalDoneThisPeriod, periodKey, type Goal, type IncomeEntry, type MonthPlan, type Obligation } from '../lib/budget';
import { addDays, daysBetween, formatDate } from '../lib/dates';
import { rs } from '../lib/money';
import { MonthBanner } from './HisaabPage';
import { go } from './Shell';
import { DateInput, Icon, MoneyInput, NumberInput, Seg } from './ui';

const CATEGORIES = [
  'Kiraya / hostel',
  'Rashan',
  'Bijli / gas',
  'Transport',
  'University / school fee',
  'Ghar walon ki madad',
  'Qarz ki minimum qist',
  'Mobile / internet',
];

function CategoryInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const listId = useId();
  return (
    <>
      <input aria-label="Category" list={listId} value={value} placeholder="Category" onChange={(e) => onChange(e.target.value)} />
      <datalist id={listId}>
        {CATEGORIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </>
  );
}

function ObligationRow({ o, onChange, onRemove }: { o: Obligation; onChange: (o: Obligation) => void; onRemove: () => void }) {
  if (o.kind === 'set_aside') {
    return (
      <div className="entry">
        <span className="wide small">{o.label}</span>
        <span className="small muted">Goal ke liye alag</span>
        <span className="num r" style={{ textAlign: 'right' }}>
          {rs(o.amount)}
        </span>
        <span />
      </div>
    );
  }
  return (
    <div className="entry">
      <input className="wide" aria-label="Kis cheez ka" placeholder="Kis cheez ka (jaise: Hostel December)" value={o.label} onChange={(e) => onChange({ ...o, label: e.target.value })} />
      <CategoryInput
        value={o.category}
        onChange={(category) => onChange({ ...o, category, kind: /qist|qarz/i.test(category) ? 'qist' : 'expense' })}
      />
      <MoneyInputBare value={o.amount} onChange={(amount) => onChange({ ...o, amount })} label={`${o.label || 'Kharcha'} amount`} />
      <button className="icon-btn" aria-label={`${o.label || 'Kharcha'} hatayein`} onClick={onRemove}>
        <Icon name="trash" />
      </button>
    </div>
  );
}

function MoneyInputBare({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <MoneyInput hideLabel label={label} value={value} onChange={onChange} />
  );
}

function IncomeRow({ i, onChange, onRemove }: { i: IncomeEntry; onChange: (i: IncomeEntry) => void; onRemove: () => void }) {
  return (
    <div className="entry income">
      <input className="wide" aria-label="Income ka naam" placeholder="Jaise: Fiverr client, tuition" value={i.label} onChange={(e) => onChange({ ...i, label: e.target.value })} />
      <MoneyInputBare value={i.amount} onChange={(amount) => onChange({ ...i, amount })} label={`${i.label || 'Income'} amount`} />
      <select aria-label="Status" value={i.status} onChange={(e) => onChange({ ...i, status: e.target.value === 'expected' ? 'expected' : 'received' })}>
        <option value="received">Mil gayi</option>
        <option value="expected">Expected payment</option>
      </select>
      {i.status === 'expected' ? (
        <input type="date" aria-label="Kab milegi" value={i.expectedDate ?? ''} onChange={(e) => onChange({ ...i, expectedDate: e.target.value || null })} />
      ) : (
        <span className="tiny muted">Available mein shamil</span>
      )}
      <button className="icon-btn" aria-label={`${i.label || 'Income'} hatayein`} onClick={onRemove}>
        <Icon name="trash" />
      </button>
    </div>
  );
}

function GoalEditor({ goal, ledger }: { goal: Goal; ledger: Ledger }) {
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
    const entry: Obligation = { id: asideId, label: `${goal.kind === 'fee' ? 'Fee' : goal.name} ke liye alag kiya`, category: 'Goal', amount, kind: 'set_aside' };
    actions.setPlan(ledger.month, { ...ledger.plan, obligations: [...ledger.plan.obligations.filter((o) => o.id !== asideId), entry] });
  }

  function undo() {
    const entry = ledger.plan.obligations.find((o) => o.id === asideId);
    save({ ...goal, remaining: goal.remaining + (entry?.amount ?? 0), setAsideFor: null });
    actions.setPlan(ledger.month, { ...ledger.plan, obligations: ledger.plan.obligations.filter((o) => o.id !== asideId) });
  }

  return (
    <div className="stack" style={{ padding: '12px 0', borderBottom: '1px solid var(--rule)' }}>
      <div className="grid-fields">
        <label className="field">
          <span>Naam</span>
          <input value={goal.name} onChange={(e) => save({ ...goal, name: e.target.value })} placeholder="Jaise: Semester fee" />
        </label>
        <label className="field">
          <span>Qisam</span>
          <select value={goal.kind} onChange={(e) => save({ ...goal, kind: e.target.value === 'fee' ? 'fee' : 'goal' })}>
            <option value="fee">Fee</option>
            <option value="goal">Doosra goal</option>
          </select>
        </label>
        <MoneyInput label="Kitni raqam baqi hai" value={goal.remaining} onChange={(remaining) => save({ ...goal, remaining })} />
        <DateInput label="Deadline" value={goal.deadline} onChange={(deadline) => save({ ...goal, deadline })} />
        <NumberInput
          label="Saving ke mauqe (aaj samet)"
          value={goal.manualOpportunities}
          allowEmpty
          min={1}
          max={60}
          onChange={(v) => save({ ...goal, manualOpportunities: v === null || v < 1 ? null : Math.floor(v) })}
          hint={
            goal.manualOpportunities === null
              ? line?.opportunities !== null && line?.opportunities !== undefined
                ? `Khud hisaab: ${line.opportunities} (deadline aur income dates se)`
                : 'Deadline ya mauqe likhein'
              : 'Khaali chhorein to deadline se khud ginein'
          }
        />
      </div>
      <div className="row small">
        {line && line.needed > 0 ? (
          <>
            <span>
              Is dafa: <strong className="num">{rs(line.needed)}</strong>
              {line.shortfall > 0 ? <span className="neg"> · kami {rs(line.shortfall)}</span> : null}
            </span>
            <button className="btn btn-line btn-sm" disabled={line.funded <= 0} onClick={setAside}>
              {line.funded < line.needed && line.funded > 0 ? `${rs(line.funded)} alag kar diya` : 'Is dafa ka hissa alag kar diya'}
            </button>
          </>
        ) : done ? (
          <>
            <span>Is dafa ka hissa alag ho chuka.</span>
            <button className="btn-text" onClick={undo}>
              Wapas lein
            </button>
          </>
        ) : (
          <span className="muted">Is dafa koi saving zaroori nahi.</span>
        )}
        <span className="grow" style={{ flex: 1 }} />
        <button className="btn-text danger" onClick={() => void actions.removeGoal(goal.id)}>
          Goal hatayein
        </button>
      </div>
    </div>
  );
}

export function UpdatePage({ ledger }: { ledger: Ledger }) {
  const { state, actions } = useData();
  const { plan, budget: b, profile, today } = ledger;
  const setPlan = (patch: Partial<MonthPlan>) => actions.setPlan(ledger.month, { ...plan, ...patch });
  const isCurrent = ledger.month === currentMonth();

  const newObligation = (): Obligation => ({ id: crypto.randomUUID(), label: '', category: '', amount: 0, kind: 'expense' });
  const newIncome = (status: IncomeEntry['status']): IncomeEntry => ({ id: crypto.randomUUID(), label: '', amount: 0, status, expectedDate: null });
  const editable = plan.obligations;
  const daysToLast = plan.lastUntilDate ? Math.max(daysBetween(today, plan.lastUntilDate), 0) : null;

  return (
    <>
      <MonthBanner ledger={ledger} />
      <h1 className="page-title">Hisaab update karein</h1>
      <p className="page-sub">Har tabdeeli foran poore hisaab mein lag jaati hai aur khud save hoti hai.</p>

      <div className="cols">
        <div>
          <section className="section" style={{ marginTop: 0 }}>
            <div className="section-head">
              <h2>Paisa kahan se</h2>
            </div>
            <Seg
              label="Entry ka tareeqa"
              value={plan.mode}
              onChange={(mode) => setPlan({ mode })}
              options={[
                { value: 'leftover', label: 'Mere paas kharchon ke baad itna bacha hai' },
                { value: 'salary', label: 'Meri salary se hisaab nikalein' },
              ]}
            />
            <div className="stack" style={{ marginTop: 16 }}>
              {plan.mode === 'leftover' ? (
                <>
                  <MoneyInput
                    label="Aaj mere paas kharchon ke baad itna bacha hai"
                    value={plan.cashNow}
                    onChange={(cashNow) => setPlan({ cashNow })}
                    hint="Aaj ka asal balance. Mahine ke beech mein hain to pehle mil chuki salary alag se add na karein — woh isi mein hai."
                  />
                  <div>
                    <p className="label" style={{ marginTop: 8 }}>
                      Abhi dene wale bills / qist
                    </p>
                    <p className="tiny muted">Sirf woh jo agli income se pehle deni hain aur upar wali raqam se abhi minus nahi kiye.</p>
                  </div>
                </>
              ) : (
                <>
                  <MoneyInput label="Take-home salary (is mahine mili)" value={plan.takeHome} onChange={(takeHome) => setPlan({ takeHome })} />
                  <p className="label" style={{ marginTop: 8 }}>
                    Is mahine ke kharche
                  </p>
                  <p className="tiny muted">Category list se chunein ya apni likhein.</p>
                </>
              )}
              <div className="entry-list">
                {editable.map((o) => (
                  <ObligationRow
                    key={o.id}
                    o={o}
                    onChange={(n) => setPlan({ obligations: plan.obligations.map((x) => (x.id === o.id ? n : x)) })}
                    onRemove={() => setPlan({ obligations: plan.obligations.filter((x) => x.id !== o.id) })}
                  />
                ))}
              </div>
              <button className="btn btn-line btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPlan({ obligations: [...plan.obligations, newObligation()] })}>
                <Icon name="plus" /> {plan.mode === 'salary' ? 'Kharcha add karein' : 'Bill / qist add karein'}
              </button>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2>Doosri income</h2>
            </div>
            <p className="tiny muted" style={{ marginBottom: 8 }}>
              "Mil gayi" foran available mein judti hai. "Expected payment" sirf dikhti hai, milne par shamil hogi.
            </p>
            <div className="entry-list">
              {plan.incomes.map((i) => (
                <IncomeRow
                  key={i.id}
                  i={i}
                  onChange={(n) => setPlan({ incomes: plan.incomes.map((x) => (x.id === i.id ? n : x)) })}
                  onRemove={() => setPlan({ incomes: plan.incomes.filter((x) => x.id !== i.id) })}
                />
              ))}
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn btn-line btn-sm" onClick={() => setPlan({ incomes: [...plan.incomes, newIncome('received')] })}>
                <Icon name="plus" /> Mili hui income
              </button>
              <button className="btn btn-line btn-sm" onClick={() => setPlan({ incomes: [...plan.incomes, newIncome('expected')] })}>
                <Icon name="plus" /> Expected payment
              </button>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2>Agli income</h2>
            </div>
            <div className="grid-fields">
              {!plan.nextIncomeUncertain ? (
                <DateInput
                  label="Agli confirmed income ki date"
                  value={plan.nextIncomeDate}
                  onChange={(nextIncomeDate) => setPlan({ nextIncomeDate })}
                  hint={plan.nextIncomeDate ? `${Math.max(daysBetween(today, plan.nextIncomeDate), 0)} din baqi` : undefined}
                />
              ) : (
                <NumberInput
                  label="Yeh paisa kitne din chalana hai?"
                  value={daysToLast}
                  allowEmpty
                  min={1}
                  max={120}
                  onChange={(d) => setPlan({ lastUntilDate: d && d >= 1 ? addDays(today, Math.floor(d)) : null })}
                  hint={plan.lastUntilDate ? `${formatDate(plan.lastUntilDate)} tak` : undefined}
                />
              )}
              <label className="field">
                <span>Income kaisi aati hai</span>
                <select value={profile.incomePattern} onChange={(e) => actions.updateProfile({ incomePattern: e.target.value as typeof profile.incomePattern })}>
                  <option value="monthly">Har mahine (salary / stipend)</option>
                  <option value="pocket_money">Pocket money (har mahine)</option>
                  <option value="irregular">Alag alag dates (freelance)</option>
                </select>
              </label>
            </div>
            <label className="check small" style={{ marginTop: 10 }}>
              <input
                type="checkbox"
                checked={plan.nextIncomeUncertain}
                onChange={(e) => setPlan({ nextIncomeUncertain: e.target.checked })}
              />
              Agli income ki date pakki nahi
            </label>
          </section>

          <section className="section">
            <div className="section-head">
              <h2>Fee aur goals</h2>
              <button
                className="btn btn-line btn-sm"
                onClick={() =>
                  actions.saveGoal({
                    id: crypto.randomUUID(),
                    name: state.goals.some((g) => g.kind === 'fee') ? 'Naya goal' : 'University fee',
                    kind: state.goals.some((g) => g.kind === 'fee') ? 'goal' : 'fee',
                    remaining: 0,
                    deadline: null,
                    manualOpportunities: null,
                    setAsideFor: null,
                  })
                }
              >
                <Icon name="plus" /> Fee / goal add karein
              </button>
            </div>
            {state.goals.length === 0 ? <p className="small muted">Abhi koi goal nahi. Fee, laptop, ya koi bhi target add karein.</p> : null}
            {state.goals.map((g) => (
              <GoalEditor key={g.id} goal={g} ledger={ledger} />
            ))}
            {!isCurrent ? <p className="tiny muted">Goals tamam mahino mein mushtarik hain; "is dafa" ka hissa aaj ki date se banta hai.</p> : null}
          </section>

          <section className="section">
            <div className="section-head">
              <h2>Emergency bachat</h2>
            </div>
            <div className="grid-fields">
              <MoneyInput label="Is dafa emergency ke liye" value={plan.emergencyContribution} onChange={(emergencyContribution) => setPlan({ emergencyContribution })} />
              <MoneyInput label="Emergency fund mein ab tak jama" value={profile.emergencySaved} onChange={(emergencySaved) => actions.updateProfile({ emergencySaved })} />
              <MoneyInput
                label="Mahana zaroori kharch (andaza)"
                value={profile.monthlyEssentials}
                onChange={(monthlyEssentials) => actions.updateProfile({ monthlyEssentials })}
                hint="Is se pata chalta hai emergency fund kitne mahine chalega."
              />
            </div>
            {profile.monthlyEssentials > 0 ? (
              <p className="small" style={{ marginTop: 8 }}>
                Emergency fund: <span className="num">{(profile.emergencySaved / profile.monthlyEssentials).toFixed(1)}</span> mahine ka kharch. Aam
                mashwara 3–6 mahine ka hota hai.
              </p>
            ) : null}
          </section>
        </div>

        <aside className="sticky-summary" aria-label="Taaza hisaab">
          <div className="summary-box">
            <p className="label" style={{ marginBottom: 6 }}>
              Taaza hisaab
            </p>
            <div className="line">
              <span>Kharchon ke baad bacha</span>
              <span className={`num ${b.afterExpenses < 0 ? 'neg' : ''}`}>{rs(b.afterExpenses)}</span>
            </div>
            <div className="line">
              <span>Goals / fee (is dafa)</span>
              <span className="num">{rs(-b.goalsFunded)}</span>
            </div>
            <div className="line">
              <span>Emergency</span>
              <span className="num">{rs(-b.emergency.funded)}</span>
            </div>
            <div className="line">
              <span>Investment ke liye alag</span>
              <span className="num">{rs(-b.investAmount)}</span>
            </div>
            <div className="line strong">
              <span>Kharch ke liye baqi</span>
              <span className="num">{rs(b.spending)}</span>
            </div>
            <div className="line">
              <span>Roz ka budget</span>
              <span className="num">{b.daily !== null ? rs(b.daily) : '—'}</span>
            </div>
            {b.goalsShortfall > 0 ? <p className="small neg">Goals mein kami: {rs(b.goalsShortfall)}</p> : null}
            {b.billsShortfall > 0 ? <p className="small neg">Bills ke liye kami: {rs(b.billsShortfall)}</p> : null}
          </div>
          <button className="btn" style={{ width: '100%', marginTop: 14 }} onClick={() => go('hisaab', isCurrent ? null : ledger.month)}>
            Dashboard dekhein
          </button>
        </aside>
      </div>
    </>
  );
}
