import test from "node:test"
import assert from "node:assert/strict"
import {
  matchFunder,
  normalizeFunderName,
  FUNDER_RULES,
  FUNDER_RULE_BY_ID,
  LEGACY_DONOR_ID_ALIASES,
  resolveCanonicalDonorId,
} from "../lib/data/funder-unification.ts"

// Every string below is a real spelling from the live feed
// (resource 35cb40b5-3f13-4bca-9ce2-488085913107, snapshot 2026-09-21, 13,804 rows).

// ─────────────────────────────────────────────────────────────────────────────
// The governing rule: a rule unifies spellings of ONE body. It must never merge
// two bodies that merely share a country.
// ─────────────────────────────────────────────────────────────────────────────

test("two German bodies that are NOT the same entity stay separate", () => {
  // A party foundation and a Protestant church agency are both German-linked.
  // Merging them under "Germany" would destroy the distinction that matters.
  const boell = matchFunder("Heinrich Boell Stiftung").rule
  const bread = matchFunder("Bread for the World").rule
  const state = matchFunder("ממשלת גרמניה").rule

  assert.equal(boell?.country, "DE")
  assert.equal(bread?.country, "DE")
  assert.equal(state?.country, "DE")

  assert.notEqual(boell.id, bread.id)
  assert.notEqual(boell.id, state.id)
  assert.notEqual(bread.id, state.id)
})

test("independent bodies carry no parentId, state organs do", () => {
  // A party foundation is publicly funded but legally independent — it is not an
  // organ of the state and must not roll up into it.
  for (const id of ["de-adenauer", "de-ebert", "de-boell", "de-luxemburg", "de-naumann", "de-seidel"]) {
    const rule = FUNDER_RULES.find((r) => r.id === id)
    assert.ok(rule, `${id} should exist`)
    assert.equal(rule.parentId, undefined, `${id} is independent — must have no parentId`)
    assert.equal(rule.kind, "party-foundation")
  }
  // A ministry or embassy IS an organ of the state.
  for (const id of ["de-interior", "de-foreign", "de-embassy"]) {
    assert.equal(FUNDER_RULES.find((r) => r.id === id)?.parentId, "de-state")
  }
})

test("every parentId points at a rule that exists", () => {
  const ids = new Set(FUNDER_RULES.map((r) => r.id))
  for (const rule of FUNDER_RULES) {
    if (rule.parentId) assert.ok(ids.has(rule.parentId), `${rule.id} → missing parent ${rule.parentId}`)
  }
})

test("no two rules share an id", () => {
  const ids = FUNDER_RULES.map((r) => r.id)
  assert.equal(new Set(ids).size, ids.length)
})

// ─────────────────────────────────────────────────────────────────────────────
// Spellings of one body DO unify.
// ─────────────────────────────────────────────────────────────────────────────

test("the German state unifies across its spellings", () => {
  const ids = ["ממשלת גרמניה", "גרמניה"].map((n) => matchFunder(n).rule?.id)
  assert.deepEqual(new Set(ids), new Set(["de-state"]))
})

test("the EU unifies across spellings including source misspellings", () => {
  // "האירופאי"/"האורופי" and "Comission" are the publisher's typos, not ours.
  const names = [
    "האיחוד האירופי",
    "האיחוד האירופאי",
    "האיחוד האורופי",
    "The European Commission",
    "האיחוד האירופי European Comission",
    "EU",
  ]
  for (const n of names) assert.equal(matchFunder(n).rule?.id, "eu", n)
})

test("the US embassy unifies, including the AMERICAN EMBBASY typo", () => {
  // That single misspelled row carries 56,359,359 ILS. Without the alternative
  // it is invisible to any search for the embassy.
  for (const n of ['שגרירות ארה"ב', "שגרירות ארצות הברית", "AMERICAN EMBBASY"]) {
    assert.equal(matchFunder(n).rule?.id, "us-embassy", n)
  }
})

test("UNHCR unifies across all four encodings of the acronym mark", () => {
  // The mark appears as ", ״, ~ or is omitted entirely; the bare spelling alone
  // carries roughly 31M ILS.
  for (const n of ['נציבות האו"ם לפליטים', "נציבות האום לפליטים", "נציבות האו~ם לפליטים", "UNHCR"]) {
    assert.equal(matchFunder(n).rule?.id, "un-unhcr", n)
  }
})

test("Qatar unifies across four spellings including the מדית typo", () => {
  for (const n of ["מדינת קטר", "נסיכות קטר", "משרד הספורט - מדינת קטר", "משרד הספורט - מדית קטר"]) {
    assert.equal(matchFunder(n).rule?.id, "qa-state", n)
  }
})

test("the British adjective form matches", () => {
  // Regression: a pattern of /בריטני/ alone missed "הבריטי" (no nun), losing
  // 22,270,318 ILS across 40 rows.
  assert.equal(matchFunder("משרד החוץ הבריטי").rule?.id, "gb-state")
  assert.equal(matchFunder("British Embassy").rule?.id, "gb-state")
})

// ─────────────────────────────────────────────────────────────────────────────
// Specific agencies must not be swallowed by the broader rule for their state.
// ─────────────────────────────────────────────────────────────────────────────

test("German ministries resolve to themselves, not to the general state rule", () => {
  assert.equal(matchFunder("משרד הפנים הגרמני").rule?.id, "de-interior")
  assert.equal(matchFunder("משרד החוץ הגרמני").rule?.id, "de-foreign")
  assert.equal(matchFunder("שגרירות גרמניה").rule?.id, "de-embassy")
})

test("USAID and the State Department stay distinct from each other", () => {
  assert.equal(matchFunder("USAID").rule?.id, "us-aid")
  assert.equal(matchFunder("U.S Government A.I.D").rule?.id, "us-aid")
  assert.equal(matchFunder("USA STATE DEPARTMENT").rule?.id, "us-state-dept")
})

test("a named UN agency beats the generic UN rule", () => {
  assert.equal(matchFunder("UNDP").rule?.id, "un-undp")
  assert.equal(matchFunder("World Health Organization").rule?.id, "un-other")
})

// ─────────────────────────────────────────────────────────────────────────────
// Normalization and honest non-matching.
// ─────────────────────────────────────────────────────────────────────────────

test("tilde normalization handles both meanings", () => {
  // Between Hebrew letters it is a gershayim; elsewhere it is a comma.
  assert.equal(normalizeFunderName("שגרירות ארה~ב"), 'שגרירות ארה"ב')
  assert.equal(
    normalizeFunderName("Federal Department of Foreign Affairs~ Switzerland"),
    "Federal Department of Foreign Affairs, Switzerland"
  )
})

test("an unknown funder returns no rule and keeps its reported name", () => {
  const m = matchFunder("Some Foundation We Have Never Seen")
  assert.equal(m.rule, null)
  assert.equal(m.reportedName, "Some Foundation We Have Never Seen")
})

test("the raw reported name is always preserved for audit", () => {
  const m = matchFunder("שגרירות ארה~ב")
  assert.equal(m.rule?.id, "us-embassy")
  assert.equal(m.reportedName, 'שגרירות ארה"ב')
})

test("every rule documents the evidence that motivated it and every evidence string resolves to its own rule", () => {
  // The methodology page renders these. A rule with no evidence is an assertion,
  // and an evidence string swallowed by an earlier rule is an ordering bug.
  for (const rule of FUNDER_RULES) {
    assert.ok(rule.evidence.length > 0, `${rule.id} has no evidence`)
    for (const sample of rule.evidence) {
      const m = matchFunder(sample)
      assert.equal(
        m.rule?.id,
        rule.id,
        `Evidence "${sample}" on rule "${rule.id}" resolved to "${m.rule?.id ?? "UNMATCHED"}" instead`
      )
    }
  }
})

test("every legacy donor ID alias points to an existing canonical rule", () => {
  for (const [legacyId, canonicalId] of Object.entries(LEGACY_DONOR_ID_ALIASES)) {
    assert.ok(
      FUNDER_RULE_BY_ID.has(canonicalId),
      `Legacy alias "${legacyId}" points to unknown canonical ID "${canonicalId}"`
    )
    assert.equal(resolveCanonicalDonorId(legacyId), canonicalId)
  }
  assert.equal(resolveCanonicalDonorId("de-state"), "de-state")
})

test("statutory zero-donation filings are separated before donor matching", () => {
  for (const phrase of ["", "אין", "אין תרומה", "לא התקבלו תרומות", "לא קיבלנו תרומה מישות מדינית זרה", "-", "0"]) {
    const m = matchFunder(phrase)
    assert.equal(m.isNoDonation, true, `Expected isNoDonation=true for "${phrase}"`)
    assert.equal(m.rule, null)
  }
})

test("independent Swedish, Norwegian, EU, and US bodies stay separate from sovereign states", () => {
  assert.equal(matchFunder("DIAKONIA ארגון דיאקוניא השוודי").rule?.id, "faith-diakonia")
  assert.equal(matchFunder("כנסיית שוודיה").rule?.id, "faith-church-of-sweden")
  assert.equal(matchFunder("המועצה הנורווגית לפליטים").rule?.id, "ngo-nrc")
  assert.equal(matchFunder("European Endowment for Democracy").rule?.id, "ngo-eed")
  assert.equal(matchFunder("National Endowment for Democracy").rule?.id, "ngo-ned")
})
