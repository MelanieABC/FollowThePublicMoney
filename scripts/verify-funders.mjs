#!/usr/bin/env node
/**
 * Forensic Funder Unification Audit Script
 *
 * Usage:
 *   node scripts/verify-funders.mjs --file /path/to/foreign_donations.csv [--min-ils 1000000] [--top 50]
 *   node scripts/verify-funders.mjs --file /path/to/foreign_donations.json [--min-ils 1000000] [--top 50]
 *   node scripts/verify-funders.mjs                  # reads snapshot from Supabase (.env.local or env vars)
 */

import { existsSync, readFileSync } from "node:fs"
import { extname } from "node:path"
import { createClient } from "@supabase/supabase-js"
import {
  matchFunder,
  FUNDER_RULES,
} from "../lib/data/funder-unification.ts"

// ── CLI argument parsing ──────────────────────────────────────────────────────

const args = process.argv.slice(2)
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag)
  if (idx === -1 || idx + 1 >= args.length) return fallback
  return args[idx + 1]
}

const filePath = getArg("--file")
const minIls = Number(getArg("--min-ils", "0")) || 0
const topLimit = Number(getArg("--top", "50")) || 50

// ── Minimal RFC-4180 CSV parser (supports quoted fields, commas, newlines, BOM)

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, "")
  const rows = []
  let row = []
  let field = ""
  let inQuotes = false

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ",") {
      row.push(field)
      field = ""
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++
      row.push(field)
      field = ""
      if (row.length > 1 || row[0] !== "") rows.push(row)
      row = []
    } else {
      field += ch
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    if (row.length > 1 || row[0] !== "") rows.push(row)
  }

  if (rows.length < 2) return []
  const headers = rows[0].map((h) => h.trim())
  return rows.slice(1).map((cols) => {
    const obj = {}
    for (let i = 0; i < headers.length; i++) {
      obj[headers[i]] = cols[i] ?? ""
    }
    return obj
  })
}

// ── Load rows from local file OR Supabase ────────────────────────────────────

async function loadRows() {
  if (filePath) {
    const raw = readFileSync(filePath, "utf8")
    const ext = extname(filePath).toLowerCase()
    if (ext === ".json") {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
      if (Array.isArray(parsed?.result?.records)) return parsed.result.records
      if (Array.isArray(parsed?.records)) return parsed.records
      if (Array.isArray(parsed?.data)) return parsed.data
      throw new Error("Unsupported JSON structure: expected array or { result: { records: [...] } }")
    }
    return parseCsv(raw)
  }

  if (existsSync(".env.local")) {
    const envRaw = readFileSync(".env.local", "utf8").replace(/^\uFEFF/, "")
    for (const line of envRaw.split(/\r?\n/)) {
      const eq = line.indexOf("=")
      if (eq > 0 && !line.trim().startsWith("#")) {
        const key = line.slice(0, eq).trim()
        const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "")
        if (!process.env[key]) process.env[key] = val
      }
    }
  }

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    console.error(
      "Missing data source. Pass --file <path.csv|path.json> or configure SUPABASE_URL & SUPABASE_SECRET_KEY."
    )
    process.exit(1)
  }

  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false },
  })

  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("raw_rows")
      .select("payload")
      .eq("snapshot_id", 1)
      .range(from, from + 999)
    if (error) throw error
    if (!data || data.length === 0) break
    out.push(...data.map((r) => r.payload))
    if (data.length < 1000) break
  }
  return out
}

// ── Self-consistency check on FUNDER_RULES evidence ──────────────────────────

const evidenceFailures = []
for (const rule of FUNDER_RULES) {
  for (const sample of rule.evidence) {
    const m = matchFunder(sample)
    if (m.rule?.id !== rule.id) {
      evidenceFailures.push(
        `Evidence "${sample}" on rule "${rule.id}" matched "${m.rule?.id ?? "UNMATCHED"}" instead`
      )
    }
  }
}

if (evidenceFailures.length > 0) {
  console.error("=== RULE EVIDENCE COLLISIONS DETECTED ===")
  for (const f of evidenceFailures) console.error(`  ✗ ${f}`)
  process.exit(1)
}

// ── Main audit ───────────────────────────────────────────────────────────────

const rows = await loadRows()
if (rows.length === 0) {
  console.log("No rows found in input.")
  process.exit(0)
}

const sampleKeys = Object.keys(rows[0] ?? {})
const donorKey =
  sampleKeys.find((k) => k.includes("ישות מדינית זרה תורמת") && !k.includes("סוג")) ??
  sampleKeys.find((k) => k === "rawDonorName" || k === "donor_name" || k === "donorName") ??
  "ישות מדינית זרה תורמת"
const amountKey =
  sampleKeys.find((k) => k.includes("סכום")) ??
  sampleKeys.find((k) => k === "amountILS" || k === "amount_ils" || k === "amount") ??
  "סכום התרומה בש~ח"

const parseAmount = (r) => {
  const raw = r[amountKey]
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0
  const cleaned = String(raw ?? "").replace(/[,₪\s]/g, "")
  const num = Number(cleaned)
  return Number.isFinite(num) ? num : 0
}

let zeroRows = 0
let activeRows = 0
let totalIls = 0
const byRule = new Map()
const unmatched = new Map()

for (const r of rows) {
  const rawDonor = String(r[donorKey] ?? "")
  const ils = parseAmount(r)
  const m = matchFunder(rawDonor)

  if (m.isNoDonation) {
    zeroRows++
    continue
  }

  activeRows++
  totalIls += ils

  if (m.rule) {
    const cur = byRule.get(m.rule.id) ?? {
      rule: m.rule,
      n: 0,
      s: 0,
      spellings: new Set(),
    }
    cur.n++
    cur.s += ils
    cur.spellings.add(m.reportedName)
    byRule.set(m.rule.id, cur)
  } else if (m.reportedName) {
    const cur = unmatched.get(m.reportedName) ?? { n: 0, s: 0 }
    cur.n++
    cur.s += ils
    unmatched.set(m.reportedName, cur)
  }
}

const matchedRows = [...byRule.values()].reduce((s, v) => s + v.n, 0)
const matchedIls = [...byRule.values()].reduce((s, v) => s + v.s, 0)
const unmatchedIls = [...unmatched.values()].reduce((s, v) => s + v.s, 0)

console.log(`=== FORENSIC COVERAGE AUDIT ===`)
console.log(`source: ${filePath ? filePath : "Supabase raw_rows (snapshot 1)"}`)
console.log(`columns: donor="${donorKey}" | amount="${amountKey}"`)
console.log(`rows: ${rows.length.toLocaleString()} total | ${zeroRows.toLocaleString()} zero-donation | ${activeRows.toLocaleString()} active`)
console.log(`rules: ${FUNDER_RULES.length} defined | ${byRule.size} matched | 0 evidence collisions`)
console.log(
  `row coverage:    ${matchedRows.toLocaleString()} / ${activeRows.toLocaleString()} (${((matchedRows / Math.max(activeRows, 1)) * 100).toFixed(1)}%)`
)
console.log(
  `amount coverage: ${Math.round(matchedIls).toLocaleString()} / ${Math.round(totalIls).toLocaleString()} ILS (${((matchedIls / Math.max(totalIls, 1)) * 100).toFixed(1)}%)`
)
console.log(
  `unmatched:       ${unmatched.size.toLocaleString()} distinct spellings, ${Math.round(unmatchedIls).toLocaleString()} ILS`
)

console.log(`\n=== UNIFIED ENTITIES (spellings collapsed) ===`)
;[...byRule.values()]
  .sort((a, b) => b.s - a.s)
  .forEach((v) => {
    const p = v.rule.parentId ? ` → ${v.rule.parentId}` : ""
    console.log(
      `${Math.round(v.s).toLocaleString().padStart(14)} |${String(v.n).padStart(5)}r | ${String(v.spellings.size).padStart(3)} spellings | ${v.rule.kind.padEnd(17)} ${v.rule.country.padEnd(3)} | ${v.rule.nameHe}${p}`
    )
  })

const unmatchedList = [...unmatched.entries()]
  .filter(([, v]) => v.s >= minIls)
  .sort((a, b) => b[1].s - a[1].s)
  .slice(0, topLimit)

console.log(
  `\n=== TOP UNMATCHED CANDIDATES (top ${topLimit}${minIls > 0 ? `, >= ${minIls.toLocaleString()} ILS` : ""}) ===`
)
unmatchedList.forEach(([name, v], idx) => {
  console.log(
    `${String(idx + 1).padStart(3)}. ${Math.round(v.s).toLocaleString().padStart(13)} ILS |${String(v.n).padStart(4)}r | ${name}`
  )
})
