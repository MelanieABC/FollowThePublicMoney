import { createClient, type SupabaseClient } from "@supabase/supabase-js"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
// Accepts the new Supabase "secret key" (sb_secret_…) or the legacy service_role key.
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY

/** True when the server-side Supabase credentials are configured. */
export function hasSupabaseConfig(): boolean {
  return Boolean(url && serviceKey)
}

/**
 * Server-only Supabase client using the service-role key.
 * NEVER import this into client components — the service key must stay on the server.
 * Throws if the env vars are missing so misconfiguration fails loudly.
 */
export function getServiceClient(): SupabaseClient {
  if (!url || !serviceKey) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)."
    )
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
