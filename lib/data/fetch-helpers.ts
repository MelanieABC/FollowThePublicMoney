// Shared fetch, SQL escaping, concurrency, and TTL server-cache utilities

export const OBUDGET_SQL = "https://next.obudget.org/api/query"
export const DATA_GOV_API = "https://data.gov.il/api/3/action/datastore_search"
export const DONATIONS_RESOURCE_ID = "35cb40b5-3f13-4bca-9ce2-488085913107"

const DEFAULT_TIMEOUT_MS = 10000

// ── In-memory TTL cache with in-flight deduplication ─────

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const serverCache = new Map<string, CacheEntry<unknown>>()
const inflightRequests = new Map<string, Promise<unknown>>()

/**
 * Cache an async computation in memory for `ttlMs` milliseconds while
 * deduplicating concurrent in-flight calls for the same key.
 */
export async function withServerCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now()
  const existing = serverCache.get(key) as CacheEntry<T> | undefined
  if (existing && existing.expiresAt > now) {
    return existing.value
  }

  const inflight = inflightRequests.get(key) as Promise<T> | undefined
  if (inflight) {
    return inflight
  }

  const promise = loader()
    .then((value) => {
      serverCache.set(key, { value, expiresAt: Date.now() + ttlMs })
      return value
    })
    .finally(() => {
      inflightRequests.delete(key)
    })

  inflightRequests.set(key, promise)
  return promise
}

export function clearServerCache(prefix?: string): void {
  if (!prefix) {
    serverCache.clear()
    return
  }
  for (const key of serverCache.keys()) {
    if (key.startsWith(prefix)) serverCache.delete(key)
  }
}

export function getServerCacheStats(): { entries: number; inflight: number } {
  const now = Date.now()
  let active = 0
  for (const entry of serverCache.values()) {
    if (entry.expiresAt > now) active++
  }
  return {
    entries: active,
    inflight: inflightRequests.size,
  }
}

// ── Concurrency helper ───────────────────────────────────

export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return []
  const results = new Array<R>(items.length)
  let nextIndex = 0
  const limit = Math.max(1, Math.min(concurrency, items.length))

  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (true) {
        const idx = nextIndex++
        if (idx >= items.length) break
        results[idx] = await worker(items[idx], idx)
      }
    })
  )

  return results
}

// ── Fetch helpers ────────────────────────────────────────

/**
 * Fetch with timeout using AbortController.
 * Returns the Response or throws on timeout/error.
 */
export async function fetchWithTimeout(
  url: string,
  opts: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, ...fetchOpts } = opts
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...fetchOpts, signal: controller.signal })
    return res
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(`Request timed out after ${timeoutMs}ms: ${url.slice(0, 120)}`)
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Query Open Budget SQL endpoint with timeout and error handling.
 * Returns empty array on failure instead of crashing the entire page.
 */
export async function queryObudgetSafe<T>(
  sql: string,
  label?: string,
  timeoutMs = 12000
): Promise<T[]> {
  const url = `${OBUDGET_SQL}?query=${encodeURIComponent(sql)}`
  try {
    const res = await fetchWithTimeout(url, { timeoutMs })
    if (!res.ok) {
      console.warn(`[FTM] OBudget query failed (${res.status})${label ? ` [${label}]` : ""}`)
      return []
    }
    const data = await res.json()
    return (data?.rows ?? []) as T[]
  } catch (err) {
    console.warn(
      `[FTM] OBudget query error${label ? ` [${label}]` : ""}:`,
      err instanceof Error ? err.message : String(err)
    )
    return []
  }
}

/**
 * Query a data.gov.il CKAN datastore resource safely with timeout.
 */
export async function queryDataGovSafe<T = Record<string, unknown>>(
  resourceId: string,
  params: {
    limit?: number
    offset?: number
    q?: string
    filters?: Record<string, unknown>
    sort?: string
  } = {},
  label?: string,
  timeoutMs = 12000
): Promise<{ records: T[]; total: number; ok: boolean }> {
  const search = new URLSearchParams({
    resource_id: resourceId,
    limit: String(params.limit ?? 1000),
  })
  if (params.offset) search.set("offset", String(params.offset))
  if (params.q) search.set("q", params.q)
  if (params.filters) search.set("filters", JSON.stringify(params.filters))
  if (params.sort) search.set("sort", params.sort)

  const url = `${DATA_GOV_API}?${search.toString()}`
  try {
    const res = await fetchWithTimeout(url, { timeoutMs })
    if (!res.ok) {
      console.warn(`[FTM] data.gov.il query failed (${res.status})${label ? ` [${label}]` : ""}`)
      return { records: [], total: 0, ok: false }
    }
    const data = await res.json()
    const records = Array.isArray(data?.result?.records) ? (data.result.records as T[]) : []
    const total = Number(data?.result?.total ?? records.length) || 0
    return { records, total, ok: true }
  } catch (err) {
    console.warn(
      `[FTM] data.gov.il query error${label ? ` [${label}]` : ""}:`,
      err instanceof Error ? err.message : String(err)
    )
    return { records: [], total: 0, ok: false }
  }
}

// ── SQL escaping ─────────────────────────────────────────

/**
 * Escape single quotes for SQL string literals (Open Budget queries).
 */
export function esc(s: string): string {
  return s.replace(/'/g, "''")
}

/**
 * Sanitize and escape user-provided search text for SQL LIKE patterns.
 * Strips/escapes wildcards and caps length to keep queries safe and bounded.
 */
export function escLike(s: string, maxLength = 100): string {
  return s
    .trim()
    .slice(0, maxLength)
    .replace(/\\/g, "")
    .replace(/[%_]/g, "")
    .replace(/'/g, "''")
}

/**
 * Batch-escape an array of strings for SQL IN clauses.
 */
export function batchEscape(names: string[]): string {
  return names.map((n) => `'${esc(n)}'`).join(",")
}
