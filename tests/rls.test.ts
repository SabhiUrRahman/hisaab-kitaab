// Runs the real migration in an in-memory Postgres (PGlite) with Supabase's auth.uid() and roles
// recreated, then checks that two users can only see and change their own rows.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const USER_A = '11111111-1111-1111-1111-111111111111';
const USER_B = '22222222-2222-2222-2222-222222222222';

const SUPABASE_SHIM = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  create table auth.users (id uuid primary key);
  -- Same behaviour as Supabase's auth.uid(): the "sub" claim of the request JWT.
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated;
  insert into auth.users values ('${USER_A}'), ('${USER_B}');
`;

let db: PGlite;

async function as<T>(user: string | null, fn: () => Promise<T>): Promise<T> {
  if (user === null) {
    await db.exec(`reset role; select set_config('request.jwt.claims', '', false); set role anon;`);
  } else {
    await db.exec(
      `reset role; select set_config('request.jwt.claims', '{"sub":"${user}","role":"authenticated"}', false); set role authenticated;`,
    );
  }
  try {
    return await fn();
  } finally {
    await db.exec('reset role;');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  await db.exec(readFileSync(new URL('../supabase/migrations/0001_init.sql', import.meta.url), 'utf8'));
  // Running the migration twice must be safe.
  await db.exec(readFileSync(new URL('../supabase/migrations/0001_init.sql', import.meta.url), 'utf8'));
});

describe('Row Level Security', () => {
  it('each user inserts rows that default to their own id', async () => {
    await as(USER_A, () =>
      db.exec(`
        insert into public.profiles (display_name) values ('A');
        insert into public.month_plans (month, plan) values ('2026-12-01', '{"cashNow": 10000}');
        insert into public.goals (name, kind, remaining) values ('Fee', 'fee', 18000);
        insert into public.trades (symbol, side, quantity, price, trade_date) values ('ABC', 'buy', 20, 100, '2026-12-01');
        insert into public.price_marks (symbol, price, prev_close, session_date) values ('ABC', 105, 100, '2026-12-08');
      `),
    );
    await as(USER_B, () =>
      db.exec(`
        insert into public.profiles (display_name) values ('B');
        insert into public.month_plans (month, plan) values ('2026-12-01', '{"cashNow": 8000}');
      `),
    );
    const owners = await db.query<{ user_id: string }>('select user_id from public.month_plans order by user_id');
    expect(owners.rows.map((r) => r.user_id)).toEqual([USER_A, USER_B]);
  });

  it('a user reads only their own rows', async () => {
    const a = await as(USER_A, () => db.query<{ plan: { cashNow: number } }>('select plan from public.month_plans'));
    expect(a.rows).toHaveLength(1);
    expect(a.rows[0]?.plan.cashNow).toBe(10000);
    const bGoals = await as(USER_B, () => db.query('select * from public.goals'));
    expect(bGoals.rows).toHaveLength(0);
    const bTrades = await as(USER_B, () => db.query('select * from public.trades'));
    expect(bTrades.rows).toHaveLength(0);
  });

  it("a user cannot update or delete another user's rows", async () => {
    const upd = await as(USER_B, () => db.query(`update public.month_plans set plan = '{"cashNow": 1}' where user_id = '${USER_A}'`));
    expect(upd.affectedRows ?? 0).toBe(0);
    const del = await as(USER_B, () => db.query(`delete from public.goals where user_id = '${USER_A}'`));
    expect(del.affectedRows ?? 0).toBe(0);
    const still = await db.query<{ plan: { cashNow: number } }>(`select plan from public.month_plans where user_id = '${USER_A}'`);
    expect(still.rows[0]?.plan.cashNow).toBe(10000);
  });

  it("a user cannot insert a row in someone else's name or move a row to them", async () => {
    await expect(
      as(USER_B, () => db.exec(`insert into public.goals (user_id, name, remaining) values ('${USER_A}', 'x', 1)`)),
    ).rejects.toThrow(/row-level security/i);
    await expect(
      as(USER_A, () => db.exec(`update public.trades set user_id = '${USER_B}'`)),
    ).rejects.toThrow(/row-level security/i);
  });

  it('a user can edit and delete their own rows', async () => {
    await as(USER_A, () => db.exec(`update public.goals set remaining = 12000 where kind = 'fee'`));
    const g = await as(USER_A, () => db.query<{ remaining: string }>('select remaining from public.goals'));
    expect(Number(g.rows[0]?.remaining)).toBe(12000);
    await as(USER_A, () => db.exec('delete from public.price_marks'));
    const p = await as(USER_A, () => db.query('select * from public.price_marks'));
    expect(p.rows).toHaveLength(0);
  });

  it('signed-out (anon) visitors get no access at all', async () => {
    await expect(as(null, () => db.query('select * from public.month_plans'))).rejects.toThrow(/permission denied/i);
    await expect(as(null, () => db.exec(`insert into public.goals (name) values ('x')`))).rejects.toThrow(/permission denied/i);
  });
});
