"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { Skeleton } from "@/components/ui/skeleton"
import { Card } from "@/components/ui/card"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import {
  computeDatasetConcentration,
  computeOrgForensicIndex,
} from "@/lib/data/forensic-metrics"
import {
  Building2,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  AlertTriangle,
  TrendingUp,
  Scale,
  Info,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type SortField =
  | "orgName"
  | "headlineTotalILS"
  | "topDonorSharePct"
  | "donorHHI"
  | "donorCount"
  | "donationCount"
type SortDirection = "asc" | "desc"
type ForensicFilter = "all" | "high-dependency" | "yoy-spike" | "review-rows"

function OrganizationsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>("headlineTotalILS")
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc")
  const [forensicFilter, setForensicFilter] = useState<ForensicFilter>("all")
  const pageSize = 20

  const orgProfiles = useMemo(() => {
    return Array.from(computeOrgForensicIndex(donations).values())
  }, [donations])

  const conc = useMemo(() => computeDatasetConcentration(donations), [donations])

  const filtered = useMemo(() => {
    let result = orgProfiles

    if (search) {
      const query = search.toLowerCase()
      result = result.filter(
        (org) =>
          org.orgName.toLowerCase().includes(query) ||
          org.orgNumber.includes(query) ||
          (org.topDonorNameHe?.toLowerCase().includes(query) ?? false) ||
          (org.topDonorNameEn?.toLowerCase().includes(query) ?? false)
      )
    }

    if (forensicFilter === "high-dependency") {
      result = result.filter(
        (org) => org.headlineTotalILS >= 100_000 && org.topDonorSharePct >= 80 && org.donationCount >= 2
      )
    } else if (forensicFilter === "yoy-spike") {
      result = result.filter((org) => org.yoySpike !== null)
    } else if (forensicFilter === "review-rows") {
      result = result.filter((org) => org.reviewRowCount > 0)
    }

    result = [...result].sort((a, b) => {
      const direction = sortDirection === "asc" ? 1 : -1
      if (sortField === "orgName") {
        return a.orgName.localeCompare(b.orgName, he ? "he" : "en") * direction
      }
      return ((a[sortField] as number) - (b[sortField] as number)) * direction
    })

    return result
  }, [orgProfiles, search, forensicFilter, sortField, sortDirection, he])

  const totalPages = Math.ceil(filtered.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const paginated = filtered.slice(startIndex, startIndex + pageSize)

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("desc")
    }
    setPage(1)
  }

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full max-w-md" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 p-6">
        <div className="rounded-full bg-destructive/10 p-4">
          <AlertCircle className="h-8 w-8 text-destructive" />
        </div>
        <p className="text-muted-foreground">{error}</p>
      </div>
    )
  }

  const SortButton = ({ field, children }: { field: SortField; children: React.ReactNode }) => {
    const isActive = sortField === field
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        className={cn(
          "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded hover:bg-accent",
          isActive && "text-primary"
        )}
      >
        {children}
        {isActive ? (
          sortDirection === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50" />
        )}
      </button>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header */}
      <FadeInSection index={0}>
        <h1 className="text-2xl font-bold tracking-tight">
          {he ? "ארגונים ומדדי תלות וריכוזיות" : "Organizations & Concentration Metrics"}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {he
            ? "כל העמותות שקיבלו תרומות מגופים זרים — כולל תלות בתורם יחיד, מדד HHI, זינוקים שנתיים (YoY) וסימון שורות לבדיקה."
            : "All NGOs receiving foreign funding — with single-donor dependency, HHI concentration, factual YoY spikes, and manual-review flags."}
        </p>
      </FadeInSection>

      {/* Forensic Concentration Strip */}
      <FadeInSection index={1} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "מקדם ג׳יני (חברה אזרחית)" : "Gini Coefficient (Civil Society)"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-white">
            {conc.recipientGini.toFixed(2)}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {he
              ? `10 הארגונים המובילים: ${conc.recipientTop10Pct.toFixed(1)}% מהכספים`
              : `Top 10 NGOs: ${conc.recipientTop10Pct.toFixed(1)}% of funds`}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "תלות גבוהה בתורם יחיד (≥80%)" : "High Single-Donor Dependency (≥80%)"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-300">
            {conc.highSingleDonorDependencyOrgCount.toLocaleString(localeStr)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {he ? "עמותות מעל ₪100K ו-2+ תרומות" : "NGOs ≥₪100K with 2+ filings"}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "זינוק שנתי עובדתי (≥3x מהחציון)" : "Factual YoY Spike (≥3x Median)"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-violet-300">
            {conc.yoySpikeOrgCount.toLocaleString(localeStr)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {he ? "שנת שיא ≥₪500K מתוך 3+ שנות פעילות" : "Peak year ≥₪500K across 3+ active years"}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "ארגונים עם שורות בבדיקה ידנית" : "NGOs with Review Rows"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-orange-300">
            {orgProfiles.filter((o) => o.reviewRowCount > 0).length}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {he ? "שורות חריגות מוחרגות מ-KPI אך שמורות" : "Outlier rows excluded from KPIs, preserved"}
          </p>
        </Card>
      </FadeInSection>

      {/* Search, Forensic Filters & Sort */}
      <FadeInSection index={2} className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={
                he ? "חיפוש ארגון, מספר עמותה או תורם מוביל..." : "Search NGO, registration #, or top donor..."
              }
              className={cn(
                "w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3",
                "text-sm placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring"
              )}
              dir={isRTL ? "rtl" : "ltr"}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">
              {he ? "מיין לפי:" : "Sort by:"}
            </span>
            <SortButton field="headlineTotalILS">{he ? "סכום KPI" : "KPI Amount"}</SortButton>
            <SortButton field="topDonorSharePct">{he ? "% תורם מוביל" : "Top Donor %"}</SortButton>
            <SortButton field="donorHHI">{he ? "HHI" : "HHI"}</SortButton>
            <SortButton field="donorCount">{he ? "תורמים" : "Donors"}</SortButton>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", he: "כל הארגונים", en: "All NGOs" },
              { id: "high-dependency", he: "תלות גבוהה בתורם יחיד (≥80%)", en: "High single-donor dependency (≥80%)" },
              { id: "yoy-spike", he: "זינוק שנתי (≥3x מהחציון)", en: "YoY spike (≥3x median)" },
              { id: "review-rows", he: "כולל שורות לבדיקה ידנית", en: "Has manual-review rows" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setForensicFilter(f.id)
                setPage(1)
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                forensicFilter === f.id
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-border bg-[rgb(16,16,16)] text-muted-foreground hover:text-white"
              )}
            >
              {he ? f.he : f.en}
            </button>
          ))}
        </div>
      </FadeInSection>

      {/* Neutral interpretation caveat */}
      <div className="flex items-start gap-2 rounded-lg border border-border bg-[rgb(14,14,14)] px-3.5 py-2 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
        <p>
          {he
            ? "תלות בתורם יחיד או זינוק שנתי מדווח הם נתונים סטטיסטיים עובדתיים בלבד ועשויים לנבוע ממענק רב-שנתי, פעילות ייחודית או פרויקט חירום — אינם מהווים אינדיקציה לאי-סדרים."
            : "Single-donor dependency and reported YoY spikes are purely statistical facts — they may reflect multi-year grants, specialized missions, or emergency projects, and do not imply wrongdoing."}
        </p>
      </div>

      {/* Results count */}
      <p className="text-sm text-muted-foreground tabular-nums">
        {he
          ? `${formatNumber(filtered.length, "he-IL")} ארגונים`
          : `${formatNumber(filtered.length, "en-US")} organizations`}
      </p>

      {/* Organizations grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {paginated.map((org, idx) => (
          <MotionCardWrapper key={org.orgNumber} index={idx} liftPx={3}>
            <Link href={`/organizations/${org.orgNumber}`} className="block h-full">
              <Card
                elevate={false}
                className="group p-4 h-full flex flex-col justify-between cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 hover:border-emerald-500/45 hover:bg-[rgb(24,24,24)] hover:shadow-xl hover:shadow-black/50"
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 shrink-0 transition-colors duration-200 group-hover:bg-emerald-500/20">
                      <Building2 className="h-5 w-5 text-emerald-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium truncate transition-colors duration-200 group-hover:text-emerald-300">
                        {org.orgName}
                      </h3>
                      <p className="text-xs text-muted-foreground font-mono tabular-nums">
                        #{org.orgNumber}
                      </p>
                    </div>
                  </div>

                  {/* Factual forensic indicators */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {org.donorHHI > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-[rgb(24,24,24)] px-2 py-0.5 text-[10px] text-neutral-300 tabular-nums">
                        <Scale className="h-2.5 w-2.5 text-sky-400" />
                        HHI {org.donorHHI.toLocaleString(localeStr)}
                      </span>
                    )}
                    {org.yoySpike && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-300 tabular-nums"
                        title={
                          he
                            ? `${org.yoySpike.year}: ×${org.yoySpike.ratioToMedian} מהחציון השנתי. ${org.yoySpike.alternativeExplanationHe}`
                            : `${org.yoySpike.year}: ${org.yoySpike.ratioToMedian}x annual median. ${org.yoySpike.alternativeExplanationEn}`
                        }
                      >
                        <TrendingUp className="h-2.5 w-2.5" />
                        {he
                          ? `שיא ${org.yoySpike.year} (×${org.yoySpike.ratioToMedian})`
                          : `Peak ${org.yoySpike.year} (${org.yoySpike.ratioToMedian}x)`}
                      </span>
                    )}
                    {org.reviewRowCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/35 bg-orange-500/10 px-2 py-0.5 text-[10px] text-orange-300 tabular-nums">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        {he
                          ? `${org.reviewRowCount} שורות בבדיקה`
                          : `${org.reviewRowCount} review row(s)`}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center tabular-nums">
                    <div>
                      <div className="text-sm font-semibold">
                        {formatCurrency(org.headlineTotalILS, "ILS", localeStr)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {he ? "סה״כ KPI" : "KPI Total"}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{org.donationCount}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {he ? "דיווחים" : "Filings"}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{org.donorCount}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {he ? "תורמים" : "Donors"}
                      </div>
                    </div>
                  </div>

                  {/* Single-donor dependency bar */}
                  {org.topDonorNameHe && org.headlineTotalILS > 0 && (
                    <div className="mt-3 border-t border-border/70 pt-2 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-muted-foreground">
                          {he ? "תורם מוביל: " : "Top donor: "}
                          <span className="text-neutral-200">
                            {he ? org.topDonorNameHe : org.topDonorNameEn}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "tabular-nums font-semibold shrink-0",
                            org.topDonorSharePct >= 80 ? "text-amber-300" : "text-neutral-200"
                          )}
                        >
                          {org.topDonorSharePct.toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[rgb(32,32,32)]">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            org.topDonorSharePct >= 80 ? "bg-amber-400" : "bg-emerald-400"
                          )}
                          style={{ width: `${Math.min(100, org.topDonorSharePct)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            </Link>
          </MotionCardWrapper>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {he
              ? `מציג ${startIndex + 1}-${Math.min(startIndex + pageSize, filtered.length)} מתוך ${formatNumber(filtered.length, "he-IL")}`
              : `Showing ${startIndex + 1}-${Math.min(startIndex + pageSize, filtered.length)} of ${formatNumber(filtered.length, "en-US")}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className={cn(
                "rounded-lg border border-border p-2",
                "hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              {isRTL ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <span className="min-w-[100px] text-center text-sm">
              {he ? `עמוד ${page} מתוך ${totalPages}` : `Page ${page} of ${totalPages}`}
            </span>
            <button
              type="button"
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className={cn(
                "rounded-lg border border-border p-2",
                "hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              {isRTL ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}

      <CardDisclaimer />
    </div>
  )
}

export default function OrganizationsPage() {
  return (
    <DataProvider>
      <OrganizationsContent />
    </DataProvider>
  )
}
