#!/usr/bin/env node
// scripts/smoke-check.mjs
// Verifies canonical 5 screens (HTTP 200), legacy redirects (HTTP 308),
// /api/health, /robots.txt, /sitemap.xml, and security headers.

const baseUrl = (process.argv[2] || "https://follow-the-public-money.vercel.app").replace(/\/$/, "")

const checks = [
  { path: "/", expectStatus: 200 },
  { path: "/donors", expectStatus: 200 },
  { path: "/organizations", expectStatus: 200 },
  { path: "/network", expectStatus: 200 },
  { path: "/methodology", expectStatus: 200 },
  { path: "/api/health", expectStatus: 200 },
  { path: "/robots.txt", expectStatus: 200 },
  { path: "/sitemap.xml", expectStatus: 200 },
  { path: "/search", expectStatus: 308 },
  { path: "/super-search", expectStatus: 308 },
  { path: "/docs", expectStatus: 308 },
  { path: "/entity-unification", expectStatus: 308 },
  { path: "/entity/580185700", expectStatus: 308 },
]

let failures = 0

for (const check of checks) {
  const res = await fetch(`${baseUrl}${check.path}`, { redirect: "manual" })
  const ok = res.status === check.expectStatus
  const statusTag = ok ? "PASS" : "FAIL"
  console.log(`[${statusTag}] ${check.path} -> HTTP ${res.status} (expected ${check.expectStatus})`)
  if (!ok) failures++

  if (check.path === "/" && ok) {
    const xfo = res.headers.get("x-frame-options")
    const csp = res.headers.get("content-security-policy")
    if (!xfo || !csp) {
      console.log(`[FAIL] Missing security headers on / (x-frame-options=${xfo}, csp=${Boolean(csp)})`)
      failures++
    } else {
      console.log(`[PASS] Security headers present on / (x-frame-options=${xfo})`)
    }
  }
}

if (failures > 0) {
  console.error(`\nSmoke check failed with ${failures} error(s).`)
  process.exit(1)
}
console.log(`\nAll ${checks.length} smoke checks passed for ${baseUrl}.`)
