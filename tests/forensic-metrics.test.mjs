import test from "node:test"
import assert from "node:assert/strict"
import {
  computeGini,
  computeHHI,
  computeTopNSharePct,
  computeLiveMoneySummary,
  computeStandardizationAudit,
  computeDatasetConcentration,
  computeOrgForensicIndex,
  computeDonorForensicIndex,
  matchesDonorRouteId,
  SNAPSHOT_MONEY_SUMMARY,
} from "../lib/data/forensic-metrics.ts"
import { isValidOrgNumber } from "../lib/data/gov-supports.ts"

function makeDonation(overrides = {}) {
  return {
    id: "d-1",
    donorId: "eu",
    donorNameEn: "European Union",
    donorNameHe: "האיחוד האירופי",
    donorCountry: "eu",
    donorType: "eu",
    donorParentId: undefined,
    officialDonorType: "איחוד, ארגון או חבר של מדינות זרות",
    donorName: "האיחוד האירופי",
    rawDonorName: "האיחוד האירופי",
    recipientOrganization: "עמותת בדיקה",
    recipientOrgNumber: "580000001",
    amount: 100_000,
    amountILS: 100_000,
    currency: "שקל חדש",
    exchangeRate: 1,
    year: 2023,
    quarter: 1,
    donationDate: "2023-03-01",
    purpose: "פרויקט",
    conditions: null,
    category: null,
    source: {
      datasetName: "Foreign Political Entity Donations",
      datasetNameHe: "תרומות מישות מדינית זרה",
      provider: "data.gov.il",
      resourceId: "35cb40b5-3f13-4bca-9ce2-488085913107",
      url: "https://data.gov.il/dataset/donations",
    },
    integrityFlags: [],
    manualReviewRequired: false,
    excludeFromHeadlineStats: false,
    reliabilityLevel: 1,
    attributionBasis: "canonical-verified",
    ...overrides,
  }
}

test("computeGini, computeHHI, and computeTopNSharePct satisfy mathematical axioms", () => {
  // Perfect equality
  assert.equal(computeGini([100, 100, 100, 100]), 0)
  assert.equal(computeHHI([100, 100, 100, 100]), 2500)
  assert.equal(computeTopNSharePct([100, 100, 100, 100], 1), 25)

  // Single-source monopoly
  assert.equal(computeHHI([500_000]), 10000)
  assert.equal(computeTopNSharePct([500_000], 1), 100)

  // Scale invariance of Gini
  const g1 = computeGini([10, 20, 70, 900])
  const g2 = computeGini([1000, 2000, 7000, 90000])
  assert.equal(g1, g2)
  assert.ok(g1 > 0.5 && g1 < 1)

  // Empty / non-positive inputs
  assert.equal(computeGini([]), 0)
  assert.equal(computeHHI([]), 0)
  assert.equal(computeTopNSharePct([], 10), 0)
})

test("computeLiveMoneySummary returns snapshot fallback when empty and separates structural outliers live", () => {
  const fallback = computeLiveMoneySummary([])
  assert.equal(fallback.isLive, false)
  assert.equal(fallback.totalAll, SNAPSHOT_MONEY_SUMMARY.totalAll)

  const live = computeLiveMoneySummary([
    makeDonation({ id: "1", recipientOrganization: "הקרן לרווחת נפגעי השואה", recipientOrgNumber: "580185700", amountILS: 5_000_000, year: 2020 }),
    makeDonation({ id: "2", recipientOrganization: "רובין פוד", recipientOrgNumber: "580600000", amountILS: 2_000_000, year: 2022 }),
    makeDonation({ id: "3", recipientOrganization: "עמותה רגילה א", recipientOrgNumber: "580000001", amountILS: 600_000, year: 2024 }),
    makeDonation({ id: "4", recipientOrganization: "עמותה רגילה ב", recipientOrgNumber: "580000002", amountILS: 400_000, year: 2025 }),
  ])

  assert.equal(live.isLive, true)
  assert.equal(live.totalAll, 8_000_000)
  assert.equal(live.holocaustFund, 5_000_000)
  assert.equal(live.holocaustRows, 1)
  assert.equal(live.zeroWRow, 2_000_000)
  assert.equal(live.zeroWRows, 1)
  assert.equal(live.restOfCivilSociety, 1_000_000)
  assert.equal(live.ngos, 4)
  assert.equal(live.rows, 4)
  assert.equal(live.years, "2020–2025")
})

test("computeStandardizationAudit aggregates German state organs under de-state while keeping Heinrich Böll independent", () => {
  const donations = [
    makeDonation({
      id: "de-1",
      donorId: "de-foreign",
      donorNameHe: "משרד החוץ הגרמני",
      donorNameEn: "German Federal Foreign Office",
      rawDonorName: "משרד החוץ הגרמני",
      donorType: "government",
      officialDonorType: "מדינה זרה",
      amountILS: 300_000,
    }),
    makeDonation({
      id: "de-2",
      donorId: "de-embassy",
      donorNameHe: "שגרירות גרמניה",
      donorNameEn: "German Embassy",
      rawDonorName: "שגרירות גרמניה",
      donorType: "embassy",
      officialDonorType: "אורגן, רשות או נציגות של מדינה זרה או של איחוד מדינות זרות",
      amountILS: 200_000,
    }),
    makeDonation({
      id: "de-3",
      donorId: "de-foreign",
      donorNameHe: "משרד החוץ הגרמני",
      donorNameEn: "German Federal Foreign Office",
      rawDonorName: "משרד החוץ הגרמני",
      donorType: "government",
      // Deliberate conflicting official type for the same spelling
      officialDonorType: "אורגן, רשות או נציגות של מדינה זרה או של איחוד מדינות זרות",
      amountILS: 100_000,
    }),
    makeDonation({
      id: "boll-1",
      donorId: "heinrich-boell",
      donorNameHe: "קרן היינריך בל",
      donorNameEn: "Heinrich Böll Foundation",
      rawDonorName: "קרן היינריך בל",
      donorType: "political_foundation",
      officialDonorType: "תאגיד שהוקם בחיקוק של אחד מהגופים הנ\"ל",
      amountILS: 400_000,
    }),
    makeDonation({
      id: "unknown-1",
      donorId: "unknown-donor",
      donorNameHe: "גוף לא מוכר בע״מ",
      donorNameEn: "Unknown Entity",
      rawDonorName: "גוף לא מוכר בע״מ",
      donorType: "other",
      attributionBasis: "needs-manual-review",
      amountILS: 100_000,
    }),
  ]

  const audit = computeStandardizationAudit(donations)
  const deRollup = audit.parentRollups.find((r) => r.parentId === "de-state")
  assert.ok(deRollup, "Expected de-state parent rollup")
  assert.equal(deRollup.totalAmountILS, 600_000, "Only state organs should roll up into de-state (not Heinrich Böll)")
  assert.equal(deRollup.organs.length, 2)
  assert.ok(deRollup.organs.every((o) => typeof o.donorId === "string" && o.donorId.length > 0))
  assert.ok(deRollup.topRecipients.length > 0)
  assert.ok(deRollup.topRecipients.reduce((s, r) => s + r.sharePct, 0) <= 100.1)

  // Heinrich Böll must NOT appear as a parent state rollup
  assert.equal(audit.parentRollups.find((r) => r.parentId === "de-boell"), undefined)

  // Official type conflict detected for "משרד החוץ הגרמני"
  assert.equal(audit.officialTypeAudit.inconsistentDonorCount, 1)
  assert.equal(audit.officialTypeAudit.inconsistentRowCount, 2)

  // Coverage excludes the unmatched row
  assert.equal(audit.unmatchedRowCount, 1)
  assert.equal(audit.unmatchedAmountILS, 100_000)
  assert.ok(audit.coverageByAmountPct > 90)
})

test("computeOrgForensicIndex calculates single-donor dependency, HHI, and YoY spikes with neutral caveats", () => {
  const donations = [
    makeDonation({ id: "1", recipientOrgNumber: "580111111", donorId: "eu", amountILS: 100_000, year: 2021 }),
    makeDonation({ id: "2", recipientOrgNumber: "580111111", donorId: "eu", amountILS: 120_000, year: 2022 }),
    makeDonation({ id: "3", recipientOrgNumber: "580111111", donorId: "eu", amountILS: 800_000, year: 2023 }),
    makeDonation({ id: "4", recipientOrgNumber: "580111111", donorId: "de-foreign", amountILS: 80_000, year: 2023 }),
  ]

  const index = computeOrgForensicIndex(donations)
  const org = index.get("580111111")
  assert.ok(org)
  assert.equal(org.headlineTotalILS, 1_100_000)
  assert.equal(org.donorCount, 2)
  assert.equal(org.topDonorId, "eu")
  assert.ok(org.topDonorSharePct > 90)
  assert.ok(org.donorHHI > 8500)
  assert.equal(org.topDonors.length, 2)
  assert.equal(org.topDonors[0].donorId, "eu")
  assert.ok(org.topDonors[0].amountILS >= org.topDonors[1].amountILS)

  // YoY spike in 2023 (880k vs median of [100k, 120k] = 110k -> 8x)
  assert.ok(org.yoySpike, "Expected factual YoY spike in 2023")
  assert.equal(org.yoySpike.year, 2023)
  assert.equal(org.yoySpike.ratioToMedian, 8)
  assert.ok(org.yoySpike.alternativeExplanationHe.length > 20)
  assert.ok(org.yoySpike.alternativeExplanationEn.length > 20)

  const conc = computeDatasetConcentration(donations)
  assert.equal(conc.highSingleDonorDependencyOrgCount, 1)
  assert.equal(conc.yoySpikeOrgCount, 1)
})

test("computeDonorForensicIndex tracks verbatim spelling fragmentation and official type conflicts", () => {
  const donations = [
    makeDonation({
      id: "1",
      donorId: "eu",
      rawDonorName: "האיחוד האירופי",
      officialDonorType: "איחוד, ארגון או חבר של מדינות זרות",
      recipientOrgNumber: "580111111",
      amountILS: 400_000,
    }),
    makeDonation({
      id: "2",
      donorId: "eu",
      rawDonorName: "European Union",
      officialDonorType: "מדינה זרה",
      recipientOrgNumber: "580222222",
      amountILS: 100_000,
    }),
  ]

  const index = computeDonorForensicIndex(donations)
  const eu = index.get("eu")
  assert.ok(eu)
  assert.equal(eu.standardCategory, "supranational")
  assert.equal(eu.rawVariants.length, 2)
  assert.equal(eu.hasOfficialTypeConflict, true)
  assert.equal(eu.topRecipientSharePct, 80)
  assert.equal(eu.recipientHHI, 6800) // 80^2 + 20^2 = 6400 + 400
  assert.equal(eu.topRecipients.length, 2)
  assert.equal(eu.topRecipients[0].orgNumber, "580111111")
  assert.equal(eu.topRecipients[0].sharePct, 80)
  assert.equal(eu.topRecipients[1].sharePct, 20)
})

test("matchesDonorRouteId matches canonical donorId, parent-state ID, and organ rule ID", () => {
  const usaid = makeDonation({
    donorId: "usa-gov",
    rawDonorName: "USAID",
    donorNameHe: "USAID",
    donorNameEn: "USAID",
    donorCountry: "usa",
  })
  assert.equal(matchesDonorRouteId(usaid, "usa-gov"), true)
  assert.equal(matchesDonorRouteId(usaid, "us-state"), true)
  assert.equal(matchesDonorRouteId(usaid, "us-aid"), true)
  assert.equal(matchesDonorRouteId(usaid, "de-state"), false)
})

test("isValidOrgNumber enforces strict 5-12 digit NGO numbers and rejects SQL injection attempts", () => {
  assert.equal(isValidOrgNumber("580185700"), true)
  assert.equal(isValidOrgNumber(" 580151116 "), true)
  assert.equal(isValidOrgNumber("580151116' OR '1'='1"), false)
  assert.equal(isValidOrgNumber("abc"), false)
  assert.equal(isValidOrgNumber("123"), false)
})

