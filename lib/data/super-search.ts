// lib/data/super-search.ts
// Cross-database search: query a name across ALL data sources simultaneously.
// Every result includes its verified source.

import { DATA_GOV_API, DONATIONS_RESOURCE_ID, escLike, queryObudgetSafe } from "./fetch-helpers"

const DATAGOV_RESOURCE = DONATIONS_RESOURCE_ID
const DATAGOV_BASE = DATA_GOV_API
const PROPUBLICA_API = "https://projects.propublica.org/nonprofits/api/v2"

// ── Types ──────────────────────────────────────────────

export interface SearchHit {
  category: string
  categoryHe: string
  source: string
  sourceUrl: string
  items: Record<string, unknown>[]
}

export interface SuperSearchResult {
  query: string
  hits: SearchHit[]
  totalItems: number
}

// ── Helpers ─────────────────────────────────────────────

async function queryObudget<T>(sql: string): Promise<T[]> {
  return queryObudgetSafe<T>(sql, "super-search", 8000)
}

function esc(s: string): string {
  return escLike(s, 80)
}

// ── Search functions (one per source) ──────────────────

async function searchGuidestarCeo(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT id, association_title, association_ceo, association_yearly_turnover,
            association_has_article_46, association_field_of_activity
     FROM guidestar
     WHERE association_ceo LIKE '%${esc(q)}%'
     ORDER BY association_yearly_turnover DESC NULLS LAST LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "NGO CEO",
    categoryHe: "מנכ\"ל עמותה",
    source: "next.obudget.org — guidestar",
    sourceUrl: "https://next.obudget.org",
    items: rows.map((r) => ({
      orgId: r.id,
      orgName: r.association_title,
      ceo: r.association_ceo,
      turnover: r.association_yearly_turnover,
      article46: r.association_has_article_46 === "יש אישור",
      field: r.association_field_of_activity,
    })),
  }
}

async function searchGuidestarOrg(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT id, association_title, association_ceo, association_yearly_turnover,
            association_has_article_46, association_field_of_activity
     FROM guidestar
     WHERE association_title LIKE '%${esc(q)}%'
     ORDER BY association_yearly_turnover DESC NULLS LAST LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "Organization (guidestar)",
    categoryHe: "עמותה (guidestar)",
    source: "next.obudget.org — guidestar",
    sourceUrl: "https://next.obudget.org",
    items: rows.map((r) => ({
      orgId: r.id,
      orgName: r.association_title,
      ceo: r.association_ceo,
      turnover: r.association_yearly_turnover,
      article46: r.association_has_article_46 === "יש אישור",
      field: r.association_field_of_activity,
    })),
  }
}

async function searchForeignDonations(q: string): Promise<SearchHit | null> {
  try {
    const url = `${DATAGOV_BASE}?resource_id=${DATAGOV_RESOURCE}&q=${encodeURIComponent(q)}&limit=30`
    const res = await fetch(url)
    if (!res.ok) return null
    const data = await res.json()
    const records = data?.result?.records ?? []
    if (records.length === 0) return null

    return {
      category: "Foreign Donations",
      categoryHe: "תרומות מישויות זרות",
      source: "data.gov.il — resource 35cb40b5",
      sourceUrl: "https://data.gov.il/dataset/donations",
      items: records.map((r: Record<string, unknown>) => ({
        orgNumber: r["מספר עמותה"],
        orgName: r["שם עמותה"],
        donor: r["ישות מדינית זרה תורמת"],
        amount: r["סכום התרומה בש~ח"],
        year: r["שנת תרומה"],
        quarter: r["רבעון תרומה"],
        currency: r["מטבע"],
        purpose: r["מטרת תרומה"],
      })),
    }
  } catch {
    return null
  }
}

async function searchPublicCompanyOfficers(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT name, company_fingerprint, position, start_date, source
     FROM public_company_officers
     WHERE name LIKE '%${esc(q)}%'
     ORDER BY name LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "Public Company Officer",
    categoryHe: "נושא משרה בחברה ציבורית",
    source: "next.obudget.org — public_company_officers (maya.tase.co.il)",
    sourceUrl: "https://maya.tase.co.il",
    items: rows.map((r) => ({
      name: r.name,
      company: r.company_fingerprint,
      position: r.position,
      startDate: r.start_date,
      originalSource: r.source,
    })),
  }
}

async function searchGovCompanies(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT name, company_number, ministry_responsible, activity_field,
            classification, num_of_state_directors
     FROM government_companies
     WHERE name LIKE '%${esc(q)}%' OR ministry_responsible LIKE '%${esc(q)}%'
     ORDER BY name LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "Government Company",
    categoryHe: "חברה ממשלתית",
    source: "next.obudget.org — government_companies",
    sourceUrl: "https://next.obudget.org",
    items: rows.map((r) => ({
      name: r.name,
      companyNumber: r.company_number,
      ministry: r.ministry_responsible,
      field: r.activity_field,
      stateDirectors: r.num_of_state_directors,
    })),
  }
}

async function searchGovSupports(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT entity_id, entity_name, supporting_ministry, support_title,
            SUM(amount_paid) as total_paid, COUNT(*) as cnt
     FROM raw_supports
     WHERE entity_name LIKE '%${esc(q)}%'
     GROUP BY entity_id, entity_name, supporting_ministry, support_title
     ORDER BY total_paid DESC NULLS LAST LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "Government Support",
    categoryHe: "תמיכות ממשלתיות",
    source: "next.obudget.org — raw_supports",
    sourceUrl: "https://next.obudget.org",
    items: rows.map((r) => ({
      entityId: r.entity_id,
      entityName: r.entity_name,
      ministry: r.supporting_ministry,
      supportTitle: r.support_title,
      totalPaid: r.total_paid,
      count: r.cnt,
    })),
  }
}

async function searchGovContracts(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT entity_name, entity_id, purpose, volume, executed,
            publisher_name, order_date
     FROM contract_spending
     WHERE entity_name LIKE '%${esc(q)}%' OR purpose LIKE '%${esc(q)}%'
     ORDER BY volume DESC NULLS LAST LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "Government Contracts",
    categoryHe: "התקשרויות ורכש ממשלתי",
    source: "next.obudget.org — contract_spending",
    sourceUrl: "https://next.obudget.org",
    items: rows.map((r) => ({
      entityName: r.entity_name,
      entityId: r.entity_id,
      purpose: r.purpose,
      volume: r.volume,
      executed: r.executed,
      publisher: r.publisher_name,
      date: r.order_date,
    })),
  }
}

async function searchProcurementTenders(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT publication_id, tender_type, description, publisher,
            supplier, volume, decision, page_url
     FROM procurement_tenders
     WHERE description LIKE '%${esc(q)}%' OR publisher LIKE '%${esc(q)}%' OR supplier LIKE '%${esc(q)}%'
     ORDER BY volume DESC NULLS LAST LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "Procurement Tenders",
    categoryHe: "מכרזים ופטורים (מנו\"ף)",
    source: "next.obudget.org — procurement_tenders (mr.gov.il)",
    sourceUrl: "https://www.mr.gov.il",
    items: rows.map((r) => ({
      publicationId: r.publication_id,
      tenderType: r.tender_type,
      description: r.description,
      publisher: r.publisher,
      supplier: r.supplier,
      volume: r.volume,
      decision: r.decision,
      pageUrl: r.page_url,
    })),
  }
}

async function searchGovDecisions(q: string): Promise<SearchHit | null> {
  const rows = await queryObudget<Record<string, unknown>>(
    `SELECT id, title, office, policy_type, procedure_number,
            doc_published_date, url_id
     FROM government_decisions
     WHERE title LIKE '%${esc(q)}%' OR office LIKE '%${esc(q)}%'
     ORDER BY doc_published_date DESC NULLS LAST LIMIT 20`
  )
  if (rows.length === 0) return null
  return {
    category: "Government Decisions",
    categoryHe: "החלטות ממשלה",
    source: "next.obudget.org — government_decisions",
    sourceUrl: "https://next.obudget.org",
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      office: r.office,
      policyType: r.policy_type,
      procedureNumber: r.procedure_number,
      date: r.doc_published_date,
      urlId: r.url_id,
    })),
  }
}

async function searchProPublica(q: string): Promise<SearchHit | null> {
  try {
    const url = `${PROPUBLICA_API}/search.json?q=${encodeURIComponent(q)}`
    const res = await fetch(url)
    if (!res.ok) return null
    const data = await res.json()
    const orgs = data?.organizations ?? []
    if (orgs.length === 0) return null

    return {
      category: "US Nonprofit (IRS 990)",
      categoryHe: "ארגון אמריקאי (IRS 990)",
      source: "ProPublica Nonprofit Explorer",
      sourceUrl: "https://projects.propublica.org/nonprofits",
      items: orgs.slice(0, 10).map((o: Record<string, unknown>) => ({
        ein: o.ein,
        name: o.name,
        city: o.city,
        state: o.state,
        nteeCode: o.ntee_code,
        income: o.income_amount,
        assets: o.asset_amount,
      })),
    }
  } catch {
    return null
  }
}

// ── Main export ────────────────────────────────────────

export async function superSearch(query: string): Promise<SuperSearchResult> {
  const q = query.trim()
  if (!q) return { query: q, hits: [], totalItems: 0 }

  // Run ALL searches in parallel
  const results = await Promise.all([
    searchGuidestarCeo(q),
    searchGuidestarOrg(q),
    searchForeignDonations(q),
    searchPublicCompanyOfficers(q),
    searchGovCompanies(q),
    searchGovSupports(q),
    searchGovContracts(q),
    searchProcurementTenders(q),
    searchGovDecisions(q),
    searchProPublica(q),
  ])

  const hits = results.filter((r): r is SearchHit => r !== null)
  const totalItems = hits.reduce((s, h) => s + h.items.length, 0)

  return { query: q, hits, totalItems }
}
