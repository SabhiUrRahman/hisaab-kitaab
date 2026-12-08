import { useState } from 'react';
import type { BudgetResult } from '../lib/budget';
import { rs } from '../lib/money';

interface Seg {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** One stacked bar: where this period's money goes. The ledger table beside it is the table view. */
export function AllocationBar({ b }: { b: BudgetResult }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const total = Math.max(b.afterExpenses, 0);
  const segs: Seg[] = [
    { key: 'goal', label: 'Goals / fee', value: b.goalsFunded, color: 'var(--s-goal)' },
    { key: 'emergency', label: 'Emergency', value: b.emergency.funded, color: 'var(--s-emergency)' },
    { key: 'invest', label: 'Investment', value: b.investAmount, color: 'var(--s-invest)' },
    { key: 'spend', label: 'Kharch ke liye', value: b.spending, color: 'var(--s-spend)' },
  ];
  const visible = segs.filter((s) => s.value > 0);
  const summary = visible.map((s) => `${s.label} ${rs(s.value)}`).join(', ');

  return (
    <figure className="alloc" style={{ margin: '14px 0 6px' }}>
      <div className="alloc-bar" role="img" aria-label={total > 0 ? `Kharchon ke baad ${rs(total)}: ${summary}` : 'Abhi baantne ke liye raqam nahi'}>
        {total <= 0 || visible.length === 0 ? (
          <div className="alloc-empty" />
        ) : (
          visible.map((s) => (
            <div
              key={s.key}
              className="alloc-seg"
              style={{ flexGrow: s.value, flexBasis: 0, background: s.color }}
              onMouseMove={(e) =>
                setTip({ x: e.clientX + 12, y: e.clientY + 14, text: `${s.label}: ${rs(s.value)} (${Math.round((s.value / total) * 100)}%)` })
              }
              onMouseLeave={() => setTip(null)}
            />
          ))
        )}
      </div>
      <figcaption className="alloc-legend">
        {segs.map((s) => (
          <span key={s.key}>
            <span className="swatch" style={{ background: s.color }} aria-hidden="true" />
            {s.label}
            <span className="fig">{rs(s.value)}</span>
          </span>
        ))}
      </figcaption>
      {tip ? (
        <div className="tip" style={{ left: tip.x, top: tip.y }} role="presentation">
          {tip.text}
        </div>
      ) : null}
    </figure>
  );
}
