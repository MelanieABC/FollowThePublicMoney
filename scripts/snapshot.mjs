// Snapshot a data.gov.il resource into Supabase, then diff it against the
// previous snapshot of the same resource.
//
// WHY: data.gov.il serves current state only. A corrected amount or a withdrawn
// row overwrites history at the source with no trace. This script is the only
// thing that makes "what changed" answerable later.
//
// Usage:
//   node scripts/snapshot.mjs                      # default resource (donations)
//   node scripts/snapshot.mjs <resource_id> [label]
//
// Requires in .env.local:
//   NEXT_PUBLIC_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY   (server-only; never expose to the browser)

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { createClient } from "@supabase/supabase-js"

// ── env ──────────────────────────────────────────────────────────────────────
// Read .env.local directly: this runs as a plain node script, not through Next.
function loadEnv() {
  try {
    // Strip a UTF-8 BOM and split on either line ending: the file is edited on
    // Windows, so CRLF and a leading BOM are both likely.
    const raw = readFileSync(".env.local", "utf8").replace(/^﻿/, "")
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith("#")) continue
      const eq = line.indexOf("=")
      if (eq <= 0) continue
      const key = line.slice(0, eq).trim()
      if (!/^[A-Za-z0-9_]+$/.test(key) || process.env[key]) continue
      process.env[key] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "")
    }
  } catch {
    // .env.local is optional if the vars are already in the environment.
  }
}
loadEnv()

// Supabase renamed these in 2025: service_role -> secret, anon -> publishable.
// Accept both spellings so an older or newer dashboard copy-paste both work.
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local.\n" +
      "The secret (service_role) key is required: RLS grants no write access to\n" +
      "anon or authenticated by design, so the publishable key cannot write."
  )
  process.exit(1)
}

const db = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false },
})

// ── source ───────────────────────────────────────────────────────────────────
const API = "https://data.gov.il/api/3/action/datastore_search"
const DEFAULT_RESOURCE = "35cb40b5-3f13-4bca-9ce2-488085913107"
const DEFAULT_LABEL = "foreign political entity donations"
const PAGE = 5000

const resourceId = process.argv[2] || DEFAULT_RESOURCE
const resourceLabel = process.argv[3] || (resourceId === DEFAULT_RESOURCE ? DEFAULT_LABEL : null)

const sha256 = (s) => createHash("sha256").update(s).digest("hex")

/** Stable stringify so an unchanged row always hashes identically regardless of
 *  key order the API happens to return. */
function stableStringify(obj) {
  if (obj === null || typeof obj !== "object") return JSON.stringify(obj)
  if (Array.isArray(obj)) return `[${obj.map(stableStringify).join(",")}]`
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(",")}}`
}

/** `_id` is data.gov.il's own row identifier. It is the join key for diffing;
 *  without it we can only detect new/vanished, never "this row was modified". */
const sourceRowId = (row) => (row._id != null ? String(row._id) : null)

/** Hash the row WITHOUT _id, so a row that keeps its id but changes its values
 *  is detected as modified rather than as a different row. */
function rowHash(row) {
  const { _id, ...rest } = row
  return sha256(stableStringify(rest))
}

async function fetchAll(resource) {
  const rows = []
  let offset = 0
  let total = Infinity
  let firstEnvelope = null

  while (offset < total) {
    const url = `${API}?resource_id=${resource}&limit=${PAGE}&offset=${offset}`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`data.gov.il returned ${res.status} at offset ${offset}`)
    const json = await res.json()
    if (!json.success) throw new Error(`API error: ${JSON.stringify(json.error ?? json)}`)

    const result = json.result ?? {}
    if (!firstEnvelope) {
      firstEnvelope = { fields: result.fields ?? [], total: result.total ?? null }
    }
    total = result.total ?? 0
    const batch = result.records ?? []
    if (batch.length === 0) break
    rows.push(...batch)
    offset += batch.length
    process.stdout.write(`\r  fetched ${rows.length}/${total}`)
  }
  process.stdout.write("\n")
  return { rows, envelope: firstEnvelope }
}

// ── main ─────────────────────────────────────────────────────────────────────
console.log(`Snapshotting ${resourceId}${resourceLabel ? ` (${resourceLabel})` : ""}`)

const { rows, envelope } = await fetchAll(resourceId)
if (rows.length === 0) {
  console.error("Source returned zero rows — refusing to record an empty snapshot.")
  process.exit(1)
}

// Content hash over the ordered rows: identical to the previous snapshot means
// nothing changed at the source, so there is nothing to diff.
const contentHash = sha256(rows.map(rowHash).join("\n"))

const { data: prevSnapshots, error: prevErr } = await db
  .from("snapshots")
  .select("id, content_hash, fetched_at")
  .eq("resource_id", resourceId)
  .order("fetched_at", { ascending: false })
  .limit(1)

if (prevErr) throw prevErr
const prev = prevSnapshots?.[0] ?? null

if (prev && prev.content_hash === contentHash) {
  console.log(`No change since ${prev.fetched_at} (identical content hash). Nothing recorded.`)
  process.exit(0)
}

// ── insert snapshot + raw rows ───────────────────────────────────────────────
const { data: snapshot, error: snapErr } = await db
  .from("snapshots")
  .insert({
    resource_id: resourceId,
    resource_label: resourceLabel,
    source_url: `${API}?resource_id=${resourceId}`,
    reported_total: envelope.total,
    stored_rows: rows.length,
    content_hash: contentHash,
    meta: { fields: envelope.fields, page_size: PAGE },
  })
  .select("id")
  .single()

if (snapErr) throw snapErr
console.log(`snapshot #${snapshot.id} — ${rows.length} rows`)

const CHUNK = 1000
for (let i = 0; i < rows.length; i += CHUNK) {
  const chunk = rows.slice(i, i + CHUNK).map((row, j) => ({
    snapshot_id: snapshot.id,
    row_index: i + j,
    source_row_id: sourceRowId(row),
    payload: row,
    row_hash: rowHash(row),
  }))
  const { error } = await db.from("raw_rows").insert(chunk)
  if (error) throw error
  process.stdout.write(`\r  stored ${Math.min(i + CHUNK, rows.length)}/${rows.length}`)
}
process.stdout.write("\n")

// ── diff against previous snapshot ───────────────────────────────────────────
if (!prev) {
  console.log("First snapshot of this resource — no prior state to diff against.")
  process.exit(0)
}

// Pull the previous snapshot's rows in pages: a single select would hit
// PostgREST's default row cap and silently truncate the comparison.
const prevRows = []
for (let from = 0; ; from += CHUNK) {
  const { data, error } = await db
    .from("raw_rows")
    .select("source_row_id, payload, row_hash")
    .eq("snapshot_id", prev.id)
    .range(from, from + CHUNK - 1)
  if (error) throw error
  if (!data || data.length === 0) break
  prevRows.push(...data)
  if (data.length < CHUNK) break
}

const prevById = new Map(prevRows.filter((r) => r.source_row_id).map((r) => [r.source_row_id, r]))
const currById = new Map()
for (const row of rows) {
  const id = sourceRowId(row)
  if (id) currById.set(id, row)
}

const changes = []

for (const [id, row] of currById) {
  const before = prevById.get(id)
  if (!before) {
    changes.push({
      resource_id: resourceId,
      from_snapshot_id: prev.id,
      to_snapshot_id: snapshot.id,
      change_type: "new",
      source_row_id: id,
      payload_after: row,
      row_hash_after: rowHash(row),
    })
    continue
  }
  const after = rowHash(row)
  if (before.row_hash !== after) {
    // Name the fields that actually differ, so the UI can show a field-level
    // diff without re-deriving it from two JSON blobs.
    const changedFields = []
    const keys = new Set([...Object.keys(before.payload ?? {}), ...Object.keys(row)])
    for (const k of keys) {
      if (k === "_id") continue
      if (stableStringify(before.payload?.[k]) !== stableStringify(row[k])) changedFields.push(k)
    }
    changes.push({
      resource_id: resourceId,
      from_snapshot_id: prev.id,
      to_snapshot_id: snapshot.id,
      change_type: "modified",
      source_row_id: id,
      payload_before: before.payload,
      payload_after: row,
      row_hash_before: before.row_hash,
      row_hash_after: after,
      changed_fields: changedFields,
    })
  }
}

for (const [id, before] of prevById) {
  if (!currById.has(id)) {
    changes.push({
      resource_id: resourceId,
      from_snapshot_id: prev.id,
      to_snapshot_id: snapshot.id,
      change_type: "vanished",
      source_row_id: id,
      payload_before: before.payload,
      row_hash_before: before.row_hash,
    })
  }
}

if (changes.length === 0) {
  console.log("Content hash differed but no per-row change found (row order only).")
  process.exit(0)
}

for (let i = 0; i < changes.length; i += CHUNK) {
  const { error } = await db.from("changes").insert(changes.slice(i, i + CHUNK))
  if (error) throw error
}

const counts = changes.reduce((acc, c) => ({ ...acc, [c.change_type]: (acc[c.change_type] ?? 0) + 1 }), {})
console.log(
  `${changes.length} changes vs snapshot #${prev.id}: ` +
    `${counts.new ?? 0} new, ${counts.modified ?? 0} modified, ${counts.vanished ?? 0} vanished`
)

// A vanished or modified row in a public accountability dataset is the finding
// this whole archive exists to surface — call it out rather than burying it.
if (counts.vanished) console.log(`  ⚠ ${counts.vanished} row(s) disappeared from the source`)
if (counts.modified) console.log(`  ⚠ ${counts.modified} row(s) were revised after publication`)
