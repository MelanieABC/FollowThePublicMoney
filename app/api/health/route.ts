import { NextResponse } from "next/server"
import { hasSupabaseReadConfig } from "@/lib/supabase/read"
import { getServerCacheStats } from "@/lib/data/fetch-helpers"

export const dynamic = "force-dynamic"

const STARTED_AT = Date.now()

export async function GET() {
  const supabaseConfigured = hasSupabaseReadConfig()
  const cache = getServerCacheStats()

  return NextResponse.json(
    {
      ok: true,
      service: "follow-the-public-money",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
      dataMode: supabaseConfigured ? "supabase-with-live-fallback" : "live-registries",
      cache,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  )
}
