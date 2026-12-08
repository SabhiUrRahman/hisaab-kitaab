import { useEffect, useState, type ReactNode } from 'react';
import { currentMonth, useData } from '../data/store';
import { useLedger } from '../data/useLedger';
import { daysBetween, formatDate, formatMonth } from '../lib/dates';
import { rs } from '../lib/money';
import { HisaabPage } from './HisaabPage';
import { HistoryPage } from './HistoryPage';
import { NextStepPage } from './NextStepPage';
import { OptionsPage } from './OptionsPage';
import { PortfolioPage } from './PortfolioPage';
import { SettingsPage } from './SettingsPage';
import { Icon, useNow } from './ui';
import { UpdatePage } from './UpdatePage';

export type Page = 'hisaab' | 'update' | 'portfolio' | 'invest' | 'agla-qadam' | 'history' | 'settings';

const NAV: { page: Page; label: string; icon: string; mobile: boolean }[] = [
  { page: 'hisaab', label: 'Hisaab', icon: 'ledger', mobile: true },
  { page: 'update', label: 'Update', icon: 'edit', mobile: true },
  { page: 'portfolio', label: 'Portfolio', icon: 'portfolio', mobile: true },
  { page: 'invest', label: 'Kahan invest', icon: 'compare', mobile: false },
  { page: 'agla-qadam', label: 'Agla qadam', icon: 'step', mobile: true },
  { page: 'history', label: 'Pichhle mahine', icon: 'history', mobile: false },
  { page: 'settings', label: 'Settings', icon: 'settings', mobile: true },
];

function readHash(): { page: Page; month: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  const page = (NAV.find((n) => n.page === path)?.page ?? 'hisaab') as Page;
  const m = new URLSearchParams(query ?? '').get('m');
  return { page, month: m && /^\d{4}-\d{2}$/.test(m) ? m : null };
}

export function go(page: Page, month?: string | null) {
  const q = month ? `?m=${month}` : '';
  window.location.hash = `#/${page}${q}`;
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

function NavLink({ item, current, month }: { item: (typeof NAV)[number]; current: Page; month: string | null }) {
  const keepMonth = item.page === 'hisaab' || item.page === 'update';
  return (
    <a
      className="nav-item"
      href={`#/${item.page}${keepMonth && month ? `?m=${month}` : ''}`}
      aria-current={current === item.page ? 'page' : undefined}
      onClick={() => window.scrollTo({ top: 0 })}
    >
      <Icon name={item.icon} />
      {item.label}
    </a>
  );
}

export function Shell({ onSignOut }: { onSignOut: () => void }) {
  const now = useNow();
  const { state } = useData();
  const route = useRoute();
  const month = route.month ?? currentMonth(now);
  const ledger = useLedger(month, now);
  const b = ledger.budget;
  const next = ledger.plan.nextIncomeUncertain ? null : ledger.plan.nextIncomeDate;

  let page: ReactNode;
  switch (route.page) {
    case 'update':
      page = <UpdatePage ledger={ledger} />;
      break;
    case 'portfolio':
      page = <PortfolioPage ledger={ledger} now={now} />;
      break;
    case 'invest':
      page = <OptionsPage ledger={ledger} />;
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
      page = <HisaabPage ledger={ledger} now={now} />;
  }

  const saveLabel =
    state.saveState === 'saving' ? 'Save ho raha hai…' : state.saveState === 'saved' ? 'Save ho gaya' : state.saveState === 'error' ? 'Save nahi hua' : '';

  return (
    <div className="frame">
      <nav className="sidebar" aria-label="Main">
        <div className="brand-mark">
          <span className="glyph">Rs</span>
          Hisaab
        </div>
        {NAV.map((n) => (
          <NavLink key={n.page} item={n} current={route.page} month={route.month} />
        ))}
        <div className="spacer" />
        <button className="nav-item" style={{ border: 'none', background: 'none', cursor: 'pointer' }} onClick={onSignOut}>
          <Icon name="history" />
          Sign out
        </button>
      </nav>

      <header className="topbar">
        <div className="stat">
          <span className="label">{route.month && route.month !== currentMonth(now) ? `Mahina · ${formatMonth(month)}` : 'Kharchon ke baad bacha'}</span>
          <span className={`fig ${b.afterExpenses < 0 ? 'neg' : ''}`}>{ledger.hasEntry ? rs(b.afterExpenses) : '—'}</span>
        </div>
        <div className="stat">
          <span className="label">Agli income</span>
          <span className="fig">
            {next ? `${formatDate(next)}` : ledger.plan.nextIncomeUncertain ? 'Pakki nahi' : '—'}
            {next && daysBetween(ledger.today, next) > 0 ? <span className="muted small"> · {daysBetween(ledger.today, next)} din</span> : null}
          </span>
        </div>
        <div className="stat hide-sm">
          <span className="label">Kharch ke liye baqi</span>
          <span className="fig">{ledger.hasEntry ? rs(b.spending) : '—'}</span>
        </div>
        <div className="grow" />
        <span className={`save-state hide-sm ${state.saveState === 'error' ? 'error' : ''}`} role="status" aria-live="polite">
          {saveLabel}
        </span>
        <span className="small muted hide-sm">{ledger.profile.displayName || 'Mera hisaab'}</span>
      </header>

      <main className="main" id="main">
        {state.saveState === 'error' && state.saveError ? (
          <div className="notice error" role="alert" style={{ marginBottom: 16 }}>
            Aakhri tabdeeli save nahi hui ({state.saveError}). Internet check karke dobara edit karein.
          </div>
        ) : null}
        {page}
      </main>

      <nav className="mobile-nav" aria-label="Main (mobile)">
        {NAV.filter((n) => n.mobile).map((n) => (
          <NavLink key={n.page} item={n} current={route.page} month={route.month} />
        ))}
      </nav>
    </div>
  );
}
