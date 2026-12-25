"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { Skeleton } from "@/components/ui/skeleton"
import { Card } from "@/components/ui/card"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { getCountryLabel, getCountryFlag } from "@/lib/data/countries"
import {
  computeDonorForensicIndex,
  computeStandardizationAudit,
  STANDARD_CATEGORY_META,
  type StandardFunderCategory,
} from "@/lib/data/forensic-metrics"
import {
  User,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  AlertTriangle,
  Globe,
  Landmark,
  GitMerge,
  Info,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type SortField = "name" | "headlineTotalILS" | "donationCount" | "recipientCount" | "rawVariantCount" | "recipientHHI"
type SortDirection = "asc" | "desc"
type ViewMode = "entities" | "parent-rollup"

const CATEGORY_BADGE_STYLE: Record<StandardFunderCategory, string> = {
  state: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  supranational: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  "party-foundation": "border-violet-500/30 bg-violet-500/10 text-violet-300",
  "faith-based": "border-amber-500/30 bg-amber-500/10 text-amber-300",
  ngo: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  unclassified: "border-neutral-600/40 bg-neutral-700/20 text-neutral-300",
}

function DonorsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const [viewMode, setViewMode] = useState<ViewMode>("entities")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>("headlineTotalILS")
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc")
  const [countryFilter, setCountryFilter] = useState<string>("")
  const [categoryFilter, setCategoryFilter] = useState<StandardFunderCategory | "">("")
  const [onlyTypeConflict, setOnlyTypeConflict] = useState(false)
  const [onlyFragmented, setOnlyFragmented] = useState(false)
  const pageSize = 20

  const donorProfiles = useMemo(() => {
    const map = computeDonorForensicIndex(donations)
    return Array.from(map.values()).map((p) => ({
      ...p,
      rawVariantCount: p.rawVariants.length,
    }))
  }, [donations])

  const audit = useMemo(() => computeStandardizationAudit(donations), [donations])

  const countries = useMemo(() => {
    const countrySet = new Set(donorProfiles.map((d) => d.country).filter(Boolean) as string[])
    return Array.from(countrySet).sort((a, b) =>
      getCountryLabel(a, locale).localeCompare(getCountryLabel(b, locale), he ? "he" : "en")
    )
  }, [donorProfiles, locale, he])

  const filtered = useMemo(() => {
    let result = donorProfiles

    if (search) {
      const query = search.toLowerCase()
      result = result.filter(
        (donor) =>
          donor.nameHe.toLowerCase().includes(query) ||
          donor.nameEn.toLowerCase().includes(query) ||
          donor.rawVariants.some((v) => v.rawName.toLowerCase().includes(query)) ||
          (donor.parentEntityNameHe?.toLowerCase().includes(query) ?? false) ||
          (donor.parentEntityNameEn?.toLowerCase().includes(query) ?? false)
      )
    }

    if (countryFilter) {
      result = result.filter((donor) => donor.country === countryFilter)
    }

    if (categoryFilter) {
      result = result.filter((donor) => donor.standardCategory === categoryFilter)
    }

    if (onlyTypeConflict) {
      result = result.filter((donor) => donor.hasOfficialTypeConflict)
    }

    if (onlyFragmented) {
      result = result.filter((donor) => donor.rawVariantCount >= 3)
    }

    result = [...result].sort((a, b) => {
      const direction = sortDirection === "asc" ? 1 : -1
      if (sortField === "name") {
        const nameA = he ? a.nameHe : a.nameEn
        const nameB = he ? b.nameHe : b.nameEn
        return nameA.localeCompare(nameB, he ? "he" : "en") * direction
      }
      return ((a[sortField] as number) - (b[sortField] as number)) * direction
    })

    return result
  }, [
    donorProfiles,
    search,
    countryFilter,
    categoryFilter,
    onlyTypeConflict,
    onlyFragmented,
    sortField,
    sortDirection,
    he,
  ])

  const filteredParents = useMemo(() => {
    if (!search) return audit.parentRollups
    const q = search.toLowerCase()
    return audit.parentRollups.filter(
      (p) =>
        p.nameHe.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.organs.some(
          (o) => o.nameHe.toLowerCase().includes(q) || o.nameEn.toLowerCase().includes(q)
        )
    )
  }, [audit.parentRollups, search])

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
      <div className="p-6 space-y-6">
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
    <div className="p-6 space-y-6" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header & View Mode Toggle */}
      <FadeInSection index={0} className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {he ? "תורמים וסטנדרטיזציית ישויות" : "Donors & Entity Standardization"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {he
              ? "כל הגורמים הזרים המדווחים — עם סיווג מתוקנן, מדינת-אם, פיצול כתיבים גולמיים וריכוזיות נמענים (HHI)."
              : "All reported foreign funders — with standardized taxonomy, parent-state rollups, raw spelling fragmentation, and recipient HHI."}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-[rgb(16,16,16)] p-1">
          <button
            type="button"
            onClick={() => setViewMode("entities")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "entities"
                ? "bg-blue-500/20 text-blue-300"
                : "text-muted-foreground hover:text-white"
            )}
          >
            <User className="h-3.5 w-3.5" />
            {he ? "לפי ישות תורמת" : "By Donor Entity"}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("parent-rollup")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "parent-rollup"
                ? "bg-sky-500/20 text-sky-300"
                : "text-muted-foreground hover:text-white"
            )}
          >
            <Landmark className="h-3.5 w-3.5" />
            {he
              ? `קיבוץ לפי מדינת-אם (${audit.parentRollups.length})`
              : `Parent State Rollup (${audit.parentRollups.length})`}
          </button>
        </div>
      </FadeInSection>

      {/* Standardization summary strip */}
      <FadeInSection index={1} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "כיסוי סטנדרטיזציה (לפי ₪)" : "Standardization Coverage (ILS)"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-400">
            {audit.coverageByAmountPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {he
              ? `${audit.uniqueRawNames.toLocaleString(localeStr)} כתיבים → ${audit.uniqueCanonicalDonors.toLocaleString(localeStr)} תורמים`
              : `${audit.uniqueRawNames.toLocaleString(localeStr)} spellings → ${audit.uniqueCanonicalDonors.toLocaleString(localeStr)} donors`}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "פער סיווג רשמי ברשם" : "Official Type Conflict"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-300">
            {audit.officialTypeAudit.inconsistentRowPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {he
              ? `${audit.officialTypeAudit.inconsistentDonorCount.toLocaleString(localeStr)} שמות עם יותר מסיווג רשמי אחד`
              : `${audit.officialTypeAudit.inconsistentDonorCount.toLocaleString(localeStr)} spellings with >1 official type`}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "מדינות וגופי-אם ממלכתיים" : "Parent States & Supranationals"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-sky-400">
            {audit.parentRollups.length}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {he ? "קרנות פוליטיות וכנסיות מופרדות" : "Independent foundations kept separate"}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">
            {he ? "תורמים עם פיצול שמות (≥3 כתיבים)" : "Fragmented Donors (≥3 spellings)"}
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-white">
            {donorProfiles.filter((d) => d.rawVariantCount >= 3).length}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {he ? "כתיבים גולמיים שמורים לביקורת" : "Raw spellings preserved for audit"}
          </p>
        </Card>
      </FadeInSection>

      {/* Search & Filters */}
      <FadeInSection index={2} className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap gap-2.5">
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
                  he
                    ? "חיפוש תורם, כתיב גולמי או מדינת-אם..."
                    : "Search donor, raw spelling, or parent state..."
                }
                className={cn(
                  "w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3",
                  "text-sm placeholder:text-muted-foreground",
                  "focus:outline-none focus:ring-2 focus:ring-ring"
                )}
                dir={isRTL ? "rtl" : "ltr"}
              />
            </div>

            {viewMode === "entities" && (
              <>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value as StandardFunderCategory | "")
                    setPage(1)
                  }}
                  className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">{he ? "כל הסיווגים המתוקנים" : "All standardized types"}</option>
                  {(Object.keys(STANDARD_CATEGORY_META) as StandardFunderCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {he ? STANDARD_CATEGORY_META[cat].labelHe : STANDARD_CATEGORY_META[cat].labelEn}
                    </option>
                  ))}
                </select>

                <select
                  value={countryFilter}
                  onChange={(e) => {
                    setCountryFilter(e.target.value)
                    setPage(1)
                  }}
                  className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">{he ? "כל המדינות" : "All countries"}</option>
                  {countries.map((c) => (
                    <option key={c} value={c}>
                      {getCountryFlag(c)} {getCountryLabel(c, locale)}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {viewMode === "entities" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">
                {he ? "מיין לפי:" : "Sort by:"}
              </span>
              <SortButton field="headlineTotalILS">{he ? "סכום" : "Amount"}</SortButton>
              <SortButton field="rawVariantCount">{he ? "פיצול כתיבים" : "Variants"}</SortButton>
              <SortButton field="recipientHHI">{he ? "ריכוזיות (HHI)" : "HHI"}</SortButton>
              <SortButton field="recipientCount">{he ? "ארגונים" : "Orgs"}</SortButton>
            </div>
          )}
        </div>

        {viewMode === "entities" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOnlyTypeConflict((v) => !v)
                setPage(1)
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
                onlyTypeConflict
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                  : "border-border bg-[rgb(16,16,16)] text-muted-foreground hover:text-white"
              )}
            >
              <AlertTriangle className="h-3 w-3" />
              {he ? "סיווג רשם לא אחיד בלבד" : "Official type conflict only"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlyFragmented((v) => !v)
                setPage(1)
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
                onlyFragmented
                  ? "border-sky-400/50 bg-sky-500/15 text-sky-200"
                  : "border-border bg-[rgb(16,16,16)] text-muted-foreground hover:text-white"
              )}
            >
              <GitMerge className="h-3 w-3" />
              {he ? "פיצול גבוה (≥3 כתיבים)" : "High fragmentation (≥3 spellings)"}
            </button>
          </div>
        )}
      </FadeInSection>

      {/* Parent State Rollup View */}
      {viewMode === "parent-rollup" ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-border bg-[rgb(14,14,14)] px-3.5 py-2.5 text-xs text-muted-foreground">
            <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
            <p>
              {he
                ? "תצוגת מדינת-אם מאחדת רק זרועות רשמיות של אותה מדינה (ממשלה, משרדים, שגרירויות וסוכנויות סיוע ממלכתיות). קרנות מפלגתיות גרמניות, סוכנויות כנסייתיות וארגונים עצמאיים אינם מאוחדים תחת מדינת-האם."
                : "Parent-state rollup aggregates only official organs of the same sovereign state (government, ministries, embassies, aid agencies). Independent political foundations, church agencies, and NGOs are deliberately kept separate."}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredParents.map((p, idx) => (
              <MotionCardWrapper key={p.parentId} index={idx} liftPx={2}>
                <Card className="p-5 h-full space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-white truncate">
                        {he ? p.nameHe : p.nameEn}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                        {he
                          ? `${p.organs.length} זרועות · ${p.rawVariantCount} כתיבים גולמיים · ${p.recipientCount} עמותות · ${p.donationCount.toLocaleString(localeStr)} דיווחים`
                          : `${p.organs.length} organs · ${p.rawVariantCount} raw spellings · ${p.recipientCount} NGOs · ${p.donationCount.toLocaleString(localeStr)} filings`}
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-lg font-bold tabular-nums text-sky-400">
                        {formatCurrency(p.totalAmountILS, "ILS", localeStr)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-border pt-3">
                    {p.organs.map((organ) => {
                      const share =
                        p.totalAmountILS > 0
                          ? Math.round((organ.amountILS / p.totalAmountILS) * 1000) / 10
                          : 0
                      return (
                        <div
                          key={organ.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="truncate text-neutral-300">
                            {he ? organ.nameHe : organ.nameEn}
                            {organ.agency ? (
                              <span className="text-muted-foreground"> · {organ.agency}</span>
                            ) : null}
                          </span>
                          <span className="tabular-nums text-muted-foreground shrink-0">
                            <strong className="text-white">
                              {formatCurrency(organ.amountILS, "ILS", localeStr)}
                            </strong>{" "}
                            ({share}%)
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </Card>
              </MotionCardWrapper>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Results count */}
          <p className="text-sm text-muted-foreground tabular-nums">
            {he
              ? `${formatNumber(filtered.length, "he-IL")} תורמים`
              : `${formatNumber(filtered.length, "en-US")} donors`}
          </p>

          {/* Donors grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginated.map((donor, idx) => {
              const catMeta = STANDARD_CATEGORY_META[donor.standardCategory]
              return (
                <MotionCardWrapper key={donor.donorId} index={idx} liftPx={3}>
                  <Link href={`/donors/${encodeURIComponent(donor.donorId)}`} className="block h-full">
                    <Card
                      elevate={false}
                      className="group p-4 h-full flex flex-col justify-between cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 hover:border-blue-500/45 hover:bg-[rgb(24,24,24)] hover:shadow-xl hover:shadow-black/50"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 shrink-0 transition-colors duration-200 group-hover:bg-blue-500/20">
                            {donor.country ? (
                              <span className="text-lg">{getCountryFlag(donor.country)}</span>
                            ) : (
                              <User className="h-5 w-5 text-blue-500" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium truncate transition-colors duration-200 group-hover:text-blue-300">
                              {he ? donor.nameHe : donor.nameEn}
                            </h3>
                            {donor.country && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <Globe className="h-3 w-3" />
                                {getCountryLabel(donor.country, locale)}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Standardized badges */}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
                              CATEGORY_BADGE_STYLE[donor.standardCategory]
                            )}
                          >
                            {he ? catMeta.labelHe : catMeta.labelEn}
                          </span>
                          {donor.isStateOrgan && donor.parentEntityNameHe && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-300">
                              <Landmark className="h-2.5 w-2.5" />
                              {he ? donor.parentEntityNameHe : donor.parentEntityNameEn}
                            </span>
                          )}
                          {donor.rawVariantCount > 1 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-[rgb(24,24,24)] px-2 py-0.5 text-[10px] text-neutral-300 tabular-nums">
                              <GitMerge className="h-2.5 w-2.5 text-sky-400" />
                              {he
                                ? `${donor.rawVariantCount} כתיבים`
                                : `${donor.rawVariantCount} spellings`}
                            </span>
                          )}
                          {donor.hasOfficialTypeConflict && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300"
                              title={donor.officialTypesReported.join(" | ")}
                            >
                              <AlertTriangle className="h-2.5 w-2.5" />
                              {he
                                ? `${donor.officialTypesReported.length} סיווגי רשם`
                                : `${donor.officialTypesReported.length} official types`}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="mt-4 grid grid-cols-3 gap-2 text-center tabular-nums">
                          <div>
                            <div className="text-sm font-semibold">
                              {formatCurrency(donor.headlineTotalILS, "ILS", localeStr)}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {he ? "סה״כ KPI" : "KPI Total"}
                            </div>
                          </div>
                          <div>
                            <div className="text-sm font-semibold">{donor.donationCount}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {he ? "דיווחים" : "Filings"}
                            </div>
                          </div>
                          <div>
                            <div className="text-sm font-semibold">{donor.recipientCount}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {he ? "ארגונים" : "Orgs"}
                            </div>
                          </div>
                        </div>

                        {donor.topRecipientName && (
                          <div className="mt-3 border-t border-border/70 pt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span className="truncate">
                              {he ? "נמען מוביל: " : "Top NGO: "}
                              <span className="text-neutral-300">{donor.topRecipientName}</span>
                            </span>
                            <span className="tabular-nums shrink-0 text-neutral-200 font-medium">
                              {donor.topRecipientSharePct.toFixed(0)}% · HHI {donor.recipientHHI}
                            </span>
                          </div>
                        )}
                      </div>
                    </Card>
                  </Link>
                </MotionCardWrapper>
              )
            })}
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
        </>
      )}

      <CardDisclaimer />
    </div>
  )
}

export default function DonorsPage() {
  return (
    <DataProvider>
      <DonorsContent />
    </DataProvider>
  )
}
