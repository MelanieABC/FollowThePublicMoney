import type {
  APIRecord,
  Donation,
  DashboardStats,
  NetworkData,
  SearchFilters,
  HiddenPath,
  FundingCluster,
  HubEntity,
  FlowData,
  FlowNode,
  FlowLink,
} from "./types"
import type { MultiOrgPerson } from "./people-network"
import { normalizeHebrew, groupBy, sum } from "@/lib/utils"
import {
  resolveCanonicalEntity,
  isNoDonation,
  CANONICAL_ENTITIES,
} from "./donor-canonicalization"
import {
  buildDonationIntegrity,
  getHeadlineEligibleDonations,
  summarizeDonationIntegrity,
} from "./source-integrity"
import { matchDonorToCategory } from "./docs-data"
import { normalizeSourceText } from "./entity-matching"

// Module-level cache with TTL + in-flight deduplication
const DONATIONS_CACHE_TTL_MS = 60 * 60 * 1000
let cachedDonations: Donation[] | null = null
let cachedDonationsExpiresAt = 0
let inflightDonations: Promise<Donation[]> | null = null

export type DonationsSourceMode = "supabase-snapshot" | "live-registry"

export interface DonationsFetchMeta {
  sourceMode: DonationsSourceMode
  fetchedAt: string | null
}

let lastDonationsMeta: DonationsFetchMeta = {
  sourceMode: "live-registry",
  fetchedAt: null,
}

export function getDonationsFetchMeta(): DonationsFetchMeta {
  return lastDonationsMeta
}

const DONATIONS_RESOURCE_ID = "35cb40b5-3f13-4bca-9ce2-488085913107"
const DATA_GOV_API = "https://data.gov.il/api/3/action/datastore_search"
const PAGE_SIZE = 10000

const QUARTER_MAP: Record<string, number> = {
  ראשון: 1,
  שני: 2,
  שלישי: 3,
  רביעי: 4,
}

async function fetchRawDonationRecords(): Promise<Record<string, unknown>[]> {
  // In the browser, prefer our ISR-cached /api/donations route (s-maxage=3600)
  // so clients don't hammer data.gov.il sequentially on every visit.
  if (typeof window !== "undefined") {
    try {
      const apiRes = await fetch("/api/donations")
      if (apiRes.ok) {
        const json = await apiRes.json()
        if (Array.isArray(json?.records) && json.records.length > 0) {
          lastDonationsMeta = {
            sourceMode:
              json.sourceMode === "supabase-snapshot" ? "supabase-snapshot" : "live-registry",
            fetchedAt: typeof json.fetchedAt === "string" ? json.fetchedAt : new Date().toISOString(),
          }
          return json.records as Record<string, unknown>[]
        }
      }
    } catch {
      // Fall back to direct fetch below if internal route fails
    }
  }

  // Fetch total count first
  const countRes = await fetch(`${DATA_GOV_API}?resource_id=${DONATIONS_RESOURCE_ID}&limit=1`)
  if (!countRes.ok) {
    throw new Error(`data.gov.il API error: ${countRes.status}`)
  }
  const countData = await countRes.json()
  const total: number = countData.result.total

  // Fetch all pages in parallel
  const offsets: number[] = []
  for (let offset = 0; offset < total; offset += PAGE_SIZE) {
    offsets.push(offset)
  }

  const pageResults = await Promise.all(
    offsets.map(async (offset) => {
      const res = await fetch(
        `${DATA_GOV_API}?resource_id=${DONATIONS_RESOURCE_ID}&limit=${PAGE_SIZE}&offset=${offset}`
      )
      if (!res.ok) {
        throw new Error(`data.gov.il API error at offset ${offset}: ${res.status}`)
      }
      const json = await res.json()
      const records = json?.result?.records
      if (!Array.isArray(records)) {
        throw new Error(`Unexpected API response structure at offset ${offset}`)
      }
      return records as Record<string, unknown>[]
    })
  )

  return pageResults.flat()
}

/**
 * Fetch all donations from data.gov.il (via cached API route in browser).
 *
 * Key guarantees:
 *   - Every raw donor name is resolved through the explicit lookup table in
 *     donor-canonicalization.ts — no fuzzy matching, no AI inference.
 *   - Records that represent "no donation" (empty name, "אין", etc.) are
 *     excluded from the returned array entirely.
 *   - Canonical entity id, display name (En + He), country and type are
 *     attached to every Donation so callers never need to re-derive them.
 */
export async function fetchAllDonations(): Promise<Donation[]> {
  if (cachedDonations && Date.now() < cachedDonationsExpiresAt) {
    return cachedDonations
  }
  if (inflightDonations) {
    return inflightDonations
  }

  inflightDonations = (async () => {
    const allRecords = await fetchRawDonationRecords()

    // Resolve dynamic field names once instead of scanning Object.keys() 28,000+ times
    const sample = allRecords[0] ?? {}
    const sampleKeys = Object.keys(sample)
    const amountKey = sampleKeys.find((k) => k.includes("סכום")) ?? "סכום התרומה בש~ח"
    const exchangeRateKey = sampleKeys.find((k) => k.includes("שער")) ?? ""

    const donations: Donation[] = []
    for (let i = 0; i < allRecords.length; i++) {
      const record = allRecords[i]
      const rawName: string = String(record["ישות מדינית זרה תורמת"] ?? "").trim()

      const entity = resolveCanonicalEntity(rawName)
      const documentedCategory = matchDonorToCategory(normalizeSourceText(rawName))

      const officialTypeRaw = String(record["סוג ישות מדינית זרה תורמת (קוד)"] ?? "").trim()
      const officialDonorType: Donation["officialDonorType"] = officialTypeRaw
        ? normalizeSourceText(officialTypeRaw)
        : null

      const quarterRaw = String(record["רבעון תרומה"] ?? "").trim()
      const quarter = QUARTER_MAP[quarterRaw] ?? 0

      const amountILS = Number(record[amountKey] ?? 0) || 0
      const purpose = record["מטרת תרומה"] ? String(record["מטרת תרומה"]) : null

      // Exclude "no donation" sentinel rows.
      if (isNoDonation(rawName) || (amountILS <= 0 && purpose && isNoDonation(purpose))) continue

      const exchangeRate = exchangeRateKey ? Number(record[exchangeRateKey] ?? 0) || 0 : 0

      const integrity = buildDonationIntegrity({
        id: `d-${record._id ?? i}`,
        rawDonorName: rawName,
        donorName: entity.nameHe || entity.nameEn || rawName,
        amountILS,
        matchedByRule: entity.matchedByRule,
        donorCountry: entity.countryId,
        donorType: entity.type,
        officialDonorType,
      })

      donations.push({
        id: `d-${record._id ?? i}`,
        rawDonorName: rawName,
        donorId: entity.id,
        donorNameEn: entity.nameEn,
        donorNameHe: entity.nameHe,
        donorCountry: entity.countryId,
        donorType: entity.type,
        officialDonorType,
        donorParentId: entity.parentId,
        donorName: entity.nameHe || entity.nameEn || rawName,
        recipientOrganization: String(record["שם עמותה"] ?? "").trim(),
        recipientOrgNumber: String(record["מספר עמותה"] ?? "").trim(),
        amount: amountILS,
        amountILS,
        currency: String(record["מטבע"] ?? "שקל חדש"),
        exchangeRate,
        year: Number(record["שנת תרומה"]) || 0,
        quarter,
        donationDate: record["תאריך קבלת התרומה"] ? String(record["תאריך קבלת התרומה"]) : null,
        purpose,
        conditions: record["התנאים לתרומה"] ? String(record["התנאים לתרומה"]) : null,
        category: documentedCategory,
        ...integrity,
      })
    }

    cachedDonations = donations
    cachedDonationsExpiresAt = Date.now() + DONATIONS_CACHE_TTL_MS
    return donations
  })().finally(() => {
    inflightDonations = null
  })

  return inflightDonations
}

/**
 * Filter donations based on search criteria
 */
export function filterDonations(
  donations: Donation[],
  filters: SearchFilters
): Donation[] {
  return donations.filter((d) => {
    // Text query search
    if (filters.query) {
      const query = normalizeHebrew(filters.query.toLowerCase())
      const searchFields = [
        d.donorName,
        d.recipientOrganization,
        d.purpose || "",
      ]
        .join(" ")
        .toLowerCase()
      if (!normalizeHebrew(searchFields).includes(query)) return false
    }

    // Organization filter
    if (
      filters.organizations?.length &&
      !filters.organizations.includes(d.recipientOrganization)
    ) {
      return false
    }

    // Donor filter — matches canonical id OR display name
    if (
      filters.donors?.length &&
      !filters.donors.includes(d.donorId) &&
      !filters.donors.includes(d.donorName)
    ) {
      return false
    }

    // Country filter
    if (
      filters.countries?.length &&
      d.donorCountry &&
      !filters.countries.includes(d.donorCountry)
    ) {
      return false
    }

    // Year range
    if (filters.yearStart && d.year < filters.yearStart) return false
    if (filters.yearEnd && d.year > filters.yearEnd) return false

    // Amount range
    if (filters.amountMin && d.amountILS < filters.amountMin) return false
    if (filters.amountMax && d.amountILS > filters.amountMax) return false

    return true
  })
}

/**
 * Compute dashboard statistics from donations
 */
export function computeStats(donations: Donation[]): DashboardStats {
  const dataQuality = summarizeDonationIntegrity(donations)
  const headlineDonations = getHeadlineEligibleDonations(donations)
  const totalDonations = headlineDonations.length
  const totalAmount = sum(headlineDonations, (d) => d.amountILS)

  // Unique counts
  const uniqueDonors = new Set(headlineDonations.map((d) => d.donorName)).size
  const uniqueOrganizations = new Set(
    headlineDonations.map((d) => d.recipientOrganization)
  ).size

  // Top donors (by canonical id, not raw name)
  const donorTotals = new Map<
    string,
    { id: string; nameEn: string; nameHe: string; amount: number; count: number }
  >()
  for (const d of headlineDonations) {
    const existing = donorTotals.get(d.donorId)
    if (existing) {
      existing.amount += d.amountILS
      existing.count += 1
    } else {
      donorTotals.set(d.donorId, {
        id: d.donorId,
        nameEn: d.donorNameEn,
        nameHe: d.donorNameHe,
        amount: d.amountILS,
        count: 1,
      })
    }
  }
  const topDonors = Array.from(donorTotals.values())
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 20)
    .map(({ id, nameEn, nameHe, amount, count }) => ({
      // Use the canonical name for display
      name: nameHe || nameEn || id,
      amount,
      count,
    }))

  // Top organizations
  const orgTotals = new Map<string, { amount: number; count: number }>()
  for (const d of headlineDonations) {
    const existing = orgTotals.get(d.recipientOrganization) || {
      amount: 0,
      count: 0,
    }
    orgTotals.set(d.recipientOrganization, {
      amount: existing.amount + d.amountILS,
      count: existing.count + 1,
    })
  }
  const topOrganizations = Array.from(orgTotals.entries())
    .map(([name, { amount, count }]) => ({ name, amount, count }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 20)

  // By year
  const byYear = groupBy(headlineDonations, (d) => d.year)
  const yearStats = Object.entries(byYear)
    .map(([year, items]) => ({
      year: Number(year),
      amount: sum(items, (d) => d.amountILS),
      count: items.length,
    }))
    .sort((a, b) => a.year - b.year)

  // By country
  const byCountry = groupBy(headlineDonations, (d) => d.donorCountry || "other")
  const countryStats = Object.entries(byCountry)
    .map(([country, items]) => ({
      country,
      amount: sum(items, (d) => d.amountILS),
      count: items.length,
    }))
    .sort((a, b) => b.amount - a.amount)

  // By quarter
  const byQuarter: { year: number; quarter: number; amount: number; count: number }[] = []
  for (const d of headlineDonations) {
    const key = `${d.year}-Q${d.quarter}`
    const existing = byQuarter.find(
      (q) => q.year === d.year && q.quarter === d.quarter
    )
    if (existing) {
      existing.amount += d.amountILS
      existing.count += 1
    } else {
      byQuarter.push({
        year: d.year,
        quarter: d.quarter,
        amount: d.amountILS,
        count: 1,
      })
    }
  }
  byQuarter.sort((a, b) => a.year - b.year || a.quarter - b.quarter)

  return {
    totalDonations,
    totalAmount,
    rawOfficialAmount: dataQuality.rawOfficialAmount,
    headlineExcludedAmount: dataQuality.headlineExcludedAmount,
    headlineExcludedCount: dataQuality.headlineExcludedRows,
    manualReviewCount: dataQuality.manualReviewRows,
    uniqueDonors,
    uniqueOrganizations,
    topDonors,
    topOrganizations,
    byYear: yearStats,
    byCountry: countryStats,
    byQuarter,
    dataQuality,
  }
}

/**
 * Build network graph data from donations
 */
export function buildNetworkData(
  donations: Donation[],
  minAmount: number = 0,
  peopleData?: MultiOrgPerson[]
): NetworkData {
  const nodeMap = new Map<string, {
    id: string
    label: string
    type: "donor" | "organization" | "person"
    value: number
    count: number
    country?: string
  }>()

  const linkMap = new Map<string, {
    source: string
    target: string
    value: number
    count: number
  }>()

  for (const d of donations) {
    // Add/update donor node
    const donorId = `donor-${d.donorName}`
    const existingDonor = nodeMap.get(donorId)
    if (existingDonor) {
      existingDonor.value += d.amountILS
      existingDonor.count += 1
    } else {
      nodeMap.set(donorId, {
        id: donorId,
        label: d.donorName,
        type: "donor",
        value: d.amountILS,
        count: 1,
        country: d.donorCountry || undefined,
      })
    }

    // Add/update organization node
    const orgId = `org-${d.recipientOrganization}`
    const existingOrg = nodeMap.get(orgId)
    if (existingOrg) {
      existingOrg.value += d.amountILS
      existingOrg.count += 1
    } else {
      nodeMap.set(orgId, {
        id: orgId,
        label: d.recipientOrganization,
        type: "organization",
        value: d.amountILS,
        count: 1,
      })
    }

    // Add/update link
    const linkId = `${donorId}-${orgId}`
    const existingLink = linkMap.get(linkId)
    if (existingLink) {
      existingLink.value += d.amountILS
      existingLink.count += 1
    } else {
      linkMap.set(linkId, {
        source: donorId,
        target: orgId,
        value: d.amountILS,
        count: 1,
      })
    }
  }

  // Filter by minimum amount
  const nodes = Array.from(nodeMap.values()).filter((n) => n.value >= minAmount)
  const nodeIds = new Set(nodes.map((n) => n.id))
  const links = Array.from(linkMap.values()).filter(
    (l) => nodeIds.has(l.source) && nodeIds.has(l.target)
  )

  // Merge people layer: only add persons who manage 2+ orgs already in the graph
  if (peopleData) {
    const orgNodeLabels = new Set(
      nodes.filter((n) => n.type === "organization").map((n) => n.label)
    )

    let personIndex = 0
    for (const person of peopleData) {
      // Find which of this person's orgs are already in the graph
      const matchingOrgs = person.organizations.filter((o) =>
        orgNodeLabels.has(o.orgName)
      )
      if (matchingOrgs.length < 2) continue

      const personId = `person-${personIndex++}`
      const totalForeign = person.foreignDonationOrgs.reduce(
        (s, l) => s + l.totalForeignDonations, 0
      )

      nodes.push({
        id: personId,
        label: person.name,
        type: "person",
        value: totalForeign || person.totalTurnover,
        count: matchingOrgs.length,
      })
      nodeIds.add(personId)

      for (const org of matchingOrgs) {
        const orgNodeId = `org-${org.orgName}`
        if (!nodeIds.has(orgNodeId)) continue
        links.push({
          source: personId,
          target: orgNodeId,
          value: org.yearlyTurnover ?? 0,
          count: 1,
        })
      }
    }
  }

  return { nodes, links }
}

/**
 * Get unique values for filter dropdowns.
 * Donors are de-duplicated by canonical id so "USAID" and "usaid" appear once.
 */
export function getFilterOptions(donations: Donation[]) {
  const organizations = [
    ...new Set(donations.map((d) => d.recipientOrganization).filter(Boolean)),
  ].sort()

  // Unique canonical donors (id → display name)
  const donorMap = new Map<string, string>()
  for (const d of donations) {
    if (!donorMap.has(d.donorId)) {
      donorMap.set(d.donorId, d.donorName)
    }
  }
  const donors = Array.from(donorMap.entries())
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "he"))

  const countries = [
    ...new Set(donations.map((d) => d.donorCountry).filter(Boolean)),
  ] as string[]

  const years = [
    ...new Set(donations.map((d) => d.year).filter(Boolean)),
  ].sort((a, b) => b - a)

  const amounts = donations.map((d) => d.amountILS).filter((a) => a > 0)
  const amountRange = {
    min: amounts.length ? Math.min(...amounts) : 0,
    max: amounts.length ? Math.max(...amounts) : 0,
  }

  return { organizations, donors, countries, years, amountRange }
}

/**
 * Clear the cache (useful for testing)
 */
export function clearCache() {
  cachedDonations = null
}

// ─────────────────────────────────────────────────────────────────────────────
// HIDDEN PATH & FLOW ANALYSIS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Detect clusters of organizations that share common donors.
 * Two orgs form a cluster when they receive money from ≥ minSharedDonors identical donors.
 */
export function detectSharedFundingClusters(
  donations: Donation[],
  minSharedDonors: number = 2
): FundingCluster[] {
  // Build org → Set<donorId> map and org → donor amounts
  const orgDonors = new Map<string, Map<string, number>>() // orgName → (donorId → totalAmount)
  for (const d of donations) {
    if (!orgDonors.has(d.recipientOrganization)) {
      orgDonors.set(d.recipientOrganization, new Map())
    }
    const donors = orgDonors.get(d.recipientOrganization)!
    donors.set(d.donorId, (donors.get(d.donorId) ?? 0) + d.amountILS)
  }

  const orgs = Array.from(orgDonors.keys())
  const clusters: FundingCluster[] = []
  let clusterId = 0

  for (let i = 0; i < orgs.length; i++) {
    for (let j = i + 1; j < orgs.length; j++) {
      const donorsA = orgDonors.get(orgs[i])!
      const donorsB = orgDonors.get(orgs[j])!

      // Find shared donors
      const shared: string[] = []
      let sharedAmount = 0
      for (const [donorId, amountA] of donorsA) {
        if (donorsB.has(donorId)) {
          shared.push(donorId)
          sharedAmount += amountA + donorsB.get(donorId)!
        }
      }

      if (shared.length >= minSharedDonors) {
        const totalA = Array.from(donorsA.values()).reduce((s, v) => s + v, 0)
        const totalB = Array.from(donorsB.values()).reduce((s, v) => s + v, 0)
        const overlapRatio = sharedAmount / (totalA + totalB)

        clusters.push({
          id: `cluster-${clusterId++}`,
          organizationIds: [`org-${orgs[i]}`, `org-${orgs[j]}`],
          organizationLabels: [orgs[i], orgs[j]],
          sharedDonorIds: shared.map((d) => `donor-${d}`),
          sharedDonorLabels: shared,
          totalSharedAmount: sharedAmount,
          overlapRatio,
        })
      }
    }
  }

  return clusters.sort((a, b) => b.totalSharedAmount - a.totalSharedAmount)
}

/**
 * Find hub entities — donors or organizations with the highest connectivity
 * and concentration of money flow.
 */
export function detectHubEntities(
  donations: Donation[],
  topN: number = 10
): HubEntity[] {
  const totalAmount = donations.reduce((s, d) => s + d.amountILS, 0)

  // Donor hubs
  const donorStats = new Map<string, { label: string; connections: Set<string>; amount: number }>()
  // Org hubs
  const orgStats = new Map<string, { label: string; connections: Set<string>; amount: number }>()

  for (const d of donations) {
    // Donor side
    if (!donorStats.has(d.donorId)) {
      donorStats.set(d.donorId, { label: d.donorName, connections: new Set(), amount: 0 })
    }
    const donor = donorStats.get(d.donorId)!
    donor.connections.add(d.recipientOrganization)
    donor.amount += d.amountILS

    // Org side
    if (!orgStats.has(d.recipientOrganization)) {
      orgStats.set(d.recipientOrganization, { label: d.recipientOrganization, connections: new Set(), amount: 0 })
    }
    const org = orgStats.get(d.recipientOrganization)!
    org.connections.add(d.donorId)
    org.amount += d.amountILS
  }

  const hubs: HubEntity[] = []

  for (const [id, stats] of donorStats) {
    hubs.push({
      nodeId: `donor-${id}`,
      label: stats.label,
      type: "donor",
      connections: stats.connections.size,
      totalAmount: stats.amount,
      concentrationRatio: totalAmount > 0 ? stats.amount / totalAmount : 0,
    })
  }

  for (const [id, stats] of orgStats) {
    hubs.push({
      nodeId: `org-${id}`,
      label: stats.label,
      type: "organization",
      connections: stats.connections.size,
      totalAmount: stats.amount,
      concentrationRatio: totalAmount > 0 ? stats.amount / totalAmount : 0,
    })
  }

  // Sort by a composite score: connections * concentration
  hubs.sort((a, b) => (b.connections * b.concentrationRatio) - (a.connections * a.concentrationRatio))

  return hubs.slice(0, topN)
}

/**
 * BFS pathfinding between two nodes in the network graph.
 * Returns all paths up to maxHops.
 */
export function findPathsBetweenNodes(
  networkData: NetworkData,
  sourceId: string,
  targetId: string,
  maxHops: number = 3
): { path: string[]; totalAmount: number }[] {
  // Build adjacency list
  const adj = new Map<string, { neighbor: string; amount: number }[]>()
  for (const link of networkData.links) {
    const src = typeof link.source === "string" ? link.source : (link.source as unknown as { id: string }).id
    const tgt = typeof link.target === "string" ? link.target : (link.target as unknown as { id: string }).id
    if (!adj.has(src)) adj.set(src, [])
    if (!adj.has(tgt)) adj.set(tgt, [])
    adj.get(src)!.push({ neighbor: tgt, amount: link.value })
    adj.get(tgt)!.push({ neighbor: src, amount: link.value })
  }

  const results: { path: string[]; totalAmount: number }[] = []

  // BFS with path tracking
  const queue: { node: string; path: string[]; amount: number }[] = [
    { node: sourceId, path: [sourceId], amount: 0 },
  ]

  while (queue.length > 0) {
    const { node, path, amount } = queue.shift()!
    if (path.length > maxHops + 1) continue

    if (node === targetId && path.length > 1) {
      results.push({ path: [...path], totalAmount: amount })
      continue
    }

    const neighbors = adj.get(node) ?? []
    for (const { neighbor, amount: linkAmount } of neighbors) {
      if (!path.includes(neighbor)) {
        queue.push({
          node: neighbor,
          path: [...path, neighbor],
          amount: amount + linkAmount,
        })
      }
    }
  }

  return results.sort((a, b) => b.totalAmount - a.totalAmount)
}

/**
 * Build Sankey flow data: Country → DonorType → Organization
 */
export function buildFlowData(donations: Donation[]): FlowData {
  const nodeMap = new Map<string, FlowNode>()
  const linkMap = new Map<string, FlowLink>()

  const COUNTRY_COLORS: Record<string, string> = {
    usa: "#3b82f6",
    germany: "#ef4444",
    uk: "#a855f7",
    norway: "#06b6d4",
    eu: "#eab308",
    un: "#22c55e",
    switzerland: "#f97316",
  }

  const TYPE_COLORS: Record<string, string> = {
    government: "#3b82f6",
    ngo: "#22c55e",
    foundation: "#a855f7",
    un_agency: "#06b6d4",
    embassy: "#f97316",
    religious: "#eab308",
    other: "#6b7280",
  }

  for (const d of donations) {
    const countryId = `country-${d.donorCountry || "other"}`
    const typeId = `type-${d.donorType || "other"}`
    const orgId = `flow-org-${d.recipientOrganization}`

    // Country node (layer 0)
    if (!nodeMap.has(countryId)) {
      nodeMap.set(countryId, {
        id: countryId,
        label: d.donorCountry || "other",
        layer: 0,
        value: 0,
        color: COUNTRY_COLORS[d.donorCountry || ""] ?? "#6b7280",
      })
    }
    nodeMap.get(countryId)!.value += d.amountILS

    // Type node (layer 1)
    if (!nodeMap.has(typeId)) {
      nodeMap.set(typeId, {
        id: typeId,
        label: d.donorType || "other",
        layer: 1,
        value: 0,
        color: TYPE_COLORS[d.donorType || "other"] ?? "#6b7280",
      })
    }
    nodeMap.get(typeId)!.value += d.amountILS

    // Organization node (layer 2)
    if (!nodeMap.has(orgId)) {
      nodeMap.set(orgId, {
        id: orgId,
        label: d.recipientOrganization,
        layer: 2,
        value: 0,
        color: "#10b981",
      })
    }
    nodeMap.get(orgId)!.value += d.amountILS

    // Country → Type link
    const ctKey = `${countryId}→${typeId}`
    if (!linkMap.has(ctKey)) {
      linkMap.set(ctKey, { source: countryId, target: typeId, value: 0 })
    }
    linkMap.get(ctKey)!.value += d.amountILS

    // Type → Organization link
    const toKey = `${typeId}→${orgId}`
    if (!linkMap.has(toKey)) {
      linkMap.set(toKey, { source: typeId, target: orgId, value: 0 })
    }
    linkMap.get(toKey)!.value += d.amountILS
  }

  // Only keep top organizations to avoid visual clutter
  const orgNodes = Array.from(nodeMap.values())
    .filter((n) => n.layer === 2)
    .sort((a, b) => b.value - a.value)
  const topOrgIds = new Set(orgNodes.slice(0, 15).map((n) => n.id))

  // Merge remaining orgs into "Other"
  const otherOrgId = "flow-org-other"
  let otherTotal = 0
  for (const org of orgNodes) {
    if (!topOrgIds.has(org.id)) {
      otherTotal += org.value
      nodeMap.delete(org.id)
    }
  }
  if (otherTotal > 0) {
    nodeMap.set(otherOrgId, {
      id: otherOrgId,
      label: "אחר / Other",
      layer: 2,
      value: otherTotal,
      color: "#6b7280",
    })
  }

  // Adjust links: re-route deleted org links to "other"
  const finalLinks: FlowLink[] = []
  for (const link of linkMap.values()) {
    if (link.target.startsWith("flow-org-") && !nodeMap.has(link.target)) {
      // Re-route to "other"
      const existing = finalLinks.find(
        (l) => l.source === link.source && l.target === otherOrgId
      )
      if (existing) {
        existing.value += link.value
      } else {
        finalLinks.push({ source: link.source, target: otherOrgId, value: link.value })
      }
    } else {
      finalLinks.push(link)
    }
  }

  return {
    nodes: Array.from(nodeMap.values()),
    links: finalLinks.filter((l) => l.value > 0),
  }
}

/**
 * Run all hidden-path analysis and produce a unified results list.
 */
export function analyzeHiddenPaths(
  donations: Donation[],
  networkData: NetworkData
): HiddenPath[] {
  const results: HiddenPath[] = []

  // 1. Shared funding clusters
  const clusters = detectSharedFundingClusters(donations, 2)
  for (const cluster of clusters.slice(0, 10)) {
    const score = Math.min(100, Math.round(cluster.overlapRatio * 100 + cluster.sharedDonorIds.length * 10))
    results.push({
      id: cluster.id,
      type: "shared_donors",
      entities: [...cluster.organizationIds, ...cluster.sharedDonorIds],
      entityLabels: [...cluster.organizationLabels, ...cluster.sharedDonorLabels],
      connections: cluster.sharedDonorIds.map((d, i) => ({
        source: d,
        target: cluster.organizationIds[0],
        amount: cluster.totalSharedAmount / cluster.sharedDonorIds.length,
      })),
      totalAmount: cluster.totalSharedAmount,
      score,
      description: `${cluster.organizationLabels.join(" & ")} share ${cluster.sharedDonorLabels.length} common donors`,
      descriptionHe: `${cluster.organizationLabels.join(" ו-")} חולקים ${cluster.sharedDonorLabels.length} תורמים משותפים`,
    })
  }

  // 2. Hub entities
  const hubs = detectHubEntities(donations, 5)
  for (const hub of hubs) {
    const score = Math.min(100, Math.round(hub.concentrationRatio * 200 + hub.connections * 5))
    results.push({
      id: `hub-${hub.nodeId}`,
      type: "hub_entity",
      entities: [hub.nodeId],
      entityLabels: [hub.label],
      connections: [],
      totalAmount: hub.totalAmount,
      score,
      description: `${hub.label} is a major hub with ${hub.connections} connections (${(hub.concentrationRatio * 100).toFixed(1)}% of all funds)`,
      descriptionHe: `${hub.label} הוא צומת מרכזי עם ${hub.connections} קשרים (${(hub.concentrationRatio * 100).toFixed(1)}% מכלל הכספים)`,
    })
  }

  return results.sort((a, b) => b.score - a.score)
}
