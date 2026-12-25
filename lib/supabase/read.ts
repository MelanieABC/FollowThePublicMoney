import { createClient, type SupabaseClient } from "@supabase/supabase-js"

// Public read client — uses the publishable (anon) key, gated by read-only RLS
// policies. Safe to use from server components, route handlers, or the browser.
// There is no user authentication on this site, so no session/cookie handling
// is needed (we read public, official data only).

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

export function hasSupabaseReadConfig(): boolean {
  return Boolean(url && publishableKey)
}

let cached: SupabaseClient | null = null

/** Anonymous, read-only Supabase client for the knowledge-graph tables. */
export function getReadClient(): SupabaseClient {
  if (!url || !publishableKey) {
    throw new Error(
      "Supabase read client is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    )
  }
  if (!cached) {
    cached = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return cached
}
