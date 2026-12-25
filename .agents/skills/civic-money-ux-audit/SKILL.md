---
name: civic-money-ux-audit
description: >-
  Audits and polishes civic-transparency and public-money web apps against a
  citizen-first journalistic-forensic standard. Use when planning finishing
  touches, reviewing UX/UI, standardizing entities across official registries,
  or removing jargon and parallel screens in FollowThePublicMoney or sibling
  civic-money repositories.
---

# Citizen-First Forensic Civic UX & Standardization Audit

Follow these 6 verification steps whenever building, reviewing, or polishing screens and data pipelines in civic-transparency applications.

## 1. Anti-Fragmentation Screen Discipline
- Keep navigation strictly focused on distinct citizen questions (`ראשי וחיפוש`, `מי מממן`, `מי מקבל`, `מפת קשרים`, `מקורות ואמינות`).
- Reject parallel or dead-knowledge pages (`/entity/[id]`, `/docs`, `/entity-unification`, `/super-search`); redirect retired URLs permanently (`308`) and route header `⌘K` search directly to canonical `/organizations/[id]` or `/donors/[id]` dossiers.

## 2. Plain-Language Forensic Bar & Jargon Sweep
- Verify every number and insight is reproducible arithmetic over primary official registries (`data.gov.il`, `next.obudget.org`, `ProPublica IRS 990`). Never invent arbitrary suspicion or risk scores.
- Remove academic, statistical, or internal engineering jargon from public cards and directories (`HHI`, `Gini`, `Coverage %`, `Official Type Conflict`). Express concentration and cross-funding in everyday Hebrew (e.g., `"82% מהמימון הזר מגיע מהאיחוד האירופי"`, `"מקבלת גם כסף ממשלתי"`).
- Keep verbatim raw donor spellings (`"פירוט כתיבים גולמיים"`), neutral alternative explanations, and right-of-reply links accessible via clean collapsible toggles or entity dossier footers.
- Explicitly distinguish **valid registered entities with zero filings in a specific register** from **unknown/mistyped IDs**.

## 3. Entity Standardization & Outlier Hygiene
- Roll up sovereign state organs (ministries, embassies, aid agencies like USAID) under their parent state by default, while keeping independent political foundations (Stiftungen) and church aid agencies legally separate.
- Ensure parent-state IDs, organ IDs, and canonical entity IDs resolve consistently across `/donors`, `/donors/[id]`, `/organizations`, and `/network`.
- Exclude structural distortions (e.g., Holocaust restitution via Claims Conference `580185700`, verified reporting anomalies) from civil-society defaults, with an explicit opt-in toggle explaining why.

## 4. Scannable Financial Directory UX
- Never render ranked financial directories as dense multi-column walls of identical cards.
- Render full-width ranked rows (`#1..#N`) with `tabular-nums`, inline horizontal proportional bars relative to `#1`, readable untruncated entity names, and a live 3-metric summary strip above the list (matching entity count, filtered ILS sum, share of civil-society total).
- Keep filtering to a clean 2-row hierarchy with inline expandable row previews leading to `"לתיק המלא"`.

## 5. Connected Cross-Screen Journey & Focused Network
- Sync directory and network filters (`?filter=`, `?mode=`, `?category=`, `?parent=`, `?donor=`, `?q=`, `?focus=org:|donor:|person:`) to the URL inside `<Suspense>` boundaries so every view is shareable on WhatsApp/Telegram/X.
- Default `/network` to clean top flows (RTL-aligned Sankey headers and dynamic currency axes) or focused 1-hop ego-networks rather than unreadable hairball graphs.

## 6. RTL, Mobile (`< 640px`), Print & Social Metadata Check
- Verify Hebrew RTL logical layout (`ms-*`/`me-*`/`start-*`/`end-*`), SVG/chart header direction match, and dynamic sub-million `₪` axis ticks (`₪0 / ₪250K / ₪1.5M`).
- Confirm mobile (`360px`) top-header menu access without floating buttons overlapping pagination, single semantic `<h1>` per page, keyboard `Enter`/arrow support in search, `@media print` dossier styling, and locally bundled Hebrew-font-backed OpenGraph metadata pointing to the live production domain.
