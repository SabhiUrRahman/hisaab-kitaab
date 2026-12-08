import { useState } from 'react';
import { redirectUrl, supabase, supabaseConfigured } from '../data/supabase';

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export function AuthScreen() {
  const [busy, setBusy] = useState<'create' | 'signin' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function google(kind: 'create' | 'signin') {
    if (!supabase) return;
    setBusy(kind);
    setError(null);
    const { error: e } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectUrl(), queryParams: { prompt: 'select_account' } },
    });
    if (e) {
      setError(e.message.includes('provider is not enabled') ? 'Google sign-in abhi setup ho raha hai. Thori der baad dobara koshish karein.' : e.message);
      setBusy(null);
    }
  }

  return (
    <div className="auth">
      <section className="auth-left" aria-labelledby="auth-title">
        <div className="brand-mark" style={{ alignItems: 'flex-start', borderBottom: 'none', padding: 0 }}>
          <span className="glyph">Rs</span>
        </div>
        <div>
          <p className="label">Hisaab Kitaab · personal ledger</p>
          <h1 id="auth-title" style={{ marginTop: 8 }}>
            Apne paison ka seedha hisaab.
          </h1>
          <p className="muted" style={{ marginTop: 10, maxWidth: '52ch' }}>
            Students, interns, freelancers aur pehli job walon ke liye. Ek raqam se shuru karein — "mere paas Rs 8,000 bache hain" — baqi
            baad mein.
          </p>
        </div>
        <ol className="questions">
          <li>Kharchon ke baad mere paas asal mein kitna paisa bacha hai?</li>
          <li>Is mein se kitna kharch karoon, kitna bachaoon, kitna invest kar sakta hoon?</li>
          <li>Meri situation mein abhi invest karna munasib hai ya intezar?</li>
          <li>Jo pehle invest kiya, us par aaj kitna faida ya nuqsan hua?</li>
        </ol>
        <p className="tiny muted">
          Yeh tool hisaab samjhata hai; kisi khaas share ya fund ko khareedne/bechne ka mashwara nahi deta. Personalized investment advice
          sirf SECP-licensed advisor de sakta hai.
        </p>
      </section>

      <section className="auth-right" aria-label="Account">
        {!supabaseConfigured ? (
          <div className="notice warn">
            Sign-in abhi connect nahi hua (database setup baqi hai). Jaise hi setup mukammal hoga, yahan se account ban sakega.
          </div>
        ) : null}
        <div>
          <h2 style={{ fontSize: 20 }}>Account banayein</h2>
          <p className="muted small" style={{ margin: '4px 0 12px' }}>
            Naya account Google ke zariye — koi password yaad nahi rakhna.
          </p>
          <button className="btn google-btn" style={{ width: '100%' }} disabled={!supabaseConfigured || busy !== null} onClick={() => void google('create')}>
            <GoogleG />
            {busy === 'create' ? 'Google khul raha hai…' : 'Google se account banayein'}
          </button>
        </div>
        <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 18 }}>
          <h2 style={{ fontSize: 20 }}>Sign in</h2>
          <p className="muted small" style={{ margin: '4px 0 12px' }}>
            Pehle se account hai? Apna saved hisaab wapas dekhein.
          </p>
          <button className="btn btn-line google-btn" style={{ width: '100%' }} disabled={!supabaseConfigured || busy !== null} onClick={() => void google('signin')}>
            <GoogleG />
            {busy === 'signin' ? 'Google khul raha hai…' : 'Google se sign in'}
          </button>
        </div>
        {error ? (
          <div className="notice error" role="alert">
            {error}
          </div>
        ) : null}
        <p className="tiny muted">
          Aapka data sirf aapke account se juda hai: database har user ko sirf apni entries parhne aur badalne deta hai. Sign out ke baad
          screen par kuch nahi rehta.
        </p>
      </section>
    </div>
  );
}
