import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthScreen } from './components/AuthScreen';
import { Onboarding } from './components/Onboarding';
import { Shell } from './components/Shell';
import { Repo, type RepoApi } from './data/repo';
import { DataProvider, useData } from './data/store';
import { supabase } from './data/supabase';

function Loading({ text = 'Hisaab khul raha hai…' }: { text?: string }) {
  return (
    <div className="loading" role="status">
      {text}
    </div>
  );
}

function SignedIn({ onSignOut, email }: { onSignOut: () => void; email: string }) {
  const { state, actions } = useData();
  if (state.loading) return <Loading />;
  if (state.loadError) {
    return (
      <div className="panel wizard" style={{ margin: 14, maxWidth: 640 }}>
        <div className="notice error" role="alert">
          Data load nahi hua: {state.loadError}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn" onClick={() => void actions.reload()}>
            Dobara koshish karein
          </button>
          <button className="link-btn" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </div>
    );
  }
  if (!state.profile) return <Onboarding onSignOut={onSignOut} />;
  return <Shell onSignOut={onSignOut} email={email} />;
}

/** Dev-only preview without Supabase: `npm run dev`, then open /?demo (seeded) or /?demo=new (empty account). */
function useDemoRepo(): RepoApi | null {
  const [demo, setDemo] = useState<RepoApi | null>(null);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const q = new URLSearchParams(window.location.search);
    if (!q.has('demo')) return;
    void import('./data/memoryRepo').then((m) => setDemo(m.memoryRepo(q.get('demo') !== 'new')));
  }, []);
  return demo;
}

export function App() {
  const demo = useDemoRepo();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setReady(true);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // After the Google redirect, drop the one-time ?code= from the address bar.
  useEffect(() => {
    if (session && window.location.search.includes('code=')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
    }
  }, [session]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const userId = session?.user.id ?? null;
  const repo = useMemo(() => (supabase && userId ? new Repo(supabase, userId) : null), [userId]);

  if (import.meta.env.DEV && demo) {
    return (
      <DataProvider key="demo" repo={demo}>
        <SignedIn onSignOut={() => window.location.assign('/')} email="demo@example.com" />
      </DataProvider>
    );
  }
  if (!ready) return <Loading text="Sign-in check ho raha hai…" />;
  if (!repo || !userId) return <AuthScreen />;
  return (
    // Keyed by user: a different account never sees the previous user's data, even for a moment.
    <DataProvider key={userId} repo={repo}>
      <SignedIn onSignOut={() => void signOut()} email={session?.user.email ?? ''} />
    </DataProvider>
  );
}
