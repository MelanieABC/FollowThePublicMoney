import { NextResponse } from "next/server"
import { buildPeopleNetwork } from "@/lib/data/people-network"
import { buildForensicAnalysis } from "@/lib/data/forensic-analysis"
import { buildPublicCostAnalysis } from "@/lib/data/public-cost"
import { withServerCache } from "@/lib/data/fetch-helpers"

export const dynamic = "force-dynamic"

type SourceStatus = "ok" | "failed"

interface SourceResult<T> {
  status: SourceStatus
  data: T | null
  error: string | null
  durationMs: number
}

async function timed<T>(
  label: string,
  fn: () => Promise<T>
): Promise<SourceResult<T>> {
  const start = Date.now()
  try {
    const data = await fn()
    return { status: "ok", data, error: null, durationMs: Date.now() - start }
  } catch (err) {
    console.error(`[dashboard-summary] ${label} failed:`, err)
    return {
      status: "failed",
      data: null,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - start,
    }
  }
}

export async function GET() {
  const payload = await withServerCache("api:dashboard-summary", 60 * 60 * 1000, async () => {
    const start = Date.now()

    const [people, forensic, publicCost] = await Promise.all([
      timed("people-network", buildPeopleNetwork),
      timed("forensic", buildForensicAnalysis),
      timed("public-cost", buildPublicCostAnalysis),
    ])

    const sources = {
      peopleNetwork: people,
      forensic,
      publicCost,
    }

    const okCount = Object.values(sources).filter((s) => s.status === "ok").length
    const totalCount = Object.keys(sources).length

    return {
      sources,
      meta: {
        sourcesOk: okCount,
        sourcesTotal: totalCount,
        allOk: okCount === totalCount,
        totalDurationMs: Date.now() - start,
        generatedAt: new Date().toISOString(),
      },
    }
  })

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
    },
  })
}
