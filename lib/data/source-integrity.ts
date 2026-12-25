import type {
  DataSourceAttribution,
  DonationIntegrity,
  DonationIntegrityFlag,
  DonationIntegrityFlagCode,
  OfficialDonorEntityTypeCode,
  OfficialDonorEntityTypeValue,
} from "./types"

export const FOREIGN_DONATIONS_OFFICIAL_SOURCE: DataSourceAttribution = Object.freeze({
  name: "data.gov.il foreign political entity donations",
  url: "https://data.gov.il/dataset/foreign-donations",
  resourceId: "35cb40b5-3f13-4bca-9ce2-488085913107",
  tier: "official-direct",
  sourceType: "quarterly-report",
  reliabilityLevel: 1,
})

export const OFFICIAL_AMOUNT_OUTLIER_THRESHOLD_ILS = 1_000_000_000

interface DonationIntegrityInput {
  id?: string
  rawDonorName: string
  donorName: string
  amountILS: number
  matchedByRule: boolean
  donorCountry: string | null
  // Our regex-inferred type (donor-canonicalization.ts EntityType) and the
  // government's own per-row classification, when both are available. Either
  // can be absent (unmatched entity, or an empty source field).
  donorType?: string
  officialDonorType?: OfficialDonorEntityTypeValue
}

function normalizeReportedName(value: string) {
  return value.replace(/~/g, '"').replace(/\s+/g, " ").trim()
}

/*
 * REMOVED (2026-09-19): a compatibility table that flagged "conflicts" between
 * our inferred donorType and the official classification.
 *
 * Measured against all 13,798 live rows it fired on 6,210 of them — 45.4% of
 * the dataset, 4,326,862,623 ILS. Inspecting the output showed the premise was
 * wrong, not the threshold: the two fields answer different questions and are
 * routinely both true at once.
 *
 *   "מכון גתה"            → ours: other       | official: איחוד/ארגון של מדינות זרות
 *   "Bread for the World" → ours: religious   | official: אורגן/רשות של מדינה זרה
 *   "קרן פרידריך אברט"     → ours: foundation  | official: אורגן/רשות של מדינה זרה
 *   "UNDP"                → ours: un_agency   | official: איחוד/ארגון של גופים זרים
 *
 * None of those are errors. The Goethe-Institut really is an arm of the German
 * state; Friedrich-Ebert-Stiftung really is publicly funded and party-affiliated.
 * Our donorType describes the organisation's own character; the official field
 * records its legal standing under the foreign-donations reporting law. An
 * organisation can be a foundation in form and an organ of a foreign state in
 * law simultaneously.
 *
 * Do not reintroduce this as a "conflict" check. The gap between the two fields
 * is a finding to display, not an integrity error to flag — see
 * docs/adr/0003-official-donor-type-is-a-second-lens.md
 */

function flag(
  code: DonationIntegrityFlagCode,
  severity: DonationIntegrityFlag["severity"],
  labelEn: string,
  labelHe: string,
  descriptionEn: string,
  descriptionHe: string
): DonationIntegrityFlag {
  return { code, severity, labelEn, labelHe, descriptionEn, descriptionHe }
}

export function buildDonationIntegrity(input: DonationIntegrityInput): DonationIntegrity {
  const flags: DonationIntegrityFlag[] = []
  const rawName = normalizeReportedName(input.rawDonorName)
  const displayName = normalizeReportedName(input.donorName)

  if (input.amountILS <= 0) {
    flags.push(flag(
      "zero_or_negative_amount",
      "critical",
      "Non-positive official amount",
      "סכום רשמי אפס או שלילי",
      "This row is not suitable for donation totals and should be treated as a non-donation report or data quality issue.",
      "רשומה זו אינה מתאימה לסיכומי תרומות ויש להתייחס אליה כדיווח אי-תרומה או כבעיית איכות נתונים."
    ))
  }

  if (input.amountILS >= OFFICIAL_AMOUNT_OUTLIER_THRESHOLD_ILS) {
    flags.push(flag(
      "official_amount_outlier",
      "critical",
      "Official amount outlier",
      "סכום רשמי חריג",
      "The amount appears in the official source but is large enough to require manual review before it is used in headline KPIs.",
      "הסכום מופיע במקור הרשמי אך חריג מספיק כדי לדרוש בדיקה ידנית לפני שימוש בכותרות ובמדדי KPI."
    ))
  }

  if (!input.matchedByRule) {
    flags.push(flag(
      "canonical_entity_unmatched",
      "warning",
      "Unmatched canonical entity",
      "ישות לא זוהתה במילון האיחוד",
      "The reported donor name was preserved, but the canonical donor attribution needs manual review.",
      "שם התורם כפי שדווח נשמר, אך שיוך הישות המאוחדת דורש בדיקה ידנית."
    ))
  } else if (rawName && displayName && rawName !== displayName) {
    flags.push(flag(
      "raw_name_normalized",
      "info",
      "Reported name normalized",
      "שם מדווח אוחד לתצוגה",
      "The reported donor name is shown through a deterministic alias dictionary; the raw value is preserved for audit.",
      "שם התורם כפי שדווח מוצג דרך מילון aliases דטרמיניסטי; הערך הגולמי נשמר לביקורת."
    ))
  }

  const hasHeadlineBlockingFlag = flags.some((item) =>
    item.code === "official_amount_outlier" || item.code === "zero_or_negative_amount"
  )
  const manualReviewRequired = flags.some((item) => item.severity !== "info")
  const attributionBasis = !input.matchedByRule
    ? "needs-manual-review"
    : rawName !== displayName
      ? "alias-dictionary"
      : "explicit-in-text"

  const reliabilityLevel = hasHeadlineBlockingFlag
    ? 5
    : !input.matchedByRule
      ? 4
      : 1

  return {
    source: FOREIGN_DONATIONS_OFFICIAL_SOURCE,
    integrityFlags: flags,
    flags,
    manualReviewRequired,
    excludeFromHeadlineStats: hasHeadlineBlockingFlag,
    reliabilityLevel,
    attributionBasis,
  }
}

export function getHeadlineEligibleDonations<T extends { excludeFromHeadlineStats?: boolean }>(
  donations: T[]
): T[] {
  return donations.filter((donation) => !donation.excludeFromHeadlineStats)
}

export function summarizeDonationIntegrity<T extends {
  amountILS: number
  excludeFromHeadlineStats?: boolean
  manualReviewRequired?: boolean
  integrityFlags?: DonationIntegrityFlag[]
}>(donations: T[]) {
  const flags = new Map<DonationIntegrityFlagCode, { code: DonationIntegrityFlagCode; count: number; amount: number }>()
  let rawOfficialAmount = 0
  let headlineAmount = 0
  let headlineExcludedAmount = 0
  let headlineExcludedRows = 0
  let manualReviewRows = 0

  for (const donation of donations) {
    rawOfficialAmount += donation.amountILS

    if (donation.excludeFromHeadlineStats) {
      headlineExcludedRows += 1
      headlineExcludedAmount += donation.amountILS
    } else {
      headlineAmount += donation.amountILS
    }

    if (donation.manualReviewRequired) {
      manualReviewRows += 1
    }

    for (const item of donation.integrityFlags ?? []) {
      const existing = flags.get(item.code) ?? { code: item.code, count: 0, amount: 0 }
      existing.count += 1
      existing.amount += donation.amountILS
      flags.set(item.code, existing)
    }
  }

  return {
    source: FOREIGN_DONATIONS_OFFICIAL_SOURCE,
    totalOfficialRows: donations.length,
    headlineRows: donations.length - headlineExcludedRows,
    headlineExcludedRows,
    manualReviewRows,
    rawOfficialAmount,
    headlineAmount,
    headlineExcludedAmount,
    flags: Array.from(flags.values()).sort((a, b) => b.count - a.count),
  }
}
