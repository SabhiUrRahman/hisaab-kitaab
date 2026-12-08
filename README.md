# Hisaab Kitaab

A private, single-page personal finance ledger for young earners in Pakistan (students, paid interns, freelancers, first-job earners). The interface is in Roman Urdu; amounts are shown as `Rs 50,000` and market times in Pakistan time (PKT).

Live: https://sabhiurrahman.github.io/hisaab-kitaab/

It answers four questions:

1. How much money is really left after expenses?
2. How much of it can I spend, how much must I save, and how much room is there to invest?
3. Given my situation, is now a good time to invest or should I wait?
4. What is my profit or loss today on what I have already invested?

## Stack

- React 19, TypeScript (strict), Vite 7
- Supabase Auth (Google sign-in) and Supabase PostgreSQL with Row Level Security
- GitHub Pages, built and deployed by GitHub Actions (tests must pass first)

All money logic lives in plain, tested TypeScript functions in `src/lib/` — the UI only displays what they return:

| File | What it computes |
|---|---|
| `budget.ts` | Money left after expenses, this period's goal/fee share, emergency saving, flexible money, investment room, spending money and daily budget. Each rupee is allocated once. |
| `decision.ts` | The "Abhi invest karoon?" answer and its reasons, from the budget only (market data is kept separate). |
| `portfolio.ts` | Position, average cost, current value, session P&L (with same-day buys/sells and fees) and total P&L. Missing prices give `null` ("Data unavailable"), never `Rs 0`. |
| `options.ts` | Comparison facts for savings accounts, National Savings, money market funds and equities, each with source and date. |
| `psx.ts` | PSX regular-market clock in PKT (timetable only, no prices). |
| `sideIncome.ts` | "Mera agla qadam" side-income ideas with editable earning assumptions. |

## Tests

```
npm test
```

- `src/lib/__tests__/brief.test.ts` — the eight delivery checks from the project brief (salary vs leftover, fee share, daily budget, no double allocation, fee shortfall, daily P&L with and without same-day buys).
- `src/lib/__tests__/more.test.ts` — edge cases (expected payments, bills above cash, uncertain income date, PSX hours, sells, sanitising stored data, option estimates, side-income matching).
- `tests/rls.test.ts` — runs the real migration in an in-memory Postgres (PGlite) with Supabase's `auth.uid()` recreated, and checks that two users can only read, add, edit and delete their own rows, and that signed-out visitors get nothing.

## Data and privacy

- Tables: `profiles`, `month_plans` (one row per user per month), `goals`, `trades`, `price_marks`. Migration: `supabase/migrations/0001_init.sql`.
- Every table has RLS enabled and forced, with select/insert/update/delete policies `auth.uid() = user_id`. The `anon` role has no grants.
- Only the Supabase project URL and the publishable key are in the frontend; both are public by design. No service-role key, provider secret or user data is in this repository or the bundle (CI fails the build if a secret-looking value appears in `dist`).
- Data is held in memory only while signed in; signing out unmounts it, so no balance or portfolio stays on screen.

## Market data

The app runs in **manual mode**: prices and fund NAVs are typed by the user and always shown with "Manual price" / "NAV (manual)" and their date. Session P&L needs the previous close; without it the app shows "Data unavailable".

Showing live or delayed PSX prices publicly needs a PSX data licence (Data Services Vending, marketdatarequest@psx.com.pk; fees are not published). Redisplaying MUFAP NAVs needs MUFAP's written permission. When a licensed provider is contracted, its secret key goes into the server-side function in `supabase/functions/quotes/` (not deployed yet), never into the frontend.

Personalised buy/sell recommendations on specific securities are not offered: they need an SECP licence (investment adviser or registered research analyst).

## Setup (one time)

1. Create a Supabase project. In the SQL editor, run `supabase/migrations/0001_init.sql`.
2. Authentication → Providers → Google: enable it with a Google OAuth client (Google Cloud Console → Credentials → OAuth client ID → Web application; authorised redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`).
3. Authentication → URL Configuration: Site URL `https://sabhiurrahman.github.io/hisaab-kitaab/`, and add it (plus `http://localhost:5178/`) to Redirect URLs.
4. Put the project URL and publishable key in `.env.production` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, then push to `main`.

## Local development

```
npm install
npm run dev
```

Open `http://localhost:5178/?demo` for a seeded in-memory preview, or `?demo=new` for an empty account. Demo mode exists only in the dev server; production builds do not contain it.
