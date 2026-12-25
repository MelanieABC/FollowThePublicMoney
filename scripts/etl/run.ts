#!/usr/bin/env npx tsx
/**
 * ETL runner — every source, one entry point.
 *
 * Only `donations` had a CLI, so the other three ETLs in lib/etl/ could be run
 * on Vercel through the protected admin route but not from a laptop. They share
 * one signature — (db, log) — so a single runner covers all of them.
 *
 *   npx tsx scripts/etl/run.ts                 # every source, in order
 *   npx tsx scripts/etl/run.ts ceo             # one source
 *   npx tsx scripts/etl/run.ts gov-supports gov-contracts
 *
 * ORDER MATTERS. ceo, gov-supports and gov-contracts all start by reading the
 * org NGO numbers already in `entities`, so donations has to populate that
 * first or they will find nothing to attach to and silently write zero links.
 *
 * Reads .env.local / .env from the project root.
 */

import * as fs from "fs"
import * as path from "path"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { runDonationsEtl } from "../../lib/etl/donations"
import { runCeoEtl } from "../../lib/etl/ceo"
import { runGovSupportsEtl } from "../../lib/etl/gov-supports"
import { runGovContractsEtl } from "../../lib/etl/gov-contracts"

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const p = path.join(process.cwd(), file)
    if (!fs.existsSync(p)) continue
    // Strip a BOM and accept CRLF — the file is edited on Windows.
    const raw = fs.readFileSync(p, "utf8").replace(/^﻿/, "")
    for (const line of raw.split(/\r?\n/)) {
      const eq = line.indexOf("=")
      if (eq <= 0 || line.trimStart().startsWith("#")) continue
      const key = line.slice(0, eq).trim()
      if (!/^[A-Za-z0-9_]+$/.test(key) || process.env[key]) continue
      process.env[key] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "")
    }
  }
}

type Runner = (db: SupabaseClient, log: (m: string) => void) => Promise<unknown>

/** Declaration order is execution order — see the note above. */
const SOURCES: Array<{ name: string; run: Runner; note: string }> = [
  { name: "donations", run: runDonationsEtl, note: "foreign donations → org/donor entities + money edges" },
  { name: "ceo", run: runCeoEtl, note: "GuideStar CEOs → person entities + ceo_of control edges" },
  { name: "gov-supports", run: runGovSupportsEtl, note: "ministry support payments → gov_supported edges" },
  { name: "gov-contracts", run: runGovContractsEtl, note: "government contracts → gov_contracted edges" },
]

async function main() {
  loadEnv()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY
  if (!url || !key) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY (or the SERVICE_ROLE variant)."
    )
    process.exit(1)
  }

  const requested = process.argv.slice(2)
  const unknown = requested.filter((r) => !SOURCES.some((s) => s.name === r))
  if (unknown.length) {
    console.error(`Unknown source(s): ${unknown.join(", ")}`)
    console.error(`Available: ${SOURCES.map((s) => s.name).join(", ")}`)
    process.exit(1)
  }
  const selected = requested.length ? SOURCES.filter((s) => requested.includes(s.name)) : SOURCES

  const db = createClient(url, key, { auth: { persistSession: false } })
  const results: Record<string, unknown> = {}

  for (const source of selected) {
    console.log(`\n── ${source.name} — ${source.note}`)
    try {
      results[source.name] = await source.run(db, (m) => console.log(`   ${m}`))
      console.log(`   ✓ ${JSON.stringify(results[source.name])}`)
    } catch (err) {
      // Keep going: one failing source should not block the rest, and a partial
      // graph is more useful than none. The non-zero exit still surfaces it.
      const message = err instanceof Error ? err.message : String(err)
      console.error(`   ✗ ${message}`)
      results[source.name] = { error: message }
    }
  }

  console.log("\n── summary")
  for (const [name, result] of Object.entries(results)) {
    console.log(`   ${name.padEnd(14)} ${JSON.stringify(result)}`)
  }
  const failed = Object.values(results).filter(
    (r) => r && typeof r === "object" && "error" in (r as object)
  ).length
  if (failed) {
    console.error(`\n${failed} source(s) failed.`)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
