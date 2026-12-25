import type { RedFlag, RedFlagSeverity, OrgFinancialProfile, FacebookPoliticalAd } from "./types-extended"
import type { Donation } from "./types"

export interface CrossBorderAdSummary {
  differentDisclaimers: boolean
  amountSpentUSD: number
}

interface RedFlagInput {
  orgNumber: string
  financialProfile: OrgFinancialProfile | null
  foreignDonations: Donation[]
  facebookAds?: FacebookPoliticalAd[]
  crossBorderAds?: CrossBorderAdSummary[]
  govSupportTotal?: number
}

/**
 * Analyze an organization across all data sources and detect anomalies.
 * Every flag is backed by specific evidence from official sources.
 */
export function detectRedFlags(input: RedFlagInput): RedFlag[] {
  const flags: RedFlag[] = []
  const {
    orgNumber,
    financialProfile,
    foreignDonations,
    facebookAds = [],
    crossBorderAds = [],
    govSupportTotal,
  } = input

  const turnover = financialProfile?.yearlyTurnover ?? 0
  const medianInField = financialProfile?.medianTurnoverInField ?? 0

  // 1. High income but zero foreign donations reported
  if (turnover > 1_000_000 && foreignDonations.length === 0) {
    flags.push({
      id: `rf-${orgNumber}-no-foreign`,
      type: "high_income_no_foreign_donations",
      severity: "warning",
      title: "High income with no reported foreign donations",
      titleHe: "הכנסות גבוהות ללא דיווח על תרומות זרות",
      description: `Yearly turnover is ${formatILS(turnover)} but zero records exist in the foreign donations dataset. This may indicate domestic-only funding or incomplete reporting.`,
      descriptionHe: `המחזור השנתי הוא ${formatILS(turnover)} אך אין רשומות בדאטאסט תרומות מישויות זרות. ייתכן שהמימון מקומי בלבד או שהדיווח חלקי.`,
      evidence: {
        yearlyTurnover: turnover,
        foreignDonationCount: 0,
        dataSource: "data.gov.il + next.obudget.org",
      },
    })
  }

  // 2. Income far exceeds field median
  if (medianInField > 0 && turnover > medianInField * 4) {
    const ratio = Math.round(turnover / medianInField * 10) / 10
    flags.push({
      id: `rf-${orgNumber}-above-median`,
      type: "income_vs_field_median",
      severity: "info",
      title: `Income is ${ratio}x the field median`,
      titleHe: `ההכנסות גבוהות פי ${ratio} מהחציון בתחום`,
      description: `Turnover of ${formatILS(turnover)} vs. field median of ${formatILS(medianInField)} (${financialProfile?.fieldOfActivityDisplay ?? "unknown field"}).`,
      descriptionHe: `מחזור של ${formatILS(turnover)} לעומת חציון של ${formatILS(medianInField)} בתחום ${financialProfile?.fieldOfActivityDisplay ?? ""}.`,
      evidence: {
        yearlyTurnover: turnover,
        medianInField,
        ratio,
        field: financialProfile?.fieldOfActivity ?? "",
      },
    })
  }

  // 3. No Article 46 for a large org
  if (turnover > 2_000_000 && financialProfile && !financialProfile.hasArticle46) {
    flags.push({
      id: `rf-${orgNumber}-no-46`,
      type: "no_article_46",
      severity: "info",
      title: "Large org without tax-deductible donation status",
      titleHe: "ארגון גדול ללא אישור סעיף 46 (פטור ממס לתורמים)",
      description: `With turnover of ${formatILS(turnover)}, this organization does not have Article 46 status. Donors cannot claim tax deductions.`,
      descriptionHe: `עם מחזור של ${formatILS(turnover)}, לארגון אין אישור סעיף 46. תורמים לא יכולים לקבל הטבת מס.`,
      evidence: {
        yearlyTurnover: turnover,
        hasArticle46: false,
      },
    })
  }

  // 4. Declared goal mentions political campaigns / advertising
  const objective = (financialProfile?.objective ?? "").toLowerCase()
  const campaignKeywords = ["קמפיין", "פרסום", "שלטי חוצות", "רשתות חברתיות", "מדיה", "campaign", "advertising"]
  const matchedKeywords = campaignKeywords.filter((kw) => objective.includes(kw))
  if (matchedKeywords.length >= 2) {
    flags.push({
      id: `rf-${orgNumber}-campaigns-declared`,
      type: "political_campaigns_declared",
      severity: "warning",
      title: "Declared goal includes political campaigns/advertising",
      titleHe: "מטרות מוצהרות כוללות קמפיינים פוליטיים / פרסום",
      description: `Organization objectives mention: ${matchedKeywords.join(", ")}. This indicates the org actively runs political or public advocacy campaigns.`,
      descriptionHe: `מטרות הארגון מזכירות: ${matchedKeywords.join(", ")}. הארגון מפעיל קמפיינים פוליטיים או סנגוריים.`,
      evidence: {
        matchedKeywords: matchedKeywords.join(", "),
        objectiveExcerpt: (financialProfile?.objective ?? "").substring(0, 200),
      },
    })
  }

  // 5. Active Facebook political ads
  if (facebookAds.length > 0) {
    const totalSpendLower = facebookAds.reduce((s, a) => s + a.spendLower, 0)
    const totalSpendUpper = facebookAds.reduce((s, a) => s + a.spendUpper, 0)
    flags.push({
      id: `rf-${orgNumber}-fb-ads`,
      type: "active_facebook_ads",
      severity: "info",
      title: `${facebookAds.length} political ads found on Facebook`,
      titleHe: `נמצאו ${facebookAds.length} פרסומות פוליטיות בפייסבוק`,
      description: `Found ${facebookAds.length} political/issue ads. Estimated total spend: ${formatILS(totalSpendLower)}-${formatILS(totalSpendUpper)}.`,
      descriptionHe: `נמצאו ${facebookAds.length} פרסומות פוליטיות/חברתיות. הוצאה משוערת: ${formatILS(totalSpendLower)}-${formatILS(totalSpendUpper)}.`,
      evidence: {
        adCount: facebookAds.length,
        totalSpendLower,
        totalSpendUpper,
        dataSource: "Facebook Ad Library API",
      },
    })
  }

  // 6. No proper management certificate
  if (financialProfile && !financialProfile.properManagement && turnover > 500_000) {
    flags.push({
      id: `rf-${orgNumber}-no-mgmt`,
      type: "low_transparency",
      severity: "critical",
      title: "No proper management certificate",
      titleHe: "אין אישור ניהול תקין",
      description: `Organization with turnover of ${formatILS(turnover)} lacks a proper management certificate from the Registrar.`,
      descriptionHe: `ארגון עם מחזור של ${formatILS(turnover)} ללא אישור ניהול תקין מרשם העמותות.`,
      evidence: {
        yearlyTurnover: turnover,
        properManagement: false,
      },
    })
  }

  // 7. High income, no government support AND no foreign donations
  // Use real gov support data from raw_supports if available, fall back to financial profile field
  const hasGovSupport =
    (govSupportTotal !== undefined ? govSupportTotal > 0 : false) ||
    !!financialProfile?.receivedAmountSupports ||
    !!financialProfile?.receivedAmountContracts
  if (
    turnover > 2_000_000 &&
    foreignDonations.length === 0 &&
    !hasGovSupport
  ) {
    flags.push({
      id: `rf-${orgNumber}-funding-gap`,
      type: "high_income_no_gov_support",
      severity: "warning",
      title: "Significant income with no identifiable public funding source",
      titleHe: "הכנסות משמעותיות ללא מקור מימון ציבורי מזוהה",
      description: `Turnover of ${formatILS(turnover)} with no foreign donations and no government support/contracts on record. Funding sources are entirely private/unidentified in public datasets.`,
      descriptionHe: `מחזור של ${formatILS(turnover)} ללא תרומות זרות וללא תמיכות/מכרזים ממשלתיים. מקורות המימון פרטיים לחלוטין ואינם מזוהים בדאטאסטים הציבוריים.`,
      evidence: {
        yearlyTurnover: turnover,
        foreignDonations: 0,
        govSupports: govSupportTotal ?? 0,
        govContracts: 0,
      },
    })
  }

  // 8. Cross-border advertising with different disclaimers
  if (crossBorderAds.length > 0) {
    const withDiffDisclaimers = crossBorderAds.filter((a) => a.differentDisclaimers)
    if (withDiffDisclaimers.length > 0) {
      const totalUSSpend = withDiffDisclaimers.reduce((s, a) => s + a.amountSpentUSD, 0)
      flags.push({
        id: `rf-${orgNumber}-cross-border`,
        type: "cross_border_different_disclaimers",
        severity: "warning",
        title: `Cross-border advertising with different disclaimers in ${withDiffDisclaimers.length} pages`,
        titleHe: `פרסום חוצה-גבולות עם disclaimers שונים ב-${withDiffDisclaimers.length} דפים`,
        description: `This entity advertises politically in both Israel and the USA with different funding disclaimers. US spend: $${totalUSSpend.toLocaleString()}.`,
        descriptionHe: `הישות מפרסמת פוליטית גם בישראל וגם בארה"ב עם גילויי מימון שונים. הוצאה בארה"ב: $${totalUSSpend.toLocaleString()}.`,
        evidence: {
          crossBorderPages: withDiffDisclaimers.length,
          totalUSSpend,
          dataSource: "Facebook Ad Library Report IL + US",
        },
      })
    }
  }

  return flags.sort((a, b) => severityOrder(b.severity) - severityOrder(a.severity))
}

function severityOrder(s: RedFlagSeverity): number {
  return s === "critical" ? 3 : s === "warning" ? 2 : 1
}

function formatILS(amount: number): string {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}
