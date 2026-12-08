import { useState } from 'react';
import { useData } from '../data/store';
import { rs } from '../lib/money';
import { monthlyEstimate, SKILL_LABEL, suggestIdeas, type Device, type Idea, type Skill } from '../lib/sideIncome';
import { MoneyInput, NumberInput, Seg } from './ui';

function IdeaBlock({ idea }: { idea: Idea }) {
  const [rate, setRate] = useState(idea.defaultRate);
  const [units, setUnits] = useState<number | null>(idea.defaultUnitsPerMonth);
  const estimate = monthlyEstimate(rate, units ?? 0);
  return (
    <article className="idea">
      <h3>{idea.title}</h3>
      <p className="label">Is hafte kya karein</p>
      <ol>
        {idea.thisWeek.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <p className="label">Pehla customer kahan milega</p>
      <p style={{ margin: '4px 0 12px' }}>{idea.firstCustomer}</p>
      <p className="label">Kamai ka andaza</p>
      <div className="grid-fields" style={{ marginTop: 6 }}>
        <MoneyInput label={`Rate per ${idea.unitLabel}`} value={rate} onChange={setRate} />
        <NumberInput label="Mahine mein kitne" value={units} onChange={setUnits} min={0} max={50} allowEmpty />
      </div>
      <p style={{ marginTop: 8 }}>
        {rs(rate)} × {units ?? 0} = <strong className="num">{rs(estimate)}</strong> mahana
      </p>
      <p className="tiny muted">
        Assumption: {idea.assumptions} Rate aur kaam ki tadaad sirf andaza hai — apne area aur tajurbe ke hisaab se badlein. Guarantee nahi.
      </p>
    </article>
  );
}

export function NextStepPage() {
  const { state, actions } = useData();
  const p = state.profile;
  if (!p) return null;
  const ideas = suggestIdeas({ skills: p.sideSkills, hoursPerWeek: p.sideHours, device: p.sideDevice, budget: p.sideBudget });
  const toggle = (s: Skill) =>
    actions.updateProfile({ sideSkills: p.sideSkills.includes(s) ? p.sideSkills.filter((x) => x !== s) : [...p.sideSkills, s] });

  return (
    <>
      <h1 className="page-title">Mera agla qadam</h1>
      <p className="page-sub">Apni skill aur waqt batayein — ek ya do practical kaam milenge jo is hafte shuru ho sakte hain.</p>

      <div className="cols">
        <section className="section" style={{ marginTop: 0 }}>
          <div className="stack">
            <div className="field">
              <span>Aap kya kar lete hain?</span>
              <div className="chips" role="group" aria-label="Skills">
                {(Object.keys(SKILL_LABEL) as Skill[]).map((s) => (
                  <button key={s} type="button" className="chip" aria-pressed={p.sideSkills.includes(s)} onClick={() => toggle(s)}>
                    {SKILL_LABEL[s]}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid-fields">
              <NumberInput label="Hafte mein kitne ghante" value={p.sideHours} onChange={(v) => actions.updateProfile({ sideHours: v ?? 0 })} min={0} max={60} />
              <MoneyInput label="Shuruati budget" value={p.sideBudget} onChange={(sideBudget) => actions.updateProfile({ sideBudget })} />
            </div>
            <div className="field">
              <span>Kaam kis par karenge?</span>
              <Seg<Device>
                label="Device"
                value={p.sideDevice}
                onChange={(sideDevice) => actions.updateProfile({ sideDevice })}
                options={[
                  { value: 'phone', label: 'Sirf phone' },
                  { value: 'laptop', label: 'Laptop' },
                  { value: 'both', label: 'Dono' },
                ]}
              />
            </div>
          </div>
        </section>

        <section className="section" style={{ marginTop: 0 }} aria-live="polite">
          {p.sideSkills.length === 0 ? (
            <p className="muted">Kam az kam ek skill chunein.</p>
          ) : ideas.length === 0 ? (
            <p className="muted">In skills ke liye laptop chahiye. Device "Laptop" ya "Dono" karein, ya koi aur skill chunein.</p>
          ) : (
            <div className="stack" style={{ gap: 28 }}>
              {ideas.map((i) => (
                <IdeaBlock key={i.id} idea={i} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
