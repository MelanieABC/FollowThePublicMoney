import { NextResponse } from "next/server"
import { buildPeopleNetwork } from "@/lib/data/people-network"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const summary = await buildPeopleNetwork()
    return NextResponse.json(
      { summary },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
        },
      }
    )
  } catch (err) {
    console.error("People network error:", err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
