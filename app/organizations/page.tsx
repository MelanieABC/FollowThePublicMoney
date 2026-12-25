"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { Skeleton } from "@/components/ui/skeleton"
import { Card } from "@/components/ui/card"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import { computeOrgForensicIndex } from "@/lib/data/forensic-metrics"
import {
  Building2,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  AlertTriangle,
  TrendingUp,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type SimpleFilter = "all" | "single-donor" | "yoy-spike" | "review-rows"

function OrganizationsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState<SimpleFilter>("all")
  const [includeOutliers, setIncludeOutliers] = useState(false)
  const pageSize = 21

  const activeDonations = useMemo(
    () => (includeOutliers ? donations : excludeStructuralOutliers(donations)),
    [donations, includeOutliers]
  )

  const orgProfiles = useMemo(() => {
    return Array.from(computeOrgForensicIndex(activeDonations).values()).sort(
      (a, b) => b.headlineTotalILS - a.headlineTotalILS
    )
  }, [activeDonations])

  const filtered = useMemo(() => {
    let result = orgProfiles

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(
        (org) =>
          org.orgName.toLowerCase().includes(q) ||
          org.orgNumber.includes(q) ||
          (org.topDonorNameHe?.toLowerCase().includes(q) ?? false) ||
          (org.topDonorNameEn?.toLowerCase().includes(q) ?? false)
      )
    }

    if (filter === "single-donor") {
      result = result.filter(
        (org) => org.headlineTotalILS >= 100_000 && org.topDonorSharePct >= 80 && org.donationCount >= 2
      )
    } else if (filter === "yoy-spike") {
      result = result.filter((org) => org.yoySpike !== null)
    } else if (filter === "review-rows") {
      result = result.filter((org) => org.reviewRowCount > 0)
    }

    return result
  }, [orgProfiles, search, filter])

  const totalPages = Math.ceil(filtered.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const paginated = filtered.slice(startIndex, startIndex + pageSize)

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
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">{error}</p>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header */}
      <FadeInSection index={0}>
        <h1 className="text-2xl font-bold tracking-tight">
          {he ? "מי מקבל" : "Who Receives"}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {he
            ? "עמותות בישראל שקיבלו מימון מגופים זרים — לחיצה על כל עמותה פותחת תיק אחד מלא עם תורמים, תמיכות ממשלתיות ומקורות."
            : "Israeli NGOs funded by foreign entities — click any NGO for its single unified profile with donors, government supports, and sources."}
        </p>
      </FadeInSection>

      {/* Search & plain-language filters */}
      <FadeInSection index={1} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] max-w-md flex-1">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={
                he ? "חיפוש עמותה, מספר עמותה או תורם..." : "Search NGO, registration #, or donor..."
              }
              className="w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              dir={isRTL ? "rtl" : "ltr"}
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeOutliers}
              onChange={(e) => {
                setIncludeOutliers(e.target.checked)
                setPage(1)
              }}
              className="rounded border-border"
            />
            {he ? "כלול פיצויי שואה ושגיאת דיווח" : "Include Holocaust restitution & error row"}
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", he: "כל העמותות", en: "All NGOs" },
              { id: "single-donor", he: "תלויות בתורם אחד (80%+)", en: "Rely on one donor (80%+)" },
              { id: "yoy-spike", he: "קפיצה חריגה בשנה אחת", en: "Unusual single-year jump" },
              { id: "review-rows", he: "כולל דיווחים בבדיקה", en: "Has filings under review" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id)
                setPage(1)
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                filter === f.id
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-border bg-[rgb(16,16,16)] text-muted-foreground hover:text-white"
              )}
            >
              {he ? f.he : f.en}
            </button>
          ))}
        </div>
      </FadeInSection>

      {/* Results count */}
      <p className="text-sm text-muted-foreground tabular-nums">
        {he
          ? `${formatNumber(filtered.length, "he-IL")} עמותות`
          : `${formatNumber(filtered.length, "en-US")} NGOs`}
      </p>

      {/* Organizations grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {paginated.map((org, idx) => (
          <MotionCardWrapper key={org.orgNumber} index={idx} liftPx={3}>
            <Link href={`/organizations/${org.orgNumber}`} className="block h-full">
              <Card
                elevate={false}
                className="group p-4 h-full flex flex-col justify-between cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 hover:border-emerald-500/45 hover:bg-[rgb(24,24,24)]"
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 shrink-0">
                      <Building2 className="h-5 w-5 text-emerald-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium truncate group-hover:text-emerald-300 transition-colors">
                        {org.orgName}
                      </h3>
                      <p className="text-xs text-muted-foreground font-mono tabular-nums">
                        #{org.orgNumber}
                      </p>
                    </div>
                  </div>

                  {/* Plain-language callout tags (only when meaningful) */}
                  {(org.yoySpike || org.reviewRowCount > 0) && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {org.yoySpike && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-300 tabular-nums"
                          title={
                            he
                              ? org.yoySpike.alternativeExplanationHe
                              : org.yoySpike.alternativeExplanationEn
                          }
                        >
                          <TrendingUp className="h-2.5 w-2.5" />
                          {he
                            ? `קפיצה ב-${org.yoySpike.year} (פי ${org.yoySpike.ratioToMedian} מהרגיל)`
                            : `Jump in ${org.yoySpike.year} (${org.yoySpike.ratioToMedian}x usual)`}
                        </span>
                      )}
                      {org.reviewRowCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/35 bg-orange-500/10 px-2 py-0.5 text-[10px] text-orange-300">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {he ? "דיווח בבדיקה" : "Under review"}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 tabular-nums">
                    <span className="text-base font-semibold text-white">
                      {formatCurrency(org.headlineTotalILS, "ILS", localeStr)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {org.donorCount} {he ? "תורמים" : "donors"}
                    </span>
                  </div>

                  {org.topDonorNameHe && org.headlineTotalILS > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground truncate">
                        <span
                          className={cn(
                            "font-semibold tabular-nums",
                            org.topDonorSharePct >= 80 ? "text-amber-300" : "text-neutral-200"
                          )}
                        >
                          {org.topDonorSharePct.toFixed(0)}%
                        </span>{" "}
                        {he
                          ? `מגיע מ${org.topDonorNameHe}`
                          : `comes from ${org.topDonorNameEn}`}
                      </p>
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

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {he ? `עמוד ${page} מתוך ${totalPages}` : `Page ${page} of ${totalPages}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="rounded-lg border border-border p-2 hover:bg-accent disabled:opacity-50"
            >
              {isRTL ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-border p-2 hover:bg-accent disabled:opacity-50"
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
