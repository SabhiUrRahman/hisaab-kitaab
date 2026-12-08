import { useState } from 'react';
import { useData } from '../data/store';
import { Icon, MoneyInput } from './ui';

export function SettingsPage({ onSignOut }: { onSignOut: () => void }) {
  const { state, actions } = useData();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const p = state.profile;
  if (!p) return null;

  return (
    <div className="content narrow">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Sab kuch optional hai.</p>
        </div>
      </div>

      <section className="card stack">
        <label className="field">
          <span>Aap ka naam</span>
          <input value={p.displayName} maxLength={80} onChange={(e) => actions.updateProfile({ displayName: e.target.value })} placeholder="Jaise: Ali" />
          <span className="hint">Sirf aap ko "Assalam o Alaikum, …" mein dikhta hai.</span>
        </label>
        <MoneyInput label="Mushkil waqt ki bachat ka target" value={p.emergencyTarget} onChange={(emergencyTarget) => actions.updateProfile({ emergencyTarget })} />
        <label className="check">
          <input type="checkbox" checked={p.shariahOnly} onChange={(e) => actions.updateProfile({ shariahOnly: e.target.checked })} />
          Investment mein sirf Shariah-compliant options dikhayein
        </label>
      </section>

      <section className="card stack" style={{ marginTop: 16 }}>
        <a className="btn secondary" href="#/history">
          <Icon name="history" /> Pichhle mahine dekhein
        </a>
        <button className="btn secondary" onClick={onSignOut}>
          <Icon name="logout" /> Sign out
        </button>
      </section>

      <section className="card stop flat stack" style={{ marginTop: 16 }}>
        <h3>Mera sara data delete karein</h3>
        <p className="small">Har mahine ka hisaab, goals aur investment hamesha ke liye mit jayenge. Yeh wapas nahi ho sakta.</p>
        <input
          aria-label='Tasdeeq ke liye "DELETE" likhein'
          placeholder='Tasdeeq ke liye "DELETE" likhein'
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
        />
        <button
          className="btn danger"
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
      </section>
    </div>
  );
}
