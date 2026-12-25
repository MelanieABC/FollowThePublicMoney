// Shared methodology types — every forensic finding MUST cite primary source,
// formula, assumptions, and limitations. This is non-negotiable for a transparency tool.

export interface MethodologySource {
  name: string
  url: string
  resourceId?: string  // data.gov.il resource id, when applicable
  retrievedAt?: string
}

export interface Methodology {
  /** Plain-English formula. Example: "SUM(donations to Art.46 orgs) × 35%" */
  formula: string
  /** Hebrew equivalent. */
  formulaHe: string

  /** Primary sources backing every input to the formula. */
  sources: MethodologySource[]

  /** Stated assumptions — bias buyers MUST be able to challenge each one. */
  assumptions: string[]
  assumptionsHe: string[]

  /** Known limits of this calculation — what it does NOT measure. */
  limitations: string[]
  limitationsHe: string[]

  /**
   * Confidence tier:
   * - "verified": every input is from a primary government dataset
   * - "estimated": at least one input is interpolated, modelled, or capped
   * - "exploratory": pattern detection without statistical control — flag-only
   */
  confidence: "verified" | "estimated" | "exploratory"

  computedAt: string
}
