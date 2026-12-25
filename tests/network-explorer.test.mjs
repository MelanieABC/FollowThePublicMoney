import test from "node:test"
import assert from "node:assert/strict"
import {
  parseFocusParam,
  serializeFocusParam,
  getEntityHrefFromNodeId,
  buildFocusedNetwork,
  buildCanonicalOverviewNetwork,
  computeSharedFunderGroups,
  computeNetworkHubs,
} from "../lib/data/network-explorer.ts"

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
    recipientOrganization: "עמותת אלף",
    recipientOrgNumber: "580000001",
    amount: 500_000,
    amountILS: 500_000,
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

const SAMPLE_DONATIONS = [
  makeDonation({ id: "1", donorId: "eu", donorNameHe: "האיחוד האירופי", recipientOrgNumber: "580000001", recipientOrganization: "עמותת אלף", amountILS: 2_000_000 }),
  makeDonation({ id: "2", donorId: "eu", donorNameHe: "האיחוד האירופי", recipientOrgNumber: "580000002", recipientOrganization: "עמותת בית", amountILS: 1_500_000 }),
  makeDonation({ id: "3", donorId: "de-foreign", donorNameHe: "משרד החוץ הגרמני", donorNameEn: "German Federal Foreign Office", donorCountry: "germany", rawDonorName: "משרד החוץ הגרמני", recipientOrgNumber: "580000001", recipientOrganization: "עמותת אלף", amountILS: 1_200_000 }),
  makeDonation({ id: "4", donorId: "de-foreign", donorNameHe: "משרד החוץ הגרמני", donorNameEn: "German Federal Foreign Office", donorCountry: "germany", rawDonorName: "משרד החוץ הגרמני", recipientOrgNumber: "580000002", recipientOrganization: "עמותת בית", amountILS: 900_000 }),
  makeDonation({ id: "5", donorId: "de-embassy", donorNameHe: "שגרירות גרמניה", donorNameEn: "German Embassy", donorCountry: "germany", rawDonorName: "שגרירות גרמניה", recipientOrgNumber: "580000003", recipientOrganization: "עמותת גימל", amountILS: 600_000 }),
]

const SAMPLE_PEOPLE = [
  {
    name: "ישראל ישראלי",
    orgCount: 2,
    totalTurnover: 4_000_000,
    organizations: [
      { orgId: "580000001", orgName: "עמותת אלף", ceo: "ישראל ישראלי", yearlyTurnover: 2_000_000, fieldOfActivity: null, properManagement: true, hasArticle46: true, numEmployees: 10 },
      { orgId: "580000003", orgName: "עמותת גימל", ceo: "ישראל ישראלי", yearlyTurnover: 2_000_000, fieldOfActivity: null, properManagement: true, hasArticle46: false, numEmployees: 8 },
    ],
    foreignDonationOrgs: [],
    publicCompanyRoles: [],
  },
]

test("parseFocusParam, serializeFocusParam, and getEntityHrefFromNodeId handle valid and invalid inputs", () => {
  assert.deepEqual(parseFocusParam("org:580000001"), { type: "org", id: "580000001" })
  assert.deepEqual(parseFocusParam("donor:eu"), { type: "donor", id: "eu" })
  assert.deepEqual(parseFocusParam("person:ישראל ישראלי"), { type: "person", id: "ישראל ישראלי" })
  assert.equal(parseFocusParam("invalid"), null)
  assert.equal(parseFocusParam("unknown:123"), null)
  assert.equal(parseFocusParam("org:"), null)
  assert.equal(serializeFocusParam({ type: "donor", id: "de-foreign" }), "donor:de-foreign")

  assert.equal(getEntityHrefFromNodeId("org:580000001"), "/organizations/580000001")
  assert.equal(getEntityHrefFromNodeId("donor:eu"), "/donors/eu")
  assert.equal(getEntityHrefFromNodeId("person:ישראל ישראלי"), null)
})

test("buildFocusedNetwork builds canonical ego-networks for org, parent donor, and multi-org person", () => {
  const orgNet = buildFocusedNetwork(SAMPLE_DONATIONS, { type: "org", id: "580000001" }, SAMPLE_PEOPLE)
  assert.equal(orgNet.focusNodeId, "org:580000001")
  assert.ok(orgNet.data.nodes.length <= 24)
  assert.ok(orgNet.data.nodes.some((n) => n.id === "donor:eu"))
  assert.ok(orgNet.data.nodes.some((n) => n.id === "person:ישראל ישראלי"))
  assert.ok(orgNet.data.links.length >= 3)

  // Parent state rollup (de-state) pulls both de-foreign and de-embassy
  const stateNet = buildFocusedNetwork(SAMPLE_DONATIONS, { type: "donor", id: "de-state" })
  assert.equal(stateNet.focusNodeId, "donor:de-state")
  assert.ok(stateNet.data.nodes.some((n) => n.id === "org:580000001"))
  assert.ok(stateNet.data.nodes.some((n) => n.id === "org:580000003"))

  const personNet = buildFocusedNetwork(SAMPLE_DONATIONS, { type: "person", id: "ישראל ישראלי" }, SAMPLE_PEOPLE)
  assert.equal(personNet.focusNodeId, "person:ישראל ישראלי")
  assert.ok(personNet.data.nodes.some((n) => n.id === "org:580000001"))
  assert.ok(personNet.data.nodes.some((n) => n.id === "org:580000003"))
  assert.ok(personNet.data.nodes.some((n) => n.id === "donor:eu"))
})

test("buildCanonicalOverviewNetwork emits canonical IDs that resolve to real URLs", () => {
  const net = buildCanonicalOverviewNetwork(SAMPLE_DONATIONS, 1_000_000, SAMPLE_PEOPLE)
  assert.ok(net.nodes.length > 0)
  for (const n of net.nodes) {
    if (n.type === "donor" || n.type === "organization") {
      assert.ok(getEntityHrefFromNodeId(n.id), `Expected valid href for ${n.id}`)
    }
  }
})

test("computeSharedFunderGroups and computeNetworkHubs return factual groupings", () => {
  const groups = computeSharedFunderGroups(SAMPLE_DONATIONS)
  assert.ok(groups.length >= 1)
  assert.equal(groups[0].orgs.length, 2)
  assert.equal(groups[0].sharedDonors.length, 2)

  const hubs = computeNetworkHubs(SAMPLE_DONATIONS, 5)
  assert.ok(hubs.length > 0)
  assert.ok(hubs[0].connectionCount >= hubs[hubs.length - 1].connectionCount)
})
