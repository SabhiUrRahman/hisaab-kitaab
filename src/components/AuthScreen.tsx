import { useEffect, useRef, useState } from 'react';
import { supabase, supabaseConfigured } from '../data/supabase';

// Sign in with Google via Google Identity Services: Google returns a signed ID token in the browser and
// Supabase verifies it against our client ID. No OAuth client secret is used anywhere.
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const GIS_SRC = 'https://accounts.google.com/gsi/client';

interface GsiButtonOptions {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  width?: number;
  logo_alignment?: 'left' | 'center';
}

interface GoogleId {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    nonce?: string;
    ux_mode?: 'popup' | 'redirect';
    use_fedcm_for_button?: boolean;
    use_fedcm_for_prompt?: boolean;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: GsiButtonOptions): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

let gisPromise: Promise<GoogleId> | null = null;

function loadGis(): Promise<GoogleId> {
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    const ready = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in load nahi hua')));
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    if (existing) {
      if (window.google?.accounts?.id) ready();
      else existing.addEventListener('load', ready, { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = GIS_SRC;
    s.async = true;
    s.onload = ready;
    s.onerror = () => {
      gisPromise = null;
      reject(new Error('Google sign-in load nahi hua. Internet check karein.'));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
}

function randomNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/[^a-zA-Z0-9]/g, '');
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function AuthScreen() {
  const createRef = useRef<HTMLDivElement>(null);
  const signinRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const canSignIn = supabaseConfigured && Boolean(GOOGLE_CLIENT_ID);

  useEffect(() => {
    if (!canSignIn || !supabase || !GOOGLE_CLIENT_ID) return;
    let alive = true;
    (async () => {
      try {
        const gis = await loadGis();
        // Google gets the hash; Supabase gets the raw nonce and checks they match (replay protection).
        const rawNonce = randomNonce();
        const hashedNonce = await sha256Hex(rawNonce);
        if (!alive) return;
        gis.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: hashedNonce,
          ux_mode: 'popup',
          use_fedcm_for_button: true,
          auto_select: false,
          callback: async (response) => {
            if (!response.credential || !supabase) {
              setError('Google se jawab nahi mila. Dobara koshish karein.');
              return;
            }
            setBusy(true);
            setError(null);
            const { error: e } = await supabase.auth.signInWithIdToken({ provider: 'google', token: response.credential, nonce: rawNonce });
            if (e) {
              setError(e.message);
              setBusy(false);
            }
          },
        });
        const width = Math.min(360, Math.max(220, (createRef.current?.parentElement?.clientWidth ?? 320) - 2));
        if (createRef.current) gis.renderButton(createRef.current, { theme: 'filled_blue', size: 'large', text: 'signup_with', shape: 'rectangular', width });
        if (signinRef.current) gis.renderButton(signinRef.current, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width });
        setReady(true);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [canSignIn]);

  return (
    <div className="auth">
      <section className="auth-left" aria-labelledby="auth-title">
        <div className="brand" style={{ padding: 0 }}>
          <span className="logo">Rs</span>
          Hisaab Kitaab
        </div>
        <h1 id="auth-title">Apne paison ka seedha hisaab.</h1>
        <p style={{ fontSize: 18, color: 'rgba(255, 255, 255, 0.82)', maxWidth: '46ch' }}>
          Students, interns, freelancers aur nayi job walon ke liye. Bas likhein ke aap ke paas kitne paise hain — baqi hisaab app karegi.
        </p>
        <ul className="promise">
          <li>
            <span className="tick">✓</span>Kharchon ke baad asal mein kitna bacha
          </li>
          <li>
            <span className="tick">✓</span>Roz kitna kharch kar sakte hain, kitna bachana hai
          </li>
          <li>
            <span className="tick">✓</span>Abhi invest karna theek hai ya intezar
          </li>
          <li>
            <span className="tick">✓</span>Investment par aaj kitna faida ya nuqsan
          </li>
        </ul>
        <p className="small muted" style={{ maxWidth: '60ch' }}>
          Yeh app hisaab samjhati hai; kisi khaas share ya fund ka mashwara nahi deti. Aisa mashwara sirf SECP-licensed advisor de sakta hai.
        </p>
      </section>

      <section className="auth-right" aria-label="Account">
        <div className="card auth-card stack" style={{ padding: 28 }}>
          {!canSignIn ? <div className="notice warn">Sign-in abhi setup ho raha hai. Thori der baad dobara koshish karein.</div> : null}
          <div>
            <h2>Naya account banayein</h2>
            <p className="muted small" style={{ margin: '4px 0 12px' }}>
              Google ke zariye — koi naya password yaad nahi rakhna.
            </p>
            <div ref={createRef} className="gsi-slot" aria-label="Google se account banayein" />
          </div>
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 18 }}>
            <h2>Pehle se account hai?</h2>
            <p className="muted small" style={{ margin: '4px 0 12px' }}>
              Sign in karein aur apna saved hisaab dekhein.
            </p>
            <div ref={signinRef} className="gsi-slot" aria-label="Google se sign in" />
          </div>
          {canSignIn && !ready && !error ? <p className="small muted">Google button load ho raha hai…</p> : null}
          {busy ? (
            <p className="small" role="status">
              Sign in ho raha hai…
            </p>
          ) : null}
          {error ? (
            <div className="notice error" role="alert">
              {error}
            </div>
          ) : null}
          <p className="tiny muted">
            Aap ka data sirf aap ke account se juda hai — koi aur nahi dekh sakta. Sign out ke baad screen par kuch nahi rehta.{' '}
            <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy policy</a>
          </p>
        </div>
      </section>
    </div>
  );
}
