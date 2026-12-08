-- Hisaab Kitaab: private per-user records with Row Level Security.
-- Every table has user_id = auth.uid(); each signed-in user can read, add, edit and delete only their own rows.
-- The anon role gets no access at all.

create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  income_pattern text not null default 'monthly' check (income_pattern in ('monthly', 'irregular', 'pocket_money')),
  payday smallint check (payday between 1 and 31),
  emergency_saved numeric(14, 2) not null default 0 check (emergency_saved >= 0),
  emergency_target numeric(14, 2) not null default 0 check (emergency_target >= 0),
  monthly_essentials numeric(14, 2) not null default 0 check (monthly_essentials >= 0),
  shariah_only boolean not null default false,
  side_skills text[] not null default '{}',
  side_hours smallint not null default 0 check (side_hours between 0 and 100),
  side_device text not null default 'phone' check (side_device in ('phone', 'laptop', 'both')),
  side_budget numeric(14, 2) not null default 0 check (side_budget >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.month_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  plan jsonb not null default '{}'::jsonb check (jsonb_typeof(plan) = 'object' and pg_column_size(plan) < 65536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month)
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'goal' check (kind in ('fee', 'goal')),
  remaining numeric(14, 2) not null default 0 check (remaining >= 0),
  deadline date,
  manual_opportunities smallint check (manual_opportunities between 1 and 60),
  set_aside_for text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol text not null check (char_length(symbol) between 1 and 20),
  asset_name text not null default '' check (char_length(asset_name) <= 120),
  asset_type text not null default 'psx_stock' check (asset_type in ('psx_stock', 'mutual_fund', 'etf', 'other')),
  side text not null check (side in ('buy', 'sell')),
  quantity numeric(18, 4) not null check (quantity > 0),
  price numeric(14, 4) not null check (price >= 0),
  fees numeric(14, 2) not null default 0 check (fees >= 0),
  trade_date date not null,
  created_at timestamptz not null default now()
);

-- The user's own valuation of an asset (manual price or fund NAV), one current row per symbol.
create table if not exists public.price_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol text not null check (char_length(symbol) between 1 and 20),
  price numeric(14, 4) not null check (price >= 0),
  prev_close numeric(14, 4) check (prev_close >= 0),
  session_date date not null,
  mode text not null default 'manual' check (mode in ('manual', 'nav')),
  source_note text not null default '' check (char_length(source_note) <= 160),
  recorded_at timestamptz not null default now(),
  unique (user_id, symbol)
);

create index if not exists month_plans_user_month on public.month_plans (user_id, month desc);
create index if not exists goals_user on public.goals (user_id);
create index if not exists trades_user_symbol on public.trades (user_id, symbol, trade_date);
create index if not exists price_marks_user on public.price_marks (user_id);

-- updated_at bookkeeping
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists month_plans_touch on public.month_plans;
create trigger month_plans_touch before update on public.month_plans for each row execute function public.touch_updated_at();
drop trigger if exists goals_touch on public.goals;
create trigger goals_touch before update on public.goals for each row execute function public.touch_updated_at();

-- Row Level Security: own rows only, for every operation.
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'month_plans', 'goals', 'trades', 'price_marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('revoke all on table public.%I from public', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
  end loop;
end;
$$;
