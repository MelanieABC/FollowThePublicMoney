// Chart palette — one validated source for every colour a chart uses.
//
// The charts previously used Tailwind defaults picked by eye. Run through the
// six-check validator against our own card surface (#141414) that palette
// FAILS twice:
//   lightness band — #f97316, #22c55e, #f59e0b, #06b6d4 all sit above the band
//   CVD separation — #f59e0b ↔ #22c55e is ΔE 5.7 for protanopia
// ΔE 5.7 is below the 6.0 floor: for a red-green colourblind reader those two
// series are the same colour. Roughly 8% of men are affected.
//
// The palette below is the validated reference instance, verified against
// surface #141414:
//   lightness band  PASS   chroma floor PASS   CVD ΔE 8.4 PASS
//   normal-vision ΔE 19.3 PASS   contrast ≥3:1 PASS
//
// To re-check after any change:
//   node scripts/validate_palette.js "<comma-separated hex>" --mode dark --surface "#141414"
// (the validator ships with the dataviz skill)

/**
 * Categorical hues, in fixed order. ASSIGN IN THIS ORDER AND NEVER CYCLE:
 * colour must follow the entity, not its rank, or a filter that drops a series
 * repaints the survivors and the reader thinks the data changed.
 *
 * A ninth series is never a generated hue — fold it into "other", facet, or
 * switch to small multiples.
 */
export const SERIES = [
  "#3987e5", // 1 blue
  "#d95926", // 2 orange
  "#199e70", // 3 aqua
  "#c98500", // 4 yellow
  "#d55181", // 5 magenta
  "#008300", // 6 green
  "#9085e9", // 7 violet
  "#e66767", // 8 red
] as const

/** Only the first three clear the all-pairs floors. Scatter, bubble and
 *  choropleth compare every series against every other, not just neighbours,
 *  so those forms cap at three series. Bars, lines and stacks may use all 8. */
export const SERIES_ALL_PAIRS_SAFE = SERIES.slice(0, 3)

/** Stable colour for a series by index, with no cycling past the 8th slot. */
export function seriesColor(index: number): string {
  return SERIES[index] ?? NEUTRAL.mark
}

/**
 * Status colours are RESERVED. Never reuse one as "series 4" — a reader who has
 * learned that red means critical will read a red series as an alarm.
 *
 * MUST SHIP WITH AN ICON AND A LABEL. This is not a style preference: the four
 * statuses do not clear the CVD floors as a set (worst pair #d95926 ↔ #c98500
 * is ΔE 4.8 for deuteranopia, and #e66767 ↔ #d95926 is ΔE 7.1 even with full
 * colour vision). Reducing to three does not fix it either. Colour here is a
 * reinforcement of the icon and text, never the carrier of the meaning — which
 * is exactly how the existing StatusBadge component already renders them.
 */
export const STATUS = {
  good: "#199e70",
  warning: "#c98500",
  serious: "#d95926",
  critical: "#e66767",
} as const

/** Single hue, light → dark, for magnitude. Never a rainbow for a quantity. */
export const SEQUENTIAL = [
  "#cfe2f9",
  "#a5c8f2",
  "#6ea7ea",
  "#3987e5",
  "#1f63b8",
  "#14447f",
] as const

/** Two poles with a NEUTRAL GREY midpoint — never a hue in the middle, which
 *  would read as a third category rather than as "no deviation". */
export const DIVERGING = {
  negative: ["#8f2c12", "#c2481f", "#e0764c", "#efb59a"],
  midpoint: "#8a8a85",
  positive: ["#a8d9c4", "#66bd9c", "#199e70", "#0b6a4a"],
} as const

/** Surfaces and ink. Text always wears an ink token, never a series colour —
 *  a coloured mark next to the label carries the identity. */
export const NEUTRAL = {
  surface: "#141414",
  surfaceRaised: "#1c1c1c",
  /** Gap between adjacent fills and the ring around overlapping marks. */
  gap: "#141414",
  textPrimary: "#fafafa",
  textSecondary: "#a3a3a3",
  /** Grid and axes stay recessive — they orient, they do not compete. */
  grid: "#2e2e2e",
  axis: "#3a3a3a",
  /** Fallback for an unclassified or "other" mark. */
  mark: "#6b7280",
} as const

/**
 * Entity kinds in the forensic graph. Fixed assignments so an org is the same
 * colour on the graph, the profile and the charts alike.
 *
 * A NODE-LINK GRAPH IS AN ALL-PAIRS FORM — every node is compared against every
 * other, not just its neighbour in a legend. Only three hues clear the all-pairs
 * floors, and the graph has five kinds, so colour alone cannot separate them.
 * Measured: violet #9085e9 against blue #3987e5 is ΔE 1.9 for protanopia —
 * indistinguishable.
 *
 * So the three kinds that carry the story get the three all-pairs-safe hues,
 * and the two rarer kinds are separated by SHAPE as well (see `shape`), which
 * survives any colour vision and greyscale printing.
 */
export const ENTITY_KIND = {
  org: { color: SERIES[0], shape: "circle" },
  donor: { color: SERIES[1], shape: "circle" },
  person: { color: SERIES[2], shape: "circle" },
  // Beyond three hues the all-pairs floors cannot be met, so these reuse a hue
  // and rely on shape to disambiguate. Never give them a fourth and fifth hue.
  gov: { color: SERIES[0], shape: "square" },
  party: { color: SERIES[1], shape: "diamond" },
} as const

export type EntityKind = keyof typeof ENTITY_KIND

/**
 * Edge classes. Money and control are different kinds of relationship and the
 * whole point of the graph is telling them apart, so this pair has to clear the
 * all-pairs floors on its own.
 *
 * Aqua against violet: CVD ΔE 17.3, normal-vision ΔE 24.6 — comfortably clear.
 * Do NOT use aqua against green (#199e70 vs #008300 measures ΔE 11.9 for full
 * colour vision, below the 15 floor — two greens read as one relationship).
 */
export const EDGE_CLASS = {
  money: SERIES[2], // aqua
  control: SERIES[6], // violet
} as const
