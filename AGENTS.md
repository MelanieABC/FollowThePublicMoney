---
description: Product architecture, plain-language forensic bar, and scannable UX standards for FollowThePublicMoney
---

# FollowThePublicMoney — Workspace Rules

## 1. Product & Navigation Discipline
- Keep the site strictly focused on **5 non-overlapping screens**:
  1. `ראשי` (`/`)
  2. `מי מממן` (`/donors`) + detail `/donors/[id]`
  3. `מי מקבל` (`/organizations`) + detail `/organizations/[id]`
  4. `מפת קשרים` (`/network`)
  5. `מקורות ומתודולוגיה` (`/methodology`)
- Never reintroduce parallel or overlapping pages (`/entity/[id]`, `/docs`, `/entity-unification`, `/super-search`).
- Keep search instant via the header `⌘K` modal (`components/search/search-command.tsx`) navigating directly to `/organizations/[id]` or `/donors/[id]`.

## 2. Plain-Language Journalistic-Forensic Bar
- Every metric must be reproducible arithmetic over verified primary registries (`data.gov.il`, `next.obudget.org`, `ProPublica IRS 990`). Never invent arbitrary suspicion/risk scores.
- **No statistical or engineering jargon on public cards or tables:** never show `HHI`, `Gini`, `Coverage %`, or `Official Type Conflict` badges on home or directory views.
- Use clear everyday Hebrew statements (e.g., `"82% מהמימון הזר מגיע מהאיחוד האירופי"`, `"מקבלת גם כסף ממשלתי"`, `"קפיצה ב-2023 (פי 4 מהרגיל)"`).
- Always preserve verbatim raw donor spellings and neutral alternative explanations behind collapsible audit toggles (`"פירוט כתיבים גולמיים"` / `"מקורות והסבר חלופי"`) or inside `/methodology`.
- Exclude structural outliers (Holocaust restitution via Claims Conference `580185700` and the ZeroW / Robin Food suspected reporting error) from civil-society defaults, with an explicit opt-in checkbox.
- On `/donors`, roll up sovereign state organs (ministries, embassies, aid agencies) under their parent state by default, while keeping independent political foundations and church agencies legally separate.

## 3. Scannable Directory UX Standards (`/donors` and `/organizations`)
- **Do not use dense 3-column walls of identical cards** for ranked financial directories — they obscure relative scale, truncate entity names, and prevent comparison.
- **Ranked Scannable Rows + Proportional Bars:**
  - Display entities as full-width scannable ranked rows (`#1`, `#2`, `#3`...) with `tabular-nums` alignment and an inline horizontal proportional bar showing scale relative to the top entity.
  - Keep entity names readable without aggressive truncation; show metadata as concise inline sub-labels.
- **Live Filter Summary Strip:**
  - Directly above the list, always show a compact summary of the active filter: count of matching entities, total ILS in the filtered view, and share of total civil-society funding.
- **Clear Filtering & Sorting Hierarchy:**
  - Row 1: Primary mode switch (on `/donors`) + Search input + Sort selector (`סכום כולל`, `מספר עמותות/תורמים`, `תלות בתורם מוביל`).
  - Row 2: Single-row plain-language pill filters + subtle outlier checkbox.
- **Inline Expandable Drill-Down:**
  - Clicking a row expands an inline preview right below it (for donors: breakdown by ministries/organs + top recipient NGOs; for NGOs: top donors + share breakdown + gov funding note), with a clear primary link (`"לתיק המלא"`) to the full detail page.
- **Mobile Responsiveness & RTL:**
  - Hebrew (`dir="rtl"`) is the primary experience. Ensure narrow screens (`< 640px`) stack cleanly without horizontal overflow or multi-row filter clutter.

## 4. Cross-Screen State & Release Discipline
- Wrap all client `useSearchParams()` consumers in `<Suspense>` and keep filters/focus (`?filter=`, `?mode=`, `?category=`, `?parent=`, `?donor=`, `?q=`, `?focus=`) URL-shareable.
- Distinguish valid registered NGOs with zero foreign-entity filings from unknown/invalid IDs with neutral factual Hebrew states.
- Before shipping: `npm run typecheck && npm run lint && npm test && npm run build` must pass with zero warnings; push via `git push origin main:feat/initial-v1` and never print or expose `VERCEL_TOKEN` or other secrets.
