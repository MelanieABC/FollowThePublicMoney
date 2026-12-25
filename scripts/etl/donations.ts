#!/usr/bin/env npx tsx
/**
 * ETL — Foreign donations → knowledge graph (Supabase), CLI entry point.
 *
 * Runs the shared ETL in lib/etl/donations.ts. Use this when running from a
 * machine that can reach data.gov.il + Supabase (e.g. your laptop).
 *
 *   NEXT_PUBLIC_SUPABASE_URL=...  SUPABASE_SERVICE_ROLE_KEY=...  npm run etl:donations
 * (also auto-loads .env.local / .env from the project root if present)
 */

import * as fs from "fs"
import * as path from "path"
import { createClient } from "@supabase/supabase-js"
import { runDonationsEtl } from "../../lib/etl/donations"

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const p = path.join(process.cwd(), file)
    if (!fs.existsSync(p)) continue
    for (const line of fs.readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, "")
      }
    }
  }
}

async function main() {
  loadEnv()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY
  if (!url || !key) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY). Aborting."
    )
    process.exit(1)
  }
  const db = createClient(url, key, { auth: { persistSession: false } })
  const result = await runDonationsEtl(db, (m) => console.log(m))
  console.log("Done:", result)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
