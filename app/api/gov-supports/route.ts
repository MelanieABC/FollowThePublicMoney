import { NextResponse } from "next/server"
import { fetchGovSupports } from "@/lib/data/gov-supports"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const orgNumber = searchParams.get("orgNumber")
  if (!orgNumber) return NextResponse.json({ error: "orgNumber required" }, { status: 400 })

  try {
    const summary = await fetchGovSupports(orgNumber)
    if (!summary) return NextResponse.json({ summary: null })
    return NextResponse.json({ summary })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
