import type { SupabaseClient } from "@supabase/supabase-js"
import { upsertChunked, entityRow } from "./util"

// ETL — Government support payments → knowledge graph.
// Adds `gov_supported` money edges: supporting ministry → recipient org, for
// every org already in the graph (Open Budget raw_supports).

const OBUDGET_SQL = "https://next.obudget.org/api/query"
const SOURCE = "next.obudget.org — raw_supports"
const SOURCE_URL = "https://next.obudget.org/"

async function queryObudget(sql: string): Promise<Record<string, unknown>[]> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 20000)
  try {
    const res = await fetch(`${OBUDGET_SQL}?query=${encodeURIComponent(sql)}`, { signal: controller.signal })
    if (!res.ok) return []
    const data = await res.json()
    return data?.rows ?? []
  } finally {
    clearTimeout(timeoutId)
  }
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

export async function runGovSupportsEtl(
  db: SupabaseClient,
  log: (msg: string) => void = () => {}
): Promise<{ orgs: number; ministries: number; links: number }> {
  // Org NGO numbers already in the graph (paged).
  const orgIds: string[] = []
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("entities")
      .select("ngo_number")
      .eq("kind", "org")
      .not("ngo_number", "is", null)
      .range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    if (!data || data.length === 0) break
    orgIds.push(...data.map((d) => String(d.ngo_number)))
    if (data.length < PAGE) break
  }
  const uniqueOrgIds = Array.from(new Set(orgIds.filter(Boolean)))
  log(`${uniqueOrgIds.length} orgs in graph — fetching government supports …`)

  const ministries = new Map<string, Record<string, unknown>>()
  const links = new Map<string, Record<string, unknown>>()

  for (const ids of chunk(uniqueOrgIds, 200)) {
    const inList = ids.map((id) => `'${id.replace(/'/g, "")}'`).join(",")
    const rows = await queryObudget(
      `SELECT entity_id, supporting_ministry, year_requested, year_paid, amount_approved, amount_paid
       FROM raw_supports WHERE entity_id::text IN (${inList}) AND entity_kind='association' LIMIT 20000`
    )
    for (const r of rows) {
      const orgId = `org:${r.entity_id}`
      const ministry = String(r.supporting_ministry ?? "").trim() || "Unknown ministry"
      const govId = `gov:${ministry}`
      if (!ministries.has(govId)) {
        ministries.set(govId, entityRow(govId, "gov", { name_he: ministry, country: "IL", type: "ministry" }))
      }
      const amt = Number(r.amount_paid ?? 0) || Number(r.amount_approved ?? 0)
      const year = r.year_paid != null ? Number(r.year_paid) : r.year_requested != null ? Number(r.year_requested) : null
      const lkey = `${govId}|${orgId}|${year}`
      const existing = links.get(lkey)
      if (existing) {
        existing.amount_ils = (existing.amount_ils as number) + amt
      } else {
        links.set(lkey, {
          from_entity: govId,
          to_entity: orgId,
          rel: "gov_supported",
          edge_class: "money",
          amount_ils: amt,
          year,
          source: SOURCE,
          source_url: SOURCE_URL,
          confidence: "exact",
        })
      }
    }
  }

  log(`Built ${ministries.size} ministries, ${links.size} support edges. Upserting …`)
  await upsertChunked(db.from("entities"), [...ministries.values()], "id", "ministries", log)
  await upsertChunked(
    db.from("entity_links"),
    [...links.values()],
    "from_entity,to_entity,rel,year,source",
    "gov_supported",
    log
  )

  const now = new Date().toISOString()
  await db.from("source_snapshots").insert({
    source: SOURCE,
    fetched_at: now,
    row_count: links.size,
    payload: { ministries: ministries.size, links: links.size },
  })
  await db.from("data_sources").update({ last_refresh: now }).eq("key", "obudget")

  return { orgs: uniqueOrgIds.length, ministries: ministries.size, links: links.size }
}
