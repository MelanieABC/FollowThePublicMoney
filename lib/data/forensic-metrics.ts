// lib/data/forensic-metrics.ts
// Pure, reproducible standardization and forensic analysis engine over official
// data.gov.il foreign-donation records (resource 35cb40b5).
//
// Evidentiary standard:
//   - Every metric is deterministic arithmetic over official reported records.
//   - Zero arbitrary "suspicion scores" or AI inferences.
//   - Every anomaly/concentration indicator carries explicit factual evidence
//     and a neutral alternative explanation stating what the metric does NOT prove.

import type { Donation } from "./types"
import { summarizeConcentration, excludeStructuralOutliers } from "./concentration"
import { CANONICAL_ENTITIES } from "./donor-canonicalization"
import {
  FUNDER_RULES,
  matchFunder,
  normalizeFunderName,
  resolveCanonicalDonorId,
  type FunderKind,
  type FunderRule,
} from "./funder-unification"
import { getHeadlineEligibleDonations } from "./source-integrity"

// ── Standardized Taxonomy ─────────────────────────────────────────────────────

export type StandardFunderCategory =
  | "state"
  | "supranational"
  | "party-foundation"
  | "faith-based"
  | "ngo"
  | "unclassified"

export interface StandardCategoryMeta {
  id: StandardFunderCategory
  labelHe: string
  labelEn: string
  descriptionHe: string
  descriptionEn: string
}

export const STANDARD_CATEGORY_META: Record<StandardFunderCategory, StandardCategoryMeta> = {
  state: {
    id: "state",
    labelHe: "מדינה ריבונית ואורגניה",
    labelEn: "Sovereign State & Organs",
    descriptionHe: "ממשלות זרות, משרדי ממשלה, שגרירויות וסוכנויות סיוע ממשלתיות.",
    descriptionEn: "Foreign governments, ministries, embassies, and state aid agencies.",
  },
  supranational: {
    id: "supranational",
    labelHe: "גוף על-לאומי",
    labelEn: "Supranational Body",
    descriptionHe: "האיחוד האירופי, האו״ם וסוכנויותיהם הבינלאומיות.",
    descriptionEn: "European Union, United Nations, and their international agencies.",
  },
  "party-foundation": {
    id: "party-foundation",
    labelHe: "קרן פוליטית ממלכתית",
    labelEn: "Political Foundation",
    descriptionHe: "קרנות פוליטיות עצמאיות הממומנות בתקציב ציבורי (כגון קרנות המפלגות הגרמניות).",
    descriptionEn: "Independent publicly funded political foundations (e.g., German Stiftungen).",
  },
  "faith-based": {
    id: "faith-based",
    labelHe: "סוכנות פיתוח כנסייתית",
    labelEn: "Faith-Based Agency",
    descriptionHe: "גופי פיתוח וסיוע הקשורים לכנסיות (עצמאיים מממשלות).",
    descriptionEn: "Church-linked international aid agencies (legally independent of governments).",
  },
  ngo: {
    id: "ngo",
    labelHe: "ארגון/קרן בינלאומית",
    labelEn: "International NGO / Fund",
    descriptionHe: "ארגונים לא-ממשלתיים זרים וגופי מענקים בינלאומיים.",
    descriptionEn: "Foreign non-governmental organizations and international grantmakers.",
  },
  unclassified: {
    id: "unclassified",
    labelHe: "לא מסווג / בבדיקה",
    labelEn: "Unclassified / Pending Rule",
    descriptionHe: "שמות תורמים שלא תאמו לכלל איחוד מפורש ומוצגים בשמם המדווח המקורי.",
    descriptionEn: "Reported donor strings unmatched by explicit rules, preserved verbatim for audit.",
  },
}

const FUNDER_RULE_BY_ID = new Map<string, FunderRule>(FUNDER_RULES.map((r) => [r.id, r]))

export function mapToStandardCategory(
  donation: Pick<Donation, "donorType" | "rawDonorName" | "attributionBasis">
): { category: StandardFunderCategory; funderRule: FunderRule | null } {
  const { rule } = matchFunder(donation.rawDonorName)
  if (rule) {
    const mapped: StandardFunderCategory =
      rule.kind === "private" ? "ngo" : rule.kind
    return { category: mapped, funderRule: rule }
  }

  const dt = String(donation.donorType ?? "").toLowerCase()
  if (dt === "eu" || dt === "un" || dt === "supranational") {
    return { category: "supranational", funderRule: null }
  }
  if (
    dt === "government" ||
    dt === "embassy" ||
    dt === "foreign_government" ||
    dt === "state" ||
    dt === "municipality" ||
    dt === "regional_gov"
  ) {
    return { category: "state", funderRule: null }
  }
  if (dt === "political_foundation" || dt === "party-foundation") {
    return { category: "party-foundation", funderRule: null }
  }
  if (dt === "faith_based" || dt === "faith-based" || dt === "church") {
    return { category: "faith-based", funderRule: null }
  }
  if (dt === "ngo" || dt === "foundation" || dt === "international_org") {
    return { category: "ngo", funderRule: null }
  }

  return { category: "unclassified", funderRule: null }
}

// ── Pure Mathematical Inequality / Concentration Primitives ───────────────────

/**
 * Computes the Gini coefficient on non-negative values in [0, 1].
 * 0 = perfect equality; approaches 1 as concentration increases.
 */
export function computeGini(rawValues: number[]): number {
  const values = rawValues.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b)
  const n = values.length
  if (n <= 1) return 0
  const total = values.reduce((acc, v) => acc + v, 0)
  if (total <= 0) return 0

  let weightedSum = 0
  for (let i = 0; i < n; i++) {
    weightedSum += (2 * (i + 1) - n - 1) * values[i]
  }
  const gini = weightedSum / (n * total)
  return Math.max(0, Math.min(1, Math.round(gini * 1000) / 1000))
}

/**
 * Computes the Herfindahl-Hirschman Index (HHI) on the standard 0–10,000 scale.
 * 10,000 = single-source monopoly (100% share); < 1,500 = diversified.
 */
export function computeHHI(rawValues: number[]): number {
  const values = rawValues.filter((v) => Number.isFinite(v) && v > 0)
  if (values.length === 0) return 0
  const total = values.reduce((acc, v) => acc + v, 0)
  if (total <= 0) return 0

  let sumSq = 0
  for (const v of values) {
    const sharePct = (v / total) * 100
    sumSq += sharePct * sharePct
  }
  return Math.round(sumSq)
}

export function computeTopNSharePct(rawValues: number[], n: number): number {
  const values = rawValues.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => b - a)
  const total = values.reduce((acc, v) => acc + v, 0)
  if (total <= 0 || values.length === 0) return 0
  const topSum = values.slice(0, n).reduce((acc, v) => acc + v, 0)
  return Math.round((topSum / total) * 1000) / 10
}

// ── Live Money Summary (Single Source of Truth with concentration.ts) ─────────

export interface LiveMoneySummary {
  isLive: boolean
  totalAll: number
  holocaustFund: number
  holocaustRows: number
  zeroWRow: number
  zeroWRows: number
  restOfCivilSociety: number
  ngos: number
  rows: number
  years: string
}

/** Verified snapshot fallback used only before live data finishes loading or if upstream is unreachable. */
export const SNAPSHOT_MONEY_SUMMARY: LiveMoneySummary = {
  isLive: false,
  totalAll: 10_721_203_863,
  holocaustFund: 5_043_142_896,
  holocaustRows: 73,
  zeroWRow: 2_465_183_984,
  zeroWRows: 3,
  restOfCivilSociety: 3_212_876_983,
  ngos: 514,
  rows: 13_804,
  years: "2012–2026",
}

export function computeLiveMoneySummary(donations: Donation[]): LiveMoneySummary {
  if (!donations || donations.length === 0) {
    return SNAPSHOT_MONEY_SUMMARY
  }

  const conc = summarizeConcentration(donations)
  const holocaustCase = conc.cases.find((c) => c.case.id === "holocaust-survivors-fund")
  const zeroWCase = conc.cases.find((c) => c.case.id === "robin-food-zerow")

  const ngoSet = new Set<string>()
  let minYear = Infinity
  let maxYear = -Infinity

  for (const d of donations) {
    const key = d.recipientOrgNumber || d.recipientOrganization
    if (key) ngoSet.add(key)
    if (d.year > 0) {
      if (d.year < minYear) minYear = d.year
      if (d.year > maxYear) maxYear = d.year
    }
  }

  const years =
    Number.isFinite(minYear) && Number.isFinite(maxYear)
      ? `${minYear}–${maxYear}`
      : SNAPSHOT_MONEY_SUMMARY.years

  return {
    isLive: true,
    totalAll: conc.totalAll,
    holocaustFund: holocaustCase?.amountILS ?? 0,
    holocaustRows: holocaustCase?.rowCount ?? 0,
    zeroWRow: zeroWCase?.amountILS ?? 0,
    zeroWRows: zeroWCase?.rowCount ?? 0,
    restOfCivilSociety: conc.totalRemaining,
    ngos: ngoSet.size,
    rows: donations.length,
    years,
  }
}

// ── Parent State Rollup & Standardization Audit ───────────────────────────────

export interface ParentStateRollup {
  parentId: string
  nameHe: string
  nameEn: string
  country: string
  kind: FunderKind
  totalAmountILS: number
  donationCount: number
  recipientCount: number
  rawVariantCount: number
  organs: {
    id: string
    donorId: string
    nameHe: string
    nameEn: string
    agency?: string
    amountILS: number
    donationCount: number
  }[]
  topRecipients: {
    orgNumber: string
    orgName: string
    amountILS: number
    sharePct: number
  }[]
}

export interface CategoryBreakdownRow {
  category: StandardFunderCategory
  labelHe: string
  labelEn: string
  amountILS: number
  rowCount: number
  donorCount: number
  shareOfAmountPct: number
}

export interface OfficialTypeAuditSummary {
  inconsistentDonorCount: number
  totalDistinctRawDonors: number
  inconsistentRowCount: number
  inconsistentRowPct: number
  inconsistentAmountILS: number
  missingOfficialTypeRows: number
}

export interface StandardizationAudit {
  totalRows: number
  totalAmountILS: number
  headlineEligibleRows: number
  headlineEligibleAmountILS: number
  uniqueRawNames: number
  uniqueCanonicalDonors: number
  /** % of headline-eligible ILS matched to an explicit canonical / unification rule */
  coverageByAmountPct: number
  /** % of headline-eligible rows matched to an explicit canonical / unification rule */
  coverageByRowsPct: number
  unmatchedRowCount: number
  unmatchedAmountILS: number
  categories: CategoryBreakdownRow[]
  parentRollups: ParentStateRollup[]
  officialTypeAudit: OfficialTypeAuditSummary
}

export function resolveParentEntity(
  donation: Pick<Donation, "donorId" | "donorNameHe" | "donorNameEn" | "donorParentId" | "rawDonorName" | "donorCountry">
): {
  parentId: string | null
  parentNameHe: string | null
  parentNameEn: string | null
  country: string | null
  kind: FunderKind | null
  isStateOrgan: boolean
  funderRule: FunderRule | null
} {
  const { rule } = matchFunder(donation.rawDonorName)
  if (rule) {
    if (rule.parentId) {
      const parentRule = FUNDER_RULE_BY_ID.get(rule.parentId)
      return {
        parentId: rule.parentId,
        parentNameHe: parentRule?.nameHe ?? rule.nameHe,
        parentNameEn: parentRule?.nameEn ?? rule.nameEn,
        country: parentRule?.country ?? rule.country,
        kind: parentRule?.kind ?? rule.kind,
        isStateOrgan: true,
        funderRule: rule,
      }
    }
    if (rule.kind === "state" || rule.kind === "supranational") {
      return {
        parentId: rule.id,
        parentNameHe: rule.nameHe,
        parentNameEn: rule.nameEn,
        country: rule.country,
        kind: rule.kind,
        isStateOrgan: false,
        funderRule: rule,
      }
    }
    // Independent body (party-foundation, faith-based, ngo, private): intentionally no parentId
    return {
      parentId: null,
      parentNameHe: null,
      parentNameEn: null,
      country: rule.country,
      kind: rule.kind,
      isStateOrgan: false,
      funderRule: rule,
    }
  }

  // Fallback to canonical donor parentId when defined
  if (donation.donorParentId) {
    const parentMeta = CANONICAL_ENTITIES[donation.donorParentId]
    return {
      parentId: donation.donorParentId,
      parentNameHe: parentMeta?.nameHe ?? donation.donorParentId,
      parentNameEn: parentMeta?.nameEn ?? donation.donorParentId,
      country: parentMeta?.countryId ?? donation.donorCountry,
      kind: "state",
      isStateOrgan: true,
      funderRule: null,
    }
  }

  return {
    parentId: null,
    parentNameHe: null,
    parentNameEn: null,
    country: donation.donorCountry,
    kind: null,
    isStateOrgan: false,
    funderRule: null,
  }
}

/**
 * Matches a donation row against a donor route identifier across all three
 * valid identifier levels: canonical donorId, parent-state ID (e.g. `de-state`),
 * or specific state-organ rule ID (e.g. `us-aid`).
 */
export function matchesDonorRouteId(
  donation: Pick<
    Donation,
    "donorId" | "donorNameHe" | "donorNameEn" | "donorParentId" | "rawDonorName" | "donorCountry"
  >,
  routeId: string
): boolean {
  const canonicalRouteId = resolveCanonicalDonorId(routeId)
  if (!canonicalRouteId) return false
  if (resolveCanonicalDonorId(donation.donorId) === canonicalRouteId) return true
  const resolved = resolveParentEntity(donation)
  return resolved.parentId === canonicalRouteId || resolved.funderRule?.id === canonicalRouteId
}

export function computeStandardizationAudit(donations: Donation[]): StandardizationAudit {
  const eligible = getHeadlineEligibleDonations(donations)
  const totalAmountILS = donations.reduce((s, d) => s + d.amountILS, 0)
  const headlineEligibleAmountILS = eligible.reduce((s, d) => s + d.amountILS, 0)

  const uniqueRaw = new Set<string>()
  const uniqueCanonical = new Set<string>()

  let matchedRows = 0
  let matchedAmount = 0
  let unmatchedRows = 0
  let unmatchedAmount = 0

  // Official type consistency per normalized raw donor name (mirrors verified-findings method)
  const officialTypesByRawName = new Map<
    string,
    { types: Set<string>; rows: number; amount: number }
  >()
  let missingOfficialTypeRows = 0

  for (const d of donations) {
    const normRaw = normalizeFunderName(d.rawDonorName || d.donorName)
    if (normRaw) uniqueRaw.add(normRaw)
    if (d.donorId) uniqueCanonical.add(d.donorId)

    const official = d.officialDonorType ? d.officialDonorType.trim() : ""
    if (!official) {
      missingOfficialTypeRows++
    }
    if (normRaw) {
      const acc = officialTypesByRawName.get(normRaw) ?? {
        types: new Set<string>(),
        rows: 0,
        amount: 0,
      }
      if (official) acc.types.add(official)
      acc.rows++
      acc.amount += d.amountILS
      officialTypesByRawName.set(normRaw, acc)
    }
  }

  let inconsistentDonorCount = 0
  let inconsistentRowCount = 0
  let inconsistentAmountILS = 0
  for (const entry of officialTypesByRawName.values()) {
    if (entry.types.size > 1) {
      inconsistentDonorCount++
      inconsistentRowCount += entry.rows
      inconsistentAmountILS += entry.amount
    }
  }

  // Category breakdown + Parent State Rollup (over headline-eligible rows to avoid outlier distortion)
  const catMap = new Map<
    StandardFunderCategory,
    { amountILS: number; rowCount: number; donors: Set<string> }
  >()
  const rollupMap = new Map<
    string,
    {
      parentId: string
      nameHe: string
      nameEn: string
      country: string
      kind: FunderKind
      totalAmountILS: number
      donationCount: number
      recipients: Set<string>
      recipientTotals: Map<string, { orgNumber: string; orgName: string; amountILS: number }>
      rawVariants: Set<string>
      organs: Map<
        string,
        { id: string; donorId: string; nameHe: string; nameEn: string; agency?: string; amountILS: number; donationCount: number }
      >
    }
  >()

  for (const d of eligible) {
    const { category, funderRule } = mapToStandardCategory(d)
    const isMatched =
      funderRule !== null ||
      d.attributionBasis === "canonical-verified" ||
      d.attributionBasis === "alias-dictionary"

    if (isMatched) {
      matchedRows++
      matchedAmount += d.amountILS
    } else {
      unmatchedRows++
      unmatchedAmount += d.amountILS
    }

    const catAcc = catMap.get(category) ?? {
      amountILS: 0,
      rowCount: 0,
      donors: new Set<string>(),
    }
    catAcc.amountILS += d.amountILS
    catAcc.rowCount += 1
    catAcc.donors.add(d.donorId || d.donorName)
    catMap.set(category, catAcc)

    // Parent state / supranational rollup
    const parent = resolveParentEntity(d)
    if (parent.parentId && parent.parentNameHe && parent.parentNameEn && parent.kind) {
      let grp = rollupMap.get(parent.parentId)
      if (!grp) {
        grp = {
          parentId: parent.parentId,
          nameHe: parent.parentNameHe,
          nameEn: parent.parentNameEn,
          country: parent.country ?? "",
          kind: parent.kind,
          totalAmountILS: 0,
          donationCount: 0,
          recipients: new Set<string>(),
          recipientTotals: new Map(),
          rawVariants: new Set<string>(),
          organs: new Map(),
        }
        rollupMap.set(parent.parentId, grp)
      }
      grp.totalAmountILS += d.amountILS
      grp.donationCount += 1
      const recKey = d.recipientOrgNumber || d.recipientOrganization
      if (recKey) {
        grp.recipients.add(recKey)
        const recAcc = grp.recipientTotals.get(recKey) ?? {
          orgNumber: d.recipientOrgNumber || recKey,
          orgName: d.recipientOrganization || recKey,
          amountILS: 0,
        }
        recAcc.amountILS += d.amountILS
        grp.recipientTotals.set(recKey, recAcc)
      }
      const normRaw = normalizeFunderName(d.rawDonorName || d.donorName)
      if (normRaw) grp.rawVariants.add(normRaw)

      const organId = parent.funderRule?.id ?? d.donorId
      const organNameHe = parent.funderRule?.nameHe ?? (d.donorNameHe || d.donorName)
      const organNameEn = parent.funderRule?.nameEn ?? (d.donorNameEn || d.donorName)
      const organAcc = grp.organs.get(organId) ?? {
        id: organId,
        donorId: d.donorId || organId,
        nameHe: organNameHe,
        nameEn: organNameEn,
        agency: parent.funderRule?.agency,
        amountILS: 0,
        donationCount: 0,
      }
      organAcc.amountILS += d.amountILS
      organAcc.donationCount += 1
      grp.organs.set(organId, organAcc)
    }
  }

  const orderedCategories: StandardFunderCategory[] = [
    "state",
    "supranational",
    "party-foundation",
    "faith-based",
    "ngo",
    "unclassified",
  ]
  const categories: CategoryBreakdownRow[] = orderedCategories.map((cat) => {
    const acc = catMap.get(cat)
    const amount = acc?.amountILS ?? 0
    return {
      category: cat,
      labelHe: STANDARD_CATEGORY_META[cat].labelHe,
      labelEn: STANDARD_CATEGORY_META[cat].labelEn,
      amountILS: amount,
      rowCount: acc?.rowCount ?? 0,
      donorCount: acc?.donors.size ?? 0,
      shareOfAmountPct:
        headlineEligibleAmountILS > 0
          ? Math.round((amount / headlineEligibleAmountILS) * 1000) / 10
          : 0,
    }
  })

  const parentRollups: ParentStateRollup[] = Array.from(rollupMap.values())
    .map((g) => ({
      parentId: g.parentId,
      nameHe: g.nameHe,
      nameEn: g.nameEn,
      country: g.country,
      kind: g.kind,
      totalAmountILS: g.totalAmountILS,
      donationCount: g.donationCount,
      recipientCount: g.recipients.size,
      rawVariantCount: g.rawVariants.size,
      organs: Array.from(g.organs.values()).sort((a, b) => b.amountILS - a.amountILS),
      topRecipients: Array.from(g.recipientTotals.values())
        .sort((a, b) => b.amountILS - a.amountILS)
        .slice(0, 5)
        .map((r) => ({
          orgNumber: r.orgNumber,
          orgName: r.orgName,
          amountILS: r.amountILS,
          sharePct:
            g.totalAmountILS > 0
              ? Math.round((r.amountILS / g.totalAmountILS) * 1000) / 10
              : 0,
        })),
    }))
    .sort((a, b) => b.totalAmountILS - a.totalAmountILS)

  return {
    totalRows: donations.length,
    totalAmountILS,
    headlineEligibleRows: eligible.length,
    headlineEligibleAmountILS,
    uniqueRawNames: uniqueRaw.size,
    uniqueCanonicalDonors: uniqueCanonical.size,
    coverageByAmountPct:
      headlineEligibleAmountILS > 0
        ? Math.round((matchedAmount / headlineEligibleAmountILS) * 1000) / 10
        : 0,
    coverageByRowsPct:
      eligible.length > 0 ? Math.round((matchedRows / eligible.length) * 1000) / 10 : 0,
    unmatchedRowCount: unmatchedRows,
    unmatchedAmountILS: unmatchedAmount,
    categories,
    parentRollups,
    officialTypeAudit: {
      inconsistentDonorCount,
      totalDistinctRawDonors: officialTypesByRawName.size,
      inconsistentRowCount,
      inconsistentRowPct:
        donations.length > 0 ? Math.round((inconsistentRowCount / donations.length) * 1000) / 10 : 0,
      inconsistentAmountILS,
      missingOfficialTypeRows,
    },
  }
}

// ── Dataset-Level Concentration (Civil Society Baseline) ──────────────────────

export interface DatasetConcentrationMetrics {
  basisRowCount: number
  basisAmountILS: number
  excludedOutlierRows: number
  recipientGini: number
  recipientHHI: number
  recipientTop1Pct: number
  recipientTop5Pct: number
  recipientTop10Pct: number
  donorGini: number
  donorHHI: number
  donorTop1Pct: number
  donorTop5Pct: number
  donorTop10Pct: number
  highSingleDonorDependencyOrgCount: number
  yoySpikeOrgCount: number
}

export function computeDatasetConcentration(donations: Donation[]): DatasetConcentrationMetrics {
  // Exclude structural outliers (Holocaust restitution + ZeroW reporting error)
  // AND manual-review-excluded rows so inequality metrics describe civil society accurately.
  const eligible = getHeadlineEligibleDonations(excludeStructuralOutliers(donations))
  const excludedOutlierRows = donations.length - eligible.length
  const basisAmountILS = eligible.reduce((s, d) => s + d.amountILS, 0)

  const orgTotals = new Map<string, number>()
  const donorTotals = new Map<string, number>()
  for (const d of eligible) {
    const orgKey = d.recipientOrgNumber || d.recipientOrganization
    if (orgKey) orgTotals.set(orgKey, (orgTotals.get(orgKey) ?? 0) + d.amountILS)
    const donorKey = d.donorId || d.donorName
    if (donorKey) donorTotals.set(donorKey, (donorTotals.get(donorKey) ?? 0) + d.amountILS)
  }

  const orgVals = Array.from(orgTotals.values())
  const donorVals = Array.from(donorTotals.values())
  const orgProfiles = computeOrgForensicIndex(donations)

  let highSingleDonorDependencyOrgCount = 0
  let yoySpikeOrgCount = 0
  for (const p of orgProfiles.values()) {
    if (p.headlineTotalILS >= 100_000 && p.topDonorSharePct >= 80 && p.donationCount >= 2) {
      highSingleDonorDependencyOrgCount++
    }
    if (p.yoySpike !== null) {
      yoySpikeOrgCount++
    }
  }

  return {
    basisRowCount: eligible.length,
    basisAmountILS,
    excludedOutlierRows,
    recipientGini: computeGini(orgVals),
    recipientHHI: computeHHI(orgVals),
    recipientTop1Pct: computeTopNSharePct(orgVals, 1),
    recipientTop5Pct: computeTopNSharePct(orgVals, 5),
    recipientTop10Pct: computeTopNSharePct(orgVals, 10),
    donorGini: computeGini(donorVals),
    donorHHI: computeHHI(donorVals),
    donorTop1Pct: computeTopNSharePct(donorVals, 1),
    donorTop5Pct: computeTopNSharePct(donorVals, 5),
    donorTop10Pct: computeTopNSharePct(donorVals, 10),
    highSingleDonorDependencyOrgCount,
    yoySpikeOrgCount,
  }
}

// ── Per-Organization Forensic Profile ─────────────────────────────────────────

export interface YoYSpikeFinding {
  year: number
  amountILS: number
  medianAnnualILS: number
  ratioToMedian: number
  activeYearsCount: number
  alternativeExplanationHe: string
  alternativeExplanationEn: string
}

export interface OrgForensicProfile {
  orgNumber: string
  orgName: string
  headlineTotalILS: number
  rawTotalILS: number
  donationCount: number
  reviewRowCount: number
  excludedAmountILS: number
  donorCount: number
  topDonorId: string | null
  topDonorNameHe: string | null
  topDonorNameEn: string | null
  topDonorSharePct: number
  topDonors: {
    donorId: string
    nameHe: string
    nameEn: string
    amountILS: number
    sharePct: number
  }[]
  donorHHI: number
  yoySpike: YoYSpikeFinding | null
  uniqueRawDonorVariants: number
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

export function computeOrgForensicIndex(donations: Donation[]): Map<string, OrgForensicProfile> {
  const byOrg = new Map<string, Donation[]>()
  for (const d of donations) {
    const key = d.recipientOrgNumber || d.recipientOrganization
    if (!key) continue
    const arr = byOrg.get(key)
    if (arr) arr.push(d)
    else byOrg.set(key, [d])
  }

  const out = new Map<string, OrgForensicProfile>()

  for (const [orgNumber, rows] of byOrg.entries()) {
    const orgName = rows[0]?.recipientOrganization || orgNumber
    let rawTotalILS = 0
    let headlineTotalILS = 0
    let reviewRowCount = 0
    let excludedAmountILS = 0
    const rawVariants = new Set<string>()
    const donorTotals = new Map<string, { nameHe: string; nameEn: string; amount: number }>()
    const yearlyTotals = new Map<number, number>()

    for (const d of rows) {
      rawTotalILS += d.amountILS
      const normRaw = normalizeFunderName(d.rawDonorName || d.donorName)
      if (normRaw) rawVariants.add(normRaw)

      if (d.manualReviewRequired) reviewRowCount++
      if (d.excludeFromHeadlineStats) {
        excludedAmountILS += d.amountILS
        continue
      }

      headlineTotalILS += d.amountILS
      const dKey = d.donorId || d.donorName
      const existing = donorTotals.get(dKey)
      if (existing) {
        existing.amount += d.amountILS
      } else {
        donorTotals.set(dKey, {
          nameHe: d.donorNameHe || d.donorName,
          nameEn: d.donorNameEn || d.donorName,
          amount: d.amountILS,
        })
      }

      if (d.year > 0) {
        yearlyTotals.set(d.year, (yearlyTotals.get(d.year) ?? 0) + d.amountILS)
      }
    }

    const donorEntries = Array.from(donorTotals.entries()).sort((a, b) => b[1].amount - a[1].amount)
    const top = donorEntries[0]
    const topDonorSharePct =
      top && headlineTotalILS > 0
        ? Math.round((top[1].amount / headlineTotalILS) * 1000) / 10
        : 0
    const donorHHI = computeHHI(donorEntries.map(([, v]) => v.amount))

    // Factual Year-over-Year spike detection: requires >= 3 active years, >= 500,000 ILS peak,
    // and peak >= 3x the median of other active years.
    let yoySpike: YoYSpikeFinding | null = null
    const yearEntries = Array.from(yearlyTotals.entries()).sort((a, b) => b[1] - a[1])
    if (yearEntries.length >= 3) {
      const [peakYear, peakAmount] = yearEntries[0]
      const otherYears = yearEntries.slice(1).map(([, amt]) => amt)
      const baselineMedian = median(otherYears)
      if (peakAmount >= 500_000 && baselineMedian > 0) {
        const ratio = Math.round((peakAmount / baselineMedian) * 10) / 10
        if (ratio >= 3) {
          yoySpike = {
            year: peakYear,
            amountILS: peakAmount,
            medianAnnualILS: Math.round(baselineMedian),
            ratioToMedian: ratio,
            activeYearsCount: yearEntries.length,
            alternativeExplanationHe:
              "זינוק שנתי מדווח אינו מעיד כשלעצמו על אי-סדרים; הוא עשוי לנבוע מדיווח מרוכז של מענק רב-שנתי, פעילות חירום, או שינוי מועד העברת תשלום.",
            alternativeExplanationEn:
              "A reported annual spike does not by itself indicate irregularity; it may reflect a multi-year grant booked in one period, emergency operations, or payment timing.",
          }
        }
      }
    }

    out.set(orgNumber, {
      orgNumber,
      orgName,
      headlineTotalILS,
      rawTotalILS,
      donationCount: rows.length,
      reviewRowCount,
      excludedAmountILS,
      donorCount: donorTotals.size,
      topDonorId: top?.[0] ?? null,
      topDonorNameHe: top?.[1].nameHe ?? null,
      topDonorNameEn: top?.[1].nameEn ?? null,
      topDonorSharePct,
      topDonors: donorEntries.slice(0, 5).map(([donorId, info]) => ({
        donorId,
        nameHe: info.nameHe,
        nameEn: info.nameEn,
        amountILS: info.amount,
        sharePct:
          headlineTotalILS > 0
            ? Math.round((info.amount / headlineTotalILS) * 1000) / 10
            : 0,
      })),
      donorHHI,
      yoySpike,
      uniqueRawDonorVariants: rawVariants.size,
    })
  }

  return out
}

// ── Per-Donor Forensic Profile (Fragmentation, Taxonomy, Parent, Concentration)

export interface DonorRawVariantStat {
  rawName: string
  count: number
  amountILS: number
  officialTypes: string[]
}

export interface DonorForensicProfile {
  donorId: string
  nameHe: string
  nameEn: string
  country: string | null
  standardCategory: StandardFunderCategory
  parentEntityId: string | null
  parentEntityNameHe: string | null
  parentEntityNameEn: string | null
  isStateOrgan: boolean
  funderRule: FunderRule | null
  headlineTotalILS: number
  rawTotalILS: number
  donationCount: number
  recipientCount: number
  topRecipientOrgNumber: string | null
  topRecipientName: string | null
  topRecipientSharePct: number
  topRecipients: {
    orgNumber: string
    orgName: string
    amountILS: number
    sharePct: number
  }[]
  recipientHHI: number
  rawVariants: DonorRawVariantStat[]
  officialTypesReported: string[]
  hasOfficialTypeConflict: boolean
  reviewRowCount: number
}

export function computeDonorForensicIndex(donations: Donation[]): Map<string, DonorForensicProfile> {
  const byDonor = new Map<string, Donation[]>()
  for (const d of donations) {
    const key = d.donorId || d.donorName
    if (!key) continue
    const arr = byDonor.get(key)
    if (arr) arr.push(d)
    else byDonor.set(key, [d])
  }

  const out = new Map<string, DonorForensicProfile>()

  for (const [donorId, rows] of byDonor.entries()) {
    const first = rows[0]
    let rawTotalILS = 0
    let headlineTotalILS = 0
    let reviewRowCount = 0
    let matchedRule: FunderRule | null = null
    let standardCategory: StandardFunderCategory = "unclassified"
    const officialTypesAll = new Set<string>()

    const variantMap = new Map<
      string,
      { rawName: string; count: number; amountILS: number; officialTypes: Set<string> }
    >()
    const recipientMap = new Map<string, { orgNumber: string; name: string; amount: number }>()

    for (const d of rows) {
      rawTotalILS += d.amountILS
      if (d.manualReviewRequired) reviewRowCount++

      const catInfo = mapToStandardCategory(d)
      if (!matchedRule && catInfo.funderRule) {
        matchedRule = catInfo.funderRule
        standardCategory = catInfo.category
      } else if (standardCategory === "unclassified" && catInfo.category !== "unclassified") {
        standardCategory = catInfo.category
      }

      const official = d.officialDonorType ? d.officialDonorType.trim() : ""
      if (official) officialTypesAll.add(official)

      const normRaw = normalizeFunderName(d.rawDonorName || d.donorName)
      if (normRaw) {
        const vAcc = variantMap.get(normRaw) ?? {
          rawName: normRaw,
          count: 0,
          amountILS: 0,
          officialTypes: new Set<string>(),
        }
        vAcc.count++
        vAcc.amountILS += d.amountILS
        if (official) vAcc.officialTypes.add(official)
        variantMap.set(normRaw, vAcc)
      }

      if (!d.excludeFromHeadlineStats) {
        headlineTotalILS += d.amountILS
        const orgKey = d.recipientOrgNumber || d.recipientOrganization
        if (orgKey) {
          const rAcc = recipientMap.get(orgKey) ?? {
            orgNumber: d.recipientOrgNumber,
            name: d.recipientOrganization,
            amount: 0,
          }
          rAcc.amount += d.amountILS
          recipientMap.set(orgKey, rAcc)
        }
      }
    }

    const parent = resolveParentEntity(first)
    const recipients = Array.from(recipientMap.values()).sort((a, b) => b.amount - a.amount)
    const topRec = recipients[0]
    const topRecipientSharePct =
      topRec && headlineTotalILS > 0
        ? Math.round((topRec.amount / headlineTotalILS) * 1000) / 10
        : 0
    const recipientHHI = computeHHI(recipients.map((r) => r.amount))

    const rawVariants: DonorRawVariantStat[] = Array.from(variantMap.values())
      .map((v) => ({
        rawName: v.rawName,
        count: v.count,
        amountILS: v.amountILS,
        officialTypes: Array.from(v.officialTypes).sort(),
      }))
      .sort((a, b) => b.amountILS - a.amountILS)

    const officialTypesReported = Array.from(officialTypesAll).sort()

    out.set(donorId, {
      donorId,
      nameHe: first.donorNameHe || first.donorName,
      nameEn: first.donorNameEn || first.donorName,
      country: first.donorCountry,
      standardCategory,
      parentEntityId: parent.parentId,
      parentEntityNameHe: parent.parentNameHe,
      parentEntityNameEn: parent.parentNameEn,
      isStateOrgan: parent.isStateOrgan,
      funderRule: matchedRule ?? parent.funderRule,
      headlineTotalILS,
      rawTotalILS,
      donationCount: rows.length,
      recipientCount: recipientMap.size,
      topRecipientOrgNumber: topRec?.orgNumber ?? null,
      topRecipientName: topRec?.name ?? null,
      topRecipientSharePct,
      topRecipients: recipients.slice(0, 5).map((r) => ({
        orgNumber: r.orgNumber,
        orgName: r.name,
        amountILS: r.amount,
        sharePct:
          headlineTotalILS > 0
            ? Math.round((r.amount / headlineTotalILS) * 1000) / 10
            : 0,
      })),
      recipientHHI,
      rawVariants,
      officialTypesReported,
      hasOfficialTypeConflict: officialTypesReported.length > 1,
      reviewRowCount,
    })
  }

  return out
}
