# Follow the Public Money — עקוב אחרי הכסף הציבורי

Public bilingual (Hebrew RTL + English LTR) transparency dashboard for **foreign state-entity donations to Israeli NGOs**, built exclusively on verified official registries (`data.gov.il` resource `35cb40b5`, Open Budget / GuideStar Israel, and ProPublica Nonprofit Explorer IRS 990).

## Core v1 Scope

- **Dashboard (`/`)**: Single hero figure, colorblind-validated dark palette, verified findings, outlier review notice with inline inspection toggle, and live/snapshot freshness indicator.
- **Unified Search (`/super-search`)**: Cross-registry search across `data.gov.il`, GuideStar, Open Budget, and ProPublica IRS 990 (`/search` redirects to `/super-search`).
- **Donors & Organizations (`/donors`, `/donors/[id]`, `/organizations`, `/organizations/[id]`, `/entity/[id]`)**: Full breakdown with raw reported donor names preserved alongside canonical unified entities, government supports, and ProPublica IRS 990 matches.
- **Readable Funding Graph (`/network`)**: Interactive donor-to-NGO force graph with zoom-scaled labels, path tracing, and shared-CEO overlay.
- **Entity Unification & Disambiguation (`/entity-unification`)**: Canonical rule audit, similar-sounding distinct-donor disambiguation, and statutory zero-donation filing audit.
- **Methodology & Documentation (`/methodology`, `/docs`)**: Explicit source citations, matching rules, and data-integrity methodology.

## Architecture

- **Frontend / API**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion (`prefers-reduced-motion` compliant), targeting **Vercel**.
- **Data Layer**: **Supabase-first** with automatic fallback to live official open registries and in-memory TTL server caching with in-flight request deduplication (`lib/data/fetch-helpers.ts`).
- **Security**: Read-only public dashboard (no user login); Supabase RLS read-only policies (`supabase/migrations/0001..0005`); `POST /api/admin/etl/[source]` protected by constant-time `Authorization: Bearer <ETL_SECRET>` verification; strict security response headers in `next.config.ts`; secret-free `/api/health` endpoint.
- **CI & Scheduled ETL**: Ready-to-enable GitHub Actions workflow templates live in `docs/workflows/ci.yml` and `docs/workflows/etl.yml` (copy into `.github/workflows/` with a token that has the `workflow` scope to activate daily `scripts/etl/run.ts` runs and PR CI checks).

## Local Development

```bash
npm ci
cp .env.example .env.local # Optional: works without Supabase via live official registries
npm run dev
```

## Quality Gates

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
