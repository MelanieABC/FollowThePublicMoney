// lib/data/open-budget.ts
import type { OrgFinancialProfile } from "./types-extended"

const OBUDGET_API = "https://next.obudget.org/get"

const profileCache = new Map<string, OrgFinancialProfile | null>()

/**
 * Fetch an organization's financial profile from the Open Budget API.
 * Returns null if the org is not found.
 */
export async function fetchOrgFinancialProfile(
  orgNumber: string
): Promise<OrgFinancialProfile | null> {
  if (profileCache.has(orgNumber)) {
    return profileCache.get(orgNumber)!
  }

  try {
    const url = `${OBUDGET_API}/org/association/${encodeURIComponent(orgNumber)}`
    const res = await fetch(url, { next: { revalidate: 3600 } })
    if (!res.ok) {
      profileCache.set(orgNumber, null)
      return null
    }

    const data = await res.json()
    const v = data?.value
    if (!v) {
      profileCache.set(orgNumber, null)
      return null
    }

    const details = v.details ?? {}

    const profile: OrgFinancialProfile = {
      orgNumber,
      name: details.guidestar_title ?? details.title ?? v.name ?? "",
      nameEn: v.name_en ?? null,
      ceo: details.ceo ?? null,
      yearlyTurnover: details.yearly_turnover ?? null,
      fieldOfActivity: details.field_of_activity ?? null,
      fieldOfActivityDisplay: details.field_of_activity_display ?? null,
      medianTurnoverInField: details.median_turnover_in_field_of_activity ?? null,
      rankInField: details.rank_of_yearly_turnover_in_field ?? null,
      properManagement: details.proper_management === "יש אישור",
      hasArticle46: details.has_article_46 === "יש אישור",
      yearEstablished: details.year_established ?? null,
      registrationDate: details.registration_date ?? null,
      numEmployees: details.num_of_employees ?? null,
      numVolunteers: details.num_of_volunteers ?? null,
      address: details.address ?? null,
      city: details.address_city ?? null,
      objective: details.objective ?? null,
      receivedAmountSupports: v.received_amount_supports ?? null,
      receivedAmountContracts: v.received_amount_contracts ?? null,
      statusActive: details.status_active ?? false,
      lastReportYear: details.last_report_year ?? null,
    }

    profileCache.set(orgNumber, profile)
    return profile
  } catch (err) {
    console.error(`Failed to fetch Open Budget profile for ${orgNumber}:`, err)
    profileCache.set(orgNumber, null)
    return null
  }
}

export function clearOpenBudgetCache() {
  profileCache.clear()
}
