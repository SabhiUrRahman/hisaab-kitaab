import { useEffect, useState, type ReactNode } from 'react';
import { currentMonth, useData } from '../data/store';
import { useLedger } from '../data/useLedger';
import { formatMonth } from '../lib/dates';
import { HistoryPage } from './HistoryPage';
import { HomePage } from './HomePage';
import { InvestmentPage } from './InvestmentPage';
import { NextStepPage } from './NextStepPage';
import { SettingsPage } from './SettingsPage';
import { Icon, useNow } from './ui';
import { UpdateWizard } from './UpdateWizard';

export type Page = 'ghar' | 'update' | 'investment' | 'agla-qadam' | 'history' | 'settings';

const SECTIONS: { label: string; items: { page: Page; label: string; icon: string }[] }[] = [
  {
    label: 'Hisaab',
    items: [
      { page: 'ghar', label: 'Ghar', icon: 'home' },
      { page: 'update', label: 'Hisaab update', icon: 'edit' },
    ],
  },
  {
    label: 'Paisa',
    items: [
      { page: 'investment', label: 'Investment', icon: 'portfolio' },
      { page: 'agla-qadam', label: 'Agla qadam', icon: 'step' },
    ],
  },
  {
    label: 'Account',
    items: [
      { page: 'history', label: 'Pichhle mahine', icon: 'history' },
      { page: 'settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

const MOBILE_NAV: { page: Page; label: string; icon: string }[] = [
  { page: 'ghar', label: 'Ghar', icon: 'home' },
  { page: 'update', label: 'Update', icon: 'edit' },
  { page: 'investment', label: 'Investment', icon: 'portfolio' },
  { page: 'agla-qadam', label: 'Agla qadam', icon: 'step' },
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

function initials(name: string, email: string): string {
  const src = name.trim() || email.split('@')[0] || 'U';
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? 'U') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function Shell({ onSignOut, email }: { onSignOut: () => void; email: string }) {
  const now = useNow();
  const { state } = useData();
  const route = useRoute();
  const month = route.month ?? currentMonth(now);
  const ledger = useLedger(month, now);
  const name = ledger.profile.displayName;
  const ini = initials(name, email);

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
          <span>
            Hisaab Kitaab
            <small>Mera personal hisaab</small>
          </span>
        </div>
        {SECTIONS.map((s) => (
          <div key={s.label}>
            <p className="nav-label">{s.label}</p>
            {s.items.map((n) => (
              <NavLink key={n.page} {...n} current={route.page} />
            ))}
          </div>
        ))}
        <div className="spacer" />
        <div className="side-user">
          <span className="avatar">{ini}</span>
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name || email || 'Mera account'}</span>
          <button className="nav-item" style={{ padding: 6 }} onClick={onSignOut} aria-label="Sign out" title="Sign out">
            <Icon name="logout" />
          </button>
        </div>
      </nav>

      <div className="right-col">
        <header className="topbar">
          <a className="pill" href="#/history" title="Pichhle mahine">
            <Icon name="history" />
            {formatMonth(month)}
          </a>
          <span className={`save-state ${state.saveState === 'error' ? 'error' : ''}`} role="status" aria-live="polite">
            {saveLabel}
          </span>
          <span className="grow" />
          <a className="round" href="#/settings" aria-label="Settings" title="Settings">
            <Icon name="settings" />
          </a>
          <span className="who">
            <span className="avatar">{ini}</span>
            <span>
              {name || 'Mera account'}
              <small>{email}</small>
            </span>
          </span>
        </header>

        <main className="panel" id="main">
          <div className="content">
            {state.saveState === 'error' && state.saveError ? (
              <div className="notice error" role="alert" style={{ marginBottom: 16 }}>
                Aakhri tabdeeli save nahi hui. Internet check karke dobara koshish karein.
              </div>
            ) : null}
            {page}
          </div>
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Menu">
        {MOBILE_NAV.map((n) => (
          <NavLink key={n.page} {...n} current={route.page} />
        ))}
      </nav>
    </div>
  );
}
