import type { SupabaseClient } from "@supabase/supabase-js"
import { fetchAllDonations } from "@/lib/data/donations"

// Shared donations ETL — used by both the CLI script (scripts/etl/donations.ts)
// and the protected admin route (app/api/admin/etl/donations/route.ts).
// Reads the canonicalized foreign-donations dataset and upserts it into the
// knowledge-graph tables, then records a dated snapshot + freshness stamp.

const RESOURCE_ID = "35cb40b5-3f13-4bca-9ce2-488085913107"
const SOURCE = "data.gov.il"
const SOURCE_URL = "https://data.gov.il/"
const CHUNK = 1000

export interface EtlResult {
  rows: number
  entities: number
  aliases: number
  links: number
}

async function upsertChunked(
   
  table: any,
  rows: Record<string, unknown>[],
  onConflict: string,
  label: string,
  log: (msg: string) => void
) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const slice = rows.slice(i, i + CHUNK)
    const { error } = await table.upsert(slice, { onConflict, ignoreDuplicates: false })
    if (error) throw new Error(`${label} upsert failed at ${i}: ${error.message}`)
  }
  log(`  ${label}: ${rows.length} upserted`)
}

export async function runDonationsEtl(
  db: SupabaseClient,
  log: (msg: string) => void = () => {}
): Promise<EtlResult> {
  log("Fetching donations from data.gov.il …")
  const donations = await fetchAllDonations()
  log(`  ${donations.length} donation records.`)

  const entities = new Map<string, Record<string, unknown>>()
  const aliases = new Map<string, Record<string, unknown>>()
  const links = new Map<string, Record<string, unknown>>()

  for (const d of donations) {
    const donorId = d.donorId ? `donor:${d.donorId}` : null
    const orgId = d.recipientOrgNumber ? `org:${d.recipientOrgNumber}` : null

    if (donorId && !entities.has(donorId)) {
      entities.set(donorId, {
        id: donorId,
        kind: "donor",
        ngo_number: null,
        name_he: d.donorNameHe || null,
        name_en: d.donorNameEn || null,
        country: d.donorCountry,
        type: d.donorType ?? null,
      })
    }
    if (orgId && !entities.has(orgId)) {
      entities.set(orgId, {
        id: orgId,
        kind: "org",
        ngo_number: d.recipientOrgNumber,
        name_he: d.recipientOrganization || null,
        name_en: null,
        country: "IL",
        type: null,
      })
    }

    if (donorId && d.rawDonorName) {
      const akey = `${donorId}|${d.rawDonorName}`
      if (!aliases.has(akey)) {
        aliases.set(akey, {
          entity_id: donorId,
          raw_name: d.rawDonorName,
          source: SOURCE,
          confidence: "exact",
        })
      }
    }

    if (donorId && orgId) {
      const lkey = `${donorId}|${orgId}|${d.year}`
      const existing = links.get(lkey)
      if (existing) {
        existing.amount_ils = (existing.amount_ils as number) + (d.amountILS || 0)
      } else {
        links.set(lkey, {
          from_entity: donorId,
          to_entity: orgId,
          rel: "donated_to",
          amount_ils: d.amountILS || 0,
          year: d.year,
          source: SOURCE,
          source_url: SOURCE_URL,
          confidence: "exact",
        })
      }
    }
  }

  log(`Built ${entities.size} entities, ${aliases.size} aliases, ${links.size} links. Upserting …`)

  await upsertChunked(db.from("entities"), [...entities.values()], "id", "entities", log)
  await upsertChunked(
    db.from("entity_aliases"),
    [...aliases.values()],
    "entity_id,raw_name,source",
    "aliases",
    log
  )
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
    resource_id: RESOURCE_ID,
    fetched_at: now,
    row_count: donations.length,
    payload: { entities: entities.size, aliases: aliases.size, links: links.size },
  })
  await db.from("data_sources").update({ last_refresh: now }).eq("key", "donations")

  return {
    rows: donations.length,
    entities: entities.size,
    aliases: aliases.size,
    links: links.size,
  }
}
