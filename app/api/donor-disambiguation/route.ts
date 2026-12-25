import { NextResponse } from "next/server"
import {
  getDisambiguatedPairs,
  getZeroDonationAudit,
  lookupDonorWithDisambiguation,
} from "@/lib/data/donor-disambiguation"

export const dynamic = "force-dynamic"

const CACHE_HEADER = "public, s-maxage=3600, stale-while-revalidate=7200"

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const q = url.searchParams.get("q")?.trim()

    if (q) {
      const result = await lookupDonorWithDisambiguation(q)
      return NextResponse.json(result, { headers: { "Cache-Control": CACHE_HEADER } })
    }

    const [pairsData, zeroData] = await Promise.all([
      getDisambiguatedPairs(),
      getZeroDonationAudit(),
    ])

    return NextResponse.json(
      {
        distinctEntities: pairsData.distinctEntities,
        canonicalAliasClusters: pairsData.canonicalAliasClusters,
        zeroDonations: zeroData,
      },
      { headers: { "Cache-Control": CACHE_HEADER } }
    )
  } catch (err) {
    console.error("[API /donor-disambiguation] failed:", err)
    return NextResponse.json(
      { error: "Failed to process donor disambiguation request" },
      { status: 500 }
    )
  }
}
