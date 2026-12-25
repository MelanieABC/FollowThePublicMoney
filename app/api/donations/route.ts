import { NextResponse } from "next/server"
import { DATA_GOV_API, DONATIONS_RESOURCE_ID, fetchWithTimeout, withServerCache } from "@/lib/data/fetch-helpers"
import { getReadClient, hasSupabaseReadConfig } from "@/lib/supabase/read"

const PAGE_SIZE = 10000

// Use revalidate (ISR) for server-side caching — do NOT combine with force-dynamic
export const revalidate = 3600

export type DonationsSourceMode = "supabase-snapshot" | "live-registry"

interface DonationsPayload {
  buffer: Buffer
  sourceMode: DonationsSourceMode
  fetchedAt: string
}

async function tryLoadSupabaseSnapshot(): Promise<{ records: Record<string, unknown>[]; fetchedAt: string } | null> {
  if (!hasSupabaseReadConfig()) return null
  try {
    const db = getReadClient()
    const { data: snap, error: snapErr } = await db
      .from("snapshots")
      .select("id, fetched_at, stored_rows")
      .eq("resource_id", DONATIONS_RESOURCE_ID)
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (snapErr || !snap?.id) return null

    const rows: Record<string, unknown>[] = []
    const batchSize = 1000
    for (let from = 0; ; from += batchSize) {
      const { data, error } = await db
        .from("raw_rows")
        .select("payload")
        .eq("snapshot_id", snap.id)
        .order("row_index", { ascending: true })
        .range(from, from + batchSize - 1)
      if (error || !data || data.length === 0) break
      for (const row of data) {
        if (row.payload && typeof row.payload === "object") {
          rows.push(row.payload as Record<string, unknown>)
        }
      }
      if (data.length < batchSize) break
    }

    if (rows.length === 0) return null
    return {
      records: rows,
      fetchedAt: typeof snap.fetched_at === "string" ? snap.fetched_at : new Date().toISOString(),
    }
  } catch (err) {
    console.warn("[API /donations] Supabase snapshot fallback:", err instanceof Error ? err.message : String(err))
    return null
  }
}

async function loadAllDonationsPayload(): Promise<DonationsPayload> {
  return withServerCache("api:donations:payload", 60 * 60 * 1000, async () => {
    const snapshot = await tryLoadSupabaseSnapshot()
    if (snapshot) {
      return {
        sourceMode: "supabase-snapshot" as const,
        fetchedAt: snapshot.fetchedAt,
        buffer: Buffer.from(
          JSON.stringify({
            records: snapshot.records,
            total: snapshot.records.length,
            sourceMode: "supabase-snapshot",
            fetchedAt: snapshot.fetchedAt,
          }),
          "utf-8"
        ),
      }
    }

    const countRes = await fetchWithTimeout(
      `${DATA_GOV_API}?resource_id=${DONATIONS_RESOURCE_ID}&limit=1`,
      { timeoutMs: 12000, cache: "no-store" }
    )
    if (!countRes.ok) {
      throw new Error(`Upstream API error: ${countRes.status}`)
    }
    const countData = await countRes.json()
    const total: number = countData?.result?.total ?? 0

    const offsets: number[] = []
    for (let offset = 0; offset < total; offset += PAGE_SIZE) {
      offsets.push(offset)
    }

    const pages = await Promise.all(
      offsets.map(async (offset) => {
        const url = `${DATA_GOV_API}?resource_id=${DONATIONS_RESOURCE_ID}&limit=${PAGE_SIZE}&offset=${offset}`
        const res = await fetchWithTimeout(url, {
          timeoutMs: 20000,
          cache: "no-store",
        })
        if (!res.ok) {
          throw new Error(`Upstream error at offset ${offset}: ${res.status}`)
        }
        const json = await res.json()
        const records = json?.result?.records
        if (!Array.isArray(records)) {
          throw new Error(`Unexpected API response structure at offset ${offset}`)
        }
        return records as Record<string, unknown>[]
      })
    )

    const allRecords = pages.flat()
    const fetchedAt = new Date().toISOString()
    return {
      sourceMode: "live-registry" as const,
      fetchedAt,
      buffer: Buffer.from(
        JSON.stringify({
          records: allRecords,
          total: allRecords.length,
          sourceMode: "live-registry",
          fetchedAt,
        }),
        "utf-8"
      ),
    }
  })
}

export async function GET() {
  try {
    const payload = await loadAllDonationsPayload()
    return new Response(new Uint8Array(payload.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Data-Source-Mode": payload.sourceMode,
        "X-Data-Fetched-At": payload.fetchedAt,
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
