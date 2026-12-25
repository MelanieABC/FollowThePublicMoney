"use client"

import { useState } from "react"
import { useLocale } from "@/lib/i18n/locale-context"
import { Card } from "@/components/ui/card"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import Link from "next/link"
import {
  Search,
  Building2,
  Users,
  Globe,
  Briefcase,
  Crown,
  FileText,
  DollarSign,
  ExternalLink,
  Database,
  Loader2,
  Zap,
  Scale,
} from "lucide-react"

// ── Types ─────────────────────────────────────────────

interface SearchHit {
  category: string
  categoryHe: string
  source: string
  sourceUrl: string
  items: Record<string, unknown>[]
}

interface SuperSearchResult {
  query: string
  hits: SearchHit[]
  totalItems: number
}

// ── Category icons & colors ─────────────────────────────

const CATEGORY_META: Record<string, { icon: typeof Search; color: string }> = {
  "NGO CEO": { icon: Users, color: "text-rose-400 bg-rose-500/10" },
  "Organization (guidestar)": { icon: Building2, color: "text-emerald-400 bg-emerald-500/10" },
  "Foreign Donations": { icon: Globe, color: "text-amber-400 bg-amber-500/10" },
  "Public Company Officer": { icon: Briefcase, color: "text-blue-400 bg-blue-500/10" },
  "Government Company": { icon: Crown, color: "text-orange-400 bg-orange-500/10" },
  "Government Support": { icon: DollarSign, color: "text-green-400 bg-green-500/10" },
  "Government Contracts": { icon: FileText, color: "text-cyan-400 bg-cyan-500/10" },
  "US Nonprofit (IRS 990)": { icon: Scale, color: "text-indigo-400 bg-indigo-500/10" },
}

function getCategoryMeta(cat: string) {
  return CATEGORY_META[cat] ?? { icon: Search, color: "text-zinc-400 bg-zinc-500/10" }
}

// ── Page ────────────────────────────────────────────────

export default function SuperSearchPage() {
  const { locale, isRTL } = useLocale()
  const [query, setQuery] = useState("")
  const [result, setResult] = useState<SuperSearchResult | null>(null)
  const [loading, setLoading] = useState(false)

  const localeStr = locale === "he" ? "he-IL" : "en-US"

  async function handleSearch() {
    const q = query.trim()
    if (!q) return
    setLoading(true)
    setResult(null)
    try {
      const res = await fetch(`/api/super-search?q=${encodeURIComponent(q)}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setResult(data.result ?? null)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const examples = [
    "טל שטיינר",
    "קרן שיתוף תורמים",
    "בצלם",
    "New Israel Fund",
    "USAID",
    "European Union",
    "ליאור ראובן עמיחי",
    "שלום עכשיו",
  ]

  return (
    <div className="p-4 sm:p-6 space-y-6" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-500/10 shrink-0">
            <Zap className="h-5 w-5 text-cyan-500" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {locale === "he" ? "חיפוש חוצה-מאגרים" : "Cross-Database Search"}
          </h1>
        </div>
        <p className="text-muted-foreground ps-[52px]">
          {locale === "he"
            ? "שם אחד — כל המאגרים בו-זמנית: עמותות, תרומות זרות, חברות ציבוריות, חברות ממשלתיות, התקשרויות, IRS 990"
            : "One name — all databases simultaneously: NGOs, foreign donations, public companies, gov companies, contracts, IRS 990"}
        </p>
      </div>

      {/* Search box */}
      <Card className="p-6">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute start-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder={locale === "he" ? "הקלד שם אדם, ארגון, או גורם מממן..." : "Enter a person, org, or entity name..."}
              className="w-full rounded-xl border border-border bg-background ps-12 pe-4 py-3.5 text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={loading || !query.trim()}
            className="px-6 py-3.5 rounded-xl bg-cyan-500 text-white font-medium hover:bg-cyan-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            {locale === "he" ? "חפש" : "Search"}
          </button>
        </div>

        {/* Quick examples */}
        {!result && !loading && (
          <div className="mt-4">
            <p className="text-xs text-muted-foreground mb-2">
              {locale === "he" ? "דוגמאות:" : "Examples:"}
            </p>
            <div className="flex flex-wrap gap-2">
              {examples.map((ex) => (
                <button
                  key={ex}
                  onClick={() => { setQuery(ex); }}
                  className="text-xs px-3 py-1.5 rounded-lg bg-muted/40 text-muted-foreground hover:text-cyan-400 hover:bg-cyan-500/10 transition-colors border border-transparent hover:border-cyan-500/30"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Sources info */}
        <div className="mt-4 flex items-center gap-2 text-[10px] text-muted-foreground flex-wrap">
          <Database className="h-3 w-3" />
          <span>10 {locale === "he" ? "מאגרים:" : "databases:"}</span>
          <span className="text-emerald-400">guidestar</span>·
          <span className="text-amber-400">data.gov.il</span>·
          <span className="text-blue-400">TASE officers</span>·
          <span className="text-orange-400">gov_companies</span>·
          <span className="text-green-400">raw_supports</span>·
          <span className="text-cyan-400">contract_spending</span>·
          <span className="text-pink-400">procurement_tenders</span>·
          <span className="text-lime-400">government_decisions</span>·
          <span className="text-indigo-400">ProPublica IRS</span>
        </div>
      </Card>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <Loader2 className="h-8 w-8 text-cyan-400 animate-spin" />
          <p className="text-muted-foreground">
            {locale === "he" ? "מחפש ב-9 מאגרים..." : "Searching 9 databases..."}
          </p>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              {locale === "he"
                ? `${formatNumber(result.totalItems, localeStr)} תוצאות ב-${result.hits.length} מאגרים עבור "${result.query}"`
                : `${formatNumber(result.totalItems, localeStr)} results across ${result.hits.length} databases for "${result.query}"`}
            </p>
          </div>

          {result.hits.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Search className="h-10 w-10 text-muted-foreground" />
              <p className="text-muted-foreground">
                {locale === "he" ? "לא נמצאו תוצאות" : "No results found"}
              </p>
            </div>
          )}

          {result.hits.map((hit, hitIdx) => {
            const meta = getCategoryMeta(hit.category)
            const Icon = meta.icon
            const [iconColor, bgColor] = meta.color.split(" ")

            return (
              <Card key={hitIdx} className="overflow-hidden">
                {/* Category header */}
                <div className="flex items-center gap-3 p-4 border-b border-border">
                  <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg shrink-0", bgColor)}>
                    <Icon className={cn("h-4 w-4", iconColor)} />
                  </div>
                  <div className="flex-1">
                    <span className="font-semibold text-sm">{hit.categoryHe}</span>
                    <span className="text-xs text-muted-foreground ms-2">({hit.items.length})</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <Database className="h-2.5 w-2.5" />
                    {hit.source}
                  </span>
                </div>

                {/* Items */}
                <div className="divide-y divide-border">
                  {hit.items.slice(0, 15).map((item, itemIdx) => (
                    <div key={itemIdx} className="px-4 py-2.5 text-sm hover:bg-accent/20 transition-colors">
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {Object.entries(item).map(([key, val]) => {
                          if (val === null || val === undefined || val === "") return null
                          const isAmount = key === "amount" || key === "turnover" || key === "totalPaid" || key === "volume" || key === "total_paid" || key === "income" || key === "assets"
                          const isLink = key === "orgId" || key === "entityId"

                          return (
                            <span key={key} className="inline-flex items-center gap-1">
                              <span className="text-[10px] text-muted-foreground">{key}:</span>
                              {isLink ? (
                                <Link href={`/organizations/${val}`} className="text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5">
                                  {String(val)} <ExternalLink className="h-2.5 w-2.5" />
                                </Link>
                              ) : isAmount ? (
                                <span className="font-semibold text-amber-400 tabular-nums">
                                  {typeof val === "number" ? formatCurrency(val, "ILS", localeStr) : String(val)}
                                </span>
                              ) : (
                                <span className="font-medium">
                                  {typeof val === "boolean" ? (val ? "✓" : "✗") : String(val)}
                                </span>
                              )}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                  {hit.items.length > 15 && (
                    <div className="px-4 py-2 text-xs text-muted-foreground">
                      +{hit.items.length - 15} {locale === "he" ? "תוצאות נוספות" : "more results"}
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Footer */}
      <p className="text-xs text-muted-foreground border-t border-border pt-4">
        {locale === "he"
          ? "כל תוצאה מקושרת למקור הנתונים המקורי שלה. אין עיבוד, אין פרשנות — רק הצלבה ישירה בין מאגרים רשמיים."
          : "Every result links to its original data source. No processing, no interpretation — direct cross-reference between official databases."}
      </p>
    </div>
  )
}
