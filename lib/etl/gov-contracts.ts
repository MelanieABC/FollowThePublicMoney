import type { SupabaseClient } from "@supabase/supabase-js"
import { buildGovContractsSummary } from "@/lib/data/gov-contracts"
import { upsertChunked, entityRow } from "./util"

// ETL — Government procurement contracts → knowledge graph.
// Adds `gov_contracted` money edges: gov body → recipient org (supplier).
// Source: Open Budget (next.obudget.org) — contract_spending (Accountant General).

const SOURCE = "next.obudget.org — contract_spending"
const SOURCE_URL = "https://next.obudget.org/"

export interface EtlResult {
  rows: number
  entities: number
  links: number
}

export async function runGovContractsEtl(
  db: SupabaseClient,
  log: (msg: string) => void = () => {}
): Promise<EtlResult> {
  log("Fetching government contracts from Open Budget …")
  const summary = await buildGovContractsSummary()
  // Only contracts whose recipient resolves to an entity id we can link to.
  const records = summary.contracts.records.filter((c) => c.entityId)
  log(`  ${records.length} contracts with a resolvable recipient.`)

  const entities = new Map<string, Record<string, unknown>>()
  const links = new Map<string, Record<string, unknown>>()

  for (const c of records) {
    const orgId = `org:${c.entityId}`
    const publisher = (c.publisherName || "unknown").trim()
    const govId = `gov:${publisher}`

    if (!entities.has(orgId)) {
      entities.set(
        orgId,
        entityRow(orgId, "org", {
          ngo_number: c.entityId,
          name_he: c.entityName || null,
          country: "IL",
          type: c.entityKind || null,
        })
      )
    }
    if (!entities.has(govId)) {
      entities.set(govId, entityRow(govId, "gov", { name_he: publisher, country: "IL", type: "gov_body" }))
    }

    const year = c.maxYear ?? c.minYear ?? null
    const lkey = `${govId}|${orgId}|${year}`
    const amt = c.volume || 0
    const existing = links.get(lkey)
    if (existing) {
      existing.amount_ils = (existing.amount_ils as number) + amt
    } else {
      links.set(lkey, {
        from_entity: govId,
        to_entity: orgId,
        rel: "gov_contracted",
        edge_class: "money",
        amount_ils: amt,
        year,
        source: SOURCE,
        source_url: c.pageUrl || SOURCE_URL,
        confidence: "exact",
      })
    }
  }

  log(`Built ${entities.size} entities, ${links.size} links. Upserting …`)
  await upsertChunked(db.from("entities"), [...entities.values()], "id", "entities", log)
  await upsertChunked(
    db.from("entity_links"),
    [...links.values()],
    "from_entity,to_entity,rel,year,source",
    "links",
    log
  )

  const now = new Date().toISOString()
  await db.from("source_snapshots").insert({
    source: SOURCE,
    fetched_at: now,
    row_count: records.length,
    payload: { entities: entities.size, links: links.size },
  })
  await db.from("data_sources").update({ last_refresh: now }).eq("key", "obudget")

  return { rows: records.length, entities: entities.size, links: links.size }
}
