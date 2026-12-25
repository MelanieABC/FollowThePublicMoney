# ADR 0002: `/docs` discloses that it is a live matching engine, not passive documentation

- Status: Accepted
- Date: 2026-09-19
- Decision owner: Melanie Abramov

## Context

`app/docs/page.tsx` renders `lib/data/docs-data.ts` (`categories`, `matchRules`) as a
"Documentation" page. The plan going into this work assumed `docs-data.ts` was a
stale, hand-written duplicate of the real matching engine
(`lib/data/donor-canonicalization.ts`, 1,357 lines) — disconnected decoration that
happened to be shown to the public.

That assumption was wrong, and the correction matters:

`lib/data/donor-canonicalization.ts` imports `categories`, `matchDonorToRule`, and
`matchRules` from `docs-data.ts` — aliased as `DOCUMENTED_CATEGORIES` and
`DOCUMENTED_MATCH_RULES` — and its `resolveCanonicalEntity()` function checks
`matchDonorToRule()` **before** the larger `UNIFICATION_RULES` table, specifically
so "the dashboard and documentation agree" (comment at
`donor-canonicalization.ts:1163`, as of the version reviewed).

We verified this is load-bearing, not cosmetic: modifying `patternMatches()` inside
`docs-data.ts` earlier in this session (in an unrelated attempt to fix a UN-acronym
matching gap) changed the attributed entity for **1,401 rows / 289,928,687 ILS** of
real donation data — including `Norwegian Refugee Council` → `norway-gov` and
`UNDP` → `un-org`. The change was reverted once this was measured against the
staged baseline across the full 13,798-row dataset.

So `docs-data.ts` genuinely serves two roles from one file: a public documentation
display, and a production matching priority-list that outranks the much larger
rule set. The two roles were not distinguished anywhere in the UI, and every rule
in `matchRules` carried a fabricated `createdAt`/`updatedAt` date — 13 rules were
literally dated `2024-01-01`, which predates the file's own creation (first
committed 2026-03-10 per `git log`).

## Decision

1. **Do not reorder or merge the two rule sets.** The precedence
   (`docs-data.ts` rules checked before `UNIFICATION_RULES`) is an intentional,
   documented design choice elsewhere in the code, and changing it is a distinct,
   separately-reviewable decision with its own blast radius — not something to fold
   into a documentation-page fix.
2. **Disclose the dual role prominently on `/docs`.** Added a non-collapsible
   amber notice at the top of the page's main content area (both the empty state
   and the rule-detail state) stating plainly that this page shows a live matching
   engine that determines real dashboard output, checked before the larger rule
   set — not passive reference material.
3. **Remove the fabricated dates, don't replace them with a different guess.**
   The 13 rules dated `2024-01-01` were changed to the literal string
   `"unknown"`, rendered through a localized label ("unknown" / "לא ידוע") rather
   than a bare string that could be mistaken for a real ISO date. The `MatchRule`
   type was updated to `string | "unknown"` to make this an explicit, intentional
   value rather than an implicit fallback.
4. **Left the 10 rules dated `2026-04-09` untouched** — that date is corroborated
   by `git log --follow` showing a "massive expansion" commit on that exact date,
   so it is plausibly real and was not fabricated the way `2024-01-01` was.

## Consequences

- An outside auditor reading `/docs` now sees an accurate description of what the
  page is, instead of a page that reads as static reference material.
- The underlying architectural question — should a "documentation" rule set be
  allowed to take precedence over the main canonicalization engine at all — is
  explicitly left open for a future decision, not resolved by this change.
- `docs-data.ts` itself was not renamed in this pass; it still imports as
  `DOCUMENTED_CATEGORIES` / `DOCUMENTED_MATCH_RULES` into
  `donor-canonicalization.ts`. A rename to something like `priority-match-rules.ts`
  would better reflect its real role, but was left out of this change to keep the
  diff reviewable and scoped to disclosure rather than restructuring.

## Related

- `docs/adr/0001-open-budget-license-status.md`
- Removal of `/eu-funding` and `/comptroller` from sidebar navigation (same
  session): both pages read from `public/data/*.json` files containing `[]`, and
  both additionally depend on `process.env.NEXT_PUBLIC_BASE_URL`, which is unset.
  Comments explaining exactly what's missing were added to the header of
  `lib/data/eu-fts.ts` and `lib/data/comptroller.ts`. The pages and their code are
  untouched and reachable by direct URL; only the nav entries were removed, so a
  page showing "0 findings" doesn't read as a verified result.
