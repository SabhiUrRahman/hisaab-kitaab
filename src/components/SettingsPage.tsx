import { useState } from 'react';
import { useData } from '../data/store';
import { MoneyInput, NumberInput } from './ui';

export function SettingsPage({ onSignOut }: { onSignOut: () => void }) {
  const { state, actions } = useData();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const p = state.profile;
  if (!p) return null;

  return (
    <>
      <h1 className="page-title">Settings</h1>
      <p className="page-sub">Yeh maloomat sirf aapke hisaab ko behtar banati hai. Sab optional hai.</p>

      <section className="section" style={{ marginTop: 0 }}>
        <div className="grid-fields">
          <label className="field">
            <span>Naam (sirf aapko dikhta hai)</span>
            <input value={p.displayName} maxLength={80} onChange={(e) => actions.updateProfile({ displayName: e.target.value })} />
          </label>
          <label className="field">
            <span>Income kaisi aati hai</span>
            <select value={p.incomePattern} onChange={(e) => actions.updateProfile({ incomePattern: e.target.value as typeof p.incomePattern })}>
              <option value="monthly">Har mahine (salary / stipend)</option>
              <option value="pocket_money">Pocket money (har mahine)</option>
              <option value="irregular">Alag alag dates (freelance)</option>
            </select>
          </label>
          <NumberInput
            label="Aam taur par mahine ki kis tareekh ko"
            value={p.payday}
            allowEmpty
            min={1}
            max={31}
            onChange={(v) => actions.updateProfile({ payday: v === null ? null : Math.floor(v) })}
            hint="Goals ke saving mauqe isi se gine jaate hain."
          />
          <MoneyInput label="Emergency fund ka target" value={p.emergencyTarget} onChange={(emergencyTarget) => actions.updateProfile({ emergencyTarget })} />
        </div>
        <label className="check" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={p.shariahOnly} onChange={(e) => actions.updateProfile({ shariahOnly: e.target.checked })} />
          Sirf Shariah-compliant options dikhayein ("Kahan invest" page par)
        </label>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Account</h2>
        </div>
        <div className="stack">
          <button className="btn btn-line" style={{ alignSelf: 'flex-start' }} onClick={onSignOut}>
            Sign out
          </button>
          <div className="notice">
            <p>
              <strong>Mera sara data delete karein.</strong> Har mahine ka hisaab, goals, portfolio aur prices hamesha ke liye mit jayenge. Yeh wapas
              nahi ho sakta.
            </p>
            <div className="row" style={{ marginTop: 10 }}>
              <input
                aria-label='Tasdeeq ke liye "DELETE" likhein'
                placeholder='Tasdeeq ke liye "DELETE" likhein'
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                style={{ maxWidth: 260 }}
              />
              <button
                className="btn btn-sm"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                disabled={confirmText !== 'DELETE' || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await actions.deleteAllMyData();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Sab delete karein
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
