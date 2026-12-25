import type { OrganizationAPIRecord } from "./types"

const ORGS_RESOURCE_ID = "be5b7935-3922-45d4-9638-08871b17ec95"
const DATA_GOV_API = "https://data.gov.il/api/3/action/datastore_search"
const PAGE_SIZE = 10000

// Cache for organization details
const organizationCache = new Map<string, OrganizationDetails>()
let allOrganizationsCache: OrganizationDetails[] | null = null

export interface OrganizationDetails {
  id: string
  number: string
  name: string
  englishName?: string | null
  foundingYear: number | null
  goals: string | null
  classification: string | null
  classificationSection: string | null
  city: string | null
  street: string | null
  houseNum?: string | null
  postalCode?: string | null
  fullAddress?: string | null
  status: string | null
  registrationDate: string | null
}

/**
 * Fetch organization details by registration number
 */
export async function fetchOrganizationByNumber(
  orgNumber: string
): Promise<OrganizationDetails | null> {
  // Check cache first
  if (organizationCache.has(orgNumber)) {
    return organizationCache.get(orgNumber)!
  }

  try {
    const url = `${DATA_GOV_API}?resource_id=${ORGS_RESOURCE_ID}&q=${encodeURIComponent(JSON.stringify({"מספר עמותה": orgNumber}))}&limit=1`
    const res = await fetch(url)
    if (!res.ok) {
      throw new Error(`data.gov.il API error: ${res.status}`)
    }

    const data = await res.json()
    const records = data?.result?.records
    if (!Array.isArray(records) || records.length === 0) return null

    const details = normalizeOrganization(records[0])
    organizationCache.set(orgNumber, details)
    return details
  } catch (err) {
    console.error(`Failed to fetch organization ${orgNumber}:`, err)
    return null
  }
}

/**
 * Search organizations by name
 */
export async function searchOrganizations(
  query: string,
  limit: number = 20
): Promise<OrganizationDetails[]> {
  // If we have all orgs cached, search locally
  if (allOrganizationsCache) {
    const normalizedQuery = query.toLowerCase().trim()
    return allOrganizationsCache
      .filter((org) => org.name.toLowerCase().includes(normalizedQuery))
      .slice(0, limit)
  }

  // Otherwise fetch and search
  try {
    const all = await fetchAllOrganizations()
    const normalizedQuery = query.toLowerCase().trim()
    return all
      .filter((org) => org.name.toLowerCase().includes(normalizedQuery))
      .slice(0, limit)
  } catch {
    return []
  }
}

/**
 * Fetch all organizations (cached)
 */
export async function fetchAllOrganizations(): Promise<OrganizationDetails[]> {
  if (allOrganizationsCache) return allOrganizationsCache

  try {
    // Fetch total count
    const countRes = await fetch(`${DATA_GOV_API}?resource_id=${ORGS_RESOURCE_ID}&limit=1`)
    if (!countRes.ok) {
      throw new Error(`data.gov.il API error: ${countRes.status}`)
    }
    const countData = await countRes.json()
    const total: number = countData.result.total

    // Fetch all pages
    const allRecords: Record<string, unknown>[] = []
    let offset = 0
    while (offset < total) {
      const res = await fetch(
        `${DATA_GOV_API}?resource_id=${ORGS_RESOURCE_ID}&limit=${PAGE_SIZE}&offset=${offset}`
      )
      if (!res.ok) {
        throw new Error(`data.gov.il API error at offset ${offset}: ${res.status}`)
      }
      const json = await res.json()
      const records = json?.result?.records
      if (!Array.isArray(records)) {
        throw new Error(`Unexpected API response structure at offset ${offset}`)
      }
      allRecords.push(...records)
      offset += PAGE_SIZE
    }

    const organizations = allRecords.map(normalizeOrganization)
    allOrganizationsCache = organizations

    // Also populate the individual cache
    for (const org of organizations) {
      organizationCache.set(org.number, org)
    }

    return organizations
  } catch (err) {
    console.error("Failed to fetch organizations:", err)
    return []
  }
}

/**
 * Normalize raw API record to OrganizationDetails
 */
function normalizeOrganization(
  record: Record<string, unknown>
): OrganizationDetails {
  const number = String(record["מספר עמותה"] ?? "")
  const city = record["מען רשום - ישוב"] ? String(record["מען רשום - ישוב"]).trim() : null
  const street = record["מען רשום - רחוב"] ? String(record["מען רשום - רחוב"]).trim() : null
  const houseNum = record["מען רשום - בית"] ? String(record["מען רשום - בית"]).trim() : null
  const postalCode = record["מען רשום - מיקוד"] ? String(record["מען רשום - מיקוד"]).trim() : null

  let fullAddress: string | null = null
  if (street && houseNum && city) {
    fullAddress = `${street} ${houseNum}, ${city}`
  } else if (street && city) {
    fullAddress = `${street}, ${city}`
  } else if (city) {
    fullAddress = city
  }

  return {
    id: `org-${number}`,
    number,
    name: String(record["שם עמותה"] ?? "").trim(),
    englishName: record["שם עמותה באנגלית"] ? String(record["שם עמותה באנגלית"]).trim() : null,
    foundingYear: Number(record["שנת הקמה"]) || null,
    goals: record["מטרות העמותה"] ? String(record["מטרות העמותה"]).trim() : null,
    classification: record["סיווג"] ? String(record["סיווג"]).trim() : null,
    classificationSection: record["סעיף הסיווג"]
      ? String(record["סעיף הסיווג"]).trim()
      : null,
    city,
    street,
    houseNum,
    postalCode,
    fullAddress,
    status: record["סטטוס עמותה"]
      ? String(record["סטטוס עמותה"]).trim()
      : null,
    registrationDate: record["תאריך רישום"]
      ? String(record["תאריך רישום"]).trim()
      : null,
  }
}

/**
 * Clear caches
 */
export function clearOrganizationCache() {
  organizationCache.clear()
  allOrganizationsCache = null
}
