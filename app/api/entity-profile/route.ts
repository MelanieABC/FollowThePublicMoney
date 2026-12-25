import { NextResponse } from "next/server"
import { getEntityProfileWithMeta } from "@/lib/data/entity-graph"
import {
  buildEntityForensicDossier,
  extractNumericEntityId,
} from "@/lib/data/entity-forensic-dossier"

export const dynamic = "force-dynamic"

const CACHE_HEADER = "public, s-maxage=1800, stale-while-revalidate=3600"

export async function GET(request: Request) {
  const id = (new URL(request.url).searchParams.get("id") ?? "").trim()
  if (!id || id.length > 200) {
    return NextResponse.json({ error: "Valid id is required" }, { status: 400 })
  }

  try {
    const numericCandidate = extractNumericEntityId(id)

    const [profileResult, dossier] = await Promise.all([
      getEntityProfileWithMeta(id),
      numericCandidate ? buildEntityForensicDossier(numericCandidate) : Promise.resolve(null),
    ])

    if (!profileResult.profile && !dossier) {
      return NextResponse.json({ error: "Entity not found" }, { status: 404 })
    }

    return NextResponse.json(
      {
        profile: profileResult.profile,
        dossier,
        sourceMode: profileResult.sourceMode,
        fetchedAt: profileResult.fetchedAt,
      },
      { headers: { "Cache-Control": CACHE_HEADER } }
    )
  } catch (err) {
    console.error("[API /entity-profile] failed:", err)
    return NextResponse.json({ error: "Failed to load entity profile" }, { status: 500 })
  }
}
