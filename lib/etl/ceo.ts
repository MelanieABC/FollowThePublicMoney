import type { SupabaseClient } from "@supabase/supabase-js"
import { upsertChunked, entityRow } from "./util"

// ETL — Organization CEOs → knowledge graph (CONTROL edges).
// Adds `ceo_of` edges: person → org, for the CEO of every org already in the
// graph (per Open Budget guidestar). This is the "hidden plumbing": shared
// CEOs across nominally-independent orgs reveal common-control clusters.
//
// Confidence note: the registry states each org's CEO (reliable per org), but
// the *person* is keyed by normalized name, so cross-org identity is name-based
// → edges are marked 'likely', not 'exact'.

const OBUDGET_SQL = "https://next.obudget.org/api/query"
const SOURCE = "next.obudget.org — guidestar"
const SOURCE_URL = "https://next.obudget.org/"

async function queryObudget(sql: string): Promise<Record<string, unknown>[]> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 20000)
  try {
    const res = await fetch(`${OBUDGET_SQL}?query=${encodeURIComponent(sql)}`, {
      signal: controller.signal,
    })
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

export async function runCeoEtl(
  db: SupabaseClient,
  log: (msg: string) => void = () => {}
): Promise<{ seedOrgs: number; phase2Rows: number; persons: number; orgs: number; links: number }> {
  // 1. Collect every org NGO number already in the graph (paged).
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
  log(`${uniqueOrgIds.length} orgs in graph — fetching their CEOs from guidestar …`)

  const persons = new Map<string, Record<string, unknown>>()
  const orgsOut = new Map<string, Record<string, unknown>>()
  const links = new Map<string, Record<string, unknown>>()

  const addEdge = (ceo: string, orgGuidestarId: unknown, title: unknown) => {
    const name = ceo.trim()
    if (!name) return
    const orgId = `org:${orgGuidestarId}`
    const personId = `person:${name}`
    if (!persons.has(personId)) persons.set(personId, entityRow(personId, "person", { name_he: name }))
    if (!orgsOut.has(orgId)) {
      orgsOut.set(
        orgId,
        entityRow(orgId, "org", {
          ngo_number: String(orgGuidestarId),
          name_he: title ? String(title) : null,
          country: "IL",
        })
      )
    }
    const lkey = `${personId}|${orgId}`
    if (!links.has(lkey)) {
      links.set(lkey, {
        from_entity: personId,
        to_entity: orgId,
        rel: "ceo_of",
        edge_class: "control",
        amount_ils: null,
        year: null,
        source: SOURCE,
        source_url: SOURCE_URL,
        confidence: "likely",
      })
    }
  }

  // Phase 1 — CEOs of the orgs already in the graph (seeds the controllers).
  for (const ids of chunk(uniqueOrgIds, 200)) {
    const inList = ids.map((id) => `'${id.replace(/'/g, "")}'`).join(",")
    const rows = await queryObudget(
      `SELECT id, association_title, association_ceo FROM guidestar WHERE id::text IN (${inList})`
    )
    for (const row of rows) addEdge(String(row.association_ceo ?? ""), row.id, row.association_title)
  }

  // Phase 2 — expand each controller to their FULL footprint: every org they
  // run, even ones not yet in the graph. This is what reveals shared control.
  const ceoNames = Array.from(
    new Set([...persons.keys()].map((p) => p.slice("person:".length)))
  )
  log(`${ceoNames.length} controllers — expanding to their full org footprint …`)
  // Small chunks: URL-encoded Hebrew is ~9 bytes/char, so a big IN-list would
  // blow past the server's URL length limit (414) and silently return nothing.
  let phase2Rows = 0
  for (const names of chunk(ceoNames, 12)) {
    const inList = names.map((n) => `'${n.replace(/'/g, "''")}'`).join(",")
    const rows = await queryObudget(
      `SELECT id, association_title, association_ceo FROM guidestar WHERE association_ceo IN (${inList}) LIMIT 2000`
    )
    phase2Rows += rows.length
    for (const row of rows) addEdge(String(row.association_ceo ?? ""), row.id, row.association_title)
  }
  log(`Phase 2 returned ${phase2Rows} org rows for the controllers.`)

  log(
    `Built ${persons.size} persons, ${orgsOut.size} orgs, ${links.size} control edges. Upserting …`
  )
  // Org entities discovered via guidestar — onConflict id refreshes names; new
  // (non-funded) orgs are added so the controller's footprint is complete.
  await upsertChunked(db.from("entities"), [...orgsOut.values()], "id", "orgs", log)
  await upsertChunked(db.from("entities"), [...persons.values()], "id", "persons", log)
  await upsertChunked(
    db.from("entity_links"),
    [...links.values()],
    "from_entity,to_entity,rel,year,source",
    "ceo_of",
    log
  )

  const now = new Date().toISOString()
  await db.from("source_snapshots").insert({
    source: SOURCE,
    fetched_at: now,
    row_count: links.size,
    payload: { persons: persons.size, orgs: orgsOut.size, links: links.size },
  })
  await db.from("data_sources").update({ last_refresh: now }).eq("key", "obudget")

  return {
    seedOrgs: uniqueOrgIds.length,
    phase2Rows,
    persons: persons.size,
    orgs: orgsOut.size,
    links: links.size,
  }
}
