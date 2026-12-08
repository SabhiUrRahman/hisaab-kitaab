import { useEffect, useId, useState, type ReactNode } from 'react';
import { parseAmount, rs, signedRs } from '../lib/money';

/** Amount field: accepts "50,000", "8k", "1.5 lakh"; shows grouped digits when not focused. */
export function MoneyInput({
  label,
  value,
  onChange,
  hint,
  decimals = false,
  placeholder = '0',
  id,
  autoFocus,
  hideLabel = false,
  big = false,
}: {
  hideLabel?: boolean;
  big?: boolean;
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: ReactNode;
  decimals?: boolean;
  placeholder?: string;
  id?: string;
  autoFocus?: boolean;
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const fmt = (v: number) => (v === 0 ? '' : rs(v, { decimals }).replace(/^Rs /, ''));
  const [text, setText] = useState(fmt(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(fmt(value));
  }, [value, focused]);
  return (
    <label className="field" htmlFor={fieldId}>
      <span className={hideLabel ? 'visually-hidden' : undefined}>{label}</span>
      <div className={big ? 'money-wrap big' : 'money-wrap'}>
        <span className="prefix" aria-hidden="true">
          Rs
        </span>
        <input
          id={fieldId}
          className="money"
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            setText(e.target.value);
            const parsed = parseAmount(e.target.value);
            onChange(parsed === null ? 0 : decimals ? parsed : Math.round(parsed));
          }}
        />
      </div>
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  hint,
  allowEmpty = false,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: ReactNode;
  allowEmpty?: boolean;
}) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        type="number"
        className="money"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={value ?? ''}
        onChange={(e) => {
          if (e.target.value === '') return onChange(allowEmpty ? null : 0);
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.max(min, max !== undefined ? Math.min(max, n) : n));
        }}
      />
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function DateInput({ label, value, onChange, hint }: { label: string; value: string | null; onChange: (v: string | null) => void; hint?: ReactNode }) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <input id={id} type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)} />
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function Explain({ children, summary = 'Yeh hisaab kaise bana?' }: { children: ReactNode; summary?: string }) {
  return (
    <details className="explain">
      <summary>{summary}</summary>
      <p>{children}</p>
    </details>
  );
}

/** Profit/loss: sign always shown so it reads without colour; colour only supports it. */
export function PnL({ value, unavailable = 'Data unavailable' }: { value: number | null; unavailable?: string }) {
  if (value === null) return <span className="tag na">{unavailable}</span>;
  const cls = value > 0 ? 'num pos' : value < 0 ? 'num neg' : 'num';
  return <span className={cls}>{signedRs(value)}</span>;
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Re-renders every `ms` so clock-based labels (PKT time, market open/closed, "today") stay current. */
export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const ICON_PATHS: Record<string, ReactNode> = {
  ledger: (
    <>
      <rect x="4" y="3" width="16" height="18" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13 7l4 4" />
    </>
  ),
  portfolio: (
    <>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M7 15l4-4 3 3 5-6" />
    </>
  ),
  compare: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <path d="M10 4v16" />
    </>
  ),
  step: (
    <>
      <path d="M5 19h4v-4h4v-4h4V7h2" />
      <path d="M15 5l4 2-2 4" />
    </>
  ),
  history: (
    <>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4v4h4" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
    </>
  ),
  trash: (
    <>
      <path d="M5 7h14" />
      <path d="M9 7V4h6v3" />
      <path d="M7 7l1 13h8l1-13" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  home: (
    <>
      <path d="M4 11l8-7 8 7" />
      <path d="M6 10v10h12V10" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M16 12.5h2" />
      <path d="M3 9h18" />
    </>
  ),
  logout: (
    <>
      <path d="M10 4H5v16h5" />
      <path d="M14 8l4 4-4 4" />
      <path d="M18 12H9" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
};

export function Icon({ name, title }: { name: keyof typeof ICON_PATHS | string; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title ? <title>{title}</title> : null}
      {ICON_PATHS[name] ?? null}
    </svg>
  );
}
