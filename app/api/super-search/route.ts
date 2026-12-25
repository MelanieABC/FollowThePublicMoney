import { NextResponse } from "next/server"
import { superSearch } from "@/lib/data/super-search"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = searchParams.get("q")
  if (!q) return NextResponse.json({ error: "q parameter required" }, { status: 400 })

  try {
    const result = await superSearch(q)
    return NextResponse.json({ result })
  } catch (err) {
    console.error("Super search error:", err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
