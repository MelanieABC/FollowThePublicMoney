"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { DashboardLoading } from "./dashboard-loading"
import { DonationTrends } from "@/components/charts/donation-trends"
import { TopDonorsChart } from "@/components/charts/top-donors-chart"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { FindingsPanel } from "@/components/dashboard/findings-panel"
import { MoneySummary } from "@/components/dashboard/money-summary"
import { DonationsTable } from "@/components/data/donations-table"
import { FadeInSection } from "@/components/ui/motion-primitives"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import { getHeadlineEligibleDonations } from "@/lib/data/source-integrity"
import { computeOrgForensicIndex } from "@/lib/data/forensic-metrics"
import {
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
} from "lucide-react"
import type { DashboardStats, Donation } from "@/lib/data/types"

export function DashboardContent() {
  const { donations, stats, isLoading, error } = useData()
  const { t, locale } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  // Clean civil-society baseline: excludes Holocaust restitution + ZeroW suspected error
  // AND manual-review rows so the charts describe real NGO funding without distortion.
  const cleanView = useMemo(() => {
    const cleanRows = getHeadlineEligibleDonations(excludeStructuralOutliers(donations))
    const byYearMap = new Map<number, { amount: number; count: number }>()
    const byDonorMap = new Map<string, { id: string; name: string; amount: number; count: number }>()

    for (const d of cleanRows) {
      if (d.year > 0) {
        const y = byYearMap.get(d.year) ?? { amount: 0, count: 0 }
        y.amount += d.amountILS
        y.count += 1
        byYearMap.set(d.year, y)
      }
      const dKey = d.donorId || d.donorName
      const dn = byDonorMap.get(dKey) ?? {
        id: dKey,
        name: he ? d.donorNameHe || d.donorName : d.donorNameEn || d.donorName,
        amount: 0,
        count: 0,
      }
      dn.amount += d.amountILS
      dn.count += 1
      byDonorMap.set(dKey, dn)
    }

    const byYear = Array.from(byYearMap.entries())
      .map(([year, v]) => ({ year, amount: v.amount, count: v.count }))
      .sort((a, b) => a.year - b.year)

    const topDonors = Array.from(byDonorMap.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)

    const topOrgs = Array.from(computeOrgForensicIndex(cleanRows).values())
      .sort((a, b) => b.headlineTotalILS - a.headlineTotalILS)
      .slice(0, 10)

    return { byYear, topDonors, topOrgs }
  }, [donations, he])

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <MoneySummary />
        <FindingsPanel />
        <DashboardLoading />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <p className="font-medium text-amber-50">{t.errors.loadingFailed}</p>
              <p className="mt-0.5 text-xs text-amber-100/80">
                {he
                  ? "הנתונים החיים מ-data.gov.il אינם זמינים כרגע. הסיכום הראשי והממצאים המאומתים למטה מוצגים מתמונת המצב האחרונה."
                  : "Live registry data from data.gov.il is currently unreachable. The verified summary and findings below remain available."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-lg bg-[rgb(59,130,246)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[rgb(37,99,235)] shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t.errors.tryAgain}
          </button>
        </div>
        <MoneySummary />
        <FindingsPanel />
      </div>
    )
  }

  if (!stats) return null

  const formatCompactILS = (amount: number) =>
    new Intl.NumberFormat(localeStr, {
      style: "currency",
      currency: "ILS",
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
      notation: "compact",
    }).format(amount)

  return (
    <div className="space-y-6 p-4 sm:p-6" dir={he ? "rtl" : "ltr"}>
      {/* 1. Single hero figure & clean 3-part breakdown */}
      <MoneySummary />

      {/* 2. Key verified findings in plain language */}
      <FindingsPanel />

      {/* 3. Clean civil-society picture (automatically excludes Holocaust restitution & suspected error) */}
      <FadeInSection index={2} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {he ? "התמונה הנקייה של החברה האזרחית" : "The Clean Civil-Society Picture"}
            </h2>
            <p className="text-xs text-[rgb(163,163,163)]">
              {he
                ? "לאחר הפרדת פיצויי השואה ושגיאת הדיווח — כך נראים התורמים, המגמות והעמותות בפועל."
                : "With Holocaust restitution and the suspected reporting error separated out."}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <Link href="/donors" className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300">
              {he ? "לכל התורמים" : "All donors"}
              <ArrowLeft className="h-3 w-3 rtl:rotate-0 ltr:rotate-180" />
            </Link>
            <Link href="/organizations" className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300">
              {he ? "לכל העמותות" : "All NGOs"}
              <ArrowLeft className="h-3 w-3 rtl:rotate-0 ltr:rotate-180" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <DonationTrends data={cleanView.byYear} />
          <TopDonorsChart data={cleanView.topDonors} />
        </div>

        {/* Top 10 civil-society NGOs with plain-language top-donor dependency */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                {he ? "10 העמותות המובילות (ללא חריגים)" : "Top 10 Civil-Society NGOs"}
              </CardTitle>
              <CardDescription className="text-xs">
                {he
                  ? "לחיצה על כל עמותה פותחת את הפרופיל המלא שלה — כולל תמיכות ממשלתיות ומקורות."
                  : "Click any NGO to open its full profile, including government supports and sources."}
              </CardDescription>
            </div>
            <Link href="/organizations" className="text-xs text-blue-400 hover:text-blue-300 shrink-0">
              {he ? "צפה בכל העמותות" : "View all"}
            </Link>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border/60">
              {cleanView.topOrgs.map((org, idx) => (
                <Link
                  key={org.orgNumber}
                  href={`/organizations/${org.orgNumber}`}
                  className="flex items-center justify-between gap-4 py-2.5 px-2 -mx-2 rounded-lg hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-500/10 text-xs font-bold text-emerald-400 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{org.orgName}</p>
                      {org.topDonorNameHe && (
                        <p className="text-xs text-muted-foreground truncate">
                          {he
                            ? `${org.topDonorSharePct.toFixed(0)}% מגיע מ${org.topDonorNameHe}`
                            : `${org.topDonorSharePct.toFixed(0)}% from ${org.topDonorNameEn}`}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-end shrink-0 tabular-nums">
                    <p className="text-sm font-semibold text-white">
                      {formatCompactILS(org.headlineTotalILS)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {org.donorCount} {he ? "תורמים" : "donors"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </FadeInSection>

      {/* Compact, optional review-row inspection toggle */}
      {stats.dataQuality.headlineExcludedRows > 0 && (
        <DataIntegrityNotice stats={stats} donations={donations} locale={locale} />
      )}
    </div>
  )
}

function DataIntegrityNotice({
  stats,
  donations,
  locale,
}: {
  stats: DashboardStats
  donations: Donation[]
  locale: string
}) {
  const [showReviewRows, setShowReviewRows] = useState(false)
  const isHe = locale === "he"
  const localeStr = isHe ? "he-IL" : "en-US"
  const reviewRows = useMemo(
    () => donations.filter((d) => d.manualReviewRequired),
    [donations]
  )
  const formatILS = (value: number) =>
    new Intl.NumberFormat(localeStr, {
      style: "currency",
      currency: "ILS",
      maximumFractionDigits: 0,
    }).format(value)

  return (
    <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-xs text-amber-100/90">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-300" />
          <p className="leading-relaxed">
            {isHe
              ? `${stats.headlineExcludedCount.toLocaleString(localeStr)} שורות חריגות (בסך ${formatILS(stats.headlineExcludedAmount)}) הוצאו מהגרפים כדי לא לעוות את התמונה, אך שמורות כאן במלואן לבדיקה.`
              : `${stats.headlineExcludedCount.toLocaleString(localeStr)} outlier row(s) (${formatILS(stats.headlineExcludedAmount)}) are excluded from charts to prevent distortion, and preserved here for inspection.`}
          </p>
        </div>
        {reviewRows.length > 0 && (
          <button
            type="button"
            onClick={() => setShowReviewRows((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-500/20 transition-colors shrink-0"
            aria-expanded={showReviewRows}
          >
            {showReviewRows
              ? isHe
                ? "הסתר שורות בבדיקה"
                : "Hide review rows"
              : isHe
                ? `הצג ${reviewRows.length} שורות בבדיקה`
                : `Inspect ${reviewRows.length} review rows`}
            {showReviewRows ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {showReviewRows && reviewRows.length > 0 && (
        <div className="mt-3 rounded-lg border border-border bg-[rgb(14,14,14)] p-3 text-foreground">
          <DonationsTable donations={reviewRows} pageSize={10} />
        </div>
      )}
    </div>
  )
}
