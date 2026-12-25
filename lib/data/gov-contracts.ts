// lib/data/gov-contracts.ts
// Government contracts, procurement tenders, and government decisions
// from Open Budget (next.obudget.org).
// Sources: contract_spending, procurement_tenders, government_decisions tables.

const OBUDGET_SQL = "https://next.obudget.org/api/query"

// ── Types ──────────────────────────────────────────────

export interface ContractRecord {
  orderId: string
  orderDate: string | null
  purpose: string
  publisherName: string
  supplierName: string
  supplierCode: string
  entityId: string | null
  entityName: string | null
  entityKind: string | null // "company" | "association" | null
  budgetCode: string
  budgetTitle: string
  volume: number
  executed: number
  currency: string
  purchaseMethod: string
  exemptionReason: string
  contractIsActive: boolean
  minYear: number | null
  maxYear: number | null
  pageUrl: string | null
  /** true if entity_id matches a known NGO receiving foreign donations */
  hasForeignDonations?: boolean
}

export interface TenderRecord {
  publicationId: number
  tenderType: string
  description: string
  publisher: string
  supplier: string | null
  volume: number
  decision: string
  reason: string
  regulation: string
  subjects: string | null
  startDate: string | null
  endDate: string | null
  lastUpdateDate: string | null
  pageUrl: string
  sourceCurrency: string
}

export interface GovDecisionRecord {
  id: string
  title: string
  office: string
  policyType: string
  procedureNumber: number
  publishDate: string | null
  docPublishedDate: string | null
  urlId: string
}

export interface GovContractsSummary {
  contracts: {
    totalVolume: number
    totalExecuted: number
    count: number
    entityCount: number
    byPublisher: { name: string; volume: number; executed: number; count: number }[]
    byYear: { year: number; volume: number; executed: number; count: number }[]
    topEntities: { name: string; entityId: string; volume: number; executed: number; count: number; entityKind: string | null }[]
    ngoContracts: ContractRecord[]
    records: ContractRecord[]
  }
  tenders: {
    count: number
    totalVolume: number
    byType: { type: string; count: number; volume: number }[]
    byPublisher: { name: string; count: number; volume: number }[]
    records: TenderRecord[]
  }
  decisions: {
    count: number
    byOffice: { name: string; count: number }[]
    byPolicyType: { type: string; count: number }[]
    records: GovDecisionRecord[]
  }
  sources: {
    contracts: string
    tenders: string
    decisions: string
  }
}

// ── Helpers ─────────────────────────────────────────────

async function queryObudget<T>(sql: string): Promise<T[]> {
  const url = `${OBUDGET_SQL}?query=${encodeURIComponent(sql)}`
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 10000)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return []
    const data = await res.json()
    return data?.rows ?? []
  } catch (err) {
    console.warn("[FTM] gov-contracts query error:", err instanceof Error ? err.message : String(err))
    return []
  } finally {
    clearTimeout(timeoutId)
  }
}

function str(v: unknown): string {
  if (v == null) return ""
  if (Array.isArray(v)) return v.join(", ")
  return String(v)
}

function num(v: unknown): number {
  return Number(v) || 0
}

// ── Contract Spending ──────────────────────────────────

let cachedSummary: GovContractsSummary | null = null

async function fetchContracts(): Promise<ContractRecord[]> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT order_id, order_date, purpose, publisher_name, supplier_name,
            supplier_code, entity_id, entity_name, entity_kind,
            budget_code, budget_title, volume, executed, currency,
            purchase_method, exemption_reason, contract_is_active,
            min_year, max_year
     FROM contract_spending
     WHERE volume > 0
     ORDER BY volume DESC NULLS LAST
     LIMIT 2000`
  )

  return rows.map((r) => ({
    orderId: str(r.order_id),
    orderDate: r.order_date ? str(r.order_date) : null,
    purpose: str(r.purpose),
    publisherName: str(r.publisher_name),
    supplierName: str(r.supplier_name),
    supplierCode: str(r.supplier_code),
    entityId: r.entity_id ? str(r.entity_id) : null,
    entityName: r.entity_name ? str(r.entity_name) : null,
    entityKind: r.entity_kind ? str(r.entity_kind) : null,
    budgetCode: str(r.budget_code),
    budgetTitle: str(r.budget_title),
    volume: num(r.volume),
    executed: num(r.executed),
    currency: str(r.currency) || "ILS",
    purchaseMethod: str(r.purchase_method),
    exemptionReason: str(r.exemption_reason),
    contractIsActive: Boolean(r.contract_is_active),
    minYear: r.min_year ? num(r.min_year) : null,
    maxYear: r.max_year ? num(r.max_year) : null,
    pageUrl: null,
  }))
}

// ── Procurement Tenders (from mr.gov.il via obudget) ───

async function fetchTenders(): Promise<TenderRecord[]> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT publication_id, tender_type, description, publisher,
            supplier, volume, decision, reason, regulation,
            subjects, start_date, end_date, last_update_date,
            page_url, source_currency
     FROM procurement_tenders
     WHERE volume > 0
     ORDER BY volume DESC NULLS LAST
     LIMIT 1000`
  )

  return rows.map((r) => ({
    publicationId: num(r.publication_id),
    tenderType: str(r.tender_type),
    description: str(r.description),
    publisher: str(r.publisher),
    supplier: r.supplier ? str(r.supplier) : null,
    volume: num(r.volume),
    decision: str(r.decision),
    reason: str(r.reason),
    regulation: str(r.regulation),
    subjects: r.subjects ? str(r.subjects) : null,
    startDate: r.start_date ? str(r.start_date) : null,
    endDate: r.end_date ? str(r.end_date) : null,
    lastUpdateDate: r.last_update_date ? str(r.last_update_date) : null,
    pageUrl: str(r.page_url),
    sourceCurrency: str(r.source_currency) || "ILS",
  }))
}

// ── Government Decisions ───────────────────────────────

async function fetchDecisions(): Promise<GovDecisionRecord[]> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT id, title, office, policy_type, procedure_number,
            publish_date, doc_published_date, url_id
     FROM government_decisions
     ORDER BY doc_published_date DESC NULLS LAST
     LIMIT 500`
  )

  return rows.map((r) => ({
    id: str(r.id),
    title: str(r.title),
    office: str(r.office),
    policyType: str(r.policy_type),
    procedureNumber: num(r.procedure_number),
    publishDate: r.publish_date ? str(r.publish_date) : null,
    docPublishedDate: r.doc_published_date ? str(r.doc_published_date) : null,
    urlId: str(r.url_id),
  }))
}

// ── Build Summary ──────────────────────────────────────

export async function buildGovContractsSummary(): Promise<GovContractsSummary> {
  if (cachedSummary) return cachedSummary

  const [contracts, tenders, decisions] = await Promise.all([
    fetchContracts(),
    fetchTenders(),
    fetchDecisions(),
  ])

  // ── Contract aggregations ──

  const publisherMap = new Map<string, { volume: number; executed: number; count: number }>()
  const yearMap = new Map<number, { volume: number; executed: number; count: number }>()
  const entityMap = new Map<string, { name: string; entityId: string; volume: number; executed: number; count: number; entityKind: string | null }>()
  const entityIds = new Set<string>()

  for (const c of contracts) {
    // By publisher
    const pub = c.publisherName || "לא ידוע"
    const pe = publisherMap.get(pub) ?? { volume: 0, executed: 0, count: 0 }
    pe.volume += c.volume; pe.executed += c.executed; pe.count++
    publisherMap.set(pub, pe)

    // By year
    const yr = c.maxYear ?? c.minYear
    if (yr) {
      const ye = yearMap.get(yr) ?? { volume: 0, executed: 0, count: 0 }
      ye.volume += c.volume; ye.executed += c.executed; ye.count++
      yearMap.set(yr, ye)
    }

    // By entity
    if (c.entityId) {
      entityIds.add(c.entityId)
      const eid = c.entityId
      const ee = entityMap.get(eid) ?? { name: c.entityName ?? eid, entityId: eid, volume: 0, executed: 0, count: 0, entityKind: c.entityKind }
      ee.volume += c.volume; ee.executed += c.executed; ee.count++
      entityMap.set(eid, ee)
    }
  }

  // Identify NGO contracts (entity_kind = "association")
  const ngoContracts = contracts.filter((c) => c.entityKind === "association")

  const byPublisher = Array.from(publisherMap.entries())
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.volume - a.volume)

  const byYear = Array.from(yearMap.entries())
    .map(([year, v]) => ({ year, ...v }))
    .sort((a, b) => b.year - a.year)

  const topEntities = Array.from(entityMap.values())
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 50)

  // ── Tender aggregations ──

  const tenderTypeMap = new Map<string, { count: number; volume: number }>()
  const tenderPubMap = new Map<string, { count: number; volume: number }>()

  for (const t of tenders) {
    const tt = tenderTypeMap.get(t.tenderType) ?? { count: 0, volume: 0 }
    tt.count++; tt.volume += t.volume
    tenderTypeMap.set(t.tenderType, tt)

    const tp = tenderPubMap.get(t.publisher) ?? { count: 0, volume: 0 }
    tp.count++; tp.volume += t.volume
    tenderPubMap.set(t.publisher, tp)
  }

  // ── Decision aggregations ──

  const decOfficeMap = new Map<string, number>()
  const decTypeMap = new Map<string, number>()

  for (const d of decisions) {
    decOfficeMap.set(d.office, (decOfficeMap.get(d.office) ?? 0) + 1)
    decTypeMap.set(d.policyType, (decTypeMap.get(d.policyType) ?? 0) + 1)
  }

  const summary: GovContractsSummary = {
    contracts: {
      totalVolume: contracts.reduce((s, c) => s + c.volume, 0),
      totalExecuted: contracts.reduce((s, c) => s + c.executed, 0),
      count: contracts.length,
      entityCount: entityIds.size,
      byPublisher,
      byYear,
      topEntities,
      ngoContracts,
      records: contracts,
    },
    tenders: {
      count: tenders.length,
      totalVolume: tenders.reduce((s, t) => s + t.volume, 0),
      byType: Array.from(tenderTypeMap.entries())
        .map(([type, v]) => ({ type, ...v }))
        .sort((a, b) => b.volume - a.volume),
      byPublisher: Array.from(tenderPubMap.entries())
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.volume - a.volume),
      records: tenders,
    },
    decisions: {
      count: decisions.length,
      byOffice: Array.from(decOfficeMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      byPolicyType: Array.from(decTypeMap.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count),
      records: decisions,
    },
    sources: {
      contracts: "next.obudget.org — contract_spending (Accountant General)",
      tenders: "next.obudget.org — procurement_tenders (mr.gov.il)",
      decisions: "next.obudget.org — government_decisions",
    },
  }

  cachedSummary = summary
  return summary
}

/**
 * Search contracts by entity name or purpose (for super-search integration)
 */
export async function searchContracts(q: string): Promise<ContractRecord[]> {
  const esc = q.replace(/'/g, "''")
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT order_id, order_date, purpose, publisher_name, supplier_name,
            supplier_code, entity_id, entity_name, entity_kind,
            budget_code, budget_title, volume, executed, currency,
            purchase_method, exemption_reason, contract_is_active,
            min_year, max_year
     FROM contract_spending
     WHERE entity_name LIKE '%${esc}%' OR purpose LIKE '%${esc}%' OR supplier_name LIKE '%${esc}%'
     ORDER BY volume DESC NULLS LAST LIMIT 30`
  )

  return rows.map((r) => ({
    orderId: str(r.order_id),
    orderDate: r.order_date ? str(r.order_date) : null,
    purpose: str(r.purpose),
    publisherName: str(r.publisher_name),
    supplierName: str(r.supplier_name),
    supplierCode: str(r.supplier_code),
    entityId: r.entity_id ? str(r.entity_id) : null,
    entityName: r.entity_name ? str(r.entity_name) : null,
    entityKind: r.entity_kind ? str(r.entity_kind) : null,
    budgetCode: str(r.budget_code),
    budgetTitle: str(r.budget_title),
    volume: num(r.volume),
    executed: num(r.executed),
    currency: str(r.currency) || "ILS",
    purchaseMethod: str(r.purchase_method),
    exemptionReason: str(r.exemption_reason),
    contractIsActive: Boolean(r.contract_is_active),
    minYear: r.min_year ? num(r.min_year) : null,
    maxYear: r.max_year ? num(r.max_year) : null,
    pageUrl: null,
  }))
}

export function clearGovContractsCache() {
  cachedSummary = null
}
