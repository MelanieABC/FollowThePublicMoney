import test from "node:test"
import assert from "node:assert/strict"

import { matchDonorToRule } from "../lib/data/docs-data.ts"
import { resolveCanonicalEntity } from "../lib/data/donor-canonicalization.ts"

test("documented donor matching prefers specific documentation rules over generic category rules", () => {
  assert.equal(matchDonorToRule("Open Society Foundations")?.id, "osf-soros")
  assert.equal(matchDonorToRule("Ford Foundation")?.id, "us-foundations")
  assert.equal(matchDonorToRule("Diakonia")?.id, "religious-aid")
})

test("canonical donor resolution follows the older documented matching rules first", () => {
  assert.equal(resolveCanonicalEntity("USAID").id, "usa-gov")
  assert.equal(resolveCanonicalEntity("Open Society Foundations").id, "osf-soros")
  assert.equal(resolveCanonicalEntity("New Israel Fund").id, "nif-variants")
})
