import test from "node:test"
import assert from "node:assert/strict"
import {
  withServerCache,
  clearServerCache,
  getServerCacheStats,
  escLike,
  runWithConcurrency,
} from "../lib/data/fetch-helpers.ts"

test("withServerCache caches values for TTL and deduplicates concurrent in-flight loaders", async () => {
  clearServerCache("test:dedupe:")
  let calls = 0
  const loader = async () => {
    calls++
    await new Promise((r) => setTimeout(r, 25))
    return { value: "payload", calls }
  }

  const [a, b, c] = await Promise.all([
    withServerCache("test:dedupe:key", 5_000, loader),
    withServerCache("test:dedupe:key", 5_000, loader),
    withServerCache("test:dedupe:key", 5_000, loader),
  ])

  assert.equal(calls, 1, "Concurrent calls should share one in-flight loader")
  assert.deepEqual(a, b)
  assert.deepEqual(b, c)

  const cached = await withServerCache("test:dedupe:key", 5_000, loader)
  assert.equal(calls, 1, "Subsequent call within TTL should hit memory cache")
  assert.equal(cached.value, "payload")

  const stats = getServerCacheStats()
  assert.ok(stats.entries >= 1)
  assert.equal(stats.inflight, 0)

  clearServerCache("test:dedupe:")
})

test("withServerCache does not cache rejected promises and expires entries after TTL", async () => {
  clearServerCache("test:ttl:")
  let attempt = 0

  await assert.rejects(
    withServerCache("test:ttl:fail", 5_000, async () => {
      attempt++
      throw new Error("transient failure")
    }),
    /transient failure/
  )

  const recovered = await withServerCache("test:ttl:fail", 5_000, async () => {
    attempt++
    return "ok"
  })
  assert.equal(recovered, "ok")
  assert.equal(attempt, 2)

  // Expiry check with short TTL
  let loads = 0
  const first = await withServerCache("test:ttl:short", 15, async () => ++loads)
  assert.equal(first, 1)
  await new Promise((r) => setTimeout(r, 30))
  const second = await withServerCache("test:ttl:short", 15, async () => ++loads)
  assert.equal(second, 2)

  clearServerCache("test:ttl:")
})

test("escLike strips wildcards, escapes single quotes, and bounds length", () => {
  assert.equal(escLike("  O'Brien %_\\test  "), "O''Brien test")
  assert.equal(escLike("a".repeat(200), 20).length, 20)
})

test("runWithConcurrency preserves output ordering while capping active workers", async () => {
  let active = 0
  let maxActive = 0
  const items = [1, 2, 3, 4, 5, 6]
  const out = await runWithConcurrency(items, 2, async (n) => {
    active++
    maxActive = Math.max(maxActive, active)
    await new Promise((r) => setTimeout(r, 10))
    active--
    return n * 10
  })

  assert.deepEqual(out, [10, 20, 30, 40, 50, 60])
  assert.ok(maxActive <= 2, `Expected concurrency <= 2, saw ${maxActive}`)
})
