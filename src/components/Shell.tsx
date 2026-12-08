import { useEffect, useState, type ReactNode } from 'react';
import { currentMonth, useData } from '../data/store';
import { useLedger } from '../data/useLedger';
import { HistoryPage } from './HistoryPage';
import { HomePage } from './HomePage';
import { InvestmentPage } from './InvestmentPage';
import { NextStepPage } from './NextStepPage';
import { SettingsPage } from './SettingsPage';
import { Icon, useNow } from './ui';
import { UpdateWizard } from './UpdateWizard';

export type Page = 'ghar' | 'update' | 'investment' | 'agla-qadam' | 'history' | 'settings';

const MAIN_NAV: { page: Page; label: string; icon: string }[] = [
  { page: 'ghar', label: 'Ghar', icon: 'home' },
  { page: 'update', label: 'Hisaab update', icon: 'edit' },
  { page: 'investment', label: 'Investment', icon: 'portfolio' },
  { page: 'agla-qadam', label: 'Agla qadam', icon: 'step' },
];

const MORE_NAV: { page: Page; label: string; icon: string }[] = [
  { page: 'history', label: 'Pichhle mahine', icon: 'history' },
  { page: 'settings', label: 'Settings', icon: 'settings' },
];

const ALL: Page[] = ['ghar', 'update', 'investment', 'agla-qadam', 'history', 'settings'];

function readHash(): { page: Page; month: string | null; tab: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const page = (ALL.find((p) => p === path) ?? 'ghar') as Page;
  const q = new URLSearchParams(query ?? '');
  const m = q.get('m');
  return { page, month: m && /^\d{4}-\d{2}$/.test(m) ? m : null, tab: q.get('tab') };
}

export function go(page: Page, opts: { month?: string | null; tab?: string } = {}) {
  const q = new URLSearchParams();
  if (opts.month) q.set('m', opts.month);
  if (opts.tab) q.set('tab', opts.tab);
  const qs = q.toString();
  window.location.hash = `#/${page}${qs ? `?${qs}` : ''}`;
  window.scrollTo({ top: 0 });
}

function useRoute() {
  const [route, setRoute] = useState(readHash);
  useEffect(() => {
    const on = () => setRoute(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

function NavLink({ page, label, icon, current }: { page: Page; label: string; icon: string; current: Page }) {
  return (
    <a className="nav-item" href={`#/${page}`} aria-current={current === page ? 'page' : undefined} onClick={() => window.scrollTo({ top: 0 })}>
      <Icon name={icon} />
      {label}
    </a>
  );
}

export function Shell({ onSignOut }: { onSignOut: () => void }) {
  const now = useNow();
  const { state } = useData();
  const route = useRoute();
  const month = route.month ?? currentMonth(now);
  const ledger = useLedger(month, now);

  let page: ReactNode;
  switch (route.page) {
    case 'update':
      page = <UpdateWizard ledger={ledger} />;
      break;
    case 'investment':
      page = <InvestmentPage ledger={ledger} now={now} tab={route.tab} />;
      break;
    case 'agla-qadam':
      page = <NextStepPage />;
      break;
    case 'history':
      page = <HistoryPage />;
      break;
    case 'settings':
      page = <SettingsPage onSignOut={onSignOut} />;
      break;
    default:
      page = <HomePage ledger={ledger} now={now} />;
  }

  const saveLabel =
    state.saveState === 'saving' ? 'Save ho raha hai…' : state.saveState === 'saved' ? '✓ Save ho gaya' : state.saveState === 'error' ? 'Save nahi hua' : '';

  return (
    <div className="app">
      <nav className="side-nav" aria-label="Menu">
        <div className="brand">
          <span className="logo">Rs</span>
          Hisaab Kitaab
        </div>
        {MAIN_NAV.map((n) => (
          <NavLink key={n.page} {...n} current={route.page} />
        ))}
        <div style={{ height: 12 }} />
        {MORE_NAV.map((n) => (
          <NavLink key={n.page} {...n} current={route.page} />
        ))}
        <div className="spacer" />
        <span className={`save-state ${state.saveState === 'error' ? 'error' : ''}`} role="status" aria-live="polite" style={{ padding: '0 12px 8px' }}>
          {saveLabel}
        </span>
        <button className="nav-item" onClick={onSignOut}>
          <Icon name="logout" />
          Sign out
        </button>
      </nav>

      <header className="mobile-top">
        <div className="brand">
          <span className="logo">Rs</span>
          Hisaab Kitaab
        </div>
        <span className="row" style={{ gap: 6 }}>
          <span className={`save-state ${state.saveState === 'error' ? 'error' : ''}`}>{saveLabel}</span>
          <a className="icon-btn" href="#/settings" aria-label="Settings" style={{ color: 'var(--ink-2)' }}>
            <Icon name="settings" />
          </a>
        </span>
      </header>

      <main className="main" id="main">
        <div className="content">
          {state.saveState === 'error' && state.saveError ? (
            <div className="notice error" role="alert" style={{ marginBottom: 16 }}>
              Aakhri tabdeeli save nahi hui. Internet check karke dobara koshish karein.
            </div>
          ) : null}
          {page}
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Menu">
        {MAIN_NAV.map((n) => (
          <NavLink key={n.page} {...n} current={route.page} />
        ))}
      </nav>
    </div>
  );
}
