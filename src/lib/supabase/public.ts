import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig } from "@/lib/supabase/env";

/**
 * Creates a least-privilege public Supabase client using the anon key.
 * Under RLS, this client may only SELECT published, non-expired, non-deleted
 * rows from public.reports (restricted columns only).
 */
export function createPublicSupabaseClient(): SupabaseClient {
  const { url, anonKey } = getPublicSupabaseConfig();

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
