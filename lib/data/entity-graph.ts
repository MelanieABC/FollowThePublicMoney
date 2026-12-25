import { getReadClient, hasSupabaseReadConfig } from "@/lib/supabase/read"
import type { EntityRow } from "@/lib/supabase/types"
import { fetchAllDonations } from "./donations"
import { escLike, queryObudgetSafe, withServerCache } from "./fetch-helpers"
import { extractNumericEntityId, buildLiveFallbackEntityProfile } from "./entity-forensic-dossier"

// Supabase-first entity graph & search with automatic fallback to official
// live open registries (data.gov.il, GuideStar / Open Budget) + server TTL cache.

export type EntitySourceMode = "supabase" | "live-registries"

export interface EntitySearchHit {
  id: string
  kind: string
  ngo_number: string | null
  name_he: string | null
  name_en: string | null
  country: string | null
}

export interface EntitySearchResponse {
  results: EntitySearchHit[]
  sourceMode: EntitySourceMode
  fetchedAt: string
}

export interface EntityConnection {
  counterpartId: string
  counterpartName: string | null
  counterpartKind: string
  rel: string
  direction: "in" | "out"
  edgeClass: string
  totalAmount: number
  years: number[]
  count: number
}

export interface EntityProfile {
  entity: EntityRow
  aliases: { raw_name: string; source: string; confidence: string }[]
  connections: EntityConnection[]
  totalAmount: number
  counterpartCount: number
  years: number[]
}

export interface EntityProfileResult {
  profile: EntityProfile | null
  sourceMode: EntitySourceMode
  fetchedAt: string
}

function sanitize(q: string): string {
  return q.replace(/[,()*%:\\]/g, " ").trim()
}

async function searchEntitiesSupabase(q: string, limit: number): Promise<EntitySearchHit[] | null> {
  if (!hasSupabaseReadConfig()) return null
  try {
    const db = getReadClient()
    const like = `%${q}%`
    const { data, error } = await db
      .from("entities")
      .select("id,kind,ngo_number,name_he,name_en,country")
      .or(`name_he.ilike.${like},name_en.ilike.${like},ngo_number.ilike.${like}`)
      .limit(limit)
    if (error) {
      console.warn("[entity-graph] Supabase search fallback:", error.message)
      return null
    }
    const rows = (data ?? []) as EntitySearchHit[]
    return rows.length > 0 ? rows : null
  } catch (err) {
    console.warn("[entity-graph] Supabase search error:", err instanceof Error ? err.message : String(err))
    return null
  }
}

async function searchEntitiesLive(q: string, limit: number): Promise<EntitySearchHit[]> {
  const hits: EntitySearchHit[] = []
  const seenIds = new Set<string>()

  try {
    const donations = await fetchAllDonations()
    const lowerQ = q.toLowerCase()

    for (const d of donations) {
      if (!d.recipientOrgNumber) continue
      const orgName = d.recipientOrganization || ""
      const nameMatch =
        orgName.toLowerCase().includes(lowerQ) ||
        d.recipientOrgNumber.includes(lowerQ)

      if (nameMatch && !seenIds.has(`org:${d.recipientOrgNumber}`)) {
        seenIds.add(`org:${d.recipientOrgNumber}`)
        hits.push({
          id: `org:${d.recipientOrgNumber}`,
          kind: "org",
          ngo_number: d.recipientOrgNumber,
          name_he: orgName,
          name_en: null,
          country: "IL",
        })
        if (hits.length >= limit) break
      }
    }

    for (const d of donations) {
      if (hits.length >= limit) break
      const donorId = d.donorId || d.donorName
      if (!donorId || seenIds.has(`donor:${donorId}`)) continue

      const donorName = d.donorNameHe || d.donorNameEn || d.donorName
      if (
        donorName.toLowerCase().includes(lowerQ) ||
        (d.donorCountry && d.donorCountry.toLowerCase().includes(lowerQ))
      ) {
        seenIds.add(`donor:${donorId}`)
        hits.push({
          id: `donor:${donorId}`,
          kind: "donor",
          ngo_number: null,
          name_he: d.donorNameHe || d.donorName,
          name_en: d.donorNameEn || null,
          country: d.donorCountry || null,
        })
      }
    }
  } catch (err) {
    console.warn("[searchEntities] donation search error:", err)
  }

  if (hits.length < limit) {
    try {
      const safeQ = escLike(q, 80)
      const isNumeric = /^\d+$/.test(q)
      const whereClause = isNumeric
        ? `id LIKE '${safeQ}%'`
        : `association_title LIKE '%${safeQ}%'`

      const gsRows = await queryObudgetSafe<{
        id: string
        association_title: string | null
        association_status: string | null
      }>(
        `SELECT id, association_title, association_status
         FROM guidestar
         WHERE ${whereClause}
         LIMIT ${limit - hits.length}`,
        "entity:search:gs"
      )

      for (const row of gsRows) {
        const orgId = `org:${row.id}`
        if (!seenIds.has(orgId)) {
          seenIds.add(orgId)
          hits.push({
            id: orgId,
            kind: "org",
            ngo_number: row.id,
            name_he: row.association_title,
            name_en: null,
            country: "IL",
          })
        }
      }
    } catch (err) {
      console.warn("[searchEntities] GuideStar query error:", err)
    }
  }

  return hits.slice(0, limit)
}

export async function searchEntitiesWithMeta(
  qRaw: string,
  limit = 30
): Promise<EntitySearchResponse> {
  const q = sanitize(qRaw)
  if (!q) {
    return {
      results: [],
      sourceMode: hasSupabaseReadConfig() ? "supabase" : "live-registries",
      fetchedAt: new Date().toISOString(),
    }
  }

  return withServerCache(`entity:search:${q.toLowerCase()}:${limit}`, 10 * 60 * 1000, async () => {
    const supabaseHits = await searchEntitiesSupabase(q, limit)
    if (supabaseHits) {
      return {
        results: supabaseHits,
        sourceMode: "supabase" as const,
        fetchedAt: new Date().toISOString(),
      }
    }
    const liveHits = await searchEntitiesLive(q, limit)
    return {
      results: liveHits,
      sourceMode: "live-registries" as const,
      fetchedAt: new Date().toISOString(),
    }
  })
}

export async function searchEntities(qRaw: string, limit = 30): Promise<EntitySearchHit[]> {
  const res = await searchEntitiesWithMeta(qRaw, limit)
  return res.results
}

async function getEntityProfileSupabase(id: string): Promise<EntityProfile | null> {
  if (!hasSupabaseReadConfig()) return null
  try {
    const db = getReadClient()
    const { data: entity, error: eErr } = await db
      .from("entities")
      .select("id,kind,ngo_number,name_he,name_en,country,type")
      .eq("id", id)
      .maybeSingle()
    if (eErr) {
      console.warn("[entity-graph] Supabase profile fallback:", eErr.message)
      return null
    }
    if (!entity) return null

    const [outRes, inRes, aliasRes] = await Promise.all([
      db.from("entity_links").select("to_entity,rel,amount_ils,year,edge_class").eq("from_entity", id),
      db.from("entity_links").select("from_entity,rel,amount_ils,year,edge_class").eq("to_entity", id),
      db.from("entity_aliases").select("raw_name,source,confidence").eq("entity_id", id),
    ])
    if (outRes.error || inRes.error) return null

    interface RawEdge {
      counterpartId: string
      direction: "in" | "out"
      rel: string
      amount: number
      year: number | null
      edgeClass: string
    }
    const raw: RawEdge[] = [
      ...(outRes.data ?? []).map((l) => ({
        counterpartId: l.to_entity as string,
        direction: "out" as const,
        rel: l.rel as string,
        amount: Number(l.amount_ils ?? 0),
        year: (l.year ?? null) as number | null,
        edgeClass: (l.edge_class ?? "money") as string,
      })),
      ...(inRes.data ?? []).map((l) => ({
        counterpartId: l.from_entity as string,
        direction: "in" as const,
        rel: l.rel as string,
        amount: Number(l.amount_ils ?? 0),
        year: (l.year ?? null) as number | null,
        edgeClass: (l.edge_class ?? "money") as string,
      })),
    ]

    const counterpartIds = Array.from(new Set(raw.map((r) => r.counterpartId)))
    let nameMap = new Map<string, { name: string | null; kind: string }>()
    if (counterpartIds.length) {
      const { data: others } = await db
        .from("entities")
        .select("id,name_he,name_en,kind")
        .in("id", counterpartIds)
      nameMap = new Map(
        (others ?? []).map((o) => [o.id, { name: o.name_he ?? o.name_en, kind: o.kind }])
      )
    }

    const byKey = new Map<string, EntityConnection>()
    const allYears = new Set<number>()
    let totalAmount = 0
    const counterpartSet = new Set<string>()
    for (const r of raw) {
      counterpartSet.add(r.counterpartId)
      if (r.edgeClass === "money") {
        totalAmount += r.amount
        if (r.year != null) allYears.add(r.year)
      }
      const key = `${r.counterpartId}|${r.rel}|${r.direction}`
      const meta = nameMap.get(r.counterpartId)
      const existing = byKey.get(key)
      if (existing) {
        existing.totalAmount += r.amount
        existing.count += 1
        if (r.year != null && !existing.years.includes(r.year)) existing.years.push(r.year)
      } else {
        byKey.set(key, {
          counterpartId: r.counterpartId,
          counterpartName: meta?.name ?? null,
          counterpartKind: meta?.kind ?? "org",
          rel: r.rel,
          direction: r.direction,
          edgeClass: r.edgeClass,
          totalAmount: r.amount,
          years: r.year != null ? [r.year] : [],
          count: 1,
        })
      }
    }

    const connections = Array.from(byKey.values()).sort((a, b) => b.totalAmount - a.totalAmount)
    return {
      entity: entity as EntityRow,
      aliases: (aliasRes.data ?? []) as { raw_name: string; source: string; confidence: string }[],
      connections,
      totalAmount,
      counterpartCount: counterpartSet.size,
      years: Array.from(allYears).sort(),
    }
  } catch (err) {
    console.warn("[entity-graph] Supabase profile error:", err instanceof Error ? err.message : String(err))
    return null
  }
}

async function getEntityProfileLive(id: string): Promise<EntityProfile | null> {
  const numericId = extractNumericEntityId(id)
  if (numericId) {
    return buildLiveFallbackEntityProfile(numericId)
  }

  if (id.startsWith("donor:")) {
    const rawDonor = id.replace(/^donor:/, "").trim().toLowerCase()
    const donations = await fetchAllDonations()
    const matching = donations.filter(
      (d) =>
        (d.donorId && d.donorId.toLowerCase() === rawDonor) ||
        d.donorName.toLowerCase() === rawDonor ||
        (d.donorNameEn && d.donorNameEn.toLowerCase() === rawDonor) ||
        (d.donorNameHe && d.donorNameHe.toLowerCase() === rawDonor)
    )

    if (matching.length === 0) return null

    const first = matching[0]
    const donorName = first.donorNameHe || first.donorNameEn || first.donorName

    const orgMap = new Map<string, { name: string; amount: number; years: Set<number>; count: number }>()
    let totalAmount = 0
    const allYears = new Set<number>()

    for (const d of matching) {
      totalAmount += d.amountILS
      if (d.year > 0) allYears.add(d.year)
      const orgKey = d.recipientOrgNumber || d.recipientOrganization
      const existing = orgMap.get(orgKey)
      if (existing) {
        existing.amount += d.amountILS
        existing.count += 1
        if (d.year > 0) existing.years.add(d.year)
      } else {
        orgMap.set(orgKey, {
          name: d.recipientOrganization,
          amount: d.amountILS,
          years: new Set(d.year > 0 ? [d.year] : []),
          count: 1,
        })
      }
    }

    const connections: EntityConnection[] = Array.from(orgMap.entries())
      .map(([orgNumber, info]) => ({
        counterpartId: `org:${orgNumber}`,
        counterpartName: info.name,
        counterpartKind: "org",
        rel: "donated_to",
        direction: "out" as const,
        edgeClass: "money",
        totalAmount: info.amount,
        years: Array.from(info.years).sort(),
        count: info.count,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount)

    return {
      entity: {
        id,
        kind: "donor",
        ngo_number: null,
        name_he: first.donorNameHe || donorName,
        name_en: first.donorNameEn || null,
        country: first.donorCountry || null,
        type: "foreign_donor",
      },
      aliases: [],
      connections,
      totalAmount,
      counterpartCount: connections.length,
      years: Array.from(allYears).sort(),
    }
  }

  return null
}

export async function getEntityProfileWithMeta(id: string): Promise<EntityProfileResult> {
  return withServerCache(`entity:profile:${id}`, 15 * 60 * 1000, async () => {
    const supabaseProfile = await getEntityProfileSupabase(id)
    if (supabaseProfile) {
      return {
        profile: supabaseProfile,
        sourceMode: "supabase" as const,
        fetchedAt: new Date().toISOString(),
      }
    }
    const liveProfile = await getEntityProfileLive(id)
    return {
      profile: liveProfile,
      sourceMode: "live-registries" as const,
      fetchedAt: new Date().toISOString(),
    }
  })
}

export async function getEntityProfile(id: string): Promise<EntityProfile | null> {
  const res = await getEntityProfileWithMeta(id)
  return res.profile
}
