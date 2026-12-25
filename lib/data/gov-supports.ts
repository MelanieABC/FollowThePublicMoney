// lib/data/gov-supports.ts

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

const cache = new Map<string, GovSupportSummary | null>()

/**
 * Fetch government support payments to a specific NGO from Open Budget.
 */
export async function fetchGovSupports(orgNumber: string): Promise<GovSupportSummary | null> {
  if (cache.has(orgNumber)) return cache.get(orgNumber)!

  try {
    const query = `SELECT entity_id, entity_name, supporting_ministry, support_title, year_requested, year_paid, amount_approved, amount_paid FROM raw_supports WHERE entity_id='${orgNumber}' AND entity_kind='association' ORDER BY year_requested DESC LIMIT 200`
    const url = `https://next.obudget.org/api/query?query=${encodeURIComponent(query)}`
    const res = await fetch(url)
    if (!res.ok) { cache.set(orgNumber, null); return null }

    const data = await res.json()
    const rows = data?.rows ?? data ?? []
    if (!Array.isArray(rows) || rows.length === 0) { cache.set(orgNumber, null); return null }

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

    // Aggregate by ministry
    const ministryMap = new Map<string, { amount: number; count: number }>()
    for (const r of records) {
      const existing = ministryMap.get(r.supportingMinistry)
      if (existing) { existing.amount += r.amountPaid || r.amountApproved; existing.count++ }
      else ministryMap.set(r.supportingMinistry, { amount: r.amountPaid || r.amountApproved, count: 1 })
    }

    // Aggregate by year
    const yearMap = new Map<number, { approved: number; paid: number }>()
    for (const r of records) {
      const y = r.yearRequested
      const existing = yearMap.get(y)
      if (existing) { existing.approved += r.amountApproved; existing.paid += r.amountPaid }
      else yearMap.set(y, { approved: r.amountApproved, paid: r.amountPaid })
    }

    const summary: GovSupportSummary = {
      orgNumber,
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

    cache.set(orgNumber, summary)
    return summary
  } catch (err) {
    console.error(`Failed to fetch gov supports for ${orgNumber}:`, err)
    cache.set(orgNumber, null)
    return null
  }
}
