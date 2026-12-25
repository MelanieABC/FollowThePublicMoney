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
  AlertCircle,
  Globe,
  Landmark,
  Info,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type ViewMode = "by-country" | "by-donor"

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

function DonorsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const [viewMode, setViewMode] = useState<ViewMode>("by-country")
  const [includeOutliers, setIncludeOutliers] = useState(false)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [categoryFilter, setCategoryFilter] = useState<StandardFunderCategory | "">("")
  const pageSize = 21

  const activeDonations = useMemo(
    () => (includeOutliers ? donations : excludeStructuralOutliers(donations)),
    [donations, includeOutliers]
  )

  const donorProfiles = useMemo(() => {
    return Array.from(computeDonorForensicIndex(activeDonations).values()).sort(
      (a, b) => b.headlineTotalILS - a.headlineTotalILS
    )
  }, [activeDonations])

  const parentRollups = useMemo(
    () => computeStandardizationAudit(activeDonations).parentRollups,
    [activeDonations]
  )

  const filteredDonors = useMemo(() => {
    let result = donorProfiles
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(
        (d) =>
          d.nameHe.toLowerCase().includes(q) ||
          d.nameEn.toLowerCase().includes(q) ||
          d.rawVariants.some((v) => v.rawName.toLowerCase().includes(q)) ||
          (d.parentEntityNameHe?.toLowerCase().includes(q) ?? false)
      )
    }
    if (categoryFilter) {
      result = result.filter((d) => d.standardCategory === categoryFilter)
    }
    return result
  }, [donorProfiles, search, categoryFilter])

  const filteredParents = useMemo(() => {
    if (!search.trim()) return parentRollups
    const q = search.trim().toLowerCase()
    return parentRollups.filter(
      (p) =>
        p.nameHe.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.organs.some(
          (o) => o.nameHe.toLowerCase().includes(q) || o.nameEn.toLowerCase().includes(q)
        )
    )
  }, [parentRollups, search])

  const totalPages = Math.ceil(filteredDonors.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const paginated = filteredDonors.slice(startIndex, startIndex + pageSize)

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
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">{error}</p>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 space-y-6" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header */}
      <FadeInSection index={0} className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {he ? "מי מממן" : "Who Funds"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {he
              ? "מדינות וגופים זרים שמימנו עמותות בישראל — ללא פיצויי השואה ושגיאת הדיווח כברירת מחדל."
              : "Foreign states and entities funding Israeli NGOs — excluding Holocaust restitution and suspected reporting errors by default."}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-[rgb(16,16,16)] p-1">
          <button
            type="button"
            onClick={() => setViewMode("by-country")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "by-country"
                ? "bg-sky-500/20 text-sky-300"
                : "text-muted-foreground hover:text-white"
            )}
          >
            <Landmark className="h-3.5 w-3.5" />
            {he ? "לפי מדינות (כולל משרדים)" : "By State (incl. agencies)"}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("by-donor")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "by-donor"
                ? "bg-blue-500/20 text-blue-300"
                : "text-muted-foreground hover:text-white"
            )}
          >
            <User className="h-3.5 w-3.5" />
            {he ? "כל גוף בנפרד" : "Each Entity Separately"}
          </button>
        </div>
      </FadeInSection>

      {/* Search & simple controls */}
      <FadeInSection index={1} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] max-w-md flex-1">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={he ? "חיפוש מדינה, ממשלה או קרן..." : "Search country, government, or fund..."}
              className="w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              dir={isRTL ? "rtl" : "ltr"}
            />
          </div>

          {viewMode === "by-donor" && (
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as StandardFunderCategory | "")
                setPage(1)
              }}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">{he ? "כל סוגי הגופים" : "All funder types"}</option>
              {(Object.keys(SIMPLE_CATEGORY_LABEL) as StandardFunderCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {he ? SIMPLE_CATEGORY_LABEL[cat].he : SIMPLE_CATEGORY_LABEL[cat].en}
                </option>
              ))}
            </select>
          )}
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
      </FadeInSection>

      {/* View 1: By Country / Sovereign State */}
      {viewMode === "by-country" ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-lg border border-border bg-[rgb(14,14,14)] px-3.5 py-2.5 text-xs text-muted-foreground">
            <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
            <p>
              {he
                ? "כאן רואים כמה תרמה כל מדינה דרך כלל משרדיה, שגרירויותיה וסוכנויות הסיוע שלה יחד. קרנות פוליטיות וארגונים כנסייתיים עצמאיים אינם מעורבבים בסכום המדינה — ניתן לראות אותם בלשונית \"כל גוף בנפרד\"."
                : "Totals combine each state's ministries, embassies, and official aid agencies. Independent political foundations and church agencies are kept separate under \"Each Entity Separately\"."}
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
                          ? `מימנה ${p.recipientCount} עמותות · ${p.donationCount.toLocaleString(localeStr)} דיווחים`
                          : `Funded ${p.recipientCount} NGOs · ${p.donationCount.toLocaleString(localeStr)} filings`}
                      </p>
                    </div>
                    <div className="text-end shrink-0 text-lg font-bold tabular-nums text-sky-400">
                      {formatCurrency(p.totalAmountILS, "ILS", localeStr)}
                    </div>
                  </div>

                  {p.organs.length > 1 && (
                    <div className="space-y-1.5 border-t border-border/70 pt-3">
                      <p className="text-[11px] text-muted-foreground">
                        {he ? "דרך הזרועות הממשלתיות:" : "Through state organs:"}
                      </p>
                      {p.organs.slice(0, 5).map((organ) => (
                        <Link
                          key={organ.id}
                          href={`/donors/${encodeURIComponent(organ.id)}`}
                          className="flex items-center justify-between gap-2 text-xs rounded px-1.5 py-0.5 -mx-1.5 hover:bg-accent/50 transition-colors"
                        >
                          <span className="truncate text-neutral-300 hover:text-blue-300">
                            {he ? organ.nameHe : organ.nameEn}
                          </span>
                          <span className="tabular-nums text-white font-medium shrink-0">
                            {formatCurrency(organ.amountILS, "ILS", localeStr)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </Card>
              </MotionCardWrapper>
            ))}
          </div>
        </div>
      ) : (
        /* View 2: Each donor entity separately */
        <>
          <p className="text-sm text-muted-foreground tabular-nums">
            {he
              ? `${formatNumber(filteredDonors.length, "he-IL")} גופים תורמים`
              : `${formatNumber(filteredDonors.length, "en-US")} funding entities`}
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginated.map((donor, idx) => {
              const cat = SIMPLE_CATEGORY_LABEL[donor.standardCategory]
              return (
                <MotionCardWrapper key={donor.donorId} index={idx} liftPx={3}>
                  <Link href={`/donors/${encodeURIComponent(donor.donorId)}`} className="block h-full">
                    <Card
                      elevate={false}
                      className="group p-4 h-full flex flex-col justify-between cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 hover:border-blue-500/45 hover:bg-[rgb(24,24,24)]"
                    >
                      <div>
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 shrink-0">
                            {donor.country ? (
                              <span className="text-lg">{getCountryFlag(donor.country)}</span>
                            ) : (
                              <User className="h-5 w-5 text-blue-500" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium truncate group-hover:text-blue-300 transition-colors">
                              {he ? donor.nameHe : donor.nameEn}
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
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
                      </div>

                      <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                        <div className="flex items-baseline justify-between gap-2 tabular-nums">
                          <span className="text-base font-semibold text-white">
                            {formatCurrency(donor.headlineTotalILS, "ILS", localeStr)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {he
                              ? `${donor.recipientCount} עמותות`
                              : `${donor.recipientCount} NGOs`}
                          </span>
                        </div>
                        {donor.topRecipientName && donor.topRecipientSharePct >= 50 && (
                          <p className="text-xs text-muted-foreground truncate">
                            {he
                              ? `${donor.topRecipientSharePct.toFixed(0)}% הלך ל${donor.topRecipientName}`
                              : `${donor.topRecipientSharePct.toFixed(0)}% went to ${donor.topRecipientName}`}
                          </p>
                        )}
                      </div>
                    </Card>
                  </Link>
                </MotionCardWrapper>
              )
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {he
                  ? `עמוד ${page} מתוך ${totalPages}`
                  : `Page ${page} of ${totalPages}`}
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
