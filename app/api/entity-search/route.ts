import { NextResponse } from "next/server"
import { searchEntitiesWithMeta } from "@/lib/data/entity-graph"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? ""
  if (!q.trim()) {
    return NextResponse.json({ results: [], sourceMode: "live-registries", fetchedAt: new Date().toISOString() })
  }
  try {
    const { results, sourceMode, fetchedAt } = await searchEntitiesWithMeta(q)
    return NextResponse.json({ results, sourceMode, fetchedAt })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message, results: [] }, { status: 500 })
  }
}
