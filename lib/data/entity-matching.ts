// lib/data/entity-matching.ts
// Shared utility for matching entity names across data sources.
// Used to cross-reference EU FTS beneficiaries, comptroller findings,
// and other external sources against known Israeli NGOs.

import { normalizeHebrew } from "@/lib/utils"

export type MatchConfidence = "exact" | "likely" | "partial" | "none"

export interface EntityMatch {
  orgNumber: string
  orgName: string
  confidence: MatchConfidence
  score: number // 0-100
}

// Hebrew legal suffixes to strip
const HE_SUFFIXES = [
  /\s*\(ע["\u05F4]ר\)\s*$/,       // (ע"ר)
  /\s*ע["\u05F4]ר\s*$/,            // ע"ר
  /\s*\(ר["\u05F4]ע\)\s*$/,        // (ר"ע)
  /\s*בע["\u05F4]מ\s*$/,           // בע"מ
  /\s*\(חל["\u05F4]צ\)\s*$/,       // (חל"צ)
  /\s*חל["\u05F4]צ\s*$/,           // חל"צ
  /\s*\(חברה לתועלת הציבור\)\s*$/, // (חברה לתועלת הציבור)
]

// English legal suffixes to strip
const EN_SUFFIXES = [
  /\s*\(?Ltd\.?\)?\s*$/i,
  /\s*\(?Inc\.?\)?\s*$/i,
  /\s*\(?LLC\)?\s*$/i,
  /\s*\(?NGO\)?\s*$/i,
  /\s*\(?Association\)?\s*$/i,
  /\s*\(?Foundation\)?\s*$/i,
  /\s*\(?Corp\.?\)?\s*$/i,
  /\s*\(?Company\)?\s*$/i,
  /\s*\(?e\.V\.?\)?\s*$/i,
  /\s*\(?R\.A\.?\)?\s*$/i,
  /\s*-\s*Israel\s*$/i,
]

/**
 * Repair publisher-side character substitutions in raw source text.
 *
 * The data.gov.il foreign-donations feed encodes BOTH the Hebrew gershayim (״)
 * and the comma as a tilde. Verified against the live feed (resource
 * 35cb40b5-3f13-4bca-9ce2-488085913107, sampled 2026-09-18): 94 of 1,467 unique
 * donor names contain a tilde, across 287 rows / 37,267,660 ILS. The column
 * header itself is "סכום התרומה בש~ח".
 *
 * Which character the tilde stands for is positional:
 *   - between two Hebrew letters it is a gershayim  ("ארה~ב"  -> 'ארה"ב')
 *   - otherwise it is a comma                       ("Affairs~ Switzerland")
 *
 * This is display-safe and reversible in intent: the raw value is always kept
 * alongside it for audit, so no reported name is silently rewritten.
 */
export function normalizeSourceText(text: string): string {
  return text
    // Tilde between Hebrew letters -> gershayim.
    .replace(/(?<=[א-ת])~(?=[א-ת])/g, '"')
    // Any remaining tilde separates clauses -> comma.
    .replace(/~/g, ",")
    // The feed carries BOTH encodings of the same acronym mark: the tilde
    // substitute above and the literal U+05F4 gershayim / U+05F3 geresh.
    // Fold them onto the ASCII forms so the two spellings compare equal.
    .replace(/״/g, '"')
    .replace(/׳/g, "'")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Remove the Hebrew acronym mark entirely.
 *
 * The feed writes the gershayim in FOUR ways for the same word — `האו"ם`,
 * `האו״ם`, `האו~ם`, and with nothing at all (`האום`). Measured on the live feed,
 * the bare spelling is the single largest: `נציבות האום לפליטים` alone carries
 * 30,954,689 ILS across 10 rows and matched no rule.
 *
 * Folding the mark away collapses all four onto one comparison form, which is
 * why this is applied to BOTH the reported name and the rule pattern rather than
 * adding spelling alternatives to every acronym-bearing rule.
 *
 * Only the mark between Hebrew letters is removed, so English possessives and
 * quoted phrases are untouched.
 */
export function foldHebrewAcronymMark(text: string): string {
  // ONLY the double mark (gershayim). The single geresh is deliberately left
  // alone: in Hebrew it marks a foreign consonant (צ'כיה, ג'ורג'יה), not an
  // acronym. Folding it made "ממשלת צכיה" match the rule for "שגרירות צ'כיה" —
  // right country, wrong institution — so the geresh must survive.
  return normalizeSourceText(text).replace(/(?<=[א-ת])"(?=[א-ת])/g, "")
}

/**
 * Normalize an entity name for comparison.
 * Strips legal suffixes, normalizes whitespace, diacritics, quotes.
 */
export function normalizeEntityName(name: string): string {
  let n = normalizeSourceText(name)

  // Legal suffixes are comma-separated as often as they are space-separated
  // ("Ford Foundation, Inc."). The suffix patterns below are end-anchored, so a
  // trailing separator left behind by one pass would block the next one. Strip
  // separators before each pass, and again afterwards for the final form.
  const stripTrailingSeparators = (value: string) => value.replace(/[\s,;]+$/, "")

  // Strip Hebrew suffixes
  for (const re of HE_SUFFIXES) {
    n = stripTrailingSeparators(n).replace(re, "")
  }

  // Strip English suffixes
  for (const re of EN_SUFFIXES) {
    n = stripTrailingSeparators(n).replace(re, "")
  }

  n = stripTrailingSeparators(n)

  // Normalize Hebrew diacritics and quotes
  n = normalizeHebrew(n)

  // Normalize whitespace
  n = n.replace(/\s+/g, " ").trim().toLowerCase()

  return n
}

/**
 * Match a name against a list of known org names.
 * Returns the best match or null.
 */
export function matchEntity(
  candidateName: string,
  knownOrgs: { orgNumber: string; orgName: string }[]
): EntityMatch | null {
  const normalized = normalizeEntityName(candidateName)
  if (!normalized) return null

  let bestMatch: EntityMatch | null = null

  for (const org of knownOrgs) {
    const orgNorm = normalizeEntityName(org.orgName)
    if (!orgNorm) continue

    let confidence: MatchConfidence = "none"
    let score = 0

    if (normalized === orgNorm) {
      // Exact match after normalization
      confidence = "exact"
      score = 100
    } else if (normalized.includes(orgNorm) || orgNorm.includes(normalized)) {
      // One contains the other
      const ratio = Math.min(normalized.length, orgNorm.length) / Math.max(normalized.length, orgNorm.length)
      if (ratio > 0.7) {
        confidence = "likely"
        score = Math.round(ratio * 90)
      } else {
        confidence = "partial"
        score = Math.round(ratio * 60)
      }
    } else {
      // Check word overlap
      const candidateWords = new Set(normalized.split(" ").filter((w) => w.length > 2))
      const orgWords = new Set(orgNorm.split(" ").filter((w) => w.length > 2))
      if (candidateWords.size > 0 && orgWords.size > 0) {
        let overlap = 0
        for (const w of candidateWords) {
          if (orgWords.has(w)) overlap++
        }
        const overlapRatio = overlap / Math.max(candidateWords.size, orgWords.size)
        if (overlapRatio >= 0.6) {
          confidence = "likely"
          score = Math.round(overlapRatio * 80)
        } else if (overlapRatio >= 0.3) {
          confidence = "partial"
          score = Math.round(overlapRatio * 50)
        }
      }
    }

    if (score > (bestMatch?.score ?? 0)) {
      bestMatch = { orgNumber: org.orgNumber, orgName: org.orgName, confidence, score }
    }
  }

  if (!bestMatch || bestMatch.confidence === "none") return null
  return bestMatch
}
