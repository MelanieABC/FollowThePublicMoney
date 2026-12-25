// lib/data/forensic-analysis.ts
// Forensic analysis: election timing, public tax exposure, and overlap detection.

import { fetchAllDonations } from "./donations"
import type { Methodology } from "./methodology-types"
import { queryObudgetSafe, runWithConcurrency, withServerCache, batchEscape } from "./fetch-helpers"

export const ISRAELI_ELECTIONS = [
  { date: "2015-03-17", knesset: 20, name: "כנסת ה-20" },
  { date: "2019-04-09", knesset: 21, name: "כנסת ה-21" },
  { date: "2019-09-17", knesset: 22, name: "כנסת ה-22" },
  { date: "2020-03-02", knesset: 23, name: "כנסת ה-23" },
  { date: "2021-03-23", knesset: 24, name: "כנסת ה-24" },
  { date: "2022-11-01", knesset: 25, name: "כנסת ה-25" },
]

export interface DonationTimePoint {
  year: number
  quarter: number
  amount: number
  count: number
  isElectionQuarter: boolean
  electionName?: string
}

export interface ElectionAnalysis {
  timeline: DonationTimePoint[]
  totalAmount: number
  electionQuarterAmount: number
  nonElectionQuarterAmount: number
  electionQuarterAvg: number
  nonElectionQuarterAvg: number
  spikeRatio: number
  significance: {
    electionN: number
    nonElectionN: number
    tStat: number
    significant: boolean
    interpretation: string
    interpretationHe: string
  }
  byCountryTimeline: Record<string, DonationTimePoint[]>
  methodology: Methodology
}

export interface Article46TaxCost {
  totalOrgsWithArticle46: number
  totalOrgsAll: number
  turnoverArticle46: number
  turnoverAll: number
  verifiedTaxCostLowerBound: number
  estimatedTaxCostToPublic: number
  documentedForeignDonationOrgs: number
  topArticle46Orgs: {
    orgId: string
    orgName: string
    turnover: number
    ceo: string | null
    foreignDonationTotal: number
    taxCostEstimate: number
  }[]
  foreignDonationsToArticle46: number
  foreignDonationsTaxCost: number
  methodology: Methodology
}

export interface CircularMoneyCase {
  orgId: string
  orgName: string
  ceo: string | null
  turnover: number
  govSupportTotal: number
  govSupportMinistries: string[]
  hasFacebookAds: boolean
  facebookAdSpend: number
  foreignDonationTotal: number
  hasArticle46: boolean
  circularityScore: number
}

export interface ForensicSummary {
  electionAnalysis: ElectionAnalysis
  taxCost: Article46TaxCost
  circularMoney: CircularMoneyCase[]
}

async function queryObudget<T>(sql: string): Promise<T[]> {
  return queryObudgetSafe<T>(sql, "forensic")
}

function getElectionForQuarter(year: number, quarter: number): string | undefined {
  for (const election of ISRAELI_ELECTIONS) {
    const electionDate = new Date(election.date)
    const electionYear = electionDate.getFullYear()
    const electionQuarter = Math.ceil((electionDate.getMonth() + 1) / 3)

    if (
      (electionYear === year && electionQuarter === quarter) ||
      (electionYear === year && electionQuarter === quarter + 1) ||
      (electionYear === year - 1 && quarter === 4 && electionQuarter === 1)
    ) {
      return election.name
    }
  }
  return undefined
}

function sampleVariance(values: number[], mean: number) {
  if (values.length <= 1) return 0
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)
}

async function buildElectionTimeline(): Promise<ElectionAnalysis> {
  const donations = await fetchAllDonations()
  const quarterMap = new Map<string, { amount: number; count: number }>()
  const countryQuarterMap = new Map<string, Map<string, { amount: number; count: number }>>()

  for (const donation of donations) {
    if (donation.year < 2010 || donation.quarter <= 0) continue

    const key = `${donation.year}-Q${donation.quarter}`
    const quarterEntry = quarterMap.get(key) ?? { amount: 0, count: 0 }
    quarterEntry.amount += donation.amountILS
    quarterEntry.count += 1
    quarterMap.set(key, quarterEntry)

    const country = donation.donorCountry || "other"
    const countryMap = countryQuarterMap.get(country) ?? new Map<string, { amount: number; count: number }>()
    const countryEntry = countryMap.get(key) ?? { amount: 0, count: 0 }
    countryEntry.amount += donation.amountILS
    countryEntry.count += 1
    countryMap.set(key, countryEntry)
    countryQuarterMap.set(country, countryMap)
  }

  const timeline: DonationTimePoint[] = []
  let totalAmount = 0
  let electionQuarterAmount = 0
  let nonElectionQuarterAmount = 0
  let electionQuarterCount = 0
  let nonElectionQuarterCount = 0

  for (const [key, data] of quarterMap.entries()) {
    const [yearStr, quarterStr] = key.split("-Q")
    const year = Number(yearStr)
    const quarter = Number(quarterStr)
    const electionName = getElectionForQuarter(year, quarter)
    const isElectionQuarter = Boolean(electionName)

    timeline.push({
      year,
      quarter,
      amount: data.amount,
      count: data.count,
      isElectionQuarter,
      electionName,
    })

    totalAmount += data.amount
    if (isElectionQuarter) {
      electionQuarterAmount += data.amount
      electionQuarterCount += 1
    } else {
      nonElectionQuarterAmount += data.amount
      nonElectionQuarterCount += 1
    }
  }

  timeline.sort((a, b) => a.year - b.year || a.quarter - b.quarter)

  const electionQuarterAvg = electionQuarterCount > 0 ? electionQuarterAmount / electionQuarterCount : 0
  const nonElectionQuarterAvg = nonElectionQuarterCount > 0 ? nonElectionQuarterAmount / nonElectionQuarterCount : 0
  const spikeRatio = nonElectionQuarterAvg > 0 ? electionQuarterAvg / nonElectionQuarterAvg : 0

  const electionAmounts = timeline.filter((point) => point.isElectionQuarter).map((point) => point.amount)
  const nonElectionAmounts = timeline.filter((point) => !point.isElectionQuarter).map((point) => point.amount)
  const s1sq = sampleVariance(electionAmounts, electionQuarterAvg)
  const s2sq = sampleVariance(nonElectionAmounts, nonElectionQuarterAvg)
  const seSq = (s1sq / Math.max(electionAmounts.length, 1)) + (s2sq / Math.max(nonElectionAmounts.length, 1))
  const tStat = seSq > 0 ? (electionQuarterAvg - nonElectionQuarterAvg) / Math.sqrt(seSq) : 0
  const significant = Math.abs(tStat) > 2 && electionAmounts.length >= 4 && nonElectionAmounts.length >= 10

  const interpretation = significant
    ? `Welch's t = ${tStat.toFixed(2)} on n1=${electionAmounts.length} election vs n2=${nonElectionAmounts.length} non-election quarters. The spike looks statistically notable, but still observational.`
    : `Welch's t = ${tStat.toFixed(2)} on n1=${electionAmounts.length} election vs n2=${nonElectionAmounts.length} non-election quarters. The pattern is suggestive but not statistically significant.`
  const interpretationHe = significant
    ? `סטטיסטי t של Welch = ${tStat.toFixed(2)} על n1=${electionAmounts.length} רבעוני בחירות מול n2=${nonElectionAmounts.length} רבעונים אחרים. הפער בולט סטטיסטית, אך עדיין תצפיתי בלבד.`
    : `סטטיסטי t של Welch = ${tStat.toFixed(2)} על n1=${electionAmounts.length} רבעוני בחירות מול n2=${nonElectionAmounts.length} רבעונים אחרים. הדפוס מעורר עניין אך אינו מובהק סטטיסטית.`

  const byCountryTimeline = Object.fromEntries(
    Array.from(countryQuarterMap.entries()).map(([country, series]) => {
      const points = Array.from(series.entries()).map(([key, data]) => {
        const [yearStr, quarterStr] = key.split("-Q")
        const year = Number(yearStr)
        const quarter = Number(quarterStr)
        const electionName = getElectionForQuarter(year, quarter)
        return {
          year,
          quarter,
          amount: data.amount,
          count: data.count,
          isElectionQuarter: Boolean(electionName),
          electionName,
        }
      }).sort((a, b) => a.year - b.year || a.quarter - b.quarter)
      return [country, points]
    })
  )

  const methodology: Methodology = {
    formula: "spikeRatio = avg(SUM(foreign donations) per election quarter) / avg(SUM(foreign donations) per non-election quarter); significance via Welch's t-test on per-quarter totals.",
    formulaHe: "יחס הקפצה = ממוצע תרומות זרות לרבעון בחירות חלקי ממוצע תרומות זרות לרבעון רגיל; מובהקות לפי מבחן t של Welch על סכומי רבעונים.",
    sources: [
      {
        name: "data.gov.il foreign donations registry (per-donation records)",
        url: "https://data.gov.il/dataset/foreign-donations",
        resourceId: "35cb40b5-3f13-4bca-9ce2-488085913107",
      },
      {
        name: "Knesset elections official dates",
        url: "https://main.knesset.gov.il/about/lexicon/pages/elections.aspx",
      },
    ],
    assumptions: [
      'An "election quarter" is the quarter of an election or the quarter immediately before it.',
      "Each quarter is treated as one observation. Donations inside a quarter are aggregated to a single total.",
      "Welch's t-test is used as a rough signal only; it does not control for macro shocks, war years, or other confounders.",
      "Donations are counted at face value as reported by data.gov.il.",
    ],
    assumptionsHe: [
      'רבעון בחירות מוגדר כרבעון שבו התקיימו בחירות או הרבעון שלפניו.',
      "כל רבעון נחשב לתצפית אחת. תרומות בתוך רבעון מצטברות לסכום בודד.",
      "מבחן t של Welch משמש כאן כאינדיקציה בלבד ואינו שולט במשתנים מתערבים כמו משברים, מלחמה או שינויים רגולטוריים.",
      "תרומות נספרות לפי הערך המדווח ב-data.gov.il.",
    ],
    limitations: [
      "Sample size of election quarters is small, so statistical power is limited.",
      "This is observational pattern-detection, not causal proof.",
      "Foreign donations only: domestic donor behavior around elections is not visible in public datasets.",
    ],
    limitationsHe: [
      "מספר רבעוני הבחירות קטן ולכן הכוח הסטטיסטי מוגבל.",
      "זהו זיהוי דפוס תצפיתי ולא הוכחת סיבתיות.",
      "הניתוח כולל רק תרומות זרות; התנהגות תורמים מקומיים סביב בחירות אינה גלויה בדאטה הציבורית.",
    ],
    confidence: "exploratory",
    computedAt: new Date().toISOString(),
  }

  return {
    timeline,
    totalAmount,
    electionQuarterAmount,
    nonElectionQuarterAmount,
    electionQuarterAvg,
    nonElectionQuarterAvg,
    spikeRatio,
    significance: {
      electionN: electionAmounts.length,
      nonElectionN: nonElectionAmounts.length,
      tStat,
      significant,
      interpretation,
      interpretationHe,
    },
    byCountryTimeline,
    methodology,
  }
}

async function buildTaxCostAnalysis(): Promise<Article46TaxCost> {
  const statsRows = await queryObudget<{
    cnt: number; with_46: number; turnover_46: number; total_turnover: number
  }>(
    `SELECT COUNT(*) as cnt,
            SUM(CASE WHEN association_has_article_46='יש אישור' THEN 1 ELSE 0 END) as with_46,
            SUM(CASE WHEN association_has_article_46='יש אישור' THEN association_yearly_turnover ELSE 0 END) as turnover_46,
            SUM(association_yearly_turnover) as total_turnover
     FROM guidestar WHERE association_yearly_turnover > 0`
  )

  const stats = statsRows[0] ?? { cnt: 0, with_46: 0, turnover_46: 0, total_turnover: 0 }

  const article46Orgs: {
    id: string
    association_title: string
    association_ceo: string
    association_yearly_turnover: number
  }[] = []

  let offset = 0
  let hasMore = true
  const pageSize = 500
  while (hasMore) {
    const rows = await queryObudget<{
      id: string
      association_title: string
      association_ceo: string
      association_yearly_turnover: number
    }>(
      `SELECT id, association_title, association_ceo, association_yearly_turnover
       FROM guidestar
       WHERE association_has_article_46 = 'יש אישור'
       ORDER BY association_yearly_turnover DESC
       LIMIT ${pageSize} OFFSET ${offset}`
    )
    article46Orgs.push(...rows)
    if (rows.length < pageSize) {
      hasMore = false
    } else {
      offset += pageSize
    }
  }

  const article46Ids = new Set(article46Orgs.map((org) => String(org.id)))
  const foreignMap = new Map<string, number>()
  const donations = await fetchAllDonations()
  for (const donation of donations) {
    if (!article46Ids.has(donation.recipientOrgNumber)) continue
    foreignMap.set(
      donation.recipientOrgNumber,
      (foreignMap.get(donation.recipientOrgNumber) ?? 0) + donation.amountILS
    )
  }

  const taxBenefitRate = 0.35
  const topArticle46Orgs = article46Orgs.map((org) => {
    const foreignDonationTotal = foreignMap.get(String(org.id)) ?? 0
    return {
      orgId: String(org.id),
      orgName: org.association_title ?? "",
      turnover: Number(org.association_yearly_turnover ?? 0),
      ceo: org.association_ceo ?? null,
      foreignDonationTotal,
      taxCostEstimate: foreignDonationTotal * taxBenefitRate,
    }
  }).sort((a, b) => b.foreignDonationTotal - a.foreignDonationTotal)

  const orgsWithDocumentedForeignDonations = topArticle46Orgs.filter(
    (org) => org.foreignDonationTotal > 0
  )
  const foreignDonationsToArticle46 = orgsWithDocumentedForeignDonations.reduce(
    (sum, org) => sum + org.foreignDonationTotal,
    0
  )
  const verifiedTaxCostLowerBound = foreignDonationsToArticle46 * taxBenefitRate

  const methodology: Methodology = {
    formula: "verifiedTaxCostLowerBound = SUM(documented foreign donations to current Art.46 orgs) × 35%",
    formulaHe: "רף תחתון מדיד = סכום תרומות זרות מדווחות לעמותות עם סעיף 46 בסטטוס נוכחי × 35%",
    sources: [
      {
        name: "data.gov.il foreign donations registry",
        url: "https://data.gov.il/dataset/foreign-donations",
        resourceId: "35cb40b5-3f13-4bca-9ce2-488085913107",
      },
      {
        name: "Open Budget guidestar (NGO registry)",
        url: "https://next.obudget.org",
      },
      {
        name: "Israeli Tax Ordinance §46 donor credit rate",
        url: "https://www.nevo.co.il/law_html/Law01/255_001.htm",
      },
    ],
    assumptions: [
      "Tax credit rate of 35% is applied uniformly. Actual rate varies by donor's marginal bracket.",
      "Only foreign donations from the official data.gov.il dataset are counted. Domestic donations are not publicly observable per NGO.",
      "The annual statutory cap is not applied in this lower-bound calculation.",
      "Guidestar reflects current Art.46 status rather than a historical status snapshot.",
    ],
    assumptionsHe: [
      "שיעור זיכוי של 35% מיושם באופן אחיד, אף שבפועל שיעור ההטבה עשוי להשתנות.",
      "נספרות רק תרומות זרות מתוך data.gov.il. תרומות מקומיות אינן גלויות לציבור ברמת העמותה.",
      "תקרת הזיכוי השנתית אינה מיושמת ברף התחתון הנוכחי.",
      "guidestar משקף סטטוס סעיף 46 נוכחי ולא בהכרח היסטורי.",
    ],
    limitations: [
      "This is a lower bound, not a full tax-cost estimate.",
      "Actual tax cost is higher because domestic donations are missing from public data.",
      "Turnover is shown for context only and is not part of the formula.",
    ],
    limitationsHe: [
      "זהו רף תחתון ולא אומדן מלא של עלות המס.",
      "עלות המס בפועל גבוהה יותר משום שתרומות מקומיות חסרות בדאטה הציבורית.",
      "המחזור מוצג להקשר בלבד ואינו חלק מהנוסחה.",
    ],
    confidence: "estimated",
    computedAt: new Date().toISOString(),
  }

  return {
    totalOrgsWithArticle46: Number(stats.with_46),
    totalOrgsAll: Number(stats.cnt),
    turnoverArticle46: Number(stats.turnover_46),
    turnoverAll: Number(stats.total_turnover),
    verifiedTaxCostLowerBound,
    estimatedTaxCostToPublic: verifiedTaxCostLowerBound,
    documentedForeignDonationOrgs: orgsWithDocumentedForeignDonations.length,
    topArticle46Orgs: orgsWithDocumentedForeignDonations,
    foreignDonationsToArticle46,
    foreignDonationsTaxCost: verifiedTaxCostLowerBound,
    methodology,
  }
}

async function detectCircularMoney(): Promise<CircularMoneyCase[]> {
  const supportedOrgs = await queryObudget<{
    entity_id: string
    entity_name: string
    total_paid: number
    ministries: string
  }>(
    `SELECT entity_id, entity_name,
            SUM(amount_paid) as total_paid,
            STRING_AGG(DISTINCT supporting_ministry, ', ') as ministries
     FROM raw_supports
     WHERE entity_kind = 'association' AND amount_paid > 0
     GROUP BY entity_id, entity_name
     HAVING SUM(amount_paid) > 500000
     ORDER BY total_paid DESC
     LIMIT 200`
  )

  const donations = await fetchAllDonations()
  const supportedOrgIds = new Set(supportedOrgs.map((org) => org.entity_id))
  const foreignTotals = new Map<string, number>()
  for (const donation of donations) {
    if (!supportedOrgIds.has(donation.recipientOrgNumber)) continue
    foreignTotals.set(
      donation.recipientOrgNumber,
      (foreignTotals.get(donation.recipientOrgNumber) ?? 0) + donation.amountILS
    )
  }

  const orgIds = supportedOrgs.map((org) => org.entity_id)
  const guidestarMap = new Map<string, {
    ceo: string | null
    turnover: number
    hasArticle46: boolean
  }>()

  const batchSize = 40
  for (let i = 0; i < orgIds.length; i += batchSize) {
    const batch = orgIds.slice(i, i + batchSize)
    const escaped = batch.map((id) => `'${id}'`).join(",")
    const rows = await queryObudget<{
      id: string
      association_ceo: string
      association_yearly_turnover: number
      association_has_article_46: string
    }>(
      `SELECT id, association_ceo, association_yearly_turnover, association_has_article_46
       FROM guidestar WHERE id IN (${escaped})`
    )
    for (const row of rows) {
      guidestarMap.set(String(row.id), {
        ceo: row.association_ceo ?? null,
        turnover: Number(row.association_yearly_turnover ?? 0),
        hasArticle46: row.association_has_article_46 === "יש אישור",
      })
    }
  }

  const cases: CircularMoneyCase[] = []
  for (const org of supportedOrgs) {
    const guidestar = guidestarMap.get(org.entity_id)
    const govSupportTotal = Number(org.total_paid ?? 0)
    const foreignDonationTotal = foreignTotals.get(org.entity_id) ?? 0
    const ministries = (org.ministries ?? "").split(", ").filter(Boolean)

    let circularityScore = 0
    circularityScore += Math.min(govSupportTotal / 1_000_000, 50)
    if (guidestar?.hasArticle46) circularityScore += 20
    circularityScore += Math.min((guidestar?.turnover ?? 0) / 10_000_000, 30)
    circularityScore += Math.min(foreignDonationTotal / 1_000_000, 15)

    cases.push({
      orgId: org.entity_id,
      orgName: org.entity_name ?? "",
      ceo: guidestar?.ceo ?? null,
      turnover: guidestar?.turnover ?? 0,
      govSupportTotal,
      govSupportMinistries: ministries,
      hasFacebookAds: false,
      facebookAdSpend: 0,
      foreignDonationTotal,
      hasArticle46: guidestar?.hasArticle46 ?? false,
      circularityScore,
    })
  }

  cases.sort((a, b) => b.circularityScore - a.circularityScore)
  return cases.slice(0, 100)
}

export async function buildForensicAnalysis(): Promise<ForensicSummary> {
  return withServerCache("forensic:summary", 60 * 60 * 1000, async () => {
    const [electionAnalysis, taxCost, circularMoney] = await Promise.all([
      buildElectionTimeline(),
      buildTaxCostAnalysis(),
      detectCircularMoney(),
    ])

    return { electionAnalysis, taxCost, circularMoney }
  })
}
