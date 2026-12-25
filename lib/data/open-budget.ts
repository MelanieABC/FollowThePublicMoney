// lib/data/open-budget.ts
import type { OrgFinancialProfile } from "./types-extended"
import { fetchWithTimeout, withServerCache } from "./fetch-helpers"

const OBUDGET_API = "https://next.obudget.org/get"
const OPEN_BUDGET_TTL_MS = 60 * 60 * 1000 // 1 hour

/**
 * Fetch an organization's financial profile from the Open Budget API.
 * Uses bounded timeout and 1-hour TTL caching for valid responses without
 * caching transient network/HTTP errors.
 */
export async function fetchOrgFinancialProfile(
  orgNumber: string
): Promise<OrgFinancialProfile | null> {
  const clean = orgNumber.trim()
  if (!/^\d{5,12}$/.test(clean)) return null

  try {
    return await withServerCache<OrgFinancialProfile | null>(
      `obudget-profile:${clean}`,
      OPEN_BUDGET_TTL_MS,
      async () => {
        const url = `${OBUDGET_API}/org/association/${encodeURIComponent(clean)}`
        const res = await fetchWithTimeout(url, { next: { revalidate: 3600 }, timeoutMs: 15_000 })
        if (res.status === 404) return null
        if (!res.ok) {
          throw new Error(`Open Budget profile HTTP ${res.status}`)
        }

        const data = await res.json()
        const v = data?.value
        if (!v) return null

        const details = v.details ?? {}

        return {
          orgNumber: clean,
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
      }
    )
  } catch (err) {
    console.error(`Failed to fetch Open Budget profile for ${clean}:`, err)
    return null
  }
}
