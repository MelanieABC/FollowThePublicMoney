"use client"

import { useMemo } from "react"
import Link from "next/link"
import {
  ShieldCheck,
  Scale,
  AlertTriangle,
  GitMerge,
  Landmark,
  Info,
  ArrowLeft,
} from "lucide-react"
import { useLocale } from "@/lib/i18n/locale-context"
import type { Donation } from "@/lib/data/types"
import {
  computeDatasetConcentration,
  computeStandardizationAudit,
  type StandardFunderCategory,
} from "@/lib/data/forensic-metrics"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { FadeInSection } from "@/components/ui/motion-primitives"
import { formatCurrency } from "@/lib/utils"

const CATEGORY_BAR_COLOR: Record<StandardFunderCategory, string> = {
  state: "bg-sky-500",
  supranational: "bg-indigo-400",
  "party-foundation": "bg-violet-400",
  "faith-based": "bg-amber-400",
  ngo: "bg-emerald-400",
  unclassified: "bg-neutral-500",
}

export function StandardizationAuditPanel({ donations }: { donations: Donation[] }) {
  const { locale } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const audit = useMemo(() => computeStandardizationAudit(donations), [donations])
  const conc = useMemo(() => computeDatasetConcentration(donations), [donations])

  if (donations.length === 0) return null

  const fmtILS = (n: number) =>
    new Intl.NumberFormat(localeStr, {
      style: "currency",
      currency: "ILS",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(n)

  const topParents = audit.parentRollups.slice(0, 6)

  return (
    <FadeInSection index={2}>
      <section className="space-y-4" dir={he ? "rtl" : "ltr"}>
        {/* Section header */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-sky-400" />
              {he
                ? "סטנדרטיזציה, ריכוזיות וביקורת איכות המאגר"
                : "Standardization, Concentration & Register Quality Audit"}
            </h2>
            <p className="text-xs text-[rgb(163,163,163)] mt-0.5">
              {he
                ? "מדדים אריתמטיים הניתנים לשחזור ישירות מ-data.gov.il (משאב 35cb40b5) — ללא ציוני חשד שרירותיים."
                : "Reproducible arithmetic metrics over data.gov.il (resource 35cb40b5) — zero arbitrary suspicion scores."}
            </p>
          </div>
          <Link
            href="/entity-unification"
            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
          >
            {he ? "לביקורת כללי האיחוד והבחנת התורמים" : "Inspect unification & disambiguation rules"}
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-0 ltr:rotate-180" />
          </Link>
        </div>

        {/* 4 Key Forensic & Standardization KPIs */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{he ? "כיסוי סטנדרטיזציה (לפי ₪)" : "Standardization Coverage (ILS)"}</span>
              <GitMerge className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-400">
              {audit.coverageByAmountPct.toFixed(1)}%
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {he
                ? `${audit.coverageByRowsPct.toFixed(1)}% מהשורות · ${audit.uniqueRawNames.toLocaleString(localeStr)} כתיבים → ${audit.uniqueCanonicalDonors.toLocaleString(localeStr)} תורמים`
                : `${audit.coverageByRowsPct.toFixed(1)}% of rows · ${audit.uniqueRawNames.toLocaleString(localeStr)} raw spellings → ${audit.uniqueCanonicalDonors.toLocaleString(localeStr)} donors`}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{he ? "פער אכיפת סיווג הרשם" : "Official Type Inconsistency"}</span>
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-300">
              {audit.officialTypeAudit.inconsistentRowPct.toFixed(1)}%
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {he
                ? `${audit.officialTypeAudit.inconsistentDonorCount.toLocaleString(localeStr)} שמות תורמים קיבלו יותר מסיווג רשמי אחד`
                : `${audit.officialTypeAudit.inconsistentDonorCount.toLocaleString(localeStr)} donor spellings carried multiple official types`}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{he ? "ריכוזיות עמותות (Gini / Top 10)" : "NGO Concentration (Gini / Top 10)"}</span>
              <Scale className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-white">
              {conc.recipientGini.toFixed(2)}{" "}
              <span className="text-sm font-medium text-sky-400">
                / {conc.recipientTop10Pct.toFixed(1)}%
              </span>
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {he
                ? `HHI: ${conc.recipientHHI.toLocaleString(localeStr)} · על בסיס ${conc.basisRowCount.toLocaleString(localeStr)} שורות חברה אזרחית`
                : `HHI: ${conc.recipientHHI.toLocaleString(localeStr)} · over ${conc.basisRowCount.toLocaleString(localeStr)} civil-society rows`}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{he ? "תלות גבוהה וזינוקים שנתיים" : "High Dependency & YoY Spikes"}</span>
              <Landmark className="h-4 w-4 text-violet-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-white">
              {conc.highSingleDonorDependencyOrgCount.toLocaleString(localeStr)}{" "}
              <span className="text-sm font-medium text-violet-400">
                · {conc.yoySpikeOrgCount.toLocaleString(localeStr)} YoY
              </span>
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {he
                ? "עמותות עם ≥80% מתורם יחיד · עמותות עם שנה ≥3x מהחציון"
                : "NGOs ≥80% from one donor · NGOs with a year ≥3x median"}
            </p>
          </Card>
        </div>

        {/* Two-column detailed forensic breakdown: Taxonomy + Parent State Rollup */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Standardized Taxonomy vs Official Classification */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {he ? "טקסונומיה מתוקננת (לעומת סיווג הרשם)" : "Standardized Funder Taxonomy"}
              </CardTitle>
              <CardDescription className="text-xs">
                {he
                  ? "סיווג אחיד לפי כללי funder-unification.ts ו-donor-canonicalization.ts; שמות ללא כלל נשארים 'לא מסווג'."
                  : "Deterministic classification via funder-unification.ts & donor-canonicalization.ts; unmatched names stay 'Unclassified'."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {audit.categories.map((row) => (
                <div key={row.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-neutral-200 truncate">
                      {he ? row.labelHe : row.labelEn}
                    </span>
                    <span className="tabular-nums text-muted-foreground shrink-0">
                      <strong className="text-white font-semibold">{fmtILS(row.amountILS)}</strong>
                      {" · "}
                      {row.shareOfAmountPct.toFixed(1)}% ·{" "}
                      {row.donorCount.toLocaleString(localeStr)} {he ? "תורמים" : "donors"}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[rgb(30,30,30)]">
                    <div
                      className={`h-full rounded-full ${CATEGORY_BAR_COLOR[row.category]}`}
                      style={{ width: `${Math.min(100, Math.max(row.shareOfAmountPct, row.amountILS > 0 ? 1.5 : 0))}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Parent State Rollup */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {he ? "קיבוץ לפי מדינת-אם / גוף-אם (Parent Rollup)" : "Parent State / Supranational Rollup"}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {he
                      ? "איחוד שגרירויות, משרדים וסוכנויות תחת מדינת-האם — תוך הפרדה מוחלטת מקרנות פוליטיות וכנסיות עצמאיות."
                      : "Aggregates embassies, ministries, and agencies under their parent state while keeping independent foundations separate."}
                  </CardDescription>
                </div>
                <Link
                  href="/donors"
                  className="text-xs text-blue-400 hover:text-blue-300 shrink-0"
                >
                  {he ? "לכל המדינות" : "View all"}
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {topParents.map((p) => (
                <div
                  key={p.parentId}
                  className="rounded-lg border border-[rgb(34,34,34)] bg-[rgb(16,16,16)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {he ? p.nameHe : p.nameEn}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {he
                          ? `${p.organs.length} זרועות/גופים · ${p.rawVariantCount} כתיבים גולמיים · ${p.recipientCount} עמותות`
                          : `${p.organs.length} organs/bodies · ${p.rawVariantCount} raw spellings · ${p.recipientCount} NGOs`}
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="text-sm font-bold tabular-nums text-sky-400">
                        {formatCurrency(p.totalAmountILS, "ILS", localeStr)}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {p.donationCount.toLocaleString(localeStr)} {he ? "דיווחים" : "filings"}
                      </p>
                    </div>
                  </div>
                  {p.organs.length > 1 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.organs.slice(0, 4).map((o) => (
                        <span
                          key={o.id}
                          className="rounded bg-[rgb(26,26,26)] px-2 py-0.5 text-[10px] text-neutral-300 tabular-nums"
                        >
                          {he ? o.nameHe : o.nameEn} ({fmtILS(o.amountILS)})
                        </span>
                      ))}
                      {p.organs.length > 4 && (
                        <span className="rounded bg-[rgb(26,26,26)] px-2 py-0.5 text-[10px] text-muted-foreground">
                          +{p.organs.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Mandatory neutral alternative explanation */}
        <div className="flex items-start gap-2.5 rounded-lg border border-[rgb(38,38,38)] bg-[rgb(14,14,14)] px-3.5 py-2.5 text-xs text-[rgb(163,163,163)]">
          <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {he
              ? "מה המדדים האלה אינם מוכיחים: ריכוזיות גבוהה (Gini/HHI), תלות בתורם יחיד או זינוק שנתי מדווח הם מדדים סטטיסטיים עובדתיים בלבד — הם עשויים לשקף פעילות הומניטרית ממוקדת, מענק רב-שנתי או מומחיות ייחודית, ואינם מהווים אינדיקציה להפרת חוק. חישוב הריכוזיות מבוצע לאחר החרגת שני החריגים המבניים (פיצויי השואה ו-ZeroW) ושורות המסומנות לבדיקה ידנית."
              : "What these metrics do NOT prove: high concentration (Gini/HHI), single-donor dependency, or a reported YoY spike are purely factual statistical indicators — they may reflect specialized humanitarian programs, multi-year grants, or timing differences, and do not imply wrongdoing. Concentration metrics exclude the two documented structural outliers (Holocaust restitution and ZeroW) and manual-review rows."}
          </p>
        </div>
      </section>
    </FadeInSection>
  )
}
