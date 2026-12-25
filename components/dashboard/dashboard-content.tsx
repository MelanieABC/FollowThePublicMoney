"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { StatsCard } from "./stats-card"
import { DashboardLoading } from "./dashboard-loading"
import { DonationTrends } from "@/components/charts/donation-trends"
import { TopDonorsChart } from "@/components/charts/top-donors-chart"
import { CountryDistribution } from "@/components/charts/country-distribution"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FindingsPanel } from "@/components/dashboard/findings-panel"
import { MoneySummary } from "@/components/dashboard/money-summary"
import { StandardizationAuditPanel } from "@/components/dashboard/standardization-audit-panel"
import { DonationsTable } from "@/components/data/donations-table"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"
import { exportToCSV } from "@/lib/csv-export"
import {
  DollarSign,
  Users,
  Building2,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  Network,
  UserSearch,
  BarChart3,
  Scale,
  Zap,
  Wallet,
  Crown,
  Search,
  FileText,
  ArrowRight,
  ArrowLeft,
  Download,
  Layers,
  ChevronDown,
  ChevronUp,
} from "lucide-react"

import type { MethodologyPayload } from "./methodology-popover"
import { MethodologyPopover } from "./methodology-popover"
import type { DashboardStats, Donation } from "@/lib/data/types"

interface Finding {
  title: string
  description: string
  value: string
  source: string
  sourceTier: "official-direct" | "official-additional" | "cross-reference" | "estimated" | "exploratory"
  color: string
  href: string
  methodology?: MethodologyPayload
}

interface SourceHealth {
  ok: number
  total: number
  failed: string[]
}

function useFindings(locale: string): { findings: Finding[]; health: SourceHealth | null } {
  const [rawRes, setRawRes] = useState<Record<string, unknown> | null>(null)
  const [fetchFailed, setFetchFailed] = useState(false)

  useEffect(() => {
    let cancelled = false

    fetch("/api/dashboard-summary")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((res) => {
        if (cancelled) return
        setRawRes(res)
      })
      .catch((err) => {
        if (cancelled) return
        console.error("[dashboard-summary] fetch failed:", err)
        setFetchFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return useMemo(() => {
    if (fetchFailed) {
      return { findings: [], health: { ok: 0, total: 3, failed: ["all"] } }
    }
    if (!rawRes) {
      return { findings: [], health: null }
    }

    const isHe = locale === "he"
    const fmt = (n: number) =>
      new Intl.NumberFormat(isHe ? "he-IL" : "en-US", {
        style: "currency",
        currency: "ILS",
        notation: "compact",
        maximumFractionDigits: 0,
      }).format(n)

     
    const sources = (rawRes.sources ?? {}) as Record<string, any>
    const results: Finding[] = []

    // People network findings — API wraps buildPeopleNetwork() directly in .data
    const peopleData = sources.peopleNetwork?.data?.summary ?? sources.peopleNetwork?.data
    if (peopleData?.topClusters?.length > 0) {
      const top = peopleData.topClusters[0]
      results.push({
        title: top.person,
        description: isHe
          ? `מנכ״ל ${top.orgNames.length} עמותות, ${fmt(top.totalForeignAmount)} כסף זר`
          : `CEO of ${top.orgNames.length} NGOs, ${fmt(top.totalForeignAmount)} foreign money`,
        value: fmt(top.totalForeignAmount),
        source: "Open Budget / data.gov.il",
        sourceTier: "cross-reference",
        color: "pink",
        href: "/people",
      })
    }
    if (peopleData?.totalPeopleWithMultipleOrgs) {
      results.push({
        title: isHe
          ? `${peopleData.totalPeopleWithMultipleOrgs} מנכ״לים רב-ארגוניים`
          : `${peopleData.totalPeopleWithMultipleOrgs} Multi-Org CEOs`,
        description: isHe
          ? `שולטים ב-${peopleData.totalOrgsInvolved} עמותות, מחזור כולל ${fmt(peopleData.totalTurnoverControlled)}`
          : `Control ${peopleData.totalOrgsInvolved} NGOs, total turnover ${fmt(peopleData.totalTurnoverControlled)}`,
        value: fmt(peopleData.totalTurnoverControlled),
        source: "Open Budget (Guidestar)",
        sourceTier: "cross-reference",
        color: "purple",
        href: "/people",
      })
    }

    // Forensic findings
    const f = sources.forensic?.data?.summary ?? sources.forensic?.data
    if (f?.taxCost) {
      const verified = f.taxCost.verifiedTaxCostLowerBound ?? f.taxCost.foreignDonationsTaxCost ?? 0
      const m = f.taxCost.methodology
      results.push({
        title: isHe
          ? `${f.taxCost.totalOrgsWithArticle46.toLocaleString()} עמותות סעיף 46`
          : `${f.taxCost.totalOrgsWithArticle46.toLocaleString()} Article 46 NGOs`,
        description: isHe
          ? `רף תחתון מאומת לעלות מס מתרומות זרות: ${fmt(verified)} (תרומות מקומיות אינן גלויות בדאטה ציבורית)`
          : `Verified lower-bound tax cost from foreign donations: ${fmt(verified)} (domestic donations not in public data)`,
        value: fmt(verified),
        source: "data.gov.il foreign donations + Open Budget guidestar + §46 35% credit",
        sourceTier: "estimated",
        color: "red",
        href: "/forensic",
        methodology: m
          ? {
              formula: m.formula,
              formulaHe: m.formulaHe,
              sources: m.sources,
              assumptions: m.assumptions,
              assumptionsHe: m.assumptionsHe,
              limitations: m.limitations,
              limitationsHe: m.limitationsHe,
              confidence: m.confidence,
              computedAt: m.computedAt,
            }
          : undefined,
      })
    }
    if (f?.electionAnalysis && f.electionAnalysis.spikeRatio > 1) {
      results.push({
        title: isHe
          ? `תרומות זרות ברבעוני בחירות ×${f.electionAnalysis.spikeRatio.toFixed(1)}`
          : `Election quarter donations ×${f.electionAnalysis.spikeRatio.toFixed(1)}`,
        description: isHe
          ? `ממוצע ברבעון בחירות: ${fmt(f.electionAnalysis.electionQuarterAvg)} לעומת ${fmt(f.electionAnalysis.nonElectionQuarterAvg)}`
          : `Election avg: ${fmt(f.electionAnalysis.electionQuarterAvg)} vs ${fmt(f.electionAnalysis.nonElectionQuarterAvg)}`,
        value: `×${f.electionAnalysis.spikeRatio.toFixed(1)}`,
        source: "data.gov.il + Knesset election dates",
        sourceTier: "exploratory",
        color: "orange",
        href: "/forensic",
      })
    }

    // Public cost findings
    const p = sources.publicCost?.data?.summary ?? sources.publicCost?.data
    if (p?.holocaust) {
      results.push({
        title: isHe
          ? `${p.holocaust.survivorCount.toLocaleString()} ניצולי שואה`
          : `${p.holocaust.survivorCount.toLocaleString()} Holocaust Survivors`,
        description: isHe
          ? `מחזור עמותות שואה: ${fmt(p.holocaust.totalNgoTurnover)} — ${p.holocaust.povertyRate}`
          : `Holocaust NGO turnover: ${fmt(p.holocaust.totalNgoTurnover)} — poverty rate: 1/3 of survivors`,
        value: fmt(p.holocaust.totalNgoTurnover),
        source: p.holocaust.survivorCountSource,
        sourceTier: "cross-reference",
        color: "yellow",
        href: "/public-cost",
      })
    }

    const failed = Object.entries(sources)
      .filter(([, v]) => (v as { status: string }).status !== "ok")
      .map(([k]) => k)

     
    const meta = (rawRes.meta ?? {}) as Record<string, any>
    return {
      findings: results.slice(0, 6),
      health: {
        ok: meta.sourcesOk ?? 0,
        total: meta.sourcesTotal ?? 0,
        failed,
      },
    }
  }, [rawRes, fetchFailed, locale])
}

export function DashboardContent() {
  const { donations, stats, isLoading, error } = useData()
  const { t, locale } = useLocale()
  const { findings, health } = useFindings(locale)

  // The findings are precomputed and do not depend on the live fetch, so they
  // render immediately rather than sitting behind the dataset's loading state.
  // They are the first thing a visitor should see.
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
                {locale === "he"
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

  if (!stats) {
    return null
  }

  return (
    <div className="space-y-6 p-6">
      {/* Page title */}
      <FadeInSection index={0} className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-white">{t.dashboard.title}</h1>
        <p className="text-[rgb(163,163,163)]">
          {locale === "he"
            ? "סקירה כללית של תרומות מחו״ל לארגונים בישראל"
            : "Overview of foreign donations to organizations in Israel"}
        </p>
      </FadeInSection>

      {stats.dataQuality.headlineExcludedRows > 0 && (
        <FadeInSection index={1}>
          <DataIntegrityNotice stats={stats} donations={donations} locale={locale} />
        </FadeInSection>
      )}

      {/* The money summary carries this view's single hero figure, then the
          findings explain it. Both are precomputed, so they render before the
          live dataset finishes loading. */}
      <MoneySummary />
      <FindingsPanel />
      <StandardizationAuditPanel donations={donations} />

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          index={0}
          title={t.dashboard.totalDonations}
          value={stats.totalDonations}
          icon={TrendingUp}
          type="number"
          locale={locale === "he" ? "he-IL" : "en-US"}
        />
        <StatsCard
          index={1}
          title={
            stats.headlineExcludedCount > 0
              ? locale === "he"
                ? "סכום KPI לאחר סינון חריגים"
                : "KPI Amount After Review Filters"
              : t.dashboard.totalAmount
          }
          value={stats.totalAmount}
          icon={DollarSign}
          type="currency"
          locale={locale === "he" ? "he-IL" : "en-US"}
        />
        <StatsCard
          index={2}
          title={t.dashboard.uniqueDonors}
          value={stats.uniqueDonors}
          icon={Users}
          type="number"
          locale={locale === "he" ? "he-IL" : "en-US"}
        />
        <StatsCard
          index={3}
          title={t.dashboard.organizations}
          value={stats.uniqueOrganizations}
          icon={Building2}
          type="number"
          locale={locale === "he" ? "he-IL" : "en-US"}
        />
      </div>

      {/* Charts row 1 */}
      <FadeInSection index={2} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DonationTrends data={stats.byYear} />
        <TopDonorsChart data={stats.topDonors} limit={10} />
      </FadeInSection>

      {/* Charts row 2 */}
      <FadeInSection index={3} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CountryDistribution data={stats.byCountry} limit={8} />
        <TopOrganizationsCard data={stats.topOrganizations} />
      </FadeInSection>

      {/* Key Findings */}
      {findings.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">
              {locale === "he" ? "ממצאים מרכזיים" : "Key Findings"}
            </h2>
            {health && <SourceHealthBadge health={health} locale={locale} />}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {findings.map((finding, i) => (
              <FindingCard key={i} finding={finding} locale={locale} index={i} />
            ))}
          </div>
        </div>
      )}

      {/* Explore pages */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">
          {locale === "he" ? "חקור את הנתונים" : "Explore the Data"}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {exploreLinks.map((link, idx) => (
            <MotionCardWrapper key={link.href} index={idx} liftPx={3}>
              <Link
                href={link.href}
                className="group flex h-full items-center gap-3 rounded-xl border border-[rgb(38,38,38)] bg-[rgb(15,15,15)] p-4 transition-[border-color,background-color,box-shadow] duration-200 hover:border-[rgb(59,130,246)]/50 hover:bg-[rgb(22,22,22)] hover:shadow-xl hover:shadow-black/45"
              >
                <link.icon className="h-5 w-5 shrink-0 text-[rgb(115,115,115)] transition-colors duration-200 group-hover:text-[rgb(59,130,246)]" />
                <span className="flex-1 text-sm font-medium text-[rgb(200,200,200)] transition-colors duration-200 group-hover:text-white">
                  {locale === "he" ? link.labelHe : link.labelEn}
                </span>
                {locale === "he" ? (
                  <ArrowLeft className="h-3.5 w-3.5 text-[rgb(64,64,64)] transition-[color,transform] duration-200 group-hover:-translate-x-0.5 group-hover:text-[rgb(59,130,246)]" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5 text-[rgb(64,64,64)] transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-[rgb(59,130,246)]" />
                )}
              </Link>
            </MotionCardWrapper>
          ))}
        </div>
      </div>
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
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3 min-w-0 flex-1">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div className="space-y-1">
            <p className="font-medium text-amber-50">
              {isHe
                ? "מדדי הכותרת מציגים נתונים רשמיים לאחר סינון חריגים שממתינים לבדיקה ידנית."
                : "Headline metrics show official records after excluding rows that require manual review."}
            </p>
            <p className="text-xs leading-relaxed text-amber-100/80">
              {isHe
                ? `${stats.headlineExcludedCount.toLocaleString(localeStr)} רשומות הוצאו מ-KPI בלבד, בסך ${formatILS(stats.headlineExcludedAmount)}. סכום רשומות התרומה שנשמרו מהמקור הרשמי הוא ${formatILS(stats.rawOfficialAmount)}; הרשומות עדיין מוצגות בטבלאות עם סימון בדיקה.`
                : `${stats.headlineExcludedCount.toLocaleString(localeStr)} official row(s), totaling ${formatILS(stats.headlineExcludedAmount)}, are excluded only from KPIs. Retained official donation rows total ${formatILS(stats.rawOfficialAmount)}; review rows remain visible in tables with status labels.`}
            </p>
            <p className="text-[11px] text-amber-100/70">
              data.gov.il resource {stats.dataQuality.source.resourceId} · {stats.manualReviewCount.toLocaleString(localeStr)}{" "}
              {isHe ? "רשומות דורשות בדיקה" : "rows require review"}
            </p>
          </div>
        </div>
        {reviewRows.length > 0 && (
          <button
            type="button"
            onClick={() => setShowReviewRows((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-500/25 transition-colors shrink-0"
            aria-expanded={showReviewRows}
          >
            {showReviewRows
              ? isHe
                ? "הסתר רשומות לבדיקה"
                : "Hide review rows"
              : isHe
                ? `צפה ב-${reviewRows.length.toLocaleString(localeStr)} רשומות לבדיקה`
                : `Inspect ${reviewRows.length.toLocaleString(localeStr)} review rows`}
            {showReviewRows ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {showReviewRows && reviewRows.length > 0 && (
        <div className="mt-4 rounded-lg border border-border bg-[rgb(14,14,14)] p-3 text-foreground">
          <DonationsTable donations={reviewRows} pageSize={10} />
        </div>
      )}
    </div>
  )
}

const colorMap: Record<string, { border: string; bg: string; text: string }> = {
  pink:   { border: "border-pink-500/30",   bg: "bg-pink-500/10",   text: "text-pink-400" },
  purple: { border: "border-purple-500/30", bg: "bg-purple-500/10", text: "text-purple-400" },
  red:    { border: "border-red-500/30",    bg: "bg-red-500/10",    text: "text-red-400" },
  orange: { border: "border-orange-500/30", bg: "bg-orange-500/10", text: "text-orange-400" },
  yellow: { border: "border-yellow-500/30", bg: "bg-yellow-500/10", text: "text-yellow-400" },
  blue:   { border: "border-blue-500/30",   bg: "bg-blue-500/10",   text: "text-blue-400" },
}

function SourceHealthBadge({ health, locale }: { health: SourceHealth; locale: string }) {
  const isHe = locale === "he"
  const allOk = health.failed.length === 0
  const allFailed = health.ok === 0

  const color = allOk
    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
    : allFailed
    ? "border-red-500/30 bg-red-500/10 text-red-400"
    : "border-amber-500/30 bg-amber-500/10 text-amber-400"

  const dot = allOk ? "bg-emerald-400" : allFailed ? "bg-red-400" : "bg-amber-400"

  const label = allOk
    ? isHe
      ? `${health.ok}/${health.total} מקורות פעילים`
      : `${health.ok}/${health.total} sources live`
    : allFailed
    ? isHe
      ? "מקורות לא זמינים"
      : "Sources unavailable"
    : isHe
    ? `${health.ok}/${health.total} מקורות זמינים`
    : `${health.ok}/${health.total} sources available`

  const tooltip = health.failed.length > 0
    ? `${isHe ? "נפלו:" : "Failed:"} ${health.failed.join(", ")}`
    : undefined

  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${color}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  )
}

function FindingCard({ finding, locale, index = 0 }: { finding: Finding; locale: string; index?: number }) {
  const c = colorMap[finding.color] ?? colorMap.blue
  return (
    <MotionCardWrapper index={index} liftPx={3}>
      <div
        className={`relative group h-full rounded-xl border ${c.border} ${c.bg} p-4 transition-[filter,box-shadow,border-color] duration-200 hover:brightness-115 hover:shadow-xl hover:shadow-black/45`}
      >
        <Link href={finding.href} className="block">
          <h3 className={`text-sm font-bold ${c.text} pe-6`}>{finding.title}</h3>
          <p className="mt-1 text-xs text-[rgb(180,180,180)] leading-relaxed">
            {finding.description}
          </p>
          <p className="mt-2 text-[10px] text-[rgb(100,100,100)]">
            {locale === "he" ? "מקור:" : "Source:"} {finding.source}
          </p>
          <div className="mt-2">
            <SourceTierBadge tier={finding.sourceTier} locale={locale} />
          </div>
        </Link>
        {finding.methodology && (
          <div className="absolute top-2 end-2">
            <MethodologyPopover methodology={finding.methodology} size="xs" />
          </div>
        )}
      </div>
    </MotionCardWrapper>
  )
}

function SourceTierBadge({
  tier,
  locale,
}: {
  tier: Finding["sourceTier"]
  locale: string
}) {
  const isHe = locale === "he"
  const config = {
    "official-direct": {
      className: "text-emerald-400 font-medium",
      label: isHe ? "מקור רשמי ישיר" : "Direct official source",
    },
    "official-additional": {
      className: "text-sky-400 font-medium",
      label: isHe ? "מקור רשמי נוסף" : "Additional official source",
    },
    "cross-reference": {
      className: "text-blue-400 font-medium",
      label: isHe ? "הצלבה בין מקורות" : "Cross-source indication",
    },
    estimated: {
      className: "text-amber-400 font-medium",
      label: isHe ? "אומדן עם הנחות" : "Estimate with assumptions",
    },
    exploratory: {
      className: "text-orange-400 font-medium",
      label: isHe ? "אינדיקציה מחקרית" : "Exploratory signal",
    },
  }[tier]

  return (
    <span className={`text-[11px] ${config.className}`}>
      {config.label}
    </span>
  )
}

const exploreLinks = [
  { href: "/super-search",       icon: Zap,       labelHe: "חיפוש בכל המקורות",     labelEn: "Super Search" },
  { href: "/donors",             icon: Users,     labelHe: "תורמים",                labelEn: "Donors" },
  { href: "/organizations",      icon: Building2, labelHe: "ארגונים",               labelEn: "Organizations" },
  { href: "/network",            icon: Network,   labelHe: "רשת קשרים",             labelEn: "Network Graph" },
  { href: "/entity-unification", icon: Scale,     labelHe: "איחוד והבחנת תורמים",   labelEn: "Entity Unification" },
  { href: "/methodology",        icon: FileText,  labelHe: "מתודולוגיה ומקורות",    labelEn: "Methodology" },
  { href: "/docs",               icon: FileText,  labelHe: "תיעוד כללי התאמה",      labelEn: "Documentation" },
]

function TopOrganizationsCard({
  data,
}: {
  data: { name: string; amount: number; count: number }[]
}) {
  const { t, locale } = useLocale()

  const formatAmount = (amount: number) => {
    return new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-US", {
      style: "currency",
      currency: "ILS",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      notation: "compact",
    }).format(amount)
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{t.dashboard.topOrganizations}</CardTitle>
        <button
          onClick={() => {
            exportToCSV({
              filename: "top-organizations",
              headers: ["Rank", "Organization", "Amount (ILS)", "Donation Count", "מקור / Source"],
              rows: data.slice(0, 10).map((org, i) => [
                i + 1, org.name, org.amount, org.count,
                "data.gov.il resource 35cb40b5",
              ]),
            })
          }}
          className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Download className="h-3 w-3" />
          {locale === "he" ? "ייצוא" : "Export"}
        </button>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {data.slice(0, 10).map((org, index) => (
            <div
              key={org.name}
              className="flex items-center justify-between gap-4 rounded-xl p-3 transition-colors hover:bg-[rgb(30,30,30)]"
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/20 to-blue-600/20 text-sm font-bold text-[rgb(59,130,246)]">
                  {index + 1}
                </div>
                <span className="truncate text-sm font-medium text-[rgb(229,229,229)]">{org.name}</span>
              </div>
              <div className="shrink-0 text-end">
                <div className="text-sm font-semibold text-white">{formatAmount(org.amount)}</div>
                <div className="text-xs text-[rgb(115,115,115)]">
                  {org.count} {locale === "he" ? "תרומות" : "donations"}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
