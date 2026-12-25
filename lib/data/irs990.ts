// lib/data/irs990.ts
// ProPublica Nonprofit Explorer API — IRS 990 data for US nonprofits
// Tracks upstream funding: who funds the American entities that donate to Israel?

const PROPUBLICA_API = "https://projects.propublica.org/nonprofits/api/v2"

// ── Types ──────────────────────────────────────────────

export interface IRS990Org {
  ein: number
  name: string
  city: string
  state: string
  nteeCode: string
  // Latest financial summary
  totalRevenue: number | null
  totalAssets: number | null
  totalExpenses: number | null
}

export interface IRS990Filing {
  taxYear: number
  formType: string
  totalRevenue: number
  totalContributions: number
  programRevenue: number
  investmentIncome: number
  totalExpenses: number
  totalAssets: number
  totalLiabilities: number
  netAssets: number
  officerCompensation: number
  otherSalaries: number
  pdfUrl: string | null
}

export interface IRS990Profile {
  org: IRS990Org
  filings: IRS990Filing[]
  revenueGrowth: number | null // % change in revenue over available years
  totalRevenueAllYears: number
  avgOfficerCompensation: number | null
  latestFiling: IRS990Filing | null
}

export interface UpstreamMoneyTrail {
  israeliOrgNumber: string
  israeliOrgName: string
  donorName: string
  donorCountry: string
  totalDonatedToIsrael: number
  usProfile: IRS990Profile | null
  matchConfidence: "exact" | "likely" | "partial"
}

// ── API functions ──────────────────────────────────────

/**
 * Search ProPublica for a US nonprofit by name.
 */
async function searchProPublica(
  query: string
): Promise<IRS990Org[]> {
  const url = `${PROPUBLICA_API}/search.json?q=${encodeURIComponent(query)}`
  const res = await fetch(url)
  if (!res.ok) return []
  const data = await res.json()
  const orgs = data?.organizations ?? []

  return orgs.map((o: Record<string, unknown>) => ({
    ein: Number(o.ein ?? 0),
    name: String(o.name ?? ""),
    city: String(o.city ?? ""),
    state: String(o.state ?? ""),
    nteeCode: String(o.ntee_code ?? ""),
    totalRevenue: o.income_amount ? Number(o.income_amount) : null,
    totalAssets: o.asset_amount ? Number(o.asset_amount) : null,
    totalExpenses: null,
  }))
}

/**
 * Fetch IRS 990 filing details for a specific EIN.
 */
async function fetchFilings(ein: number): Promise<IRS990Filing[]> {
  const url = `${PROPUBLICA_API}/organizations/${ein}.json`
  const res = await fetch(url)
  if (!res.ok) return []
  const data = await res.json()
  // filings_with_data is at the top level, not inside organization
  const filings = data?.filings_with_data ?? []

  return filings.map((f: Record<string, unknown>) => ({
    taxYear: Number(f.tax_prd_yr ?? 0),
    formType: String(f.formtype ?? "990"),
    totalRevenue: Number(f.totrevenue ?? 0),
    totalContributions: Number(f.totcntrbgfts ?? 0),
    programRevenue: Number(f.totprgmrevnue ?? 0),
    investmentIncome: Number(f.invstmntinc ?? 0),
    totalExpenses: Number(f.totfuncexpns ?? 0),
    totalAssets: Number(f.totassetsend ?? 0),
    totalLiabilities: Number(f.totliabend ?? 0),
    netAssets: Number(f.totnetassetend ?? 0),
    officerCompensation: Number(f.compnsatncurrofcr ?? 0),
    otherSalaries: Number(f.othrsalwages ?? 0),
    pdfUrl: f.pdf_url ? String(f.pdf_url) : null,
  })).filter((f: IRS990Filing) => f.taxYear > 0)
}

/**
 * Build a full IRS 990 profile for a US organization.
 */
async function buildProfile(searchName: string): Promise<IRS990Profile | null> {
  // Search for the org
  const orgs = await searchProPublica(searchName)
  if (orgs.length === 0) return null

  // Use the top result
  const org = orgs[0]
  if (!org.ein) return null

  // Fetch filings
  const filings = await fetchFilings(org.ein)
  if (filings.length === 0) {
    return {
      org,
      filings: [],
      revenueGrowth: null,
      totalRevenueAllYears: 0,
      avgOfficerCompensation: null,
      latestFiling: null,
    }
  }

  // Sort by year descending
  filings.sort((a, b) => b.taxYear - a.taxYear)

  // Calculate analytics
  const totalRevenueAllYears = filings.reduce((s, f) => s + f.totalRevenue, 0)

  const compensationFilings = filings.filter((f) => f.officerCompensation > 0)
  const avgOfficerCompensation =
    compensationFilings.length > 0
      ? compensationFilings.reduce((s, f) => s + f.officerCompensation, 0) /
        compensationFilings.length
      : null

  // Revenue growth: latest vs. earliest
  let revenueGrowth: number | null = null
  if (filings.length >= 2) {
    const latest = filings[0].totalRevenue
    const earliest = filings[filings.length - 1].totalRevenue
    if (earliest > 0) {
      revenueGrowth = Math.round(((latest - earliest) / earliest) * 100)
    }
  }

  return {
    org,
    filings,
    revenueGrowth,
    totalRevenueAllYears,
    avgOfficerCompensation,
    latestFiling: filings[0],
  }
}

// ── Main export ────────────────────────────────────────

/**
 * For a set of foreign donors (by name), find their IRS 990 profiles.
 * Returns upstream money trails.
 */
export async function fetchUpstreamMoneyTrails(
  donors: { name: string; nameEn?: string; country: string; totalDonated: number; orgNumber?: string; orgName?: string }[]
): Promise<UpstreamMoneyTrail[]> {
  // Filter to US-based donors only
  const usDonors = donors.filter(
    (d) =>
      d.country === "usa" ||
      d.country === "ארצות הברית" ||
      d.country === "ארה\"ב" ||
      d.country?.toLowerCase().includes("united states")
  )

  const trails: UpstreamMoneyTrail[] = []

  // Process with limited concurrency
  const CONCURRENCY = 3
  for (let i = 0; i < usDonors.length; i += CONCURRENCY) {
    const batch = usDonors.slice(i, i + CONCURRENCY)
    const results = await Promise.all(
      batch.map(async (donor) => {
        const searchName = donor.nameEn || donor.name
        const profile = await buildProfile(searchName)

        let confidence: "exact" | "likely" | "partial" = "partial"
        if (profile) {
          const profileNameLower = profile.org.name.toLowerCase()
          const searchLower = searchName.toLowerCase()
          if (profileNameLower === searchLower) confidence = "exact"
          else if (
            profileNameLower.includes(searchLower) ||
            searchLower.includes(profileNameLower)
          )
            confidence = "likely"
        }

        return {
          israeliOrgNumber: donor.orgNumber ?? "",
          israeliOrgName: donor.orgName ?? "",
          donorName: donor.name,
          donorCountry: donor.country,
          totalDonatedToIsrael: donor.totalDonated,
          usProfile: profile,
          matchConfidence: confidence,
        }
      })
    )
    trails.push(...results)
  }

  // Sort by total US revenue (biggest funders first)
  trails.sort((a, b) => {
    const aRev = a.usProfile?.latestFiling?.totalRevenue ?? 0
    const bRev = b.usProfile?.latestFiling?.totalRevenue ?? 0
    return bRev - aRev
  })

  return trails
}

/**
 * Search ProPublica directly by name — for on-demand lookups.
 */
export async function searchUSNonprofit(query: string): Promise<IRS990Profile | null> {
  return buildProfile(query)
}
