"use client"

import { Suspense, useState, useMemo } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { Skeleton } from "@/components/ui/skeleton"
import { FadeInSection } from "@/components/ui/motion-primitives"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { getCountryLabel, getCountryFlag } from "@/lib/data/countries"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import {
  computeDonorForensicIndex,
  computeStandardizationAudit,
  type StandardFunderCategory,
} from "@/lib/data/forensic-metrics"
import {
  User,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Globe,
  Landmark,
  ArrowLeft,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type ViewMode = "by-country" | "by-donor"
type SortBy = "amount" | "ngos" | "filings"

const SIMPLE_CATEGORY_LABEL: Record<StandardFunderCategory, { he: string; en: string; style: string }> = {
  state: {
    he: "ממשלה זרה",
    en: "Foreign government",
    style: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  },
  supranational: {
    he: "איחוד / או״ם",
    en: "EU / UN body",
    style: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  },
  "party-foundation": {
    he: "קרן פוליטית",
    en: "Political foundation",
    style: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  },
  "faith-based": {
    he: "ארגון כנסייתי",
    en: "Church agency",
    style: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  },
  ngo: {
    he: "קרן / ארגון בינלאומי",
    en: "International fund",
    style: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  },
  unclassified: {
    he: "גוף אחר",
    en: "Other entity",
    style: "border-neutral-600/40 bg-neutral-700/20 text-neutral-300",
  },
}

const STATE_CATEGORY_PILLS: Array<{ id: "all" | "state" | "supranational"; he: string; en: string }> = [
  { id: "all", he: "הכל", en: "All" },
  { id: "state", he: "ממשלות זרות", en: "Foreign governments" },
  { id: "supranational", he: "איחוד / או״ם", en: "EU / UN" },
]

const ENTITY_CATEGORY_PILLS: Array<{ id: "all" | StandardFunderCategory; he: string; en: string }> = [
  { id: "all", he: "כל הגופים", en: "All entities" },
  { id: "state", he: "ממשלה זרה", en: "Government" },
  { id: "supranational", he: "איחוד / או״ם", en: "EU / UN" },
  { id: "party-foundation", he: "קרנות פוליטיות", en: "Political foundations" },
  { id: "faith-based", he: "ארגונים כנסייתיים", en: "Church agencies" },
  { id: "ngo", he: "קרן / ארגון בינלאומי", en: "International funds" },
]

function DonorsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  const router = useRouter()
  const searchParams = useSearchParams()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const initialMode: ViewMode = searchParams.get("mode") === "by-donor" ? "by-donor" : "by-country"
  const rawCat = searchParams.get("category")
  const initialCat: "all" | StandardFunderCategory =
    rawCat && rawCat in SIMPLE_CATEGORY_LABEL ? (rawCat as StandardFunderCategory) : "all"

  const [viewMode, setViewMode] = useState<ViewMode>(initialMode)
  const [includeOutliers, setIncludeOutliers] = useState(false)
  const [search, setSearch] = useState(searchParams.get("q") ?? "")
  const [sortBy, setSortBy] = useState<SortBy>("amount")
  const [categoryFilter, setCategoryFilter] = useState<"all" | StandardFunderCategory>(initialCat)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const pageSize = 25

  function syncUrl(nextMode: ViewMode, nextCat: "all" | StandardFunderCategory, nextQ: string) {
    const params = new URLSearchParams()
    if (nextMode !== "by-country") params.set("mode", nextMode)
    if (nextCat !== "all") params.set("category", nextCat)
    if (nextQ.trim()) params.set("q", nextQ.trim())
    const qs = params.toString()
    router.replace(qs ? `/donors?${qs}` : "/donors", { scroll: false })
  }

  const activeDonations = useMemo(
    () => (includeOutliers ? donations : excludeStructuralOutliers(donations)),
    [donations, includeOutliers]
  )

  const donorProfiles = useMemo(
    () => Array.from(computeDonorForensicIndex(activeDonations).values()),
    [activeDonations]
  )

  const parentRollups = useMemo(
    () => computeStandardizationAudit(activeDonations).parentRollups,
    [activeDonations]
  )

  const baseStateTotal = useMemo(
    () => parentRollups.reduce((s, p) => s + p.totalAmountILS, 0),
    [parentRollups]
  )
  const baseDonorTotal = useMemo(
    () => donorProfiles.reduce((s, d) => s + d.headlineTotalILS, 0),
    [donorProfiles]
  )

  const filteredParents = useMemo(() => {
    let result = parentRollups
    if (categoryFilter === "state" || categoryFilter === "supranational") {
      result = result.filter((p) => p.kind === categoryFilter)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(
        (p) =>
          p.nameHe.toLowerCase().includes(q) ||
          p.nameEn.toLowerCase().includes(q) ||
          p.organs.some(
            (o) => o.nameHe.toLowerCase().includes(q) || o.nameEn.toLowerCase().includes(q)
          ) ||
          p.topRecipients.some((r) => r.orgName.toLowerCase().includes(q))
      )
    }
    return [...result].sort((a, b) => {
      if (sortBy === "ngos") return b.recipientCount - a.recipientCount
      if (sortBy === "filings") return b.donationCount - a.donationCount
      return b.totalAmountILS - a.totalAmountILS
    })
  }, [parentRollups, categoryFilter, search, sortBy])

  const filteredDonors = useMemo(() => {
    let result = donorProfiles
    if (categoryFilter !== "all") {
      result = result.filter((d) => d.standardCategory === categoryFilter)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(
        (d) =>
          d.nameHe.toLowerCase().includes(q) ||
          d.nameEn.toLowerCase().includes(q) ||
          d.rawVariants.some((v) => v.rawName.toLowerCase().includes(q)) ||
          (d.parentEntityNameHe?.toLowerCase().includes(q) ?? false) ||
          d.topRecipients.some((r) => r.orgName.toLowerCase().includes(q))
      )
    }
    return [...result].sort((a, b) => {
      if (sortBy === "ngos") return b.recipientCount - a.recipientCount
      if (sortBy === "filings") return b.donationCount - a.donationCount
      return b.headlineTotalILS - a.headlineTotalILS
    })
  }, [donorProfiles, categoryFilter, search, sortBy])

  const totalPages = Math.ceil(filteredDonors.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const paginatedDonors = filteredDonors.slice(startIndex, startIndex + pageSize)

  const summary = useMemo(() => {
    if (viewMode === "by-country") {
      const filteredTotal = filteredParents.reduce((s, p) => s + p.totalAmountILS, 0)
      const sharePct = baseStateTotal > 0 ? Math.round((filteredTotal / baseStateTotal) * 100) : 0
      return {
        count: filteredParents.length,
        countLabel: he ? "מדינות וגופים בתצוגה" : "States & bodies in view",
        total: filteredTotal,
        sharePct,
      }
    }
    const filteredTotal = filteredDonors.reduce((s, d) => s + d.headlineTotalILS, 0)
    const sharePct = baseDonorTotal > 0 ? Math.round((filteredTotal / baseDonorTotal) * 100) : 0
    return {
      count: filteredDonors.length,
      countLabel: he ? "גופים תורמים בתצוגה" : "Funding entities in view",
      total: filteredTotal,
      sharePct,
    }
  }, [viewMode, filteredParents, filteredDonors, baseStateTotal, baseDonorTotal, he])

  const maxStateAmount = filteredParents[0]?.totalAmountILS || 1
  const maxDonorAmount = filteredDonors[0]?.headlineTotalILS || 1

  function switchMode(mode: ViewMode) {
    setViewMode(mode)
    setCategoryFilter("all")
    setExpandedId(null)
    setPage(1)
    syncUrl(mode, "all", search)
  }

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
          {he ? "מי מממן" : "Who Funds"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {he
            ? "דירוג מדורג וברור של מדינות וגופים זרים שמימנו עמותות בישראל. לחצו על כל שורה לפירוט מיידי."
            : "A scannable ranking of foreign states and entities funding Israeli NGOs. Click any row for an inline breakdown."}
        </p>
      </FadeInSection>

      {/* Unified Controls Card */}
      <FadeInSection index={1} className="rounded-xl border border-border bg-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Primary mode switch */}
          <div className="inline-flex rounded-lg border border-border bg-[rgb(12,12,12)] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => switchMode("by-country")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "by-country"
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-white"
              )}
            >
              <Landmark className="h-3.5 w-3.5" />
              {he ? "לפי מדינות (כולל משרדים)" : "By State (incl. agencies)"}
            </button>
            <button
              type="button"
              onClick={() => switchMode("by-donor")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "by-donor"
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-white"
              )}
            >
              <User className="h-3.5 w-3.5" />
              {he ? "כל גוף בנפרד" : "Each Entity Separately"}
            </button>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2 min-w-[220px]">
            <div className="relative flex-1 min-w-[180px] max-w-sm">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder={
                  he ? "חיפוש מדינה, משרד, קרן או עמותה..." : "Search country, ministry, fund, or NGO..."
                }
                className="w-full rounded-lg border border-input bg-background py-1.5 ps-8 pe-3 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortBy)
                setPage(1)
              }}
              className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              aria-label={he ? "מיון" : "Sort"}
            >
              <option value="amount">{he ? "מיון: הכי הרבה כסף" : "Sort: Highest amount"}</option>
              <option value="ngos">{he ? "מיון: הכי הרבה עמותות" : "Sort: Most NGOs funded"}</option>
              <option value="filings">{he ? "מיון: מספר דיווחים" : "Sort: Most filings"}</option>
            </select>
          </div>
        </div>

        {/* Category Pills + Outlier Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border/70">
          <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
            {(viewMode === "by-country" ? STATE_CATEGORY_PILLS : ENTITY_CATEGORY_PILLS).map((pill) => {
              const active = categoryFilter === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(pill.id)
                    setExpandedId(null)
                    setPage(1)
                    syncUrl(viewMode, pill.id, search)
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs transition-colors",
                    active
                      ? "border-blue-400/60 bg-blue-500/15 text-blue-200 font-medium"
                      : "border-border bg-[rgb(14,14,14)] text-muted-foreground hover:text-white"
                  )}
                >
                  {he ? pill.he : pill.en}
                </button>
              )
            })}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none shrink-0">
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
      </FadeInSection>

      {/* Live 3-Metric Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{summary.countLabel}</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-white">
            {formatNumber(summary.count, localeStr)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">
            {he ? "סה״כ סכום בסינון הנוכחי" : "Filtered total amount"}
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-sky-400">
            {formatCurrency(summary.total, "ILS", localeStr)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">
            {he ? "נתח מהתצוגה הכוללת" : "Share of active baseline"}
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-white">{summary.sharePct}%</p>
        </div>
      </div>

      {/* Mode explanation */}
      <p className="text-xs text-muted-foreground px-1">
        {viewMode === "by-country"
          ? he
            ? "איחוד מדינתי: כולל משרדי ממשלה, שגרירויות וסוכנויות סיוע של כל מדינה יחד. קרנות פוליטיות וארגונים כנסייתיים מוצגים בנפרד בלשונית \"כל גוף בנפרד\"."
            : "State rollup combines each country's ministries, embassies, and official aid agencies. Independent political foundations and church agencies appear separately under \"Each Entity Separately\"."
          : he
            ? "תצוגת גופים נפרדים: כל משרד, קרן פוליטית וארגון כנסייתי מדורגים כישות עצמאית. לחצו על שורה כדי לראות למי הועבר הכסף וכמה כתיבים אוחדו."
            : "Individual entities view ranks each ministry, political foundation, and church agency separately. Click a row to see recipients and unified spellings."}
      </p>

      {/* Scannable Ranked Table/List */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="hidden sm:grid sm:grid-cols-12 gap-3 border-b border-border bg-[rgb(14,14,14)] px-4 py-2.5 text-xs font-medium text-muted-foreground">
          <div className="col-span-5">{he ? "דירוג ותורם" : "Rank & funder"}</div>
          <div className="col-span-4">{he ? "סכום מצטבר (ויחס מהמוביל)" : "Total amount (vs #1)"}</div>
          <div className="col-span-2 text-center">{he ? "עמותות שמומנו" : "Funded NGOs"}</div>
          <div className="col-span-1 text-end">{he ? "פירוט" : "Details"}</div>
        </div>

        {viewMode === "by-country" ? (
          filteredParents.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              {he ? "לא נמצאו מדינות או גופים התואמים לחיפוש." : "No matching states or bodies found."}
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {filteredParents.map((p, idx) => {
                const isOpen = expandedId === p.parentId
                const barPct = Math.max(4, Math.round((p.totalAmountILS / maxStateAmount) * 100))
                const pctOfTotal =
                  baseStateTotal > 0 ? ((p.totalAmountILS / baseStateTotal) * 100).toFixed(1) : "0"
                const cat =
                  p.kind === "supranational"
                    ? SIMPLE_CATEGORY_LABEL.supranational
                    : SIMPLE_CATEGORY_LABEL.state

                return (
                  <div
                    key={p.parentId}
                    className={cn(
                      "transition-colors",
                      isOpen ? "bg-[rgb(22,25,30)]" : "hover:bg-accent/25"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : p.parentId)}
                      aria-expanded={isOpen}
                      className="grid w-full grid-cols-1 sm:grid-cols-12 items-center gap-2.5 sm:gap-3 px-4 py-3.5 text-start cursor-pointer"
                    >
                      <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                        <span className="w-6 shrink-0 text-xs font-mono tabular-nums text-muted-foreground">
                          #{idx + 1}
                        </span>
                        {p.country ? (
                          <span className="text-xl shrink-0" aria-hidden="true">
                            {getCountryFlag(p.country)}
                          </span>
                        ) : (
                          <Landmark className="h-5 w-5 text-sky-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white">
                            {he ? p.nameHe : p.nameEn}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                cat.style
                              )}
                            >
                              {he ? cat.he : cat.en}
                            </span>
                            {p.organs.length > 1 && (
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                {he ? `${p.organs.length} זרועות ממשלתיות` : `${p.organs.length} organs`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="sm:col-span-4 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 tabular-nums">
                          <span className="text-sm font-bold text-white">
                            {formatCurrency(p.totalAmountILS, "ILS", localeStr)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {pctOfTotal}% {he ? "מהסך" : "of total"}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[rgb(30,30,30)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-sky-400 transition-all"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2 flex sm:flex-col items-center justify-between sm:justify-center text-xs tabular-nums">
                        <span className="text-sm font-semibold text-white">{p.recipientCount}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {he
                            ? `עמותות · ${p.donationCount.toLocaleString(localeStr)} דיווחים`
                            : `NGOs · ${p.donationCount.toLocaleString(localeStr)} filings`}
                        </span>
                      </div>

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
                        {/* Left box: Organs */}
                        <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-3.5 space-y-2">
                          <p className="font-semibold text-white">
                            {he ? "פירוט לפי משרדים וזרועות המדינה" : "Breakdown by ministries & organs"}
                          </p>
                          <div className="space-y-1.5">
                            {p.organs.slice(0, 6).map((organ) => (
                              <Link
                                key={organ.id}
                                href={`/donors/${encodeURIComponent(organ.id)}`}
                                className="flex items-center justify-between gap-2 rounded px-1.5 py-1 -mx-1.5 hover:bg-accent/50 transition-colors"
                              >
                                <span className="truncate text-neutral-300 hover:text-blue-300">
                                  {he ? organ.nameHe : organ.nameEn}
                                </span>
                                <span className="font-semibold tabular-nums text-white shrink-0">
                                  {formatCurrency(organ.amountILS, "ILS", localeStr)}
                                </span>
                              </Link>
                            ))}
                          </div>
                        </div>

                        {/* Right box: Top Recipients + Cross-link */}
                        <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-3.5 flex flex-col justify-between gap-3">
                          <div className="space-y-2">
                            <p className="font-semibold text-white">
                              {he ? "העמותות המובילות שקיבלו מימון" : "Top recipient NGOs"}
                            </p>
                            <div className="space-y-1.5">
                              {p.topRecipients.slice(0, 4).map((rec) => (
                                <Link
                                  key={rec.orgNumber}
                                  href={`/organizations/${encodeURIComponent(rec.orgNumber)}`}
                                  className="flex items-center justify-between gap-2 rounded px-1.5 py-1 -mx-1.5 hover:bg-accent/50 transition-colors"
                                >
                                  <span className="truncate text-neutral-300 hover:text-emerald-300">
                                    {rec.orgName}
                                  </span>
                                  <span className="font-semibold tabular-nums text-white shrink-0">
                                    {formatCurrency(rec.amountILS, "ILS", localeStr)}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          </div>
                          <div className="flex justify-end border-t border-border/60 pt-2.5">
                            <Link
                              href={`/organizations?parent=${encodeURIComponent(p.parentId)}`}
                              className="inline-flex items-center gap-1 font-semibold text-blue-400 hover:text-blue-300"
                            >
                              {he
                                ? `הצג את כל ${p.recipientCount} העמותות שמימנה`
                                : `View all ${p.recipientCount} funded NGOs`}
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
          )
        ) : paginatedDonors.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            {he ? "לא נמצאו גופים תורמים התואמים לחיפוש." : "No matching funding entities found."}
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {paginatedDonors.map((donor, idx) => {
              const rank = startIndex + idx + 1
              const isOpen = expandedId === donor.donorId
              const cat = SIMPLE_CATEGORY_LABEL[donor.standardCategory]
              const barPct = Math.max(4, Math.round((donor.headlineTotalILS / maxDonorAmount) * 100))
              const pctOfTotal =
                baseDonorTotal > 0
                  ? ((donor.headlineTotalILS / baseDonorTotal) * 100).toFixed(1)
                  : "0"

              return (
                <div
                  key={donor.donorId}
                  className={cn(
                    "transition-colors",
                    isOpen ? "bg-[rgb(22,25,30)]" : "hover:bg-accent/25"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : donor.donorId)}
                    aria-expanded={isOpen}
                    className="grid w-full grid-cols-1 sm:grid-cols-12 items-center gap-2.5 sm:gap-3 px-4 py-3.5 text-start cursor-pointer"
                  >
                    <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                      <span className="w-6 shrink-0 text-xs font-mono tabular-nums text-muted-foreground">
                        #{rank}
                      </span>
                      {donor.country ? (
                        <span className="text-xl shrink-0" aria-hidden="true">
                          {getCountryFlag(donor.country)}
                        </span>
                      ) : (
                        <User className="h-5 w-5 text-blue-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">
                          {he ? donor.nameHe : donor.nameEn}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium",
                              cat.style
                            )}
                          >
                            {he ? cat.he : cat.en}
                          </span>
                          {donor.country && (
                            <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                              <Globe className="h-3 w-3" />
                              {getCountryLabel(donor.country, locale)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-4 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="text-sm font-bold text-white">
                          {formatCurrency(donor.headlineTotalILS, "ILS", localeStr)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {pctOfTotal}% {he ? "מהסך" : "of total"}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[rgb(30,30,30)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-400 transition-all"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2 flex sm:flex-col items-center justify-between sm:justify-center text-xs tabular-nums">
                      <span className="text-sm font-semibold text-white">{donor.recipientCount}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {he
                          ? `עמותות · ${donor.donationCount.toLocaleString(localeStr)} דיווחים`
                          : `NGOs · ${donor.donationCount.toLocaleString(localeStr)} filings`}
                      </span>
                    </div>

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
                      {/* Left box: Raw spellings unification note */}
                      <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-3.5 space-y-2">
                        <p className="font-semibold text-white">
                          {he ? "איחוד כתיבים במרשם" : "Registry spelling unification"}
                        </p>
                        <p className="text-muted-foreground leading-relaxed">
                          {he
                            ? `${donor.rawVariants.length} כתיבים גולמיים מהמרשם אוחדו לישות זו. כל כתיב מקורי שמור מילה במילה בתיק התורם.`
                            : `${donor.rawVariants.length} raw register spellings were unified into this entity. Every verbatim spelling is preserved in the donor profile.`}
                        </p>
                        {donor.parentEntityNameHe && (
                          <p className="text-neutral-300">
                            {he ? "שייך למסגרת המדינה: " : "Parent state: "}
                            <span className="font-medium text-white">
                              {he ? donor.parentEntityNameHe : donor.parentEntityNameEn}
                            </span>
                          </p>
                        )}
                      </div>

                      {/* Right box: Top recipients + links */}
                      <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-3.5 flex flex-col justify-between gap-3">
                        <div className="space-y-2">
                          <p className="font-semibold text-white">
                            {he ? "העמותות המובילות שקיבלו מימון" : "Top recipient NGOs"}
                          </p>
                          <div className="space-y-1.5">
                            {donor.topRecipients.slice(0, 4).map((rec) => (
                              <Link
                                key={rec.orgNumber}
                                href={`/organizations/${encodeURIComponent(rec.orgNumber)}`}
                                className="flex items-center justify-between gap-2 rounded px-1.5 py-1 -mx-1.5 hover:bg-accent/50 transition-colors"
                              >
                                <span className="truncate text-neutral-300 hover:text-emerald-300">
                                  {rec.orgName}
                                </span>
                                <span className="font-semibold tabular-nums text-white shrink-0">
                                  {formatCurrency(rec.amountILS, "ILS", localeStr)}
                                </span>
                              </Link>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                          <Link
                            href={`/organizations?donor=${encodeURIComponent(donor.donorId)}`}
                            className="inline-flex items-center gap-1 font-medium text-emerald-400 hover:text-emerald-300"
                          >
                            {he
                              ? `הצג את כל ${donor.recipientCount} העמותות`
                              : `View all ${donor.recipientCount} NGOs`}
                          </Link>
                          <Link
                            href={`/donors/${encodeURIComponent(donor.donorId)}`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-400 hover:text-blue-300"
                          >
                            {he ? "לתיק התורם המלא" : "Open full donor profile"}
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

      {/* Pagination for "by-donor" mode */}
      {viewMode === "by-donor" && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground tabular-nums">
            {he ? `עמוד ${page} מתוך ${totalPages}` : `Page ${page} of ${totalPages}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(Math.max(1, page - 1))
                setExpandedId(null)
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
                setExpandedId(null)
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

export default function DonorsPage() {
  return (
    <DataProvider>
      <Suspense fallback={<div className="p-4 sm:p-6"><Skeleton className="h-96 w-full" /></div>}>
        <DonorsContent />
      </Suspense>
    </DataProvider>
  )
}
