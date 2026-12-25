// lib/data/gov-supports.ts

import { esc, fetchWithTimeout, withServerCache } from "./fetch-helpers"

export interface GovSupportRecord {
  entityId: string
  entityName: string
  supportingMinistry: string
  supportTitle: string
  yearRequested: number
  yearPaid: number | null
  amountApproved: number
  amountPaid: number
}

export interface GovSupportSummary {
  orgNumber: string
  totalApproved: number
  totalPaid: number
  supportCount: number
  ministries: { name: string; amount: number; count: number }[]
  byYear: { year: number; approved: number; paid: number }[]
  records: GovSupportRecord[]
}

const ORG_NUMBER_RE = /^\d{5,12}$/
const GOV_SUPPORTS_TTL_MS = 60 * 60 * 1000 // 1 hour

export function isValidOrgNumber(orgNumber: string): boolean {
  return ORG_NUMBER_RE.test(orgNumber.trim())
}

/**
 * Fetch government support payments to a specific NGO from Open Budget.
 * Validates orgNumber, uses bounded timeout, and caches valid HTTP 200 responses
 * for 1 hour without caching transient network/upstream errors.
 */
export async function fetchGovSupports(orgNumber: string): Promise<GovSupportSummary | null> {
  const clean = orgNumber.trim()
  if (!isValidOrgNumber(clean)) return null

  try {
    return await withServerCache<GovSupportSummary | null>(
      `gov-supports:${clean}`,
      GOV_SUPPORTS_TTL_MS,
      async () => {
        const query = `SELECT entity_id, entity_name, supporting_ministry, support_title, year_requested, year_paid, amount_approved, amount_paid FROM raw_supports WHERE entity_id='${esc(clean)}' AND entity_kind='association' ORDER BY year_requested DESC LIMIT 200`
        const url = `https://next.obudget.org/api/query?query=${encodeURIComponent(query)}`
        const res = await fetchWithTimeout(url, { timeoutMs: 15_000 })
        if (!res.ok) {
          throw new Error(`Open Budget HTTP ${res.status}`)
        }

        const data = await res.json()
        const rows = data?.rows ?? data ?? []
        if (!Array.isArray(rows) || rows.length === 0) {
          return null
        }

        const records: GovSupportRecord[] = rows.map((r: Record<string, unknown>) => ({
          entityId: String(r.entity_id ?? ""),
          entityName: String(r.entity_name ?? ""),
          supportingMinistry: String(r.supporting_ministry ?? ""),
          supportTitle: String(r.support_title ?? ""),
          yearRequested: Number(r.year_requested ?? 0),
          yearPaid: r.year_paid ? Number(r.year_paid) : null,
          amountApproved: Number(r.amount_approved ?? 0),
          amountPaid: Number(r.amount_paid ?? 0),
        }))

        const ministryMap = new Map<string, { amount: number; count: number }>()
        for (const r of records) {
          const existing = ministryMap.get(r.supportingMinistry)
          if (existing) {
            existing.amount += r.amountPaid || r.amountApproved
            existing.count++
          } else {
            ministryMap.set(r.supportingMinistry, {
              amount: r.amountPaid || r.amountApproved,
              count: 1,
            })
          }
        }

        const yearMap = new Map<number, { approved: number; paid: number }>()
        for (const r of records) {
          const y = r.yearRequested
          const existing = yearMap.get(y)
          if (existing) {
            existing.approved += r.amountApproved
            existing.paid += r.amountPaid
          } else {
            yearMap.set(y, { approved: r.amountApproved, paid: r.amountPaid })
          }
        }

        return {
          orgNumber: clean,
          totalApproved: records.reduce((s, r) => s + r.amountApproved, 0),
          totalPaid: records.reduce((s, r) => s + r.amountPaid, 0),
          supportCount: records.length,
          ministries: Array.from(ministryMap.entries())
            .map(([name, { amount, count }]) => ({ name, amount, count }))
            .sort((a, b) => b.amount - a.amount),
          byYear: Array.from(yearMap.entries())
            .map(([year, { approved, paid }]) => ({ year, approved, paid }))
            .sort((a, b) => b.year - a.year),
          records,
        }
      }
    )
  } catch (err) {
    console.error(`Failed to fetch gov supports for ${clean}:`, err)
    return null
  }
}
