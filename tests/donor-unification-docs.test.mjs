import test from "node:test"
import assert from "node:assert/strict"

import { matchDonorToRule, matchRules } from "../lib/data/docs-data.ts"
import {
  resolveCanonicalEntity,
  UNIFICATION_RULES,
} from "../lib/data/donor-canonicalization.ts"
import { FUNDER_RULES, matchFunder } from "../lib/data/funder-unification.ts"

test("docs-data and donor-canonicalization derive from the single source of truth", () => {
  assert.equal(matchRules.length, FUNDER_RULES.length)
  assert.equal(UNIFICATION_RULES.length, FUNDER_RULES.length)
})

test("documented donor matching agrees 100% with canonical resolution and funder-unification", () => {
  const samples = [
    ["Open Society Foundations", "priv-osf"],
    ["Ford Foundation", "priv-ford"],
    ["Diakonia", "faith-diakonia"],
    ["USAID", "us-aid"],
    ["New Israel Fund", "ngo-nif"],
    ["האיחוד האירופי", "eu"],
    ["Heinrich Boell Stiftung", "de-boell"],
  ]

  for (const [raw, expectedId] of samples) {
    assert.equal(matchFunder(raw).rule?.id, expectedId, `matchFunder(${raw})`)
    assert.equal(matchDonorToRule(raw)?.id, expectedId, `matchDonorToRule(${raw})`)
    assert.equal(resolveCanonicalEntity(raw).id, expectedId, `resolveCanonicalEntity(${raw})`)
  }
})
