import { useState } from 'react';
import { useData } from '../data/store';
import { rs } from '../lib/money';
import { monthlyEstimate, SKILL_LABEL, suggestIdeas, type Device, type Idea, type Skill } from '../lib/sideIncome';
import { MoneyInput, NumberInput } from './ui';

function IdeaCard({ idea, n }: { idea: Idea; n: number }) {
  const [rate, setRate] = useState(idea.defaultRate);
  const [units, setUnits] = useState<number | null>(idea.defaultUnitsPerMonth);
  const estimate = monthlyEstimate(rate, units ?? 0);
  return (
    <article className="card idea">
      <p className="card-q">
        <span className="qn">{n}</span>Idea
      </p>
      <h2>{idea.title}</h2>
      <p className="strong" style={{ marginTop: 14 }}>
        Is hafte kya karein
      </p>
      <ol>
        {idea.thisWeek.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="strong">Pehla customer kahan milega</p>
      <p style={{ margin: '4px 0 16px' }}>{idea.firstCustomer}</p>
      <div className="notice good">
        <p className="strong">Kitna kama sakte hain? (andaza)</p>
        <div className="grid-2" style={{ marginTop: 10 }}>
          <MoneyInput label={`Ek ${idea.unitLabel} ka rate`} value={rate} onChange={setRate} />
          <NumberInput label="Mahine mein kitne" value={units} onChange={setUnits} min={0} max={50} allowEmpty />
        </div>
        <p style={{ marginTop: 10, fontSize: 18 }}>
          {rs(rate)} × {units ?? 0} = <strong className="num">{rs(estimate)}</strong> mahana
        </p>
        <p className="small muted" style={{ marginTop: 4 }}>
          Yeh maan kar: {idea.assumptions} Rate apne area ke hisaab se badlein — yeh guarantee nahi.
        </p>
      </div>
    </article>
  );
}

export function NextStepPage() {
  const { state, actions } = useData();
  const p = state.profile;
  if (!p) return null;
  const ideas = suggestIdeas({ skills: p.sideSkills, hoursPerWeek: p.sideHours, device: p.sideDevice, budget: p.sideBudget });
  const toggle = (s: Skill) => actions.updateProfile({ sideSkills: p.sideSkills.includes(s) ? p.sideSkills.filter((x) => x !== s) : [...p.sideSkills, s] });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Mera agla qadam</h1>
          <p>Thori si extra kamai kaise shuru karein — aap ki skill aur waqt ke hisaab se.</p>
        </div>
      </div>
      <div className="home-grid">
        <section className="card stack">
          <div className="field">
            <span>1. Aap kya kar lete hain? (ek ya zyada chunein)</span>
            <div className="chips">
              {(Object.keys(SKILL_LABEL) as Skill[]).map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={p.sideSkills.includes(s)} onClick={() => toggle(s)}>
                  {SKILL_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>2. Kaam kis par karenge?</span>
            <div className="chips">
              {(
                [
                  ['phone', 'Sirf phone'],
                  ['laptop', 'Laptop'],
                  ['both', 'Dono'],
                ] as [Device, string][]
              ).map(([v, l]) => (
                <button key={v} type="button" className="chip" aria-pressed={p.sideDevice === v} onClick={() => actions.updateProfile({ sideDevice: v })}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="grid-2">
            <NumberInput label="3. Hafte mein kitne ghante?" value={p.sideHours} onChange={(v) => actions.updateProfile({ sideHours: v ?? 0 })} min={0} max={60} />
            <MoneyInput label="4. Shuru karne ke liye kitne paise?" value={p.sideBudget} onChange={(sideBudget) => actions.updateProfile({ sideBudget })} />
          </div>
        </section>

        <section className="stack" aria-live="polite">
          {p.sideSkills.length === 0 ? (
            <div className="notice">Pehle batayein aap kya kar lete hain — phir yahan 1–2 kaam ke ideas aayenge.</div>
          ) : ideas.length === 0 ? (
            <div className="notice warn">In skills ke liye laptop chahiye. "Laptop" ya "Dono" chunein, ya koi aur skill.</div>
          ) : (
            ideas.map((i, n) => <IdeaCard key={i.id} idea={i} n={n + 1} />)
          )}
        </section>
      </div>
    </>
  );
}
