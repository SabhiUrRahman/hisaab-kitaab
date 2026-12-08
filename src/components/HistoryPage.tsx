import { DEFAULT_PROFILE } from '../data/repo';
import { currentMonth, useData } from '../data/store';
import { computeBudget } from '../lib/budget';
import { formatDate, formatMonth, todayPKT } from '../lib/dates';
import { rs } from '../lib/money';
import { go } from './Shell';

export function HistoryPage() {
  const { state } = useData();
  const profile = state.profile ?? DEFAULT_PROFILE;
  const today = todayPKT();
  const thisMonth = currentMonth();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Pichhle mahine</h1>
          <p>Har mahine ka hisaab alag save hota hai. Kisi mahine par click karke poora hisaab dekhein.</p>
        </div>
      </div>
      {state.months.length === 0 ? (
        <div className="notice">Abhi koi mahina save nahi.</div>
      ) : (
        <div className="stack-sm">
          {state.months.map((m) => {
            const b = computeBudget(m.plan, [], { pattern: profile.incomePattern, payday: profile.payday }, today);
            return (
              <button
                key={m.month}
                className="card between"
                style={{ textAlign: 'left', cursor: 'pointer', width: '100%' }}
                onClick={() => go('ghar', { month: m.month === thisMonth ? null : m.month })}
              >
                <span>
                  <strong style={{ fontSize: 17 }}>{formatMonth(m.month)}</strong>
                  {m.month === thisMonth ? <span className="tag good" style={{ marginLeft: 8 }}>Is mahine</span> : null}
                  <span className="small muted" style={{ display: 'block' }}>
                    Aakhri update {formatDate(m.updatedAt.slice(0, 10))}
                  </span>
                </span>
                <span style={{ textAlign: 'right' }}>
                  <span className="small muted" style={{ display: 'block' }}>
                    Kharchon ke baad bacha
                  </span>
                  <strong className="num" style={{ fontSize: 18 }}>
                    {rs(b.afterExpenses)}
                  </strong>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
