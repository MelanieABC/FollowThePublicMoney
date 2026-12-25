// lib/data/people-network.ts
// Fetches and cross-references people (CEOs, officers) across NGOs and public companies

import { fetchAllDonations } from "./donations"
import { queryObudgetSafe, runWithConcurrency, withServerCache, batchEscape } from "./fetch-helpers"

// ── Types ──────────────────────────────────────────────

export interface OrgCeo {
  orgId: string
  orgName: string
  ceo: string
  yearlyTurnover: number | null
  fieldOfActivity: string | null
  properManagement: boolean
  hasArticle46: boolean
  numEmployees: number | null
}

export interface MultiOrgPerson {
  name: string
  organizations: OrgCeo[]
  orgCount: number
  totalTurnover: number
  foreignDonationOrgs: ForeignDonationLink[]
  publicCompanyRoles: CompanyRole[]
}

export interface ForeignDonationLink {
  orgId: string
  orgName: string
  totalForeignDonations: number
  donorCountries: string[]
  donationCount: number
}

export interface CompanyRole {
  companyName: string
  position: string
  startDate: string | null
  source: string | null
}

export interface PeopleNetworkSummary {
  multiOrgCeos: MultiOrgPerson[]
  totalPeopleWithMultipleOrgs: number
  totalOrgsInvolved: number
  totalTurnoverControlled: number
  personsWithForeignDonationOrgs: number
  personsWithPublicCompanyRoles: number
  topClusters: PersonCluster[]
}

export interface PersonCluster {
  person: string
  orgIds: string[]
  orgNames: string[]
  sharedDonorCountries: string[]
  totalForeignAmount: number
  totalTurnover: number
  hasPublicCompanyRole: boolean
  riskScore: number
}

// ── Data fetching ──────────────────────────────────────

async function queryObudget<T>(sql: string): Promise<T[]> {
  return queryObudgetSafe<T>(sql, "people-network")
}

/**
 * Fetch all CEOs who manage more than one organization, with org details.
 */
async function fetchMultiOrgCeos(): Promise<Map<string, OrgCeo[]>> {
  // Step 1: find CEOs with multiple orgs
  const ceoRows = await queryObudget<{
    association_ceo: string
    cnt: number
  }>(
    `SELECT association_ceo, COUNT(DISTINCT id) as cnt
     FROM guidestar
     WHERE association_ceo IS NOT NULL AND association_ceo != ''
     GROUP BY association_ceo
     HAVING COUNT(DISTINCT id) > 1
     ORDER BY cnt DESC
     LIMIT 500`
  )

  if (ceoRows.length === 0) return new Map()

  // Step 2: fetch org details for these CEOs in batches (avoid URI too long)
  const ceoNames = ceoRows.map((r) => r.association_ceo)
  const NAME_BATCH = 40 // ~40 Hebrew names fit in a safe URL length
  const orgRows: {
    id: string
    association_title: string
    association_ceo: string
    association_yearly_turnover: number | null
    association_field_of_activity: string | null
    association_proper_management: string | null
    association_has_article_46: string | null
    association_num_of_employees: number | null
  }[] = []

  const batches: string[][] = []
  for (let i = 0; i < ceoNames.length; i += NAME_BATCH) {
    batches.push(ceoNames.slice(i, i + NAME_BATCH))
  }

  const batchResults = await runWithConcurrency(batches, 4, async (batch) => {
    const escapedBatch = batchEscape(batch)
    return queryObudget<typeof orgRows[number]>(
      `SELECT id, association_title, association_ceo,
              association_yearly_turnover, association_field_of_activity,
              association_proper_management, association_has_article_46,
              association_num_of_employees
       FROM guidestar
       WHERE association_ceo IN (${escapedBatch})
       ORDER BY association_ceo, association_yearly_turnover DESC NULLS LAST`
    )
  })
  for (const rows of batchResults) orgRows.push(...rows)

  // Group by CEO
  const ceosMap = new Map<string, OrgCeo[]>()
  for (const row of orgRows) {
    const name = row.association_ceo
    if (!ceosMap.has(name)) ceosMap.set(name, [])
    ceosMap.get(name)!.push({
      orgId: String(row.id),
      orgName: row.association_title ?? "",
      ceo: name,
      yearlyTurnover: row.association_yearly_turnover,
      fieldOfActivity: row.association_field_of_activity,
      properManagement: row.association_proper_management === "יש אישור",
      hasArticle46: row.association_has_article_46 === "יש אישור",
      numEmployees: row.association_num_of_employees,
    })
  }

  return ceosMap
}

/**
 * For a set of org IDs, find which ones receive foreign donations.
 * Queries data.gov.il in batches by org number for efficiency.
 */
async function fetchForeignDonationsForOrgs(
  orgIds: string[]
): Promise<Map<string, ForeignDonationLink>> {
  if (orgIds.length === 0) return new Map()
  const targetIds = new Set(orgIds)
  const donations = await fetchAllDonations()

  const donationMap = new Map<
    string,
    { total: number; countries: Set<string>; count: number; name: string }
  >()

  for (const d of donations) {
    if (!targetIds.has(d.recipientOrgNumber)) continue
    let entry = donationMap.get(d.recipientOrgNumber)
    if (!entry) {
      entry = {
        total: 0,
        countries: new Set(),
        count: 0,
        name: d.recipientOrganization,
      }
      donationMap.set(d.recipientOrgNumber, entry)
    }
    entry.total += d.amountILS
    entry.count += 1
    if (d.donorCountry) entry.countries.add(d.donorCountry)
  }

  const result = new Map<string, ForeignDonationLink>()
  for (const [orgId, data] of donationMap) {
    result.set(orgId, {
      orgId,
      orgName: data.name,
      totalForeignDonations: data.total,
      donorCountries: Array.from(data.countries),
      donationCount: data.count,
    })
  }
  return result
}

/**
 * Fetch public company officer roles for a list of person names.
 */
async function fetchPublicCompanyRoles(
  personNames: string[]
): Promise<Map<string, CompanyRole[]>> {
  if (personNames.length === 0) return new Map()

  const result = new Map<string, CompanyRole[]>()
  const NAME_BATCH = 40

  const limitedNames = personNames.slice(0, 300)
  const batches: string[][] = []
  for (let i = 0; i < limitedNames.length; i += NAME_BATCH) {
    batches.push(limitedNames.slice(i, i + NAME_BATCH))
  }

  const batchResults = await runWithConcurrency(batches, 4, async (batch) => {
    const escapedNames = batchEscape(batch)
    return queryObudget<{
      name: string
      company_fingerprint: string
      position: string
      start_date: string | null
      source: string | null
    }>(
      `SELECT name, company_fingerprint, position, start_date, source
       FROM public_company_officers
       WHERE name IN (${escapedNames})
       ORDER BY name`
    )
  })

  for (const rows of batchResults) {
    for (const row of rows) {
      if (!result.has(row.name)) result.set(row.name, [])
      result.get(row.name)!.push({
        companyName: row.company_fingerprint ?? "",
        position: row.position ?? "",
        startDate: row.start_date,
        source: row.source,
      })
    }
  }
  return result
}

// ── Main analysis ──────────────────────────────────────

/**
 * Build the full people network: multi-org CEOs + foreign donations + public companies.
 */
export async function buildPeopleNetwork(): Promise<PeopleNetworkSummary> {
  return withServerCache("people-network:summary", 60 * 60 * 1000, buildPeopleNetworkUncached)
}

async function buildPeopleNetworkUncached(): Promise<PeopleNetworkSummary> {
  // Step 1: Get all multi-org CEOs
  const ceosMap = await fetchMultiOrgCeos()

  // Step 2: Collect all org IDs managed by multi-org CEOs
  const allOrgIds: string[] = []
  for (const orgs of ceosMap.values()) {
    for (const org of orgs) {
      allOrgIds.push(org.orgId)
    }
  }

  // Step 3: Fetch foreign donations and public company roles in parallel
  const ceoNames = Array.from(ceosMap.keys())
  const [foreignDonations, publicRoles] = await Promise.all([
    fetchForeignDonationsForOrgs(allOrgIds),
    fetchPublicCompanyRoles(ceoNames),
  ])

  // Step 4: Assemble multi-org person records
  const multiOrgCeos: MultiOrgPerson[] = []
  let totalOrgsInvolved = 0
  let totalTurnoverControlled = 0
  let personsWithForeignDonationOrgs = 0
  let personsWithPublicCompanyRoles = 0

  for (const [name, orgs] of ceosMap) {
    const foreignLinks: ForeignDonationLink[] = []
    for (const org of orgs) {
      const link = foreignDonations.get(org.orgId)
      if (link) foreignLinks.push(link)
    }

    const companyRoles = publicRoles.get(name) ?? []
    const turnover = orgs.reduce(
      (sum, o) => sum + (o.yearlyTurnover ?? 0),
      0
    )

    multiOrgCeos.push({
      name,
      organizations: orgs,
      orgCount: orgs.length,
      totalTurnover: turnover,
      foreignDonationOrgs: foreignLinks,
      publicCompanyRoles: companyRoles,
    })

    totalOrgsInvolved += orgs.length
    totalTurnoverControlled += turnover
    if (foreignLinks.length > 0) personsWithForeignDonationOrgs++
    if (companyRoles.length > 0) personsWithPublicCompanyRoles++
  }

  // Sort by risk: persons with multiple exposure types first, then by turnover
  multiOrgCeos.sort((a, b) => {
    const aScore =
      (a.foreignDonationOrgs.length > 0 ? 1000 : 0) +
      (a.publicCompanyRoles.length > 0 ? 500 : 0) +
      a.orgCount * 10 +
      a.totalTurnover / 1_000_000
    const bScore =
      (b.foreignDonationOrgs.length > 0 ? 1000 : 0) +
      (b.publicCompanyRoles.length > 0 ? 500 : 0) +
      b.orgCount * 10 +
      b.totalTurnover / 1_000_000
    return bScore - aScore
  })

  // Step 5: Build risk clusters
  const topClusters: PersonCluster[] = multiOrgCeos
    .filter(
      (p) =>
        p.foreignDonationOrgs.length > 0 ||
        p.publicCompanyRoles.length > 0
    )
    .slice(0, 50)
    .map((p) => {
      const allCountries = new Set<string>()
      for (const link of p.foreignDonationOrgs) {
        for (const c of link.donorCountries) allCountries.add(c)
      }
      const totalForeignAmount = p.foreignDonationOrgs.reduce(
        (s, l) => s + l.totalForeignDonations,
        0
      )

      let riskScore = 0
      riskScore += p.orgCount * 15
      riskScore += p.foreignDonationOrgs.length * 30
      riskScore += p.publicCompanyRoles.length * 20
      riskScore += Math.min(totalForeignAmount / 100_000, 100)
      riskScore += Math.min(p.totalTurnover / 1_000_000, 50)

      return {
        person: p.name,
        orgIds: p.organizations.map((o) => o.orgId),
        orgNames: p.organizations.map((o) => o.orgName),
        sharedDonorCountries: Array.from(allCountries),
        totalForeignAmount,
        totalTurnover: p.totalTurnover,
        hasPublicCompanyRole: p.publicCompanyRoles.length > 0,
        riskScore: Math.round(riskScore),
      }
    })
    .sort((a, b) => b.riskScore - a.riskScore)

  return {
    multiOrgCeos: multiOrgCeos.slice(0, 200),
    totalPeopleWithMultipleOrgs: ceosMap.size,
    totalOrgsInvolved,
    totalTurnoverControlled,
    personsWithForeignDonationOrgs,
    personsWithPublicCompanyRoles,
    topClusters,
  }
}
