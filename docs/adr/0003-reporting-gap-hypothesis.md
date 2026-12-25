# ADR 0003: The reporting gap — testing it with donor-side data

- Status: Open hypothesis, test designed, not yet run to conclusion
- Date: 2026-09-21
- Raised by: Melanie Abramov

## The hypothesis

A חל"צ (public benefit company) is a private company. It can receive money from a
foreign funder without the public disclosure obligation that applies to an עמותה
under the foreign-donations reporting law. If it then grants that money onward to
an Israeli עמותה, the receiving NGO's financial statements show
**"תרומה מתאגיד ישראלי"** — a donation from an Israeli corporation.

The foreign origin disappears at the boundary. Both filings are truthful; the
chain is what is invisible.

## Why this is hard to test from the Israeli side alone

`lib/data/registry-sources.ts` already records the structural limit: the
foreign-donations register (resource `35cb40b5`) documents **money entering a
reporting entity**, nothing else. There is no field for onward grants, and an
entity with no reporting obligation never appears at all. Absence in that
register is not evidence of absence of money — a point the dashboard has to state
plainly rather than let a reader infer the opposite.

So the test cannot come from the recipient side. It has to come from the funder.

## The test — and why it is now possible

The EU publishes its own recipient list annually as CSV:

```
https://ec.europa.eu/budget/financial-transparency-system/download/2023_FTS_dataset_en.csv
https://ec.europa.eu/budget/financial-transparency-system/download/2024_FTS_dataset_en.csv
```

Years 2007–2025, ~110–120 MB each, no key, HTTP 200 verified 2026-09-21.

The decisive property: **347 of 414 Israeli beneficiary rows in 2023 (84%) carry
a VAT number of the form `IL#########`, and 80 of those begin `IL58…` — the
9-digit עמותה registration number.** That is a deterministic join to our entity
list, not fuzzy name matching. Verified examples: ITACH MA'AKI `IL580375582`,
The Abraham Initiatives `IL580165256`, ASSAF `IL580474955`.

### What each outcome would mean

Take every Israeli entity the EU says it paid, and look for a matching row in the
Israeli foreign-donations register for the same entity and period.

- **Present on both sides** → the chain is disclosed. No gap.
- **EU says paid, Israeli register silent** → one of:
  1. the recipient is a חל"צ or other body with no reporting duty (**the
     hypothesis**),
  2. a reporting NGO did not file,
  3. timing — EU commitment year vs Israeli receipt year differ,
  4. the recipient is a company or institution the law does not cover.

**Distinguishing (1) from (2), (3) and (4) is the entire analytical burden.** A
gap alone proves nothing. Each unmatched row must be resolved against the
companies registry (`f004176c…`) and the NGO registry (`be5b7935…`) to establish
what kind of body it is and whether a duty existed.

## What must not be published

- **Not** "X laundered foreign money." The data can show a payment recorded by a
  funder and no corresponding Israeli disclosure. It cannot show intent, and in
  most cases no obligation was breached — the structure is lawful.
- **Not** an aggregate "N shekels evaded disclosure." Until every unmatched row
  is individually resolved, the total conflates four different causes.
- What it **can** support: "the EU records paying this entity; the Israeli
  register has no corresponding entry; this entity is a חל"צ, which has no
  reporting duty." Three sourced facts, and the reader draws the conclusion.

## Scope limits, stated up front

- The EU is one funder of many. Germany — the largest at ~4.5B ILS — publishes
  **no federal recipient database**; its bulk is individual survivor compensation
  that is legally unpublishable at recipient level. The German figure is not
  reconcilable from the donor side, and that gap should be disclosed rather than
  papered over.
- Querying `recipient_country = IL` is the wrong axis for aid databases: Israel
  is not on the OECD DAC list of ODA recipients. Israeli organisations appear on
  **PS-coded** activities as receiver-org / participating-org. An IL filter alone
  misses them.
- EU FTS licence is **not stated** on the download page. Resolve before
  redistributing the data, as opposed to citing figures from it.

## Related

- `docs/adr/0001-open-budget-license-status.md`
- `lib/data/registry-sources.ts` — what each Israeli register can and cannot answer
- `lib/data/concentration.ts` — the ZeroW case, now verifiable against CORDIS
  grant 101036388 (`ecContribution = 125375`, CC BY 4.0), which puts the real
  figure at roughly 500,000 ILS against 2,465,183,984 ILS reported.
