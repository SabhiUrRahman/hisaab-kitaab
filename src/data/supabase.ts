import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Only the project URL and the publishable (anon) key reach the browser. Both are public by design:
// Row Level Security in the database decides what each signed-in user can read or change.
// No service-role key, provider secret or user data is ever bundled.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && key);

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url as string, key as string, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/** Where Google sends the user back: this app's own address (GitHub Pages path included). */
export function redirectUrl(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}`;
}
