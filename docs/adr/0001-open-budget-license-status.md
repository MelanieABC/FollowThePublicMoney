# ADR 0001: Open Budget (BudgetKey) — no license found; continue with attribution, pending direct inquiry

- Status: Accepted
- Date: 2026-09-19
- Decision owner: Melanie Abramov

## Context

12 modules in `lib/data/` query `https://next.obudget.org/api/query` — a public SQL
endpoint over the "Open Budget" (BudgetKey) database maintained by הסדנא לידע ציבורי
(the Public Knowledge Workshop / Hasadna). We rely on it for `guidestar`,
`raw_supports`, `contract_spending`, `procurement_tenders`, `government_decisions`,
`government_companies`, `public_company_officers`, and `entities`.

While auditing the data layer we checked the licensing terms directly against the
GitHub API (not a search summary) for the three repos that matter:

| Repo | `license` field via GitHub API |
|---|---|
| `OpenBudget/BudgetKey` | `null` |
| `OpenBudget/budgetkey-data-pipelines` | `null` |
| `OpenBudget/budgetkey-app` | `null` |

No LICENSE file exists in any of the three, and none is mentioned in their READMEs.
Under copyright default rules, **no license means all rights reserved** — there is
no blanket permission to redistribute, build derivative products on, or otherwise
reuse their compiled database.

(Their parent organization's marketing site, hasadna.org.il, does carry a CC BY-SA
4.0 badge in its footer — but that covers "this site and its content," not the
`obudget.org` database, which is a separate product on a separate domain.)

## What we found that mitigates the risk

Most of what we query through their API is not something Hasadna can claim
ownership of in the first place — it is itself **primary government public
records** (budget lines, tenders, government decisions, company officer filings)
that Hasadna has ingested, cleaned, and normalized. What is genuinely theirs is the
*compilation work* — the ETL, the cleaning, the cross-referencing.

For at least one dataset we depend on, there is a direct, explicitly-licensed
alternative: the NGO registry (`guidestar`-equivalent data) is published by the
Ministry of Justice directly on data.gov.il under dataset `moj-amutot`, license
`other-open`, with a live `datastore_search` API — including the same
`resource_id` we already use elsewhere in this codebase for the foreign-donations
dataset.

## Decision

1. **Continue using the Open Budget API** for now. Do not tear out or replace the
   12 dependent modules while we wait on a licensing answer — that would be a much
   larger, riskier change than the uncertainty currently justifies, and most of
   the underlying data is public-record regardless.
2. **Add visible attribution** to Hasadna / Open Budget in the app's persistent
   sidebar footer (`components/layout/sidebar.tsx`), linking to both
   `next.obudget.org` and `hasadna.org.il`, on every page. This stands in place of
   a formal license notice until we have one.
3. **Send a direct written inquiry to Hasadna** asking for the specific license
   terms that apply to the `obudget.org` compiled database (not just their code
   repos). This is a task for Melanie, not an automated step — a licensing
   question from an unknown third party carries more weight coming from the
   person building the product.
4. **Prefer a direct data.gov.il source over an Open Budget query** wherever one
   exists and is already verified (see the NGO registry example above), as a
   lower-risk path that does not depend on resolving #3.

## Consequences

- If Hasadna's answer turns out to be restrictive, the 12 dependent modules will
  need rework. This ADR is written so that decision is traceable: which modules
  depend on the Open Budget API is documented in code comments at each call site
  and summarized in the data-source inventory produced 2026-09-19.
- The attribution footer is a good-faith, minimum-viable response to an unresolved
  legal question — it is not a substitute for actually resolving it.

## References

- GitHub API license field, checked live: `OpenBudget/BudgetKey`,
  `OpenBudget/budgetkey-data-pipelines`, `OpenBudget/budgetkey-app`
- `https://next.obudget.org/api/query` — endpoint documentation at
  `github.com/OpenBudget/BudgetKey/blob/master/documentation/UsingTheAPI.md`
- `https://data.gov.il/dataset/moj-amutot` — NGO registry, license `other-open`
- `https://www.hasadna.org.il` — CC BY-SA 4.0 badge on site content only
