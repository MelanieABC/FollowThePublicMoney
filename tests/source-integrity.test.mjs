import test from "node:test"
import assert from "node:assert/strict"

import { isNoDonation } from "../lib/data/donor-canonicalization.ts"
import {
  buildDonationIntegrity,
  FOREIGN_DONATIONS_OFFICIAL_SOURCE,
  getHeadlineEligibleDonations,
} from "../lib/data/source-integrity.ts"

test("no-donation reports include common registrar text variants", () => {
  const variants = [
    "אין",
    "אין תרומה",
    "אין תרומות",
    "לא קיבלנו תרומות מישות זרה",
    "לא קיבלנו תרומה מישות זרה",
    "לא קיבלנו תרומות מישות מדינית זרה",
  ]

  for (const variant of variants) {
    assert.equal(isNoDonation(variant), true, variant)
  }
})

test("large official donation rows are retained but excluded from headline stats", () => {
  const integrity = buildDonationIntegrity({
    id: "d-10806",
    rawDonorName: "האיחוד האירופי European Comission",
    donorName: "האיחוד האירופי",
    amountILS: 2_465_183_984,
    matchedByRule: true,
    donorCountry: "eu",
  })

  assert.equal(integrity.source, FOREIGN_DONATIONS_OFFICIAL_SOURCE)
  assert.equal(integrity.manualReviewRequired, true)
  assert.equal(integrity.excludeFromHeadlineStats, true)
  assert.equal(integrity.reliabilityLevel, 5)
  assert.equal(integrity.flags.some((flag) => flag.code === "official_amount_outlier"), true)
})

test("headline eligible helper keeps ordinary official rows and removes review rows", () => {
  const ordinary = {
    id: "d-1",
    amountILS: 25_000,
    excludeFromHeadlineStats: false,
  }
  const review = {
    id: "d-10806",
    amountILS: 2_465_183_984,
    excludeFromHeadlineStats: true,
  }

  assert.deepEqual(getHeadlineEligibleDonations([ordinary, review]), [ordinary])
})
