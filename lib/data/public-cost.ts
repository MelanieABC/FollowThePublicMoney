// lib/data/public-cost.ts
// Analysis: how much does the public ACTUALLY pay?
// Holocaust survivors vs. NGO budgets, judge pensions, public servant costs.
// All data from verified sources.

const OBUDGET_SQL = "https://next.obudget.org/api/query"

// ── Types ──────────────────────────────────────────────

export interface HolocaustOrgData {
  orgId: string
  orgName: string
  ceo: string | null
  turnover: number
  hasArticle46: boolean
  source: string
}

export interface GovCompanyDirector {
  directorName: string
  companyName: string
  role: string
  ministry: string
  /** Also appears as public company officer */
  alsoInPublicCompany: string | null
  /** Also appears as NGO CEO in guidestar */
  alsoNgoCeo: string | null
  source: string
}

export interface PublicCostSummary {
  // Holocaust survivors
  holocaust: {
    survivorCount: number
    survivorCountSource: string
    totalNgoTurnover: number
    topOrgs: HolocaustOrgData[]
    ngoCount: number
    perSurvivorIfAllMoney: number
    bituachLeumiAnnualGrant: number
    bituachLeumiSource: string
    povertyRate: string
    povertySource: string
    source: string
  }
  // Judge pensions
  judges: {
    monthlyStateSalaryTotal: number
    avgMonthlyPension: number
    maxMonthlyPension: number
    avgTotalPensionValue: number
    seniorTotalPensionValue: number
    bridgePensionMonthly: string
    bridgePensionTotal: string
    sources: string[]
  }
  // Article 46 summary (from forensic)
  article46: {
    orgCount: number
    totalTurnover: number
    estimatedTaxCost: number
    source: string
  }
  // Government company director connections
  judgeConnections: {
    totalDirectors: number
    totalCompanies: number
    directorAlsoInPublicCompany: GovCompanyDirector[]
    directorAlsoNgoCeo: GovCompanyDirector[]
    sources: string[]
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
    console.warn("[FTM] public-cost query error:", err instanceof Error ? err.message : String(err))
    return []
  } finally {
    clearTimeout(timeoutId)
  }
}

// ── Main export ────────────────────────────────────────

export async function buildPublicCostAnalysis(): Promise<PublicCostSummary> {
  // Holocaust-related NGOs from guidestar
  const holocaustOrgs = await queryObudget<{
    id: string
    association_title: string
    association_ceo: string | null
    association_yearly_turnover: number
    association_has_article_46: string
  }>(
    `SELECT id, association_title, association_ceo, association_yearly_turnover,
            association_has_article_46
     FROM guidestar
     WHERE (association_title LIKE '%שואה%'
            OR association_title LIKE '%הולוקוסט%'
            OR association_title LIKE '%ניצול%שואה%'
            OR association_title LIKE '%שורד%'
            OR association_title LIKE '%נפגעי השואה%'
            OR association_title LIKE '%לוחמי הגיטאות%')
       AND association_yearly_turnover > 0
     ORDER BY association_yearly_turnover DESC NULLS LAST
     LIMIT 40`
  )

  const totalNgoTurnover = holocaustOrgs.reduce(
    (s, o) => s + Number(o.association_yearly_turnover ?? 0), 0
  )

  const topOrgs: HolocaustOrgData[] = holocaustOrgs.map((o) => ({
    orgId: String(o.id),
    orgName: o.association_title ?? "",
    ceo: o.association_ceo ?? null,
    turnover: Number(o.association_yearly_turnover ?? 0),
    hasArticle46: o.association_has_article_46 === "יש אישור",
    source: "next.obudget.org — guidestar",
  }))

  // Article 46 stats
  const art46Rows = await queryObudget<{
    cnt: number; turnover: number
  }>(
    `SELECT COUNT(*) as cnt,
            SUM(association_yearly_turnover) as turnover
     FROM guidestar
     WHERE association_has_article_46 = 'יש אישור'
       AND association_yearly_turnover > 0`
  )
  const art46 = art46Rows[0] ?? { cnt: 0, turnover: 0 }

  // Constants from verified sources
  const SURVIVOR_COUNT = 123715 // CBS + הרשות לזכויות ניצולי שואה, Jan 2025
  const BITUACH_LEUMI_ANNUAL = 7688 // כל-זכות, 2024
  const JUDGE_MONTHLY_STATE_TOTAL = 47_000_000 // TheMarker
  const JUDGE_AVG_PENSION = 45_000 // bizportal
  const JUDGE_MAX_PENSION = 100_000 // bizportal
  const JUDGE_AVG_TOTAL_VALUE = 13_700_000 // bizportal
  const JUDGE_SENIOR_TOTAL = 20_000_000 // bizportal

  // ── Judge Connections: Government company directors cross-referenced ──

  // Get all government company directors
  const govCompanies = await queryObudget<{
    name: string
    ministry_responsible: string
    directors_of_state: { full_name: string; role?: string }[]
    directors_in_company: { full_name: string; role?: string }[]
    directors_not_by_state: { full_name: string; role?: string }[]
  }>(
    `SELECT name, ministry_responsible, directors_of_state,
            directors_in_company, directors_not_by_state
     FROM government_companies
     LIMIT 200`
  )

  // Flatten all directors from government companies
  const allGovDirectors: { name: string; companyName: string; role: string; ministry: string }[] = []
  const directorNameSet = new Set<string>()

  for (const co of govCompanies) {
    const allDirs = [
      ...(co.directors_of_state ?? []),
      ...(co.directors_in_company ?? []),
      ...(co.directors_not_by_state ?? []),
    ]
    for (const d of allDirs) {
      if (d.full_name) {
        allGovDirectors.push({
          name: d.full_name,
          companyName: co.name,
          role: d.role ?? "דירקטור",
          ministry: co.ministry_responsible ?? "",
        })
        directorNameSet.add(d.full_name)
      }
    }
  }

  // Cross-reference: which directors also appear as public company officers?
  const publicOfficers = await queryObudget<{ name: string; company_fingerprint: string; position: string }>(
    `SELECT name, company_fingerprint, position
     FROM public_company_officers
     WHERE position IN ('דירקטור', 'דירקטור חיצוני', 'יו"ר דירקטוריון', 'מנהל כללי')
     LIMIT 5000`
  )
  const publicOfficerMap = new Map<string, string>()
  for (const po of publicOfficers) {
    if (po.name) publicOfficerMap.set(po.name, po.company_fingerprint)
  }

  // Cross-reference: which directors also appear as NGO CEOs?
  const ngoCeos = await queryObudget<{ association_ceo: string; association_title: string }>(
    `SELECT association_ceo, association_title
     FROM guidestar
     WHERE association_ceo IS NOT NULL AND association_ceo != ''
       AND association_yearly_turnover > 100000
     LIMIT 3000`
  )
  const ngoCeoMap = new Map<string, string>()
  for (const ceo of ngoCeos) {
    if (ceo.association_ceo) ngoCeoMap.set(ceo.association_ceo, ceo.association_title)
  }

  // Build connections
  const directorAlsoInPublicCompany: GovCompanyDirector[] = []
  const directorAlsoNgoCeo: GovCompanyDirector[] = []

  for (const d of allGovDirectors) {
    const publicCo = publicOfficerMap.get(d.name)
    const ngoName = ngoCeoMap.get(d.name)

    const base: GovCompanyDirector = {
      directorName: d.name,
      companyName: d.companyName,
      role: d.role,
      ministry: d.ministry,
      alsoInPublicCompany: publicCo ?? null,
      alsoNgoCeo: ngoName ?? null,
      source: "next.obudget.org — government_companies + public_company_officers + guidestar",
    }

    if (publicCo) directorAlsoInPublicCompany.push(base)
    if (ngoName) directorAlsoNgoCeo.push(base)
  }

  return {
    holocaust: {
      survivorCount: SURVIVOR_COUNT,
      survivorCountSource: "CBS + הרשות לזכויות ניצולי שואה (ינואר 2025)",
      totalNgoTurnover,
      topOrgs,
      ngoCount: holocaustOrgs.length,
      perSurvivorIfAllMoney: Math.round(totalNgoTurnover / SURVIVOR_COUNT),
      bituachLeumiAnnualGrant: BITUACH_LEUMI_ANNUAL,
      bituachLeumiSource: "כל-זכות / ביטוח לאומי (2024)",
      povertyRate: "שליש מהניצולים חיים בעוני",
      povertySource: "מעריב, 2024",
      source: "next.obudget.org — guidestar",
    },
    judges: {
      monthlyStateSalaryTotal: JUDGE_MONTHLY_STATE_TOTAL,
      avgMonthlyPension: JUDGE_AVG_PENSION,
      maxMonthlyPension: JUDGE_MAX_PENSION,
      avgTotalPensionValue: JUDGE_AVG_TOTAL_VALUE,
      seniorTotalPensionValue: JUDGE_SENIOR_TOTAL,
      bridgePensionMonthly: "₪20,000–40,000",
      bridgePensionTotal: "₪2–5 מיליון לשופט",
      sources: [
        "bizportal — שווי הפנסיה הממוצעת של שופט",
        "TheMarker — שכר שופטים",
        "כלכליסט — פנסיית גישור",
        "מידה — גן עדן של שופטים (2025)",
      ],
    },
    article46: {
      orgCount: Number(art46.cnt),
      totalTurnover: Number(art46.turnover),
      estimatedTaxCost: Number(art46.turnover) * 0.35,
      source: "next.obudget.org — guidestar",
    },
    judgeConnections: {
      totalDirectors: directorNameSet.size,
      totalCompanies: govCompanies.length,
      directorAlsoInPublicCompany,
      directorAlsoNgoCeo,
      sources: [
        "next.obudget.org — government_companies",
        "next.obudget.org — public_company_officers (maya.tase.co.il)",
        "next.obudget.org — guidestar",
      ],
    },
  }
}
