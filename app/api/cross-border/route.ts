import { NextResponse } from "next/server"
import { searchUSNonprofit } from "@/lib/data/irs990"
import { withServerCache } from "@/lib/data/fetch-helpers"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const query = (searchParams.get("q") || "").trim()

  if (!query || query.length > 200) {
    return NextResponse.json({ error: "q parameter required", profile: null }, { status: 400 })
  }

  try {
    const profile = await withServerCache(
      `cross-border:irs990:${query.toLowerCase()}`,
      30 * 60 * 1000,
      () => searchUSNonprofit(query)
    )
    return NextResponse.json(
      {
        query,
        profile,
        source: "ProPublica Nonprofit Explorer (IRS 990)",
        fetchedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
        },
      }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: message, profile: null }, { status: 500 })
  }
}
