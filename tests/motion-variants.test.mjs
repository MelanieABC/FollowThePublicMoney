import test from "node:test"
import assert from "node:assert/strict"

import {
  EASE_SETTLE,
  MOTION_TIMING,
  computeStaggerDelay,
  buildEntranceProps,
  buildHoverElevationProps,
} from "../lib/motion/variants.ts"

test("routine hover feedback settles within the 200ms latency budget", () => {
  assert.ok(MOTION_TIMING.hoverDurationSec <= 0.2)
  assert.ok(MOTION_TIMING.tapDurationSec <= 0.2)
  assert.deepEqual(EASE_SETTLE, [0.16, 1, 0.3, 1])
})

test("computeStaggerDelay scales linearly for early items and caps tail delay", () => {
  assert.equal(computeStaggerDelay(0), 0)
  assert.equal(computeStaggerDelay(-3), 0)
  assert.equal(computeStaggerDelay(1, 0.04, 0.32), 0.04)
  assert.equal(computeStaggerDelay(4, 0.04, 0.32), 0.16)
  assert.equal(computeStaggerDelay(25, 0.04, 0.32), 0.32)
})

test("buildEntranceProps respects reducedMotion by zeroing y-offset and duration", () => {
  const normal = buildEntranceProps({ reducedMotion: false, offsetY: 12, delaySec: 0.08 })
  assert.deepEqual(normal.initial, { opacity: 0, y: 12 })
  assert.deepEqual(normal.animate, { opacity: 1, y: 0 })
  assert.equal(normal.transition.delay, 0.08)

  const reduced = buildEntranceProps({ reducedMotion: true, offsetY: 12, delaySec: 0.08 })
  assert.deepEqual(reduced.initial, { opacity: 1, y: 0 })
  assert.deepEqual(reduced.animate, { opacity: 1, y: 0 })
  assert.equal(reduced.transition.duration, 0)
})

test("buildHoverElevationProps produces compositor-only y lift and disables under reducedMotion", () => {
  const normal = buildHoverElevationProps({ reducedMotion: false, liftPx: 4 })
  assert.equal(normal.whileHover?.y, -4)
  assert.equal(normal.whileTap?.y, -1)

  const reduced = buildHoverElevationProps({ reducedMotion: true, liftPx: 4 })
  assert.equal(reduced.whileHover, undefined)
  assert.equal(reduced.whileTap, undefined)
})
