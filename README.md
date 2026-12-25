# Follow the Public Money — עקוב אחרי הכסף הציבורי

Public bilingual (Hebrew RTL + English LTR) transparency platform for **foreign state-entity donations to Israeli NGOs**, built exclusively on verified official registries (`data.gov.il` resources `35cb40b5` / `cb12ac14` / `891ae797`, Open Budget / GuideStar Israel, and ProPublica Nonprofit Explorer IRS 990).

Live production URL: **https://follow-the-public-money.vercel.app**

## 5 Core Screens (Citizen-First Architecture)

- **Overview & Search (`/`)**: Instant citizen hero search (`⌘K` available globally), honest 3-part money breakdown separating structural outliers by default, 4 citizen question entry doors, ranked Top 5 states & NGOs, clean yearly trends, and compact collapsible verified findings.
- **Who Funds (`/donors`, `/donors/[id]`)**: Scannable ranked directory with proportional funding bars, live summary strip, default parent-state rollup (keeping independent political foundations and church agencies separate), inline expandable drill-down, and collapsible verbatim raw-spelling audit trails.
- **Who Receives (`/organizations`, `/organizations/[id]`)**: Scannable ranked NGO directory with URL-synced filters (`?filter=`, `?parent=`, `?donor=`, `?q=`), plain-language top-donor share, unified NGO dossier with government supports, proper-management status, and ProPublica IRS 990 cross-references.
- **Funding Map & Connections (`/network`)**: Clean RTL-aware Sankey money-flow view by default (excluding structural outliers) + focused ego-network mode (`?focus=org:|donor:|person:`) + 3 factual discovery tabs (multi-NGO CEOs, shared funders, most connected hubs).
- **Sources & Trust (`/methodology`)**: Active official v1 sources, plain-language outlier & unification methodology, live donor-resolution lookup, known limitations, and right-of-reply / correction contact.

## Architecture

- **Frontend / API**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion (`prefers-reduced-motion` compliant), deployed on **Vercel** (`feat/initial-v1`).
- **Data Layer**: **Supabase-first** with automatic fallback to live official open registries and in-memory TTL server caching with in-flight request deduplication (`lib/data/fetch-helpers.ts`).
- **Security**: Read-only public platform (no user login); Supabase RLS read-only policies (`supabase/migrations/0001..0006`); `POST /api/admin/etl/[source]` protected by constant-time `Authorization: Bearer <ETL_SECRET>` verification; strict security headers and `308` legacy redirects in `next.config.ts`; secret-free `/api/health` endpoint.
- **CI & Scheduled ETL**: Automated CI checks (`.github/workflows/ci.yml`) and daily scheduled Supabase ETL (`.github/workflows/etl.yml`) with graceful skip when Supabase secrets are unset.

## Local Development

```bash
npm ci
cp .env.example .env.local # Optional: works without Supabase via live official registries
npm run dev
```

## Quality Gates & Smoke Check

```bash
npm run typecheck
npm run lint
npm test
npm run build
node scripts/smoke-check.mjs https://follow-the-public-money.vercel.app
```
