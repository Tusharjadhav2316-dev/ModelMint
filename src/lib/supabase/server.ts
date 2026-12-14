import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPrivilegedSupabaseConfig } from "@/lib/supabase/env";

/**
 * Creates a server-only privileged Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * Must never be imported into client components or exposed in browser bundles.
 */
export function createServerSupabaseClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: createServerSupabaseClient cannot be called in the browser."
    );
  }

  const { url, serviceRoleKey } = getPrivilegedSupabaseConfig();

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
