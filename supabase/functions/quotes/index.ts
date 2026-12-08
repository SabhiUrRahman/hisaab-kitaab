// Supabase Edge Function (Deno) — NOT deployed yet.
// Purpose: when a licensed PSX / fund-NAV data provider is contracted, its secret API key stays here,
// on the server, and the browser only ever calls this function with the user's own session.
//
// Deploy later with:
//   supabase secrets set QUOTES_PROVIDER_URL=... QUOTES_PROVIDER_KEY=... QUOTES_MODE=delayed QUOTES_SOURCE="<provider name>"
//   supabase functions deploy quotes
//
// The provider's licence must allow displaying its prices to end users (see README, "Market data").

import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGIN = Deno.env.get('APP_ORIGIN') ?? 'https://sabhiurrahman.github.io';

const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  // Only signed-in users of this app may use the (paid) feed.
  const auth = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: user, error: userError } = await supabase.auth.getUser();
  if (userError || !user.user) return json({ error: 'Sign in required' }, 401);

  const providerUrl = Deno.env.get('QUOTES_PROVIDER_URL');
  const providerKey = Deno.env.get('QUOTES_PROVIDER_KEY');
  if (!providerUrl || !providerKey) return json({ error: 'No licensed data provider configured', mode: 'manual' }, 503);

  const { symbols } = (await req.json().catch(() => ({}))) as { symbols?: unknown };
  const list = Array.isArray(symbols) ? symbols.filter((s): s is string => typeof s === 'string' && /^[A-Z0-9.-]{1,20}$/.test(s)).slice(0, 50) : [];
  if (list.length === 0) return json({ error: 'symbols required' }, 400);

  // The request shape depends on the contracted provider; adapt this call and the mapping below.
  const res = await fetch(`${providerUrl}?symbols=${encodeURIComponent(list.join(','))}`, {
    headers: { Authorization: `Bearer ${providerKey}` },
  });
  if (!res.ok) return json({ error: `Provider error ${res.status}` }, 502);
  const raw = (await res.json()) as Record<string, { last?: number; prevClose?: number; sessionDate?: string; time?: string }>;

  const mode = Deno.env.get('QUOTES_MODE') === 'live' ? 'live' : 'delayed';
  const source = Deno.env.get('QUOTES_SOURCE') ?? 'Licensed provider';
  return json({
    quotes: list.map((symbol) => {
      const q = raw[symbol];
      return {
        symbol,
        price: typeof q?.last === 'number' ? q.last : null,
        prevClose: typeof q?.prevClose === 'number' ? q.prevClose : null,
        sessionDate: q?.sessionDate ?? null,
        recordedAt: q?.time ?? null,
        mode,
        source,
      };
    }),
  });
});
