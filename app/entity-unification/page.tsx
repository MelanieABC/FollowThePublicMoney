"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { useLocale } from "@/lib/i18n/locale-context"
import { useData } from "@/lib/data/data-provider"
import { computeStandardizationAudit } from "@/lib/data/forensic-metrics"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { getCountryLabel, getCountryFlag } from "@/lib/data/countries"
import { exportToCSV } from "@/lib/csv-export"
import { Skeleton } from "@/components/ui/skeleton"
import { Card } from "@/components/ui/card"
import { motion, AnimatePresence } from "motion/react"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"
import { EASE_SETTLE } from "@/lib/motion/variants"
import { TableDisclaimer } from "@/components/legal/legal-components"
import {
  Search,
  Download,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Layers,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  GitMerge,
  Eye,
  EyeOff,
  ShieldCheck,
  Scale,
  Building2,
  FileCheck2,
  ExternalLink,
  Info,
} from "lucide-react"

interface EntityGroup {
  canonicalId: string
  canonicalNameEn: string
  canonicalNameHe: string
  countryId: string | null
  type: string
  parentId?: string
  aliases: string[]
  totalAmountILS: number
  donationCount: number
  recipientOrgNumbers: string[]
}

interface ImpactStats {
  totalUniqueRawNames: number
  totalCanonicalEntities: number
  entitiesWithMultipleAliases: number
  totalAliasesUnified: number
  reductionPercent: number
}

interface DisambiguatedPair {
  id: string
  nameA: { en: string; he: string; country: string | null; type: string }
  nameB: { en: string; he: string; country: string | null; type: string }
  similarityScore: number
  relationship: "distinct_entities" | "same_canonical" | "parent_child"
  distinguishingCriteriaHe: string
  distinguishingCriteriaEn: string
  amountAILS: number
  amountBILS: number
  recipientCountA: number
  recipientCountB: number
}

interface ZeroDonationSummary {
  totalZeroFilings: number
  uniqueOrganizationsDeclaringZero: number
  commonZeroPhrases: { phrase: string; count: number }[]
  filingYears: number[]
  legalContextHe: string
  legalContextEn: string
  sampleOrgs: { orgNumber: string; orgName: string; year: number; rawText: string }[]
}

interface LookupResult {
  query: string
  isZeroDonationPhrase: boolean
  matchedCanonical: {
    id: string
    nameEn: string
    nameHe: string
    countryId: string | null
    type: string
    totalAmountILS: number
    donationCount: number
    recipientCount: number
    aliases: string[]
  } | null
  similarNonDonors: {
    id: string
    nameEn: string
    nameHe: string
    countryId: string | null
    type: string
    similarityScore: number
    whyDifferentHe: string
    whyDifferentEn: string
  }[]
  recipientOrgs: {
    orgNumber: string
    orgName: string
    totalAmountILS: number
    years: number[]
  }[]
}

type TabMode = "disambiguation" | "unification" | "zero_donations"
type SortField = "totalAmountILS" | "aliases" | "donationCount"

export default function EntityUnificationPage() {
  const { locale, isRTL } = useLocale()
  const { donations } = useData()
  const isHe = locale === "he"
  const localeStr = isHe ? "he-IL" : "en-US"

  const standardizationAudit = useMemo(
    () => (donations.length > 0 ? computeStandardizationAudit(donations) : null),
    [donations]
  )

  // Main state
  const [activeTab, setActiveTab] = useState<TabMode>("disambiguation")
  const [groups, setGroups] = useState<EntityGroup[]>([])
  const [impact, setImpact] = useState<ImpactStats | null>(null)
  const [distinctPairs, setDistinctPairs] = useState<DisambiguatedPair[]>([])
  const [zeroDonations, setZeroDonations] = useState<ZeroDonationSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filter / Search states
  const [search, setSearch] = useState("")
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [sortField, setSortField] = useState<SortField>("totalAmountILS")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [onlyMultiAlias, setOnlyMultiAlias] = useState(false)

  // Interactive Live Lookup state
  const [lookupQuery, setLookupQuery] = useState("")
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch("/api/entity-unification").then((r) => r.json()),
      fetch("/api/donor-disambiguation").then((r) => r.json()),
    ])
      .then(([unifData, disambigData]) => {
        if (unifData.error) throw new Error(unifData.error)
        setGroups(unifData.groups || [])
        setImpact(unifData.impact || null)

        if (disambigData.distinctEntities) {
          setDistinctPairs(disambigData.distinctEntities)
        }
        if (disambigData.zeroDonations) {
          setZeroDonations(disambigData.zeroDonations)
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  // Live lookup handler with debounce
  useEffect(() => {
    const q = lookupQuery.trim()
    if (!q || q.length < 2) {
      setLookupResult(null)
      return
    }

    const timer = setTimeout(() => {
      setLookupLoading(true)
      fetch(`/api/donor-disambiguation?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((data) => {
          setLookupResult(data)
        })
        .catch((err) => console.error("Lookup error:", err))
        .finally(() => setLookupLoading(false))
    }, 250)

    return () => clearTimeout(timer)
  }, [lookupQuery])

  const filteredGroups = useMemo(() => {
    let result = groups

    if (onlyMultiAlias) {
      result = result.filter((g) => g.aliases.length > 1)
    }

    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (g) =>
          g.canonicalNameEn.toLowerCase().includes(q) ||
          g.canonicalNameHe.includes(q) ||
          g.aliases.some((a) => a.toLowerCase().includes(q))
      )
    }

    result = [...result].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1
      if (sortField === "aliases") return (a.aliases.length - b.aliases.length) * dir
      if (sortField === "donationCount") return (a.donationCount - b.donationCount) * dir
      return (a.totalAmountILS - b.totalAmountILS) * dir
    })

    return result
  }, [groups, search, sortField, sortDir, onlyMultiAlias])

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDir("desc")
    }
  }

  const handleExportAll = () => {
    const rows: (string | number)[][] = []
    for (const g of filteredGroups) {
      for (const alias of g.aliases) {
        rows.push([
          g.canonicalNameEn,
          g.canonicalNameHe,
          alias,
          g.countryId ? getCountryLabel(g.countryId, "en") : "",
          g.type,
          g.totalAmountILS,
          g.donationCount,
          g.aliases.length,
          "data.gov.il resource 35cb40b5",
        ])
      }
    }
    exportToCSV({
      filename: "donor-disambiguation-unification",
      headers: [
        "Canonical Name (EN)",
        "Canonical Name (HE)",
        "Raw Name Alias",
        "Country",
        "Type",
        "Total Amount (ILS)",
        "Donation Count",
        "# Aliases",
        "Source",
      ],
      rows,
    })
  }

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-10 w-full max-w-md" />
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 p-6">
        <AlertTriangle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">{error}</p>
      </div>
    )
  }

  const fmt = (n: number) => formatCurrency(n, "ILS", localeStr)

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <FadeInSection index={0} className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <GitMerge className="h-6 w-6 text-blue-500" />
          {isHe ? "זיהוי תורמים והבדלת שמות דומים" : "Donor Disambiguation & Resolution"}
        </h1>
        <p className="text-muted-foreground max-w-3xl text-sm leading-relaxed">
          {isHe
            ? "מערכת פורנזית לזיהוי זהויות תורמים: איחוד וריאציות כתיב (עברית/אנגלית/קיצורים), הבדלה ראייתית בין תורמים בעלי שמות דומים שאינם אותו גוף, ובידוד הצהרות סטטוטוריות על אי-קבלת תרומה (אי-תורמים)."
            : "Forensic entity resolution suite: unifies transliterations and spelling variants, explicitly disambiguates look-alike entities to prevent misattribution, and isolates statutory non-donation declarations."}
        </p>
      </FadeInSection>

      <TableDisclaimer />

      {/* Live Standardization Coverage & Official Type Audit Strip */}
      {standardizationAudit && (
        <FadeInSection index={1} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-3.5">
            <p className="text-[11px] text-muted-foreground">
              {isHe ? "כיסוי סטנדרטיזציה (לפי ₪)" : "Standardization Coverage (ILS)"}
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-400">
              {standardizationAudit.coverageByAmountPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {isHe
                ? `${standardizationAudit.coverageByRowsPct.toFixed(1)}% מהשורות ממופות לכלל מפורש`
                : `${standardizationAudit.coverageByRowsPct.toFixed(1)}% of rows matched to explicit rules`}
            </p>
          </Card>
          <Card className="p-3.5">
            <p className="text-[11px] text-muted-foreground">
              {isHe ? "אי-אחידות בסיווג הרשמי (data.gov.il)" : "Official Register Type Discrepancy"}
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-amber-300">
              {standardizationAudit.officialTypeAudit.inconsistentRowPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {isHe
                ? `${standardizationAudit.officialTypeAudit.inconsistentDonorCount.toLocaleString(localeStr)} כתיבים עם יותר מסיווג רשמי אחד`
                : `${standardizationAudit.officialTypeAudit.inconsistentDonorCount.toLocaleString(localeStr)} spellings with multiple official types`}
            </p>
          </Card>
          <Card className="p-3.5">
            <p className="text-[11px] text-muted-foreground">
              {isHe ? "מדינות וגופי-אם ממלכתיים" : "Parent State / Supranational Rollups"}
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-sky-400">
              {standardizationAudit.parentRollups.length}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {isHe ? "ללא איחוד שגוי של קרנות עצמאיות" : "Independent foundations kept distinct"}
            </p>
          </Card>
          <Card className="p-3.5">
            <p className="text-[11px] text-muted-foreground">
              {isHe ? "שורות ללא כלל (שמורות גולמיות)" : "Unmatched Rows (Preserved Verbatim)"}
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-neutral-200">
              {standardizationAudit.unmatchedRowCount.toLocaleString(localeStr)}
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {fmt(standardizationAudit.unmatchedAmountILS)}
            </p>
          </Card>
        </FadeInSection>
      )}

      {/* ── LIVE INTERACTIVE DONOR CHECKER ── */}
      <FadeInSection index={1} className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Search className="h-5 w-5 text-blue-400" />
            <h2 className="text-base font-bold text-blue-400">
              {isHe ? "בדיקת זהות תורם והבדלת שמות" : "Live Donor Resolution & Disambiguation Check"}
            </h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {isHe ? "בדיקת וריאציות ואזהרת ישויות דומות" : "Alias mapping & similarity warning"}
          </span>
        </div>

        <div className="relative">
          <input
            type="text"
            value={lookupQuery}
            onChange={(e) => setLookupQuery(e.target.value)}
            placeholder={
              isHe
                ? "הקלד שם תורם, ראשי תיבות, או ביטוי דיווח (למשל: היינריך בל, רוקפלר, USAID, אין תרומה)..."
                : "Type donor name, acronym, or filing phrase (e.g. Böll, Rockefeller, USAID, No donation)..."
            }
            className={cn(
              "w-full rounded-lg border border-[rgb(46,46,46)] bg-[rgb(15,15,15)] py-2.5 ps-3 pe-10",
              "text-sm placeholder:text-muted-foreground text-white",
              "focus:outline-none focus:ring-2 focus:ring-blue-500"
            )}
            dir={isRTL ? "rtl" : "ltr"}
          />
          {lookupLoading && (
            <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground animate-pulse">
              {isHe ? "בודק..." : "Checking..."}
            </span>
          )}
        </div>

        {/* Live Lookup Result Card */}
        <AnimatePresence initial={false}>
        {lookupResult && (
          <motion.div
            key="lookup-result"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_SETTLE }}
            className="mt-4 rounded-lg border border-[rgb(46,46,46)] bg-[rgb(20,20,20)] p-4 space-y-4"
          >
            {lookupResult.isZeroDonationPhrase && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-3">
                <Info className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-amber-300">
                    {isHe ? "זוהה כביטוי הצהרת אפס (אי-תרומה)" : "Identified as a Zero-Donation Declaration"}
                  </p>
                  <p className="text-muted-foreground">
                    {isHe
                      ? "ביטוי זה מוגש על ידי עמותות בדיווח רבעוני לפי סעיף 36א כדי להצהיר שלא נתקבלו תרומות זרות בתקופה הנסקרת. אין מדובר בתורם אמיתי."
                      : "This phrase is filed by NGOs under Section 36A reporting to declare that zero foreign donations were received in the period. It does not represent an actual donor."}
                  </p>
                </div>
              </div>
            )}

            {lookupResult.matchedCanonical ? (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      {lookupResult.matchedCanonical.countryId && (
                        <span>{getCountryFlag(lookupResult.matchedCanonical.countryId)}</span>
                      )}
                      <h3 className="font-bold text-white text-base">
                        {isHe
                          ? lookupResult.matchedCanonical.nameHe
                          : lookupResult.matchedCanonical.nameEn}
                      </h3>
                      <span className="text-xs text-muted-foreground font-mono">
                        · {lookupResult.matchedCanonical.type}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {isHe
                        ? lookupResult.matchedCanonical.nameEn
                        : lookupResult.matchedCanonical.nameHe}
                      {lookupResult.matchedCanonical.countryId &&
                        ` · ${getCountryLabel(lookupResult.matchedCanonical.countryId, locale)}`}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-sm font-bold text-blue-400 tabular-nums">
                      {fmt(lookupResult.matchedCanonical.totalAmountILS)}
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {lookupResult.matchedCanonical.donationCount} {isHe ? "מענקים" : "grants"} ·{" "}
                      {lookupResult.matchedCanonical.recipientCount} {isHe ? "ארגונים" : "orgs"}
                    </div>
                  </div>
                </div>

                {/* Aliases found */}
                {lookupResult.matchedCanonical.aliases.length > 0 && (
                  <div className="text-xs">
                    <span className="text-muted-foreground font-medium">
                      {isHe ? "שמות וריאציה בדיווחים הרשמיים: " : "Reported spelling variations: "}
                    </span>
                    <span className="text-neutral-300">
                      {lookupResult.matchedCanonical.aliases.join(" · ")}
                    </span>
                  </div>
                )}

                {/* Disambiguation warning if similar non-donors exist */}
                {lookupResult.similarNonDonors.length > 0 && (
                  <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-red-400">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        {isHe
                          ? "שים לב — הבדלת שמות דומים (אי-התורמים בישות זו):"
                          : "Disambiguation Notice — Look-Alike Distinct Entities:"}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {lookupResult.similarNonDonors.map((item) => (
                        <div key={item.id} className="text-xs border-t border-red-500/10 pt-1.5">
                          <div className="flex items-center gap-2 font-medium text-neutral-200">
                            <span>{item.nameHe} ({item.nameEn})</span>
                            <span className="text-muted-foreground text-[11px] tabular-nums">
                              · {item.similarityScore}% {isHe ? "דמיון לשוני" : "similarity"}
                            </span>
                          </div>
                          <p className="text-muted-foreground text-[11px] mt-0.5">
                            {isHe ? item.whyDifferentHe : item.whyDifferentEn}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recipient orgs */}
                {lookupResult.recipientOrgs.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs font-semibold text-muted-foreground mb-1.5">
                      {isHe ? "ארגונים ישראליים מקבלים:" : "Israeli recipient organizations:"}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {lookupResult.recipientOrgs.slice(0, 6).map((org) => (
                        <Link
                          key={org.orgNumber}
                          href={`/organizations/${org.orgNumber}`}
                          className="flex items-center justify-between p-2 rounded-lg border border-[rgb(46,46,46)] bg-[rgb(25,25,25)] hover:border-blue-500/40 transition-colors"
                        >
                          <div className="min-w-0 flex-1 pe-2">
                            <p className="text-xs font-medium text-neutral-200 truncate">{org.orgName}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">#{org.orgNumber}</p>
                          </div>
                          <span className="text-xs font-semibold text-blue-400 tabular-nums shrink-0">
                            {fmt(org.totalAmountILS)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              !lookupResult.isZeroDonationPhrase && (
                <p className="text-xs text-muted-foreground">
                  {isHe
                    ? `לא נמצאה ישות תורמת התואמת את המחרוזת "${lookupResult.query}". בדוק איות או חפש לפי ארגון.`
                    : `No donor entity found matching "${lookupResult.query}". Check spelling or search by organization.`}
                </p>
              )
            )}
          </motion.div>
        )}
        </AnimatePresence>
      </FadeInSection>

      {/* ── THREE NAVIGATION TABS (Segmented Control with Framer Motion sliding pill) ── */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[rgb(20,20,20)] border border-[rgb(38,38,38)] rounded-xl w-fit">
        {(
          [
            {
              id: "disambiguation" as const,
              icon: Scale,
              iconCls: "text-blue-400",
              labelHe: "הבדלת שמות דומים",
              labelEn: "Disambiguated Distinct Entities",
            },
            {
              id: "unification" as const,
              icon: GitMerge,
              iconCls: "text-emerald-400",
              labelHe: "איחוד וריאציות תורמים",
              labelEn: "Canonical Donor Clusters",
            },
            {
              id: "zero_donations" as const,
              icon: FileCheck2,
              iconCls: "text-amber-400",
              labelHe: "הצהרות אי-תרומה (אי-תורמים)",
              labelEn: "Zero-Donation Filings",
            },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id
          const TabIcon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap",
                isActive ? "text-white" : "text-muted-foreground hover:text-white"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="entity-unification-active-tab"
                  transition={{ duration: 0.2, ease: EASE_SETTLE }}
                  className="absolute inset-0 rounded-lg bg-[rgb(35,35,35)] shadow-sm"
                />
              )}
              <span className="relative z-10 inline-flex items-center">
                <TabIcon className={cn("h-3.5 w-3.5 me-1.5", tab.iconCls)} />
                {isHe ? tab.labelHe : tab.labelEn}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── TAB 1: DISAMBIGUATION (Distinct Look-Alike Donors) ── */}
      {activeTab === "disambiguation" && (
        <motion.div
          key="tab-disambiguation"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_SETTLE }}
          className="space-y-4"
        >
          <div className="rounded-xl border border-[rgb(38,38,38)] bg-[rgb(15,15,15)] p-5">
            <h2 className="text-base font-bold text-white mb-1">
              {isHe ? "הבדלה בין ישויות בעלות שמות דומים (מניעת ייחוס שגוי)" : "Disambiguating Similar Donor Names"}
            </h2>
            <p className="text-xs text-muted-foreground max-w-3xl leading-relaxed">
              {isHe
                ? "במחקר פיננסי ציבורי קיימת סכנה חמורה של מיזוג מוטעה בין גופים ששמם נשמע דומה אך הם ארגונים עצמאיים ונפרדים לחלוטין (כגון קרנות פוליטיות גרמניות יריבות, קרנות משפחתיות שונות, או מוסד ממלכתי מול ארגון אזרחי). להלן מפת ההבדלה הפורנזית והקריטריונים המבדילים:"
                : "In public finance investigations, there is high risk of erroneous conflation between entities with similar names that are legally and operationally distinct. Below is the evidentiary disambiguation index:"}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {distinctPairs.map((pair, idx) => (
              <MotionCardWrapper key={pair.id} index={idx} liftPx={3}>
                <div className="h-full rounded-xl border border-[rgb(38,38,38)] bg-[rgb(20,20,20)] p-5 space-y-4 transition-[border-color,box-shadow,background-color] duration-200 hover:border-blue-500/45 hover:bg-[rgb(23,23,23)] hover:shadow-xl hover:shadow-black/50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-400 tabular-nums">
                      {pair.similarityScore}% {isHe ? "דמיון פונטי/טקסטואלי" : "textual similarity"}
                    </span>
                    <span className="text-xs text-emerald-400 font-medium">
                      {isHe ? "מאומת: ישויות נפרדות" : "Verified: Distinct Entities"}
                    </span>
                  </div>

                  {/* Side-by-side entities comparison */}
                  <div className="grid grid-cols-2 gap-3 border-y border-[rgb(38,38,38)] py-3">
                    {/* Entity A */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        {pair.nameA.country && <span>{getCountryFlag(pair.nameA.country)}</span>}
                        <p className="text-xs font-bold text-white truncate">{pair.nameA.he}</p>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">{pair.nameA.en}</p>
                      <p className="text-xs font-semibold text-blue-400 tabular-nums">
                        {fmt(pair.amountAILS)}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {pair.recipientCountA} {isHe ? "ארגונים מקבלים" : "recipients"}
                      </p>
                    </div>

                    {/* Entity B */}
                    <div className="space-y-1 border-s border-[rgb(38,38,38)] ps-3">
                      <div className="flex items-center gap-1.5">
                        {pair.nameB.country && <span>{getCountryFlag(pair.nameB.country)}</span>}
                        <p className="text-xs font-bold text-white truncate">{pair.nameB.he}</p>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">{pair.nameB.en}</p>
                      <p className="text-xs font-semibold text-blue-400 tabular-nums">
                        {fmt(pair.amountBILS)}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {pair.recipientCountB} {isHe ? "ארגונים מקבלים" : "recipients"}
                      </p>
                    </div>
                  </div>

                  {/* Distinguishing criteria */}
                  <div className="text-xs space-y-1">
                    <span className="font-semibold text-neutral-300">
                      {isHe ? "קריטריון הבדלה ראייתי: " : "Evidentiary Distinguishing Criteria: "}
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      {isHe ? pair.distinguishingCriteriaHe : pair.distinguishingCriteriaEn}
                    </p>
                  </div>
                </div>
              </MotionCardWrapper>
            ))}
          </div>
        </motion.div>
      )}

      {/* ── TAB 2: UNIFICATION (Canonical Clusters & Before/After) ── */}
      {activeTab === "unification" && (
        <motion.div
          key="tab-unification"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_SETTLE }}
          className="space-y-6"
        >
          {/* Before vs After Impact */}
          {impact && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
              <h2 className="text-base font-bold text-amber-400 flex items-center gap-2 mb-4">
                <Layers className="h-5 w-5" />
                {isHe ? "השפעת איחוד הזהויות: לפני מול אחרי" : "Entity Unification Impact: Before vs After"}
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Card className="p-4 border-red-500/20 bg-red-500/5">
                  <div className="text-xs text-muted-foreground mb-1">
                    {isHe ? "לפני: שמות גולמיים מפוצלים" : "Before: Raw Split Names"}
                  </div>
                  <div className="text-2xl font-bold text-red-400 tabular-nums">
                    {formatNumber(impact.totalUniqueRawNames, localeStr)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {isHe ? "נראים כארגונים זרים שונים" : "Appear as separate donors"}
                  </div>
                </Card>

                <Card className="p-4 border-emerald-500/20 bg-emerald-500/5">
                  <div className="text-xs text-muted-foreground mb-1">
                    {isHe ? "אחרי: ישויות קנוניות מאומתות" : "After: Real Verified Entities"}
                  </div>
                  <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                    {formatNumber(impact.totalCanonicalEntities, localeStr)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 tabular-nums">
                    {isHe ? `צמצום כפילויות של ${impact.reductionPercent}%` : `${impact.reductionPercent}% deduplication`}
                  </div>
                </Card>

                <Card className="p-4 border-amber-500/20 bg-amber-500/5">
                  <div className="text-xs text-muted-foreground mb-1">
                    {isHe ? "ישויות עם ריבוי שמות" : "Multi-Alias Entities"}
                  </div>
                  <div className="text-2xl font-bold text-amber-400 tabular-nums">
                    {formatNumber(impact.entitiesWithMultipleAliases, localeStr)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {isHe ? "מופיעות בשפות וקיצורים שונים" : "Reported under varying aliases"}
                  </div>
                </Card>

                <Card className="p-4 border-blue-500/20 bg-blue-500/5">
                  <div className="text-xs text-muted-foreground mb-1">
                    {isHe ? "שמות שאוחדו בהצלחה" : "Raw Names Unified"}
                  </div>
                  <div className="text-2xl font-bold text-blue-400 tabular-nums">
                    {formatNumber(impact.totalAliasesUnified, localeStr)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 tabular-nums">
                    {isHe ? `מתוך ${impact.totalUniqueRawNames} רשומות` : `Out of ${impact.totalUniqueRawNames} rows`}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 gap-3 items-center">
              <div className="relative max-w-md flex-1">
                <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isHe ? "חיפוש תורם או שם גולמי..." : "Search donor or raw name..."}
                  className={cn(
                    "w-full rounded-lg border border-[rgb(46,46,46)] bg-[rgb(15,15,15)] py-2 ps-9 pe-3",
                    "text-sm placeholder:text-muted-foreground text-white",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500"
                  )}
                  dir={isRTL ? "rtl" : "ltr"}
                />
              </div>

              <button
                onClick={() => setOnlyMultiAlias(!onlyMultiAlias)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                  onlyMultiAlias
                    ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                    : "border-[rgb(46,46,46)] text-muted-foreground hover:bg-[rgb(30,30,30)]"
                )}
              >
                {onlyMultiAlias ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {isHe ? "רק בעלי כפילויות" : "Multi-alias only"}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <SortBtn field="totalAmountILS" current={sortField} dir={sortDir} onClick={handleSort}>
                {isHe ? "סכום" : "Amount"}
              </SortBtn>
              <SortBtn field="aliases" current={sortField} dir={sortDir} onClick={handleSort}>
                {isHe ? "שמות" : "Aliases"}
              </SortBtn>
              <SortBtn field="donationCount" current={sortField} dir={sortDir} onClick={handleSort}>
                {isHe ? "תרומות" : "Donations"}
              </SortBtn>

              <button
                onClick={handleExportAll}
                className="flex items-center gap-1.5 rounded-lg border border-[rgb(46,46,46)] px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-[rgb(30,30,30)] hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                {isHe ? "ייצוא CSV" : "Export CSV"}
              </button>
            </div>
          </div>

          {/* Results count */}
          <p className="text-xs text-muted-foreground tabular-nums">
            {isHe
              ? `${formatNumber(filteredGroups.length, localeStr)} ישויות מאומתות`
              : `${formatNumber(filteredGroups.length, localeStr)} verified entities`}
          </p>

          {/* Groups list */}
          <div className="space-y-2">
            {filteredGroups.map((g) => {
              const isExpanded = expandedIds.has(g.canonicalId)
              const hasMultiple = g.aliases.length > 1
              return (
                <div
                  key={g.canonicalId}
                  className={cn(
                    "card-elevate rounded-xl border p-4 bg-[rgb(20,20,20)]",
                    hasMultiple
                      ? "border-amber-500/20 hover:border-amber-500/45"
                      : "border-[rgb(38,38,38)] hover:border-[rgb(68,68,68)]"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {g.countryId && (
                          <span className="text-base">{getCountryFlag(g.countryId)}</span>
                        )}
                        <h3 className="font-semibold text-white truncate">
                          {isHe ? g.canonicalNameHe : g.canonicalNameEn}
                        </h3>
                        <span className="text-xs text-muted-foreground font-mono">
                          · {g.type.replace("_", " ")}
                        </span>
                        {hasMultiple && (
                          <span className="text-xs font-semibold text-amber-400 tabular-nums">
                            · {g.aliases.length} {isHe ? "שמות מדווחים" : "reported names"}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {isHe ? g.canonicalNameEn : g.canonicalNameHe}
                        {g.countryId && ` · ${getCountryLabel(g.countryId, locale)}`}
                      </p>
                    </div>

                    <div className="text-end shrink-0">
                      <div className="text-sm font-bold text-white tabular-nums">
                        {fmt(g.totalAmountILS)}
                      </div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {g.donationCount} {isHe ? "מענקים" : "grants"} · {g.recipientOrgNumbers.length}{" "}
                        {isHe ? "ארגונים" : "orgs"}
                      </div>
                    </div>
                  </div>

                  {hasMultiple && (
                    <button
                      onClick={() => toggleExpand(g.canonicalId)}
                      aria-expanded={isExpanded}
                      className="mt-2.5 flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 transition-colors"
                    >
                      {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      {isExpanded
                        ? (isHe ? "הסתר שמות מדווחים" : "Hide aliases")
                        : (isHe
                            ? `הצג ${g.aliases.length} שמות שאוחדו תחת ישות זו`
                            : `Show ${g.aliases.length} aliases unified under this entity`)}
                    </button>
                  )}

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: EASE_SETTLE }}
                        className="mt-3 rounded-lg border border-[rgb(46,46,46)] bg-[rgb(15,15,15)] p-3"
                      >
                        <p className="text-xs font-semibold text-muted-foreground mb-2">
                          {isHe
                            ? `רשימת השמות הגולמיים בדיווחי העמותות שמוזגו ל-${g.canonicalNameHe}:`
                            : `Raw filing names collapsed into ${g.canonicalNameEn}:`}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {g.aliases.map((alias, i) => (
                            <span
                              key={i}
                              className="text-xs font-mono px-2 py-1 rounded bg-[rgb(25,25,25)] border border-[rgb(46,46,46)] text-neutral-300"
                            >
                              {alias}
                            </span>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </motion.div>
      )}

      {/* ── TAB 3: ZERO-DONATIONS AUDIT ("אי-תורמים") ── */}
      {activeTab === "zero_donations" && zeroDonations && (
        <motion.div
          key="tab-zero-donations"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_SETTLE }}
          className="space-y-6"
        >
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5 space-y-3">
            <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
              <FileCheck2 className="h-5 w-5" />
              {isHe ? "בידוד הצהרות אי-תרומה (אי-תורמים סטטוטוריים)" : "Statutory Zero-Donation Declarations"}
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-4xl">
              {isHe ? zeroDonations.legalContextHe : zeroDonations.legalContextEn}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <Card className="p-4 border-[rgb(38,38,38)] bg-[rgb(20,20,20)]">
                <div className="text-xs text-muted-foreground mb-1">
                  {isHe ? "סה״כ דיווחי אי-תרומה במאגר" : "Total Zero Filings"}
                </div>
                <div className="text-2xl font-bold text-amber-400 tabular-nums">
                  {formatNumber(zeroDonations.totalZeroFilings, localeStr)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {isHe ? "שורות שאינן כוללות מימון כספי" : "Records carrying zero funds"}
                </div>
              </Card>

              <Card className="p-4 border-[rgb(38,38,38)] bg-[rgb(20,20,20)]">
                <div className="text-xs text-muted-foreground mb-1">
                  {isHe ? "עמותות שהגישו הצהרות אפס" : "NGOs Filing Zero Declarations"}
                </div>
                <div className="text-2xl font-bold text-white tabular-nums">
                  {formatNumber(zeroDonations.uniqueOrganizationsDeclaringZero, localeStr)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {isHe ? "קיימו את חובת הדיווח הרבעונית" : "Complied with quarterly duty"}
                </div>
              </Card>

              <Card className="p-4 border-[rgb(38,38,38)] bg-[rgb(20,20,20)]">
                <div className="text-xs text-muted-foreground mb-1">
                  {isHe ? "שנות דיווח רשמיות" : "Filing Years"}
                </div>
                <div className="text-sm font-semibold text-neutral-300 mt-2 tabular-nums">
                  {zeroDonations.filingYears.join(", ")}
                </div>
              </Card>
            </div>
          </div>

          {/* Common phrasing */}
          <div className="rounded-xl border border-[rgb(38,38,38)] bg-[rgb(20,20,20)] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              {isHe ? "ניסוחי הצהרות אי-תרומה הנפוצים ביותר במאגר:" : "Common zero-filing phrases:"}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {zeroDonations.commonZeroPhrases.slice(0, 8).map((p, idx) => (
                <div key={idx} className="p-3 rounded-lg border border-[rgb(38,38,38)] bg-[rgb(15,15,15)]">
                  <p className="text-xs font-mono text-neutral-200 truncate">&ldquo;{p.phrase}&rdquo;</p>
                  <p className="text-xs font-semibold text-amber-400 mt-1 tabular-nums">
                    {formatNumber(p.count, localeStr)} {isHe ? "דיווחים" : "filings"}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Sample organizations filing zero */}
          <div className="rounded-xl border border-[rgb(38,38,38)] bg-[rgb(20,20,20)] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              {isHe ? "דוגמאות לעמותות שהגישו הצהרת אי-תרומה סטטוטורית:" : "Sample organizations filing zero-donations:"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {zeroDonations.sampleOrgs.map((org) => (
                <Link
                  key={`${org.orgNumber}-${org.year}`}
                  href={`/organizations/${org.orgNumber}`}
                  className="card-elevate p-3 rounded-lg border border-[rgb(38,38,38)] bg-[rgb(15,15,15)] hover:border-amber-500/45"
                >
                  <p className="text-xs font-medium text-white truncate">{org.orgName}</p>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-1">
                    <span className="font-mono">#{org.orgNumber}</span>
                    <span className="tabular-nums font-mono">{isHe ? `שנת ${org.year}` : `Year ${org.year}`}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  )
}

function SortBtn({
  field,
  current,
  dir,
  onClick,
  children,
}: {
  field: SortField
  current: SortField
  dir: "asc" | "desc"
  onClick: (f: SortField) => void
  children: React.ReactNode
}) {
  const isActive = current === field
  return (
    <button
      onClick={() => onClick(field)}
      className={cn(
        "flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
        isActive
          ? "border-blue-500/50 bg-blue-500/10 text-blue-400"
          : "border-[rgb(46,46,46)] text-muted-foreground hover:bg-[rgb(30,30,30)]"
      )}
    >
      {children}
      {isActive ? (
        dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-50" />
      )}
    </button>
  )
}
