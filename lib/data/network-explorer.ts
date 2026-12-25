// lib/data/network-explorer.ts
// Pure, canonical network builder for citizen-focused exploration.
// Every organization node uses `org:<orgNumber>` and every donor node uses
// `donor:<donorId>` so every click resolves to a real working detail route.

import type { Donation, NetworkData, NetworkLink, NetworkNode } from "./types"
import type { MultiOrgPerson } from "./people-network"
import { resolveParentEntity } from "./forensic-metrics"

export type NetworkFocus =
  | { type: "org"; id: string }
  | { type: "donor"; id: string }
  | { type: "person"; id: string }

export interface FocusedNetworkResult {
  data: NetworkData
  focusNodeId: string | null
  focusLabel: string
  neighborCount: number
}

export interface SharedFunderGroup {
  id: string
  sharedDonors: { donorId: string; nameHe: string; nameEn: string }[]
  orgs: { orgNumber: string; orgName: string; totalILS: number }[]
  totalAmountILS: number
}

export interface NetworkHubItem {
  focus: NetworkFocus
  nodeId: string
  type: "donor" | "organization"
  labelHe: string
  labelEn: string
  country: string | null
  connectionCount: number
  totalAmountILS: number
}

const VALID_FOCUS_TYPES = new Set<NetworkFocus["type"]>(["org", "donor", "person"])

export function parseFocusParam(raw: string | null): NetworkFocus | null {
  if (!raw) return null
  const trimmed = raw.trim()
  const idx = trimmed.indexOf(":")
  if (idx <= 0 || idx === trimmed.length - 1) return null
  const type = trimmed.slice(0, idx)
  const id = trimmed.slice(idx + 1).trim()
  if (!id || !VALID_FOCUS_TYPES.has(type as NetworkFocus["type"])) return null
  return { type: type as NetworkFocus["type"], id }
}

export function serializeFocusParam(focus: NetworkFocus): string {
  return `${focus.type}:${focus.id}`
}

export function getEntityHrefFromNodeId(nodeId: string): string | null {
  if (nodeId.startsWith("org:")) {
    const id = nodeId.slice(4).trim()
    return id ? `/organizations/${encodeURIComponent(id)}` : null
  }
  if (nodeId.startsWith("donor:")) {
    const id = nodeId.slice(6).trim()
    return id ? `/donors/${encodeURIComponent(id)}` : null
  }
  return null
}

function addOrUpdateNode(
  map: Map<string, NetworkNode>,
  node: Omit<NetworkNode, "x" | "y">
) {
  const existing = map.get(node.id)
  if (existing) {
    existing.value += node.value
    existing.count += node.count
    if (!existing.country && node.country) existing.country = node.country
  } else {
    map.set(node.id, { ...node })
  }
}

function addOrUpdateLink(
  map: Map<string, NetworkLink>,
  source: string,
  target: string,
  value: number,
  count: number = 1
) {
  const key = `${source}→${target}`
  const existing = map.get(key)
  if (existing) {
    existing.value += value
    existing.count += count
  } else {
    map.set(key, { source, target, value, count })
  }
}

const MAX_FOCUSED_NODES = 24

/**
 * Builds a focused ego-network centered on one NGO, donor (or parent state),
 * or multi-org CEO, capped to stay visually readable.
 */
export function buildFocusedNetwork(
  donations: Donation[],
  focus: NetworkFocus,
  peopleData?: MultiOrgPerson[],
  locale: string = "he"
): FocusedNetworkResult {
  const he = locale === "he"
  const nodeMap = new Map<string, NetworkNode>()
  const linkMap = new Map<string, NetworkLink>()

  const cleanRows = donations.filter((d) => d.recipientOrgNumber && d.donorId)

  if (focus.type === "org") {
    const orgRows = cleanRows.filter((d) => d.recipientOrgNumber === focus.id)
    if (orgRows.length === 0) {
      return { data: { nodes: [], links: [] }, focusNodeId: null, focusLabel: focus.id, neighborCount: 0 }
    }

    const focusNodeId = `org:${focus.id}`
    const focusLabel = orgRows[0].recipientOrganization || focus.id
    const totalOrgILS = orgRows.reduce((s, d) => s + d.amountILS, 0)

    addOrUpdateNode(nodeMap, {
      id: focusNodeId,
      label: focusLabel,
      type: "organization",
      value: totalOrgILS,
      count: orgRows.length,
    })

    // Top 12 donors funding this NGO
    const donorAgg = new Map<
      string,
      { donorId: string; label: string; value: number; count: number; country?: string }
    >()
    for (const d of orgRows) {
      const cur = donorAgg.get(d.donorId) ?? {
        donorId: d.donorId,
        label: he ? d.donorNameHe || d.donorName : d.donorNameEn || d.donorName,
        value: 0,
        count: 0,
        country: d.donorCountry || undefined,
      }
      cur.value += d.amountILS
      cur.count += 1
      donorAgg.set(d.donorId, cur)
    }

    const topDonors = Array.from(donorAgg.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 12)

    for (const td of topDonors) {
      const donorNodeId = `donor:${td.donorId}`
      addOrUpdateNode(nodeMap, {
        id: donorNodeId,
        label: td.label,
        type: "donor",
        value: td.value,
        count: td.count,
        country: td.country,
      })
      addOrUpdateLink(linkMap, donorNodeId, focusNodeId, td.value, td.count)
    }

    // Add up to 6 peer NGOs funded by the top 3 donors
    const top3DonorIds = new Set(topDonors.slice(0, 3).map((d) => d.donorId))
    const peerAgg = new Map<string, { orgNumber: string; orgName: string; value: number; count: number }>()
    for (const d of cleanRows) {
      if (d.recipientOrgNumber === focus.id || !top3DonorIds.has(d.donorId)) continue
      const cur = peerAgg.get(d.recipientOrgNumber) ?? {
        orgNumber: d.recipientOrgNumber,
        orgName: d.recipientOrganization || d.recipientOrgNumber,
        value: 0,
        count: 0,
      }
      cur.value += d.amountILS
      cur.count += 1
      peerAgg.set(d.recipientOrgNumber, cur)
    }
    const topPeers = Array.from(peerAgg.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
    const peerSet = new Set(topPeers.map((p) => p.orgNumber))

    for (const p of topPeers) {
      if (nodeMap.size >= MAX_FOCUSED_NODES) break
      addOrUpdateNode(nodeMap, {
        id: `org:${p.orgNumber}`,
        label: p.orgName,
        type: "organization",
        value: p.value,
        count: p.count,
      })
    }
    for (const d of cleanRows) {
      if (!top3DonorIds.has(d.donorId) || !peerSet.has(d.recipientOrgNumber)) continue
      if (nodeMap.has(`donor:${d.donorId}`) && nodeMap.has(`org:${d.recipientOrgNumber}`)) {
        addOrUpdateLink(linkMap, `donor:${d.donorId}`, `org:${d.recipientOrgNumber}`, d.amountILS, 1)
      }
    }

    // Add multi-org CEOs managing this NGO (if loaded)
    if (peopleData && nodeMap.size < MAX_FOCUSED_NODES) {
      for (const person of peopleData) {
        if (!person.organizations.some((o) => o.orgId === focus.id)) continue
        if (nodeMap.size >= MAX_FOCUSED_NODES) break
        const pNodeId = `person:${person.name}`
        addOrUpdateNode(nodeMap, {
          id: pNodeId,
          label: person.name,
          type: "person",
          value: person.totalTurnover || 0,
          count: person.organizations.length,
        })
        addOrUpdateLink(linkMap, pNodeId, focusNodeId, 0, 1)

        const otherOrgs = person.organizations.filter((o) => o.orgId !== focus.id).slice(0, 3)
        for (const other of otherOrgs) {
          if (nodeMap.size >= MAX_FOCUSED_NODES && !nodeMap.has(`org:${other.orgId}`)) break
          const oNodeId = `org:${other.orgId}`
          if (!nodeMap.has(oNodeId)) {
            addOrUpdateNode(nodeMap, {
              id: oNodeId,
              label: other.orgName,
              type: "organization",
              value: other.yearlyTurnover || 0,
              count: 1,
            })
          }
          addOrUpdateLink(linkMap, pNodeId, oNodeId, 0, 1)
        }
      }
    }

    return {
      data: { nodes: Array.from(nodeMap.values()), links: Array.from(linkMap.values()) },
      focusNodeId,
      focusLabel,
      neighborCount: Math.max(0, nodeMap.size - 1),
    }
  }

  if (focus.type === "donor") {
    const donorRows = cleanRows.filter(
      (d) =>
        d.donorId === focus.id ||
        resolveParentEntity(d).parentId === focus.id ||
        resolveParentEntity(d).funderRule?.id === focus.id
    )
    if (donorRows.length === 0) {
      return { data: { nodes: [], links: [] }, focusNodeId: null, focusLabel: focus.id, neighborCount: 0 }
    }

    const parentMatch = donorRows.find((d) => resolveParentEntity(d).parentId === focus.id)
    const parentInfo = parentMatch ? resolveParentEntity(parentMatch) : null
    const isParentRollup = donorRows.some((d) => d.donorId !== focus.id)
    const focusNodeId = `donor:${focus.id}`
    const focusLabel =
      isParentRollup && parentInfo
        ? he
          ? parentInfo.parentNameHe || focus.id
          : parentInfo.parentNameEn || focus.id
        : he
          ? donorRows[0].donorNameHe || donorRows[0].donorName
          : donorRows[0].donorNameEn || donorRows[0].donorName

    const totalDonorILS = donorRows.reduce((s, d) => s + d.amountILS, 0)
    addOrUpdateNode(nodeMap, {
      id: focusNodeId,
      label: focusLabel,
      type: "donor",
      value: totalDonorILS,
      count: donorRows.length,
      country: donorRows[0].donorCountry || undefined,
    })

    // Top 15 recipient NGOs
    const recAgg = new Map<string, { orgNumber: string; orgName: string; value: number; count: number }>()
    for (const d of donorRows) {
      const cur = recAgg.get(d.recipientOrgNumber) ?? {
        orgNumber: d.recipientOrgNumber,
        orgName: d.recipientOrganization || d.recipientOrgNumber,
        value: 0,
        count: 0,
      }
      cur.value += d.amountILS
      cur.count += 1
      recAgg.set(d.recipientOrgNumber, cur)
    }

    const topRecipients = Array.from(recAgg.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 15)
    const topRecIds = new Set(topRecipients.map((r) => r.orgNumber))

    for (const r of topRecipients) {
      const orgNodeId = `org:${r.orgNumber}`
      addOrUpdateNode(nodeMap, {
        id: orgNodeId,
        label: r.orgName,
        type: "organization",
        value: r.value,
        count: r.count,
      })
      addOrUpdateLink(linkMap, focusNodeId, orgNodeId, r.value, r.count)
    }

    // Add up to 4 co-funding donors that fund >= 2 of these NGOs
    const coDonorAgg = new Map<
      string,
      { donorId: string; label: string; value: number; count: number; country?: string; orgSet: Set<string> }
    >()
    for (const d of cleanRows) {
      if (!topRecIds.has(d.recipientOrgNumber)) continue
      if (d.donorId === focus.id || resolveParentEntity(d).parentId === focus.id) continue
      const cur = coDonorAgg.get(d.donorId) ?? {
        donorId: d.donorId,
        label: he ? d.donorNameHe || d.donorName : d.donorNameEn || d.donorName,
        value: 0,
        count: 0,
        country: d.donorCountry || undefined,
        orgSet: new Set<string>(),
      }
      cur.value += d.amountILS
      cur.count += 1
      cur.orgSet.add(d.recipientOrgNumber)
      coDonorAgg.set(d.donorId, cur)
    }

    const topCoDonors = Array.from(coDonorAgg.values())
      .filter((c) => c.orgSet.size >= 2)
      .sort((a, b) => b.value - a.value)
      .slice(0, 4)
    const coDonorIds = new Set(topCoDonors.map((c) => c.donorId))

    for (const cd of topCoDonors) {
      if (nodeMap.size >= MAX_FOCUSED_NODES) break
      addOrUpdateNode(nodeMap, {
        id: `donor:${cd.donorId}`,
        label: cd.label,
        type: "donor",
        value: cd.value,
        count: cd.count,
        country: cd.country,
      })
    }
    for (const d of cleanRows) {
      if (!coDonorIds.has(d.donorId) || !topRecIds.has(d.recipientOrgNumber)) continue
      if (nodeMap.has(`donor:${d.donorId}`) && nodeMap.has(`org:${d.recipientOrgNumber}`)) {
        addOrUpdateLink(linkMap, `donor:${d.donorId}`, `org:${d.recipientOrgNumber}`, d.amountILS, 1)
      }
    }

    return {
      data: { nodes: Array.from(nodeMap.values()), links: Array.from(linkMap.values()) },
      focusNodeId,
      focusLabel,
      neighborCount: Math.max(0, nodeMap.size - 1),
    }
  }

  // focus.type === "person"
  const person = peopleData?.find((p) => p.name === focus.id)
  if (!person) {
    return { data: { nodes: [], links: [] }, focusNodeId: null, focusLabel: focus.id, neighborCount: 0 }
  }

  const focusNodeId = `person:${person.name}`
  addOrUpdateNode(nodeMap, {
    id: focusNodeId,
    label: person.name,
    type: "person",
    value: person.totalTurnover || 0,
    count: person.organizations.length,
  })

  for (const org of person.organizations) {
    const orgNodeId = `org:${org.orgId}`
    const orgRows = cleanRows.filter((d) => d.recipientOrgNumber === org.orgId)
    const orgForeignTotal = orgRows.reduce((s, d) => s + d.amountILS, 0)

    addOrUpdateNode(nodeMap, {
      id: orgNodeId,
      label: org.orgName,
      type: "organization",
      value: orgForeignTotal || org.yearlyTurnover || 0,
      count: orgRows.length || 1,
    })
    addOrUpdateLink(linkMap, focusNodeId, orgNodeId, orgForeignTotal, orgRows.length || 1)

    // Top 3 foreign donors for each managed NGO
    const donorTotals = new Map<
      string,
      { donorId: string; label: string; value: number; count: number; country?: string }
    >()
    for (const d of orgRows) {
      const cur = donorTotals.get(d.donorId) ?? {
        donorId: d.donorId,
        label: he ? d.donorNameHe || d.donorName : d.donorNameEn || d.donorName,
        value: 0,
        count: 0,
        country: d.donorCountry || undefined,
      }
      cur.value += d.amountILS
      cur.count += 1
      donorTotals.set(d.donorId, cur)
    }
    const topDonors = Array.from(donorTotals.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)

    for (const td of topDonors) {
      const dNodeId = `donor:${td.donorId}`
      if (!nodeMap.has(dNodeId) && nodeMap.size >= MAX_FOCUSED_NODES) continue
      addOrUpdateNode(nodeMap, {
        id: dNodeId,
        label: td.label,
        type: "donor",
        value: td.value,
        count: td.count,
        country: td.country,
      })
      addOrUpdateLink(linkMap, dNodeId, orgNodeId, td.value, td.count)
    }
  }

  return {
    data: { nodes: Array.from(nodeMap.values()), links: Array.from(linkMap.values()) },
    focusNodeId,
    focusLabel: person.name,
    neighborCount: Math.max(0, nodeMap.size - 1),
  }
}

/**
 * Thresholded full-network view using canonical `donor:` / `org:` / `person:` IDs
 * so every node links directly to a valid detail page.
 */
export function buildCanonicalOverviewNetwork(
  donations: Donation[],
  minAmount: number = 5_000_000,
  peopleData?: MultiOrgPerson[],
  locale: string = "he"
): NetworkData {
  const he = locale === "he"
  const nodeMap = new Map<string, NetworkNode>()
  const linkMap = new Map<string, NetworkLink>()

  for (const d of donations) {
    if (!d.donorId || !d.recipientOrgNumber) continue
    const donorNodeId = `donor:${d.donorId}`
    const orgNodeId = `org:${d.recipientOrgNumber}`

    addOrUpdateNode(nodeMap, {
      id: donorNodeId,
      label: he ? d.donorNameHe || d.donorName : d.donorNameEn || d.donorName,
      type: "donor",
      value: d.amountILS,
      count: 1,
      country: d.donorCountry || undefined,
    })
    addOrUpdateNode(nodeMap, {
      id: orgNodeId,
      label: d.recipientOrganization || d.recipientOrgNumber,
      type: "organization",
      value: d.amountILS,
      count: 1,
    })
    addOrUpdateLink(linkMap, donorNodeId, orgNodeId, d.amountILS, 1)
  }

  const nodes = Array.from(nodeMap.values()).filter((n) => n.value >= minAmount)
  const nodeIds = new Set(nodes.map((n) => n.id))
  const links = Array.from(linkMap.values()).filter(
    (l) => nodeIds.has(l.source) && nodeIds.has(l.target)
  )

  if (peopleData) {
    const existingOrgIds = new Set(
      nodes.filter((n) => n.type === "organization").map((n) => n.id.slice(4))
    )
    for (const person of peopleData) {
      const matched = person.organizations.filter((o) => existingOrgIds.has(o.orgId))
      if (matched.length < 2) continue
      const pNodeId = `person:${person.name}`
      nodes.push({
        id: pNodeId,
        label: person.name,
        type: "person",
        value: person.totalTurnover || 0,
        count: matched.length,
      })
      for (const m of matched) {
        links.push({
          source: pNodeId,
          target: `org:${m.orgId}`,
          value: 0,
          count: 1,
        })
      }
    }
  }

  return { nodes, links }
}

/**
 * Pure factual grouping of NGOs sharing >= 2 common foreign donors
 * (each grant >= 100,000 ILS), ordered by total combined funding.
 */
export function computeSharedFunderGroups(
  donations: Donation[],
  maxGroups: number = 8
): SharedFunderGroup[] {
  const MIN_PAIR_AMOUNT = 100_000
  const donorMeta = new Map<string, { donorId: string; nameHe: string; nameEn: string }>()
  const orgMeta = new Map<string, { orgNumber: string; orgName: string; totalILS: number }>()
  const orgDonors = new Map<string, Set<string>>()

  for (const d of donations) {
    if (!d.donorId || !d.recipientOrgNumber) continue
    if (!donorMeta.has(d.donorId)) {
      donorMeta.set(d.donorId, {
        donorId: d.donorId,
        nameHe: d.donorNameHe || d.donorName,
        nameEn: d.donorNameEn || d.donorName,
      })
    }
    const om = orgMeta.get(d.recipientOrgNumber) ?? {
      orgNumber: d.recipientOrgNumber,
      orgName: d.recipientOrganization || d.recipientOrgNumber,
      totalILS: 0,
    }
    om.totalILS += d.amountILS
    orgMeta.set(d.recipientOrgNumber, om)

    if (d.amountILS >= MIN_PAIR_AMOUNT) {
      const ds = orgDonors.get(d.recipientOrgNumber) ?? new Set<string>()
      ds.add(d.donorId)
      orgDonors.set(d.recipientOrgNumber, ds)
    }
  }

  // Group NGOs by their shared donor pairs (pick top pairs with >= 2 NGOs)
  const pairToOrgs = new Map<string, { donorA: string; donorB: string; orgs: Set<string> }>()
  for (const [orgNumber, donorsSet] of orgDonors.entries()) {
    const donors = Array.from(donorsSet).sort()
    if (donors.length < 2) continue
    for (let i = 0; i < donors.length; i++) {
      for (let j = i + 1; j < donors.length; j++) {
        const key = `${donors[i]}|${donors[j]}`
        const entry = pairToOrgs.get(key) ?? {
          donorA: donors[i],
          donorB: donors[j],
          orgs: new Set<string>(),
        }
        entry.orgs.add(orgNumber)
        pairToOrgs.set(key, entry)
      }
    }
  }

  const groups: SharedFunderGroup[] = []
  for (const [key, entry] of pairToOrgs.entries()) {
    if (entry.orgs.size < 2) continue
    const orgList = Array.from(entry.orgs)
      .map((num) => orgMeta.get(num)!)
      .filter(Boolean)
      .sort((a, b) => b.totalILS - a.totalILS)
      .slice(0, 6)
    const totalAmountILS = orgList.reduce((s, o) => s + o.totalILS, 0)
    const dA = donorMeta.get(entry.donorA)
    const dB = donorMeta.get(entry.donorB)
    if (!dA || !dB) continue

    groups.push({
      id: key,
      sharedDonors: [dA, dB],
      orgs: orgList,
      totalAmountILS,
    })
  }

  return groups
    .sort((a, b) => b.orgs.length - a.orgs.length || b.totalAmountILS - a.totalAmountILS)
    .slice(0, maxGroups)
}

/**
 * Ranks the most-connected donors and NGOs by number of unique counterparties.
 */
export function computeNetworkHubs(donations: Donation[], limit: number = 10): NetworkHubItem[] {
  const donorNeighbors = new Map<
    string,
    { labelHe: string; labelEn: string; country: string | null; orgs: Set<string>; total: number }
  >()
  const orgNeighbors = new Map<string, { label: string; donors: Set<string>; total: number }>()

  for (const d of donations) {
    if (!d.donorId || !d.recipientOrgNumber) continue
    const dm = donorNeighbors.get(d.donorId) ?? {
      labelHe: d.donorNameHe || d.donorName,
      labelEn: d.donorNameEn || d.donorName,
      country: d.donorCountry || null,
      orgs: new Set<string>(),
      total: 0,
    }
    dm.orgs.add(d.recipientOrgNumber)
    dm.total += d.amountILS
    donorNeighbors.set(d.donorId, dm)

    const om = orgNeighbors.get(d.recipientOrgNumber) ?? {
      label: d.recipientOrganization || d.recipientOrgNumber,
      donors: new Set<string>(),
      total: 0,
    }
    om.donors.add(d.donorId)
    om.total += d.amountILS
    orgNeighbors.set(d.recipientOrgNumber, om)
  }

  const items: NetworkHubItem[] = []
  for (const [donorId, v] of donorNeighbors.entries()) {
    items.push({
      focus: { type: "donor", id: donorId },
      nodeId: `donor:${donorId}`,
      type: "donor",
      labelHe: v.labelHe,
      labelEn: v.labelEn,
      country: v.country,
      connectionCount: v.orgs.size,
      totalAmountILS: v.total,
    })
  }
  for (const [orgNumber, v] of orgNeighbors.entries()) {
    items.push({
      focus: { type: "org", id: orgNumber },
      nodeId: `org:${orgNumber}`,
      type: "organization",
      labelHe: v.label,
      labelEn: v.label,
      country: null,
      connectionCount: v.donors.size,
      totalAmountILS: v.total,
    })
  }

  return items
    .sort((a, b) => b.connectionCount - a.connectionCount || b.totalAmountILS - a.totalAmountILS)
    .slice(0, limit)
}
