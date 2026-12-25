import { NextResponse } from "next/server"
import { fetchGovSupports, isValidOrgNumber } from "@/lib/data/gov-supports"

export const dynamic = "force-dynamic"

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const orgNumber = searchParams.get("orgNumber")?.trim() ?? ""
  if (!orgNumber) {
    return NextResponse.json({ error: "orgNumber required" }, { status: 400 })
  }
  if (!isValidOrgNumber(orgNumber)) {
    return NextResponse.json({ error: "invalid orgNumber format" }, { status: 400 })
  }

  try {
    const summary = await fetchGovSupports(orgNumber)
    return NextResponse.json({ summary: summary ?? null }, { headers: CACHE_HEADERS })
  } catch (err) {
    console.error("[API /gov-supports] failed:", err)
    return NextResponse.json({ error: "Failed to load government supports" }, { status: 500 })
  }
}
