/**
 * Pure motion timing constants, stagger math, and Framer Motion variant builders.
 *
 * Follows compositor-only animation budgets:
 * - Routine hover/tap feedback <= 200ms (180ms) with smooth settling curve.
 * - Entrance transitions animate only opacity and transform (y / scale).
 * - Stagger delays are capped so large grids never leave trailing items waiting.
 */

export const EASE_SETTLE: readonly [number, number, number, number] = [0.16, 1, 0.3, 1]

export const MOTION_TIMING = {
  hoverDurationSec: 0.18,
  tapDurationSec: 0.12,
  entranceDurationSec: 0.36,
  pageDurationSec: 0.3,
  staggerStepSec: 0.04,
  maxStaggerDelaySec: 0.32,
} as const

/**
 * Computes a deterministic, bounded stagger delay in seconds for an item at `index`.
 */
export function computeStaggerDelay(
  index: number,
  stepSec: number = MOTION_TIMING.staggerStepSec,
  maxDelaySec: number = MOTION_TIMING.maxStaggerDelaySec
): number {
  if (!Number.isFinite(index) || index <= 0) return 0
  if (!Number.isFinite(stepSec) || stepSec <= 0) return 0
  if (!Number.isFinite(maxDelaySec) || maxDelaySec <= 0) return 0
  const raw = index * stepSec
  return Math.min(Number(raw.toFixed(4)), maxDelaySec)
}

export interface EntranceVariantOptions {
  reducedMotion?: boolean
  offsetY?: number
  delaySec?: number
  durationSec?: number
}

export function buildEntranceProps({
  reducedMotion = false,
  offsetY = 10,
  delaySec = 0,
  durationSec = MOTION_TIMING.entranceDurationSec,
}: EntranceVariantOptions = {}) {
  if (reducedMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0 },
    }
  }

  return {
    initial: { opacity: 0, y: offsetY },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: durationSec,
      delay: Math.max(0, delaySec),
      ease: EASE_SETTLE,
    },
  }
}

export interface HoverElevationOptions {
  reducedMotion?: boolean
  liftPx?: number
}

export function buildHoverElevationProps({
  reducedMotion = false,
  liftPx = 3,
}: HoverElevationOptions = {}) {
  if (reducedMotion || liftPx <= 0) {
    return {
      whileHover: undefined,
      whileTap: undefined,
      transition: { duration: 0 },
    }
  }

  return {
    whileHover: {
      y: -Math.abs(liftPx),
      transition: {
        duration: MOTION_TIMING.hoverDurationSec,
        ease: EASE_SETTLE,
      },
    },
    whileTap: {
      y: -1,
      transition: {
        duration: MOTION_TIMING.tapDurationSec,
        ease: EASE_SETTLE,
      },
    },
  }
}
