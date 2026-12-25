import { readFileSync } from "node:fs"
import { createClient } from "@supabase/supabase-js"
import { matchFunder, FUNDER_RULES } from "../lib/data/funder-unification.ts"

const raw = readFileSync(".env.local", "utf8").replace(/^\uFEFF/, "")
for (const l of raw.split(/\r?\n/)) { const e = l.indexOf("="); if (e > 0) process.env[l.slice(0, e).trim()] = l.slice(e + 1).trim() }
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })

const rows = []
for (let f = 0; ; f += 1000) {
  const { data } = await db.from("raw_rows").select("payload").eq("snapshot_id", 1).range(f, f + 999)
  if (!data || !data.length) break
  rows.push(...data.map(r => r.payload))
  if (data.length < 1000) break
}
const A = "סכום התרומה בש~ח", D = "ישות מדינית זרה תורמת"
const amt = r => Number(r[A]) || 0
const total = rows.reduce((s, r) => s + amt(r), 0)

const byRule = new Map(), unmatched = new Map()
for (const r of rows) {
  const m = matchFunder(r[D])
  if (m.rule) {
    const c = byRule.get(m.rule.id) ?? { rule: m.rule, n: 0, s: 0, spellings: new Set() }
    c.n++; c.s += amt(r); c.spellings.add(m.reportedName); byRule.set(m.rule.id, c)
  } else if (m.reportedName) {
    const c = unmatched.get(m.reportedName) ?? { n: 0, s: 0 }
    c.n++; c.s += amt(r); unmatched.set(m.reportedName, c)
  }
}
const matchedAmt = [...byRule.values()].reduce((s, v) => s + v.s, 0)
console.log(`=== COVERAGE ===`)
console.log(`rules: ${FUNDER_RULES.length} | matched entities: ${byRule.size}`)
console.log(`amount matched: ${matchedAmt.toLocaleString()} / ${total.toLocaleString()} (${(matchedAmt/total*100).toFixed(1)}%)`)
console.log(`unmatched names: ${unmatched.size}, ${[...unmatched.values()].reduce((s,v)=>s+v.s,0).toLocaleString()} ILS`)

console.log(`\n=== UNIFIED ENTITIES (spellings collapsed) ===`)
;[...byRule.values()].sort((a, b) => b.s - a.s).forEach(v => {
  const p = v.rule.parentId ? ` →${v.rule.parentId}` : ""
  console.log(`${v.s.toLocaleString().padStart(14)} |${String(v.n).padStart(5)}r | ${String(v.spellings.size).padStart(3)} spellings | ${v.rule.kind.padEnd(17)}${v.rule.country} | ${v.rule.nameHe}${p}`)
})
console.log(`\n=== TOP UNMATCHED (candidates for new rules) ===`)
;[...unmatched].sort((a, b) => b[1].s - a[1].s).slice(0, 18).forEach(([k, v]) =>
  console.log(`${v.s.toLocaleString().padStart(13)} |${String(v.n).padStart(4)}r | ${k.slice(0, 56)}`))
