/**
 * DONOR CANONICALIZATION ADAPTER
 *
 * Thin compatibility layer over the Single Source of Truth in
 * `lib/data/funder-unification.ts`. All rule definitions, normalization,
 * statutory zero-donation separation, and legacy ID aliases live in
 * `funder-unification.ts` so every screen (/donors, /organizations, /methodology)
 * and audit script produces identical results.
 */

import {
  FUNDER_RULES,
  matchFunder,
  isNoDonation,
  isoCountryToLegacyKey,
  resolveCanonicalDonorId,
  type FunderRule,
} from "./funder-unification"

export { isNoDonation, resolveCanonicalDonorId }

export type EntityType =
  | "government"
  | "embassy"
  | "un_agency"
  | "ngo"
  | "foundation"
  | "religious"
  | "country"
  | "other"
  | "no-donation"

export interface CanonicalEntity {
  id: string
  nameEn: string
  nameHe: string
  countryId: string | null
  type: EntityType
  parentId?: string
}

export interface UnificationRule {
  id: string
  nameEn: string
  nameHe: string
  regex: RegExp
  type: EntityType
  countryId: string | null
  parentId?: string
}

export interface ResolvedEntity {
  id: string
  nameEn: string
  nameHe: string
  countryId: string | null
  type: EntityType
  parentId?: string
  matchedByRule: boolean
}

function funderRuleToEntityType(rule: FunderRule): EntityType {
  if (rule.kind === "state") {
    return rule.agency === "Embassy" ? "embassy" : "government"
  }
  if (rule.kind === "supranational") {
    return rule.country === "UN" ? "un_agency" : "government"
  }
  if (rule.kind === "party-foundation" || rule.kind === "private") {
    return "foundation"
  }
  if (rule.kind === "faith-based") {
    return "religious"
  }
  return "ngo"
}

function funderRuleToUnificationRule(rule: FunderRule): UnificationRule {
  return {
    id: rule.id,
    nameEn: rule.nameEn,
    nameHe: rule.nameHe,
    regex: rule.pattern,
    type: funderRuleToEntityType(rule),
    countryId: isoCountryToLegacyKey(rule.country),
    parentId: rule.parentId,
  }
}

export const UNIFICATION_RULES: UnificationRule[] = FUNDER_RULES.map(
  funderRuleToUnificationRule
)

export const CANONICAL_ENTITIES: Record<string, CanonicalEntity> = Object.fromEntries(
  UNIFICATION_RULES.map((rule) => [
    rule.id,
    {
      id: rule.id,
      nameEn: rule.nameEn,
      nameHe: rule.nameHe,
      countryId: rule.countryId,
      type: rule.type,
      parentId: rule.parentId,
    },
  ])
)

/** Looks up a canonical entity by canonical ID or retired legacy alias ID. */
export function getCanonicalEntity(id: string): CanonicalEntity | undefined {
  const canonicalId = resolveCanonicalDonorId(id)
  return CANONICAL_ENTITIES[canonicalId]
}

/**
 * Resolves a raw donor name to a canonical entity using the Single Source of
 * Truth in `funder-unification.ts`.
 *
 * Conservative forensic policy:
 * - Zero-donation statutory declarations are separated first.
 * - Matched entities resolve deterministically to their canonical rule.
 * - Unmatched names are NOT heuristically merged — they retain their safely
 *   normalized reported name (`matchedByRule: false`) for audit transparency.
 */
export function resolveCanonicalEntity(rawName: string): ResolvedEntity {
  const match = matchFunder(rawName)

  if (match.isNoDonation) {
    return {
      id: "no-donation",
      nameEn: "No Donation",
      nameHe: "אין תרומה",
      countryId: null,
      type: "no-donation",
      matchedByRule: true,
    }
  }

  if (match.rule) {
    const canonical = CANONICAL_ENTITIES[match.rule.id]
    return {
      id: canonical.id,
      nameEn: canonical.nameEn,
      nameHe: canonical.nameHe,
      countryId: canonical.countryId,
      type: canonical.type,
      parentId: canonical.parentId,
      matchedByRule: true,
    }
  }

  return {
    id: "unknown",
    nameEn: match.reportedName,
    nameHe: match.reportedName,
    countryId: null,
    type: "other",
    matchedByRule: false,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ALIAS AGGREGATION (for Entity Unification & Audit views)
// ─────────────────────────────────────────────────────────────────────────────

export interface EntityAliasGroup {
  canonicalId: string
  canonicalNameEn: string
  canonicalNameHe: string
  countryId: string | null
  type: EntityType
  parentId?: string
  aliases: string[]
  totalAmountILS: number
  donationCount: number
  recipientOrgNumbers: string[]
}

/**
 * Groups all donations by their resolved canonical entity,
 * collecting every raw name variant and aggregating totals.
 */
export function buildEntityAliasGroups(
  donations: Array<{
    rawDonorName: string
    donorId: string
    donorNameEn: string
    donorNameHe: string
    donorCountry: string | null
    donorType: string
    donorParentId?: string
    amountILS: number
    recipientOrgNumber: string
  }>
): EntityAliasGroup[] {
  const groups = new Map<
    string,
    {
      canonicalNameEn: string
      canonicalNameHe: string
      countryId: string | null
      type: EntityType
      parentId?: string
      aliases: Set<string>
      totalAmountILS: number
      donationCount: number
      recipientOrgNumbers: Set<string>
    }
  >()

  for (const d of donations) {
    const existing = groups.get(d.donorId)
    if (existing) {
      existing.aliases.add(d.rawDonorName)
      existing.totalAmountILS += d.amountILS
      existing.donationCount++
      existing.recipientOrgNumbers.add(d.recipientOrgNumber)
    } else {
      groups.set(d.donorId, {
        canonicalNameEn: d.donorNameEn,
        canonicalNameHe: d.donorNameHe,
        countryId: d.donorCountry,
        type: d.donorType as EntityType,
        parentId: d.donorParentId,
        aliases: new Set([d.rawDonorName]),
        totalAmountILS: d.amountILS,
        donationCount: 1,
        recipientOrgNumbers: new Set<string>([d.recipientOrgNumber]),
      })
    }
  }

  return Array.from(groups.entries())
    .map(([id, g]) => ({
      canonicalId: id,
      canonicalNameEn: g.canonicalNameEn,
      canonicalNameHe: g.canonicalNameHe,
      countryId: g.countryId,
      type: g.type,
      parentId: g.parentId,
      aliases: Array.from(g.aliases),
      totalAmountILS: g.totalAmountILS,
      donationCount: g.donationCount,
      recipientOrgNumbers: Array.from(g.recipientOrgNumbers),
    }))
    .filter((g) => g.canonicalId !== "no-donation" && g.canonicalId !== "unknown")
    .sort((a, b) => b.totalAmountILS - a.totalAmountILS)
}
