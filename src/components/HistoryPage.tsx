import { currentMonth, useData } from '../data/store';
import { DEFAULT_PROFILE } from '../data/repo';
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
      <h1 className="page-title">Pichhle mahine</h1>
      <p className="page-sub">Har mahine ka hisaab alag save hota hai. Kisi bhi mahine par click karke poora hisaab dekhein.</p>
      {state.months.length === 0 ? (
        <p className="muted">Abhi koi mahina save nahi.</p>
      ) : (
        <div className="table-scroll">
          <table className="ledger">
            <thead>
              <tr>
                <th>Mahina</th>
                <th>Tareeqa</th>
                <th className="r">Kharchon ke baad</th>
                <th className="r">Investment ke liye alag</th>
                <th className="r">Aakhri update</th>
              </tr>
            </thead>
            <tbody>
              {state.months.map((m) => {
                const b = computeBudget(m.plan, [], { pattern: profile.incomePattern, payday: profile.payday }, today);
                return (
                  <tr key={m.month}>
                    <td>
                      <a href={`#/hisaab${m.month === thisMonth ? '' : `?m=${m.month}`}`} onClick={() => go('hisaab', m.month === thisMonth ? null : m.month)}>
                        {formatMonth(m.month)}
                      </a>
                      {m.month === thisMonth ? <span className="tiny muted"> · is mahine</span> : null}
                    </td>
                    <td className="small">{m.plan.mode === 'salary' ? 'Salary se' : 'Bachi raqam'}</td>
                    <td className="r num">{rs(b.afterExpenses)}</td>
                    <td className="r num">{rs(m.plan.investAmount)}</td>
                    <td className="r small">{formatDate(m.updatedAt.slice(0, 10))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
