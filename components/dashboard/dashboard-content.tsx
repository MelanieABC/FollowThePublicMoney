"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { DashboardLoading } from "./dashboard-loading"
import { DonationTrends } from "@/components/charts/donation-trends"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { FindingsPanel } from "@/components/dashboard/findings-panel"
import { MoneySummary } from "@/components/dashboard/money-summary"
import { CitizenHeroSearch } from "@/components/dashboard/citizen-hero-search"
import { DonationsTable } from "@/components/data/donations-table"
import { FadeInSection } from "@/components/ui/motion-primitives"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import { getHeadlineEligibleDonations } from "@/lib/data/source-integrity"
import {
  computeOrgForensicIndex,
  computeStandardizationAudit,
} from "@/lib/data/forensic-metrics"
import { getCountryFlag } from "@/lib/data/countries"
import {
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Users,
  Building2,
  TrendingUp,
  Network,
} from "lucide-react"
import type { DashboardStats, Donation } from "@/lib/data/types"

export function DashboardContent() {
  const { donations, stats, isLoading, error } = useData()
  const { t, locale } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const cleanView = useMemo(() => {
    const cleanRows = getHeadlineEligibleDonations(excludeStructuralOutliers(donations))
    const byYearMap = new Map<number, { amount: number; count: number }>()
    let totalCleanILS = 0

    for (const d of cleanRows) {
      totalCleanILS += d.amountILS
      if (d.year > 0) {
        const y = byYearMap.get(d.year) ?? { amount: 0, count: 0 }
        y.amount += d.amountILS
        y.count += 1
        byYearMap.set(d.year, y)
      }
    }

    const byYear = Array.from(byYearMap.entries())
      .map(([year, v]) => ({ year, amount: v.amount, count: v.count }))
      .sort((a, b) => a.year - b.year)

    const parentRollups = computeStandardizationAudit(cleanRows).parentRollups
    const orgProfiles = Array.from(computeOrgForensicIndex(cleanRows).values()).sort(
      (a, b) => b.headlineTotalILS - a.headlineTotalILS
    )

    const singleDonorCount = orgProfiles.filter(
      (org) => org.headlineTotalILS >= 100_000 && org.topDonorSharePct >= 80 && org.donationCount >= 2
    ).length
    const yoySpikeCount = orgProfiles.filter((org) => org.yoySpike !== null).length

    return {
      byYear,
      totalCleanILS,
      stateCount: parentRollups.length,
      topStates: parentRollups.slice(0, 5),
      topOrgs: orgProfiles.slice(0, 5),
      singleDonorCount,
      yoySpikeCount,
    }
  }, [donations])

  const formatCompactILS = (amount: number) =>
    new Intl.NumberFormat(localeStr, {
      style: "currency",
      currency: "ILS",
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
      notation: "compact",
    }).format(amount)

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <MoneySummary />
        <DashboardLoading />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6 p-4 sm:p-6" dir={he ? "rtl" : "ltr"}>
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

  const maxStateAmount = cleanView.topStates[0]?.totalAmountILS || 1
  const maxOrgAmount = cleanView.topOrgs[0]?.headlineTotalILS || 1

  const entryDoors = [
    {
      href: "/donors",
      icon: Users,
      iconClass: "text-sky-400 bg-sky-500/10",
      title: he ? "אילו מדינות שמות כאן הכי הרבה כסף?" : "Which states send the most funding?",
      stat: he
        ? `${cleanView.stateCount} מדינות וגופים · ${formatCompactILS(cleanView.totalCleanILS)}`
        : `${cleanView.stateCount} states & bodies · ${formatCompactILS(cleanView.totalCleanILS)}`,
    },
    {
      href: "/organizations?filter=single-donor",
      icon: Building2,
      iconClass: "text-amber-400 bg-amber-500/10",
      title: he
        ? "אילו עמותות תלויות בתורם זר אחד (80%+)?"
        : "Which NGOs rely on a single donor (80%+)?",
      stat: he
        ? `${cleanView.singleDonorCount} עמותות עונות לכלל`
        : `${cleanView.singleDonorCount} matching NGOs`,
    },
    {
      href: "/organizations?filter=yoy-spike",
      icon: TrendingUp,
      iconClass: "text-violet-400 bg-violet-500/10",
      title: he ? "איפה המימון קפץ פתאום בשנה אחת?" : "Where did funding jump in one year?",
      stat: he
        ? `${cleanView.yoySpikeCount} עמותות עם זינוק שנתי`
        : `${cleanView.yoySpikeCount} NGOs with a spike`,
    },
    {
      href: "/network",
      icon: Network,
      iconClass: "text-emerald-400 bg-emerald-500/10",
      title: he ? "איך התורמים והעמותות מתחברים יחד?" : "How do donors and NGOs connect?",
      stat: he ? "למפת הקשרים האינטראקטיבית" : "Open interactive connections map",
    },
  ]

  return (
    <div className="space-y-6 p-4 sm:p-6" dir={he ? "rtl" : "ltr"}>
      {/* 1. Immediate Citizen Hero Search */}
      <CitizenHeroSearch />

      {/* 2. Honest 3-part breakdown of total reported money */}
      <MoneySummary />

      {/* 3. Four Citizen Question Entry Doors */}
      <FadeInSection index={1} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {entryDoors.map((door) => {
            const Icon = door.icon
            return (
              <Link
                key={door.href}
                href={door.href}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-[border-color,background-color,box-shadow] duration-200 hover:border-blue-500/45 hover:bg-[rgb(24,24,24)] hover:shadow-lg hover:shadow-black/30"
              >
                <div className="space-y-2.5">
                  <div className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${door.iconClass}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <p className="text-sm font-semibold leading-snug text-white group-hover:text-blue-200 transition-colors">
                    {door.title}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-border/60 text-xs text-muted-foreground">
                  <span className="tabular-nums truncate">{door.stat}</span>
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-blue-400 rtl:rotate-0 ltr:rotate-180 transition-transform rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5" />
                </div>
              </Link>
            )
          })}
        </div>
      </FadeInSection>

      {/* 4. Side-by-side Ranked Top 5 Preview */}
      <FadeInSection index={2} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Card A: Top 5 States & Supranational Bodies */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                {he ? "5 המדינות והגופים המובילים" : "Top 5 States & Bodies"}
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {he
                  ? "ללא פיצויי שואה ושגיאת דיווח — כולל משרדי ממשלה ושגרירויות"
                  : "Excluding structural outliers — combining ministries & embassies"}
              </CardDescription>
            </div>
            <Link
              href="/donors"
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 shrink-0"
            >
              {he ? "לכל המממנים" : "All funders"}
              <ArrowLeft className="h-3 w-3 rtl:rotate-0 ltr:rotate-180" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border/60">
              {cleanView.topStates.map((st, idx) => {
                const barPct = Math.max(4, Math.round((st.totalAmountILS / maxStateAmount) * 100))
                return (
                  <Link
                    key={st.parentId}
                    href={`/organizations?parent=${encodeURIComponent(st.parentId)}`}
                    className="block py-3 px-2 -mx-2 rounded-lg hover:bg-accent/40 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                          #{idx + 1}
                        </span>
                        {st.country && (
                          <span className="text-base shrink-0" aria-hidden="true">
                            {getCountryFlag(st.country)}
                          </span>
                        )}
                        <span className="text-sm font-medium text-white truncate">
                          {he ? st.nameHe : st.nameEn}
                        </span>
                      </div>
                      <div className="text-end shrink-0 tabular-nums">
                        <span className="text-sm font-semibold text-white">
                          {formatCompactILS(st.totalAmountILS)}
                        </span>
                        <span className="ms-2 text-[11px] text-muted-foreground">
                          {st.recipientCount} {he ? "עמותות" : "NGOs"}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[rgb(30,30,30)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-400"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </Link>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Card B: Top 5 Civil-Society NGOs */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                {he ? "5 העמותות המובילות" : "Top 5 Civil-Society NGOs"}
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                {he
                  ? "ללא חריגים מבניים — עם התורם המרכזי של כל עמותה"
                  : "Excluding structural outliers — showing each NGO's top funder"}
              </CardDescription>
            </div>
            <Link
              href="/organizations"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 shrink-0"
            >
              {he ? "לכל העמותות" : "All NGOs"}
              <ArrowLeft className="h-3 w-3 rtl:rotate-0 ltr:rotate-180" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border/60">
              {cleanView.topOrgs.map((org, idx) => {
                const barPct = Math.max(4, Math.round((org.headlineTotalILS / maxOrgAmount) * 100))
                return (
                  <Link
                    key={org.orgNumber}
                    href={`/organizations/${encodeURIComponent(org.orgNumber)}`}
                    className="block py-3 px-2 -mx-2 rounded-lg hover:bg-accent/40 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{org.orgName}</p>
                          {org.topDonorNameHe && (
                            <p className="text-[11px] text-muted-foreground truncate">
                              {he
                                ? `${org.topDonorSharePct.toFixed(0)}% מגיע מ${org.topDonorNameHe}`
                                : `${org.topDonorSharePct.toFixed(0)}% from ${org.topDonorNameEn}`}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-end shrink-0 tabular-nums">
                        <span className="text-sm font-semibold text-white">
                          {formatCompactILS(org.headlineTotalILS)}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[rgb(30,30,30)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </Link>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </FadeInSection>

      {/* 5. Clean yearly trend chart */}
      {cleanView.byYear.length > 0 && <DonationTrends data={cleanView.byYear} />}

      {/* 6. Compact collapsible verified findings */}
      <FindingsPanel />

      {/* 7. Compact, optional review-row inspection toggle */}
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
