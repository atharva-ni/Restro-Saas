import { createBrowserClient } from '@supabase/ssr';

let client = null;

/**
 * Returns a singleton Supabase browser client.
 * Uses NEXT_PUBLIC_ env vars — safe to use in client components.
 */
export function getSupabaseClient() {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  }
  return client;
}
