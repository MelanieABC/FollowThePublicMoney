"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { Skeleton } from "@/components/ui/skeleton"
import { FadeInSection } from "@/components/ui/motion-primitives"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import {
  computeOrgForensicIndex,
  matchesDonorRouteId,
  resolveParentEntity,
} from "@/lib/data/forensic-metrics"
import {
  getFunderRuleById,
  resolveCanonicalDonorId,
} from "@/lib/data/funder-unification"
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  AlertTriangle,
  TrendingUp,
  ArrowLeft,
  X,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type SimpleFilter = "all" | "single-donor" | "yoy-spike" | "review-rows"
type SortBy = "amount" | "dependency" | "donors"

const VALID_FILTERS: SimpleFilter[] = ["all", "single-donor", "yoy-spike", "review-rows"]

function parseFilterParam(raw: string | null): SimpleFilter {
  if (raw && VALID_FILTERS.includes(raw as SimpleFilter)) return raw as SimpleFilter
  return "all"
}

function OrganizationsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  const searchParams = useSearchParams()
  const router = useRouter()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const rawParentParam = searchParams.get("parent")?.trim() || null
  const rawDonorParam = searchParams.get("donor")?.trim() || null
  const parentParam = rawParentParam ? resolveCanonicalDonorId(rawParentParam) : null
  const donorParam = rawDonorParam ? resolveCanonicalDonorId(rawDonorParam) : null
  const filterParam = parseFilterParam(searchParams.get("filter"))
  const qParam = searchParams.get("q") ?? ""

  const [search, setSearch] = useState(qParam)
  const [filter, setFilter] = useState<SimpleFilter>(filterParam)
  const [sortBy, setSortBy] = useState<SortBy>("amount")
  const [includeOutliers, setIncludeOutliers] = useState(false)
  const [expandedOrg, setExpandedOrg] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const pageSize = 25

  // Canonicalize legacy ?parent= / ?donor= URL aliases
  useEffect(() => {
    const parentChanged = Boolean(rawParentParam && parentParam && rawParentParam !== parentParam)
    const donorChanged = Boolean(rawDonorParam && donorParam && rawDonorParam !== donorParam)
    if (parentChanged || donorChanged) {
      const next = new URLSearchParams(searchParams.toString())
      if (parentChanged && parentParam) next.set("parent", parentParam)
      if (donorChanged && donorParam) next.set("donor", donorParam)
      router.replace(`/organizations?${next.toString()}`)
    }
  }, [rawParentParam, parentParam, rawDonorParam, donorParam, searchParams, router])

  // Sync local filter/search when navigating via links (e.g. home entry doors or /donors cross-links)
  useEffect(() => {
    setFilter(filterParam)
    setPage(1)
    setExpandedOrg(null)
  }, [filterParam, parentParam, donorParam])

  useEffect(() => {
    if (qParam) setSearch(qParam)
  }, [qParam])

  // Base pool respecting outlier toggle
  const outlierFiltered = useMemo(
    () => (includeOutliers ? donations : excludeStructuralOutliers(donations)),
    [donations, includeOutliers]
  )

  // Context filter by ?parent=<id> or ?donor=<id>
  const contextDonations = useMemo(() => {
    if (parentParam) {
      return outlierFiltered.filter((d) => resolveParentEntity(d).parentId === parentParam)
    }
    if (donorParam) {
      return outlierFiltered.filter((d) => matchesDonorRouteId(d, donorParam))
    }
    return outlierFiltered
  }, [outlierFiltered, parentParam, donorParam])

  const contextLabel = useMemo(() => {
    if (parentParam) {
      const rule = getFunderRuleById(parentParam)
      if (rule) return he ? rule.nameHe : rule.nameEn
      return parentParam
    }
    if (donorParam) {
      const rule = getFunderRuleById(donorParam)
      if (rule) return he ? rule.nameHe : rule.nameEn
      const first = contextDonations[0]
      if (first) return he ? first.donorNameHe || first.donorName : first.donorNameEn || first.donorName
      return donorParam
    }
    return null
  }, [parentParam, donorParam, contextDonations, he])

  const baseTotalILS = useMemo(
    () =>
      Array.from(computeOrgForensicIndex(outlierFiltered).values()).reduce(
        (s, o) => s + o.headlineTotalILS,
        0
      ),
    [outlierFiltered]
  )

  const orgProfiles = useMemo(
    () => Array.from(computeOrgForensicIndex(contextDonations).values()),
    [contextDonations]
  )

  const filtered = useMemo(() => {
    let result = orgProfiles

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(
        (org) =>
          org.orgName.toLowerCase().includes(q) ||
          org.orgNumber.includes(q) ||
          (org.topDonorNameHe?.toLowerCase().includes(q) ?? false) ||
          (org.topDonorNameEn?.toLowerCase().includes(q) ?? false) ||
          org.topDonors.some(
            (td) =>
              td.nameHe.toLowerCase().includes(q) || td.nameEn.toLowerCase().includes(q)
          )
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

    return [...result].sort((a, b) => {
      if (sortBy === "dependency") return b.topDonorSharePct - a.topDonorSharePct
      if (sortBy === "donors") return b.donorCount - a.donorCount
      return b.headlineTotalILS - a.headlineTotalILS
    })
  }, [orgProfiles, search, filter, sortBy])

  const filteredTotalILS = useMemo(
    () => filtered.reduce((s, o) => s + o.headlineTotalILS, 0),
    [filtered]
  )
  const shareOfBasePct =
    baseTotalILS > 0 ? Math.round((filteredTotalILS / baseTotalILS) * 100) : 0
  const maxAmount = filtered[0]?.headlineTotalILS || 1

  const totalPages = Math.ceil(filtered.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const paginated = filtered.slice(startIndex, startIndex + pageSize)

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 space-y-5">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
        <Skeleton className="h-96 w-full" />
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
    <div className="p-4 sm:p-6 space-y-5" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header */}
      <FadeInSection index={0} className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          {he ? "מי מקבל" : "Who Receives"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {he
            ? "דירוג מדורג של עמותות בישראל שקיבלו מימון מגופים זרים. לחצו על כל שורה לפירוט התורמים המובילים."
            : "A scannable ranking of Israeli NGOs receiving foreign funding. Click any row to preview its top funders."}
        </p>
      </FadeInSection>

      {/* Active Context Banner (when navigated with ?parent= or ?donor=) */}
      {contextLabel && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-3 text-xs">
          <div className="space-y-0.5 min-w-0">
            <p className="font-semibold text-sky-100">
              {parentParam
                ? he
                  ? `מציג עמותות שקיבלו מימון מ: ${contextLabel}`
                  : `Showing NGOs funded by: ${contextLabel}`
                : he
                  ? `מציג עמותות שמומנו על ידי: ${contextLabel}`
                  : `Showing NGOs funded by: ${contextLabel}`}
            </p>
            <p className="text-sky-200/80 tabular-nums">
              {he
                ? `${formatNumber(orgProfiles.length, localeStr)} עמותות · ${formatCurrency(
                    orgProfiles.reduce((s, o) => s + o.headlineTotalILS, 0),
                    "ILS",
                    localeStr
                  )}`
                : `${formatNumber(orgProfiles.length, localeStr)} NGOs · ${formatCurrency(
                    orgProfiles.reduce((s, o) => s + o.headlineTotalILS, 0),
                    "ILS",
                    localeStr
                  )}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={donorParam ? `/donors/${encodeURIComponent(donorParam)}` : "/donors"}
              className="rounded-lg border border-sky-400/30 bg-[rgb(14,20,28)] px-3 py-1.5 font-medium text-sky-200 hover:text-white transition-colors"
            >
              {donorParam
                ? he
                  ? "לתיק התורם"
                  : "Open donor profile"
                : he
                  ? "חזרה למי מממן"
                  : "Back to funders"}
            </Link>
            <button
              type="button"
              onClick={() => {
                setSearch("")
                setFilter("all")
                router.replace("/organizations")
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-3 py-1.5 font-medium text-white hover:bg-sky-500/30 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              {he ? "הצג את כל העמותות" : "Show all NGOs"}
            </button>
          </div>
        </div>
      )}

      {/* Unified Controls Card */}
      <FadeInSection index={1} className="rounded-xl border border-border bg-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={
                he ? "חיפוש עמותה, מספר ע״ר או תורם מוביל..." : "Search NGO, registration #, or top donor..."
              }
              className="w-full rounded-lg border border-input bg-background py-1.5 ps-8 pe-3 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortBy)
                setPage(1)
              }}
              className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              aria-label={he ? "מיון" : "Sort"}
            >
              <option value="amount">{he ? "מיון: הכי הרבה מימון זר" : "Sort: Highest foreign funding"}</option>
              <option value="dependency">{he ? "מיון: הכי תלויה בתורם אחד" : "Sort: Highest top-donor share"}</option>
              <option value="donors">{he ? "מיון: הכי הרבה תורמים" : "Sort: Most unique donors"}</option>
            </select>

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
              {he ? "כלול חריגים מבניים" : "Include structural outliers"}
            </label>
          </div>
        </div>

        {/* Plain-language Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pt-2.5 border-t border-border/70 pb-0.5">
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
                setExpandedOrg(null)
                setPage(1)
                const next = new URLSearchParams(searchParams.toString())
                if (f.id === "all") next.delete("filter")
                else next.set("filter", f.id)
                const qs = next.toString()
                router.replace(qs ? `/organizations?${qs}` : "/organizations", { scroll: false })
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                filter === f.id
                  ? "border-emerald-400/55 bg-emerald-500/15 text-emerald-200 font-medium"
                  : "border-border bg-[rgb(14,14,14)] text-muted-foreground hover:text-white"
              )}
            >
              {he ? f.he : f.en}
            </button>
          ))}
        </div>
      </FadeInSection>

      {/* Live 3-Metric Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">
            {he ? "עמותות בסינון הנוכחי" : "NGOs in current view"}
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-white">
            {formatNumber(filtered.length, localeStr)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">
            {he ? "סה״כ מימון זר בסינון" : "Filtered foreign funding"}
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-400">
            {formatCurrency(filteredTotalILS, "ILS", localeStr)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">
            {he ? "נתח מסך העמותות" : "Share of total baseline"}
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-white">{shareOfBasePct}%</p>
        </div>
      </div>

      {/* Scannable Ranked Table/List */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="hidden sm:grid sm:grid-cols-12 gap-3 border-b border-border bg-[rgb(14,14,14)] px-4 py-2.5 text-xs font-medium text-muted-foreground">
          <div className="col-span-4">{he ? "דירוג ועמותה" : "Rank & NGO"}</div>
          <div className="col-span-3">{he ? "סה״כ מימון זר" : "Total foreign funding"}</div>
          <div className="col-span-4">{he ? "מי התורם המרכזי שלה?" : "Top foreign funder"}</div>
          <div className="col-span-1 text-end">{he ? "פירוט" : "Details"}</div>
        </div>

        {paginated.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            {he ? "לא נמצאו עמותות התואמות לסינון הנוכחי." : "No NGOs match the current filter."}
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {paginated.map((org, idx) => {
              const rank = startIndex + idx + 1
              const isOpen = expandedOrg === org.orgNumber
              const barPct = Math.max(4, Math.round((org.headlineTotalILS / maxAmount) * 100))
              const highDep = org.topDonorSharePct >= 80

              return (
                <div
                  key={org.orgNumber}
                  className={cn(
                    "transition-colors",
                    isOpen ? "bg-[rgb(22,26,24)]" : "hover:bg-accent/25"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedOrg(isOpen ? null : org.orgNumber)}
                    aria-expanded={isOpen}
                    className="grid w-full grid-cols-1 sm:grid-cols-12 items-center gap-2.5 sm:gap-3 px-4 py-3.5 text-start cursor-pointer"
                  >
                    {/* Rank + Org name + concise tags */}
                    <div className="sm:col-span-4 flex items-start gap-2.5 min-w-0">
                      <span className="w-6 pt-0.5 shrink-0 text-xs font-mono tabular-nums text-muted-foreground">
                        #{rank}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold leading-snug text-white">
                          {org.orgName}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono text-muted-foreground tabular-nums">
                            ע״ר {org.orgNumber}
                          </span>
                          {org.yoySpike && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-300 tabular-nums">
                              <TrendingUp className="h-2.5 w-2.5" />
                              {he
                                ? `קפיצה ב-${org.yoySpike.year}`
                                : `Spike in ${org.yoySpike.year}`}
                            </span>
                          )}
                          {org.reviewRowCount > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/35 bg-orange-500/10 px-2 py-0.5 text-[10px] text-orange-300">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              {he ? "דיווח בבדיקה" : "Under review"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Amount + proportional bar */}
                    <div className="sm:col-span-3 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="text-sm font-bold text-white">
                          {formatCurrency(org.headlineTotalILS, "ILS", localeStr)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {org.donorCount} {he ? "תורמים" : "donors"}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[rgb(30,30,30)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400 transition-all"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Plain-language top donor column */}
                    <div className="sm:col-span-4 space-y-1 min-w-0">
                      {org.topDonorNameHe && org.headlineTotalILS > 0 ? (
                        <>
                          <p className="text-xs truncate">
                            <span
                              className={cn(
                                "font-semibold tabular-nums",
                                highDep ? "text-amber-300" : "text-white"
                              )}
                            >
                              {org.topDonorSharePct.toFixed(0)}%
                            </span>{" "}
                            <span className="text-muted-foreground">
                              {he
                                ? `מגיע מ${org.topDonorNameHe}`
                                : `comes from ${org.topDonorNameEn}`}
                            </span>
                          </p>
                          <div className="h-1.5 w-full rounded-full bg-[rgb(30,30,30)] overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                highDep ? "bg-amber-400" : "bg-sky-400"
                              )}
                              style={{ width: `${Math.min(100, org.topDonorSharePct)}%` }}
                            />
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </div>

                    {/* Expand label */}
                    <div className="sm:col-span-1 flex justify-end">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-400">
                        {isOpen ? (
                          <>
                            {he ? "סגור" : "Less"}
                            <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            {he ? "פירוט" : "More"}
                            <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-border/70 px-4 pb-4 pt-3 text-xs">
                      {/* Left box: Top donors clickable */}
                      <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-3.5 space-y-2">
                        <p className="font-semibold text-white">
                          {he ? "חלוקת המימון הזר המוביל" : "Top foreign funders"}
                        </p>
                        <div className="space-y-1.5">
                          {org.topDonors.slice(0, 4).map((td) => (
                            <Link
                              key={td.donorId}
                              href={`/donors/${encodeURIComponent(td.donorId)}`}
                              className="flex items-center justify-between gap-2 rounded px-1.5 py-1 -mx-1.5 hover:bg-accent/50 transition-colors"
                            >
                              <span className="truncate text-neutral-300 hover:text-sky-300">
                                {he ? td.nameHe : td.nameEn}
                              </span>
                              <span className="font-semibold tabular-nums text-white shrink-0">
                                {formatCurrency(td.amountILS, "ILS", localeStr)} ({td.sharePct.toFixed(0)}%)
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>

                      {/* Right box: Plain-language context + CTA */}
                      <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-3.5 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <p className="font-semibold text-white">
                            {org.yoySpike
                              ? he
                                ? `זינוק מדווח בשנת ${org.yoySpike.year}`
                                : `Reported jump in ${org.yoySpike.year}`
                              : highDep
                                ? he
                                  ? "ריכוז גבוה מתורם מוביל אחד"
                                  : "High concentration from one funder"
                                : he
                                  ? "סיכום דיווחים"
                                  : "Reporting summary"}
                          </p>
                          <p className="text-muted-foreground leading-relaxed">
                            {org.yoySpike
                              ? he
                                ? `פי ${org.yoySpike.ratioToMedian} מהחציון השנתי. ${org.yoySpike.alternativeExplanationHe}`
                                : `${org.yoySpike.ratioToMedian}x annual median. ${org.yoySpike.alternativeExplanationEn}`
                              : he
                                ? `${org.donationCount.toLocaleString(localeStr)} דיווחים רבעוניים מ-${org.donorCount} תורמים זרים. בתיק המלא ניתן לבדוק גם תמיכות מממשלת ישראל ומקורות.`
                                : `${org.donationCount.toLocaleString(localeStr)} quarterly filings from ${org.donorCount} foreign donors. Open the full profile for government supports and sources.`}
                          </p>
                        </div>

                        <div className="flex justify-end border-t border-border/60 pt-2.5">
                          <Link
                            href={`/organizations/${encodeURIComponent(org.orgNumber)}`}
                            className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:text-emerald-300"
                          >
                            {he
                              ? "לתיק העמותה המלא (כולל תמיכות ממשלתיות ומקורות)"
                              : "Open full NGO profile (gov supports & sources)"}
                            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-0 ltr:rotate-180" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground tabular-nums">
            {he ? `עמוד ${page} מתוך ${totalPages}` : `Page ${page} of ${totalPages}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(Math.max(1, page - 1))
                setExpandedOrg(null)
              }}
              disabled={page === 1}
              className="rounded-lg border border-border p-2 hover:bg-accent disabled:opacity-50"
            >
              {isRTL ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setPage(Math.min(totalPages, page + 1))
                setExpandedOrg(null)
              }}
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

function OrganizationsFallback() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  )
}

export default function OrganizationsPage() {
  return (
    <DataProvider>
      <Suspense fallback={<OrganizationsFallback />}>
        <OrganizationsContent />
      </Suspense>
    </DataProvider>
  )
}
