import test from "node:test"
import assert from "node:assert/strict"
import {
  CURATED_DISAMBIGUATION_PAIRS,
  calculateStringSimilarity,
} from "../lib/data/donor-disambiguation.ts"
import { isNoDonation } from "../lib/data/donor-canonicalization.ts"
import {
  FUNDER_RULE_BY_ID,
  matchFunder,
} from "../lib/data/funder-unification.ts"

test("calculateStringSimilarity returns 100 for identical normalized names and 0 for empty input", () => {
  assert.equal(calculateStringSimilarity("Ford Foundation", "ford foundation"), 100)
  assert.equal(calculateStringSimilarity("", "Ford Foundation"), 0)
  assert.equal(calculateStringSimilarity("   ", "   "), 0)
})

test("calculateStringSimilarity scores close spelling variants higher than unrelated entities", () => {
  const close = calculateStringSimilarity("European Union", "European Union Delegation")
  const unrelated = calculateStringSimilarity("European Union", "Japan International Cooperation")
  assert.ok(close > unrelated, `Expected close (${close}) > unrelated (${unrelated})`)
  assert.ok(close >= 0 && close <= 100)
  assert.ok(unrelated >= 0 && unrelated <= 100)
})

test("CURATED_DISAMBIGUATION_PAIRS only contains distinct canonical pairs with 0 false collisions", () => {
  assert.ok(CURATED_DISAMBIGUATION_PAIRS.length >= 5)
  const seenPairs = new Set()
  for (const pair of CURATED_DISAMBIGUATION_PAIRS) {
    assert.notEqual(pair.idA, pair.idB, "Pair must connect two distinct canonical IDs")
    const pairKey = [pair.idA, pair.idB].sort().join("::")
    assert.ok(!seenPairs.has(pairKey), `Duplicate curated pair: ${pairKey}`)
    seenPairs.add(pairKey)
    assert.ok(pair.similarity > 0 && pair.similarity <= 100)
    assert.ok(pair.whyDifferentHe.trim().length > 10)
    assert.ok(pair.whyDifferentEn.trim().length > 10)

    const ruleA = FUNDER_RULE_BY_ID.get(pair.idA)
    const ruleB = FUNDER_RULE_BY_ID.get(pair.idB)
    assert.ok(ruleA, `Missing canonical rule for idA=${pair.idA}`)
    assert.ok(ruleB, `Missing canonical rule for idB=${pair.idB}`)

    // Regression guard: evidence strings for A must never resolve to B, and vice versa
    for (const sample of ruleA.evidence) {
      assert.equal(
        matchFunder(sample).rule?.id,
        ruleA.id,
        `Collision: evidence "${sample}" for ${ruleA.id} resolved to ${matchFunder(sample).rule?.id}`
      )
    }
    for (const sample of ruleB.evidence) {
      assert.equal(
        matchFunder(sample).rule?.id,
        ruleB.id,
        `Collision: evidence "${sample}" for ${ruleB.id} resolved to ${matchFunder(sample).rule?.id}`
      )
    }
  }
})

test("zero-donation statutory phrases are flagged by isNoDonation while real donors pass through", () => {
  assert.equal(isNoDonation("אין תרומה"), true)
  assert.equal(isNoDonation("לא התקבלו תרומות"), true)
  assert.equal(isNoDonation("האיחוד האירופי"), false)
  assert.equal(isNoDonation("Konrad Adenauer Foundation"), false)
})
