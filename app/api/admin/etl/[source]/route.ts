import { NextResponse } from "next/server"
import { getServiceClient, hasSupabaseConfig } from "@/lib/supabase/server"
import { authorizeEtlRequest } from "@/lib/security/etl-auth"
import { runDonationsEtl } from "@/lib/etl/donations"
import { runGovContractsEtl } from "@/lib/etl/gov-contracts"
import { runGovSupportsEtl } from "@/lib/etl/gov-supports"
import { runCeoEtl } from "@/lib/etl/ceo"

// Protected, on-demand ETL trigger.
// Authenticate via POST with `Authorization: Bearer <ETL_SECRET>`.
export const dynamic = "force-dynamic"
export const maxDuration = 300

const RUNNERS: Record<string, (db: ReturnType<typeof getServiceClient>) => Promise<unknown>> = {
  donations: runDonationsEtl,
  "gov-contracts": runGovContractsEtl,
  "gov-supports": runGovSupportsEtl,
  ceo: runCeoEtl,
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ source: string }> }
) {
  const { source } = await params

  const auth = authorizeEtlRequest(request.headers.get("authorization"), process.env.ETL_SECRET)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const runner = RUNNERS[source]
  if (!runner) {
    return NextResponse.json(
      { error: `unknown ETL source '${source}'`, available: Object.keys(RUNNERS) },
      { status: 404 }
    )
  }

  if (!hasSupabaseConfig()) {
    return NextResponse.json(
      { error: "Database service is not configured" },
      { status: 503 }
    )
  }

  try {
    const db = getServiceClient()
    const result = await runner(db)
    return NextResponse.json({ ok: true, source, ...(result as object) })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ ok: false, source, error: message }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed. Use POST with Authorization: Bearer token." },
    { status: 405, headers: { Allow: "POST" } }
  )
}
