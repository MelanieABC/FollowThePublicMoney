---
name: ftpm-release-check
description: >-
  Runs the end-to-end static quality gate, donor-unification data audit,
  GitHub branch push workaround, and Vercel production readiness check for
  FollowThePublicMoney. Use before shipping finishing touches, after ETL or
  entity-resolution edits, or when verifying a live deployment.
---

# FollowThePublicMoney — Release & Verification Runbook

Execute these 4 steps sequentially before declaring any milestone or release complete.

## 1. Static Types, Lint, Unit Tests & Production Build
Run the full local verification suite from the repository root (all must pass with `0` errors and `0` warnings):
```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## 2. Forensic Entity-Resolution & Disambiguation Gate
Whenever modifying `lib/data/`, `supabase/migrations/`, or `scripts/etl/`:
- Confirm `tests/funder-unification.test.mjs`, `tests/donor-disambiguation.test.mjs`, `tests/donor-unification-docs.test.mjs`, and `tests/cross-source-entity-resolution.test.mjs` pass and stay consistent with `/methodology`.
- If `.env.local` with Supabase snapshot read credentials is configured locally, also run `node scripts/verify-funders.mjs` to audit unmatched raw spellings against snapshot rows.
- Verify `/api/donations` snapshot queries match `0003_snapshot_archive.sql` (`snapshots.resource_id`, `stored_rows`, `raw_rows`) and scheduled `.github/workflows/etl.yml` exits cleanly (`0`) when Supabase secrets are unset.

## 3. GitHub Push Rule (`main:feat/initial-v1`)
- Verify `git status --short` contains no unintended or `.agents/teamwork/` files.
- Push commits to the default & Vercel production branch `feat/initial-v1`:
```bash
git push origin main:feat/initial-v1
```
*(Do not run `git push origin main` directly — the remote GitHub proxy blocks `refs/heads/main` with `HTTP 403`.)*

## 4. CI & Vercel Live Smoke Check (Zero Secret Exposure)
- Check GitHub Actions CI status via `gh run list -R MelanieABC/FollowThePublicMoney --limit 3`.
- Check Vercel deployment readiness for project `prj_Oa9GC1IdmUX4BwZUp4wIHuujjpqL` (`https://follow-the-public-money.vercel.app`) without ever printing, echoing, or logging `VERCEL_TOKEN` or any other secret.
- Confirm all 5 canonical screens (`/`, `/donors`, `/organizations`, `/network`, `/methodology`) and legacy `308` redirects respond cleanly.
