// Cross-source entity resolution.
//
// Every donor-name string below was taken verbatim from the live data.gov.il
// foreign-donations dataset (resource 35cb40b5-3f13-4bca-9ce2-488085913107),
// sampled 2026-09-18 over 5,000 records / 1,467 unique donor names.
//
// Run: node --experimental-strip-types --import ./tests/ts-resolve-hook-register.mjs tests/cross-source-entity-resolution.test.mjs

import assert from "node:assert/strict"
import test from "node:test"

import { resolveCanonicalEntity } from "../lib/data/donor-canonicalization.ts"
import {
  normalizeSourceText,
  normalizeEntityName,
  foldHebrewAcronymMark,
} from "../lib/data/entity-matching.ts"

// ─────────────────────────────────────────────────────────────────────────────
// The publisher substitutes '~' for BOTH the Hebrew gershayim and the comma.
// Confirmed in the live feed: 94 unique names / 287 rows / 37,267,660 ILS.
// Even the amount column is named "סכום התרומה בש~ח".
// ─────────────────────────────────────────────────────────────────────────────
test("tilde stands in for a quote inside a Hebrew acronym", () => {
  assert.equal(normalizeSourceText("שגרירות ארה~ב"), 'שגרירות ארה"ב')
  assert.equal(normalizeSourceText("האו~ם"), 'האו"ם')
  assert.equal(normalizeSourceText("בית חב~ד גרמניה"), 'בית חב"ד גרמניה')
})

test("tilde stands in for a comma in Latin-script names", () => {
  assert.equal(
    normalizeSourceText("Federal Department of Foreign Affairs~ Switzerland"),
    "Federal Department of Foreign Affairs, Switzerland"
  )
  assert.equal(
    normalizeSourceText("BMBWF - Austrian Federal Ministry of Education~ Science and Research"),
    "BMBWF - Austrian Federal Ministry of Education, Science and Research"
  )
})

test("the real gershayim character normalizes to the same form as the tilde", () => {
  // The dataset contains both encodings of the same entity.
  assert.equal(
    normalizeSourceText("נציבות האו״ם לפליטים"),
    normalizeSourceText("נציבות האו~ם לפליטים")
  )
})

// ─────────────────────────────────────────────────────────────────────────────
// Entity fragmentation: one real-world body, many reported spellings.
// ─────────────────────────────────────────────────────────────────────────────
test("UNHCR variants from the live feed resolve to one canonical entity", () => {
  const variants = [
    "נציבות האו~ם לפליטים",
    "נציבות האו״ם לפליטים",
    "UNHCR נציבות האו~ם לפליטים",
    "נציבות האו~ם לפליטים - UNHCR",
    "נציבות האו~ם לפליטים UNHCR",
  ]
  const ids = new Set(variants.map((v) => resolveCanonicalEntity(v).id))
  assert.equal(ids.size, 1, `expected one canonical id, got ${[...ids].join(", ")}`)
})

test("UNDP variants from the live feed resolve to one canonical entity", () => {
  const variants = [
    "ארגון UNDP תוכנית הפיתוח של האו~מ",
    "ארגון UNDP -תוכנית הפיתוח של האו~מ",
    "ארגון UNDP - תוכנית הפיתוח של האו~מ",
    "ארגון UNDP או~ם",
    "ארגון UNDP של האו~מ",
    "ארגון האו~מ UNDP",
  ]
  const ids = new Set(variants.map((v) => resolveCanonicalEntity(v).id))
  assert.equal(ids.size, 1, `expected one canonical id, got ${[...ids].join(", ")}`)
})

test("US embassy variants from the live feed resolve to one canonical entity", () => {
  const variants = [
    "שגרירות ארה~ב",
    "שגרירות ארה~ב בישראל",
    "שגרירות ארה~ב בתל אביב",
  ]
  const ids = new Set(variants.map((v) => resolveCanonicalEntity(v).id))
  assert.equal(ids.size, 1, `expected one canonical id, got ${[...ids].join(", ")}`)
})

// ─────────────────────────────────────────────────────────────────────────────
// Suffix stripping must not collapse genuinely different entities.
// Guards the bidirectional-substring weakness in the IRS 990 matcher.
// ─────────────────────────────────────────────────────────────────────────────
test("a comma-separated legal suffix is stripped like a space-separated one", () => {
  // "Ford Foundation, Inc." and "Ford Foundation" are the same body. The comma
  // form is common in IRS 990 filings, which is where this matcher is aimed.
  assert.equal(normalizeEntityName("Ford Foundation, Inc."), normalizeEntityName("Ford Foundation"))
})

test("Hebrew registered-association suffixes are stripped in both encodings", () => {
  const plain = normalizeEntityName("הקרן החדשה לישראל")
  assert.equal(normalizeEntityName('הקרן החדשה לישראל (ע"ר)'), plain)
  assert.equal(normalizeEntityName("הקרן החדשה לישראל (ע~ר)"), plain)
  assert.equal(normalizeEntityName("הקרן החדשה לישראל (ע״ר)"), plain)
})

// ─────────────────────────────────────────────────────────────────────────────
// Acronym-mark folding: the feed writes the gershayim as ", ״, ~ or as nothing.
// The bare spelling is the most valuable: "נציבות האום לפליטים" alone carries
// 30,954,689 ILS and matched no rule before the fold.
// ─────────────────────────────────────────────────────────────────────────────
test("every ENCODING of the mark resolves to the same entity", () => {
  // The property that matters: ", ״ and ~ are three encodings of one character,
  // so they must not produce three different entities. Asserted relative to the
  // marked spelling rather than a hardcoded id, so this keeps testing the
  // encoding question even if the grouping rules change.
  const marked = resolveCanonicalEntity('נציבות האו"ם לפליטים').id
  assert.equal(resolveCanonicalEntity("נציבות האו~ם לפליטים").id, marked)
  assert.equal(resolveCanonicalEntity("נציבות האו״ם לפליטים").id, marked)
})

// OPEN ISSUE, deliberately recorded rather than "fixed".
//
// The bare spelling carries no acronym mark, so it misses the documented-rules
// pass (whose pattern is `או"ם`, with the mark) and falls through to the granular
// UNHCR rule, while the marked spellings group as un-org. The same organisation
// therefore sits in two dashboard buckets, and 30,954,689 ILS rides on the bare
// spelling alone.
//
// The obvious fix — matching documented patterns mark-insensitively — was tried
// and REVERTED: measured against the committed code over the live feed, it
// re-attributed 1,401 rows / 289,928,687 ILS, collapsing specific entities into
// generic buckets (Norwegian Refugee Council -> norway-gov, UNDP -> un-org,
// שגרירות גרמניה -> germany-gov). Widening the generic documented patterns lets
// them outrank the specific rules. A correct fix has to add the bare spelling to
// the specific rules, not loosen the generic matcher.
test("bare and marked UNHCR spellings unify to the same canonical entity (un-unhcr)", () => {
  assert.equal(resolveCanonicalEntity("נציבות האום לפליטים").id, "un-unhcr")
  assert.equal(resolveCanonicalEntity('נציבות האו"ם לפליטים').id, "un-unhcr")
})

test("the geresh is NOT folded — it marks a foreign consonant, not an acronym", () => {
  // Regression: folding the geresh turned "צ'כיה" into "צכיה", which let
  // "ממשלת צכיה" match the rule for "שגרירות צ'כיה" — right country, wrong
  // institution. A government is not an embassy.
  assert.equal(foldHebrewAcronymMark("צ'כיה"), "צ'כיה")
  assert.notEqual(resolveCanonicalEntity("ממשלת צכיה").id, "czechia-embassy")
})

// KNOWN LIMITATION, asserted so a future change has to make a deliberate choice.
//
// EN_SUFFIXES strips "Foundation", "Association" and "Company" — words that are
// frequently the substantive part of a name, not a legal form. So "Ford
// Foundation" and "Ford Motor Company" both reduce to a bare "ford" and compare
// EQUAL. Combined with the bidirectional `includes()` in
// lib/data/irs990.ts:197-207, that is a live false-positive risk for US donor
// matching. Narrowing the list is a separate, reviewable change.
test("DOCUMENTS a known false-positive: substantive nouns are over-stripped", () => {
  assert.equal(
    normalizeEntityName("Ford Foundation"),
    normalizeEntityName("Ford Company"),
    "if this now differs, the suffix list was narrowed — update this test and the irs990 matcher note"
  )
})
