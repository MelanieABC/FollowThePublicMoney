"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { Card } from "@/components/ui/card"
import { NeutralityNote, ReportErrorButton, CardDisclaimer } from "@/components/legal/legal-components"
import { CONTACT_EMAIL } from "@/lib/site-config"
import { computeStandardizationAudit } from "@/lib/data/forensic-metrics"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import { FUNDER_RULES } from "@/lib/data/funder-unification"
import { formatCurrency } from "@/lib/utils"
import type {
  DisambiguatedPair,
  DonorDisambiguationLookupResult,
  ZeroDonationSummary,
} from "@/lib/data/donor-disambiguation"
import {
  BookOpen,
  ShieldCheck,
  GitMerge,
  Database,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Search,
  ChevronDown,
  ChevronUp,
  Split,
} from "lucide-react"

interface SourceRow {
  name: string
  nameHe: string
  descHe: string
  descEn: string
  url: string
}

// Active v1 primary sources only — zero placeholder or unimplemented feeds
const ACTIVE_SOURCES: SourceRow[] = [
  {
    name: "data.gov.il — Foreign Political Entity Donations (35cb40b5)",
    nameHe: "data.gov.il — מאגר תרומות מישויות מדיניות זרות (35cb40b5)",
    descHe: "דיווחים רבעוניים רשמיים לפי חוק חובת גילוי (תשע״א-2011).",
    descEn: "Official quarterly filings under the Foreign Funding Disclosure Law (2011).",
    url: "https://data.gov.il/dataset/foreign-entities-donations",
  },
  {
    name: "data.gov.il — Registrar of Associations & Proper Management (cb12ac14)",
    nameHe: "data.gov.il — רשם העמותות ואישורי ניהול תקין (cb12ac14)",
    descHe: "סטטוס רישום, מטרות העמותה ואישורי ניהול תקין.",
    descEn: "Registration status, organizational goals, and proper-management certificates.",
    url: "https://data.gov.il/dataset/guidestar",
  },
  {
    name: "data.gov.il — Public Estates Allocations (891ae797)",
    nameHe: "data.gov.il — הקצבות מוועדת העיזבונות (891ae797)",
    descHe: "הקצבות ציבוריות לעמותות מוועדת העיזבונות במשרד המשפטים.",
    descEn: "Public allocations to NGOs from the Ministry of Justice Estates Committee.",
    url: "https://data.gov.il/",
  },
  {
    name: "Open Budget & GuideStar (next.obudget.org)",
    nameHe: "מפתח התקציב ו-GuideStar (next.obudget.org)",
    descHe: "תמיכות ממשלתיות, התקשרויות, מחזור כספי שנתי, סעיף 46 ונושאי משרה.",
    descEn: "Government supports, contracts, yearly turnover, Section 46 status, and key officers.",
    url: "https://next.obudget.org/",
  },
  {
    name: "ProPublica Nonprofit Explorer (IRS 990)",
    nameHe: "ProPublica — דוחות IRS 990 בארה״ב",
    descHe: "הצלבה לפי שם מול דוחות מס שנתיים של עמותות-ידידים בארה״ב.",
    descEn: "Name-based cross-reference against annual US IRS Form 990 filings.",
    url: "https://projects.propublica.org/nonprofits/",
  },
]

interface DisambiguationPayload {
  distinctEntities: DisambiguatedPair[]
  zeroDonations: ZeroDonationSummary | null
}

function MethodologyContent() {
  const { donations } = useData()
  const { isRTL, locale } = useLocale()
  const he = isRTL
  const localeStr = locale === "he" ? "he-IL" : "en-US"

  // Live donor lookup state
  const [query, setQuery] = useState("")
  const [lookupResult, setLookupResult] = useState<DonorDisambiguationLookupResult | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)

  // Collapsible technical audit sections
  const [showDisambiguation, setShowDisambiguation] = useState(false)
  const [showStandardizationAudit, setShowStandardizationAudit] = useState(false)
  const [disambiguationData, setDisambiguationData] = useState<DisambiguationPayload | null>(null)

  useEffect(() => {
    if (!showDisambiguation || disambiguationData) return
    let cancelled = false
    fetch("/api/donor-disambiguation")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setDisambiguationData({
            distinctEntities: data.distinctEntities ?? [],
            zeroDonations: data.zeroDonations ?? null,
          })
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [showDisambiguation, disambiguationData])

  const standardizationAudit = useMemo(() => {
    if (!showStandardizationAudit || donations.length === 0) return null
    return computeStandardizationAudit(excludeStructuralOutliers(donations))
  }, [showStandardizationAudit, donations])

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) return
    setLookupLoading(true)
    try {
      const res = await fetch(`/api/donor-disambiguation?q=${encodeURIComponent(trimmed)}`)
      if (res.ok) {
        const data = (await res.json()) as DonorDisambiguationLookupResult
        setLookupResult(data)
      }
    } finally {
      setLookupLoading(false)
    }
  }

  const limitations = he
    ? [
        "תרומות מקומיות ותרומות מתורמים פרטיים בחו״ל אינן מופיעות: החוק מחייב דיווח רק על תרומות מישויות מדיניות זרות (ממשלות, איחוד אירופי, סוכנויות או״ם וגופים הממומנים ברובם בידי מדינה זרה).",
        "זיהוי שמות אינו חסין מטעויות: במרשם הרשמי אותו תורם מופיע לעיתים בעשרות כתיבים שונים. אנו שומרים תמיד את הכתיב המקורי מילה במילה לצד השם המאוחד.",
        "הפרדת חריגים מבניים: פיצויי השואה מגרמניה לוועידת התביעות (ע״ר 580185700) ורשומת רובין פוד / ZeroW (שגיאת דיווח חשודה) מופרדים כברירת מחדל — וניתנים להצגה בכל מסך בלחיצת כפתור.",
        "הצגת נתון אינה האשמה: קבלת מימון זר, תמיכה ממשלתית או קפיצה בתרומות הם עובדות מתועדות בלבד ואינם מעידים על אי-חוקיות.",
      ]
    : [
        "Domestic and private foreign donations are excluded: Israeli law requires quarterly disclosure only for foreign state entities (governments, EU, UN, and primarily state-funded bodies).",
        "Name unification is auditable: filers spell the same foreign donor dozens of ways. We always preserve every verbatim reported spelling alongside the canonical entity.",
        "Structural outliers are separated by default: German Holocaust restitution via Claims Conference (NGO 580185700) and the ZeroW / Robin Food suspected reporting error are excluded from civil-society totals by default, with a toggle to include them.",
        "Data is not an accusation: receiving foreign funding, government support, or experiencing a single-year jump are documented facts, not evidence of wrongdoing.",
      ]

  return (
    <div className="space-y-6 p-4 sm:p-6" dir={he ? "rtl" : "ltr"}>
      {/* Header */}
      <div>
        <div className="mb-1 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/10">
            <BookOpen className="h-5 w-5 text-blue-500" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {he ? "מקורות ומתודולוגיה" : "Sources & Methodology"}
          </h1>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground ps-[52px]">
          {he
            ? "מאיפה מגיעים הנתונים, איך מנקים ומאחדים שמות תורמים, מה החוק לא מכסה, ואיך מדווחים על טעות."
            : "Where every number comes from, how donor spellings are unified, what the law omits, and how to report corrections."}
        </p>
      </div>

      {/* Neutrality statement */}
      <NeutralityNote context={he ? "מקורות ומתודולוגיה" : "Sources & Methodology"} />

      {/* 1. Active Official Data Sources */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-blue-400" />
          <h2 className="text-lg font-bold">
            {he ? "מקורות הנתונים הפעילים באתר" : "Active Official Data Sources"}
          </h2>
        </div>
        <Card className="divide-y divide-border">
          {ACTIVE_SOURCES.map((s) => (
            <div key={s.name} className="flex flex-col gap-1 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5 min-w-0">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300"
                >
                  {he ? s.nameHe : s.name}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                <p className="text-xs text-muted-foreground">{he ? s.descHe : s.descEn}</p>
              </div>
              <span className="shrink-0 self-start sm:self-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-400">
                {he ? "מקור רשמי פעיל" : "Active official source"}
              </span>
            </div>
          ))}
        </Card>
      </section>

      {/* 2. How Data is Cleaned & Unified (Plain Language) */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2.5 p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold">
              {he ? "ניקוי עיוותים בנתוני המקור" : "Removing Structural Distortions"}
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {he
              ? "המספר הגולמי במאגר רשם העמותות מוטה בחדות על ידי שני חריגים: פיצויי השואה מגרמניה המועברים לניצולים דרך ועידת התביעות (ע״ר 580185700), ורשומת דיווח חריגה אחת של רובין פוד (ZeroW). כברירת מחדל אנו מפרידים אותם כדי להציג תמונה אמיתית של מימון החברה האזרחית — ותמיד מאפשרים לכלול אותם חזרה בלחיצת כפתור."
              : "Raw totals in the official register are heavily skewed by two outliers: German Holocaust restitution channeled to survivors via Claims Conference (NGO 580185700), and one suspected misreported entry for Robin Food (ZeroW). We separate them by default for an accurate civil-society view, while allowing one-click inclusion anywhere."}
          </p>
        </Card>

        <Card className="space-y-2.5 p-5">
          <div className="flex items-center gap-2">
            <GitMerge className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold">
              {he ? "איחוד שמות והפרדת גופים עצמאיים" : "Donor Unification & Separation"}
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {he
              ? "במסך \"מי מממן\" אנו מציגים כברירת מחדל כמה תרמה כל מדינה דרך כלל משרדיה, שגרירויותיה וסוכנויות הסיוע שלה יחד — כדי למנוע פיצול מלאכותי. לעומת זאת, קרנות פוליטיות (כגון קונרד אדנאואר או היינריך בל) וארגונים כנסייתיים (כגון כנסיית שוודיה) נשמרים כישויות עצמאיות ואינם מעורבבים בתקציב הממשלה."
              : "On \"Who Funds\", we roll up each state's ministries, embassies, and official aid agencies by default so totals aren't artificially fragmented. Independent political foundations (e.g., Konrad Adenauer, Heinrich Böll) and church agencies (e.g., Church of Sweden) are kept legally separate from sovereign governments."}
          </p>
        </Card>
      </section>

      {/* 3. Interactive Donor Lookup Tool */}
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Search className="h-4 w-4 text-blue-400" />
            {he ? "בדיקת זיהוי תורם (איך שם מהמרשם משויך?)" : "Verify Donor Resolution"}
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            {he
              ? "הקלידו שם של תורם כפי שמופיע במאגר (בעברית או באנגלית, למשל EU, היינריך בל, שוודיה) כדי לראות לאיזו ישות הוא מאוחד ואילו גופים בעלי שם דומה נשמרים בנפרד."
              : "Enter any reported donor name (Hebrew or English, e.g., EU, Heinrich Boll, Sweden) to inspect how it resolves and which look-alike entities remain distinct."}
          </p>
        </div>

        <form onSubmit={handleLookup} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={he ? "לדוגמה: האיחוד האירופי, קרן רוזה לוקסמבורג, USAID..." : "e.g. European Union, Rosa Luxemburg, USAID..."}
            className="flex-1 min-w-[220px] rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            type="submit"
            disabled={lookupLoading || !query.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {lookupLoading ? (he ? "בודק..." : "Checking...") : he ? "בדוק שיוך" : "Check"}
          </button>
        </form>

        {lookupResult && (
          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-4 space-y-3 text-xs">
            {lookupResult.isZeroDonationPhrase ? (
              <div className="flex items-start gap-2 text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <p>
                  {he
                    ? `"${lookupResult.query}" זוהה כביטוי הצהרת אפס ("אין תרומות") — מסונן אוטומטית מהסכומים ואינו נספר כתורם.`
                    : `"${lookupResult.query}" is recognized as a statutory zero-donation declaration — automatically excluded from donor totals.`}
                </p>
              </div>
            ) : lookupResult.matchedCanonical ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <Link
                      href={`/donors/${encodeURIComponent(lookupResult.matchedCanonical.id)}`}
                      className="text-sm font-semibold text-blue-400 hover:underline"
                    >
                      {he ? lookupResult.matchedCanonical.nameHe : lookupResult.matchedCanonical.nameEn}
                    </Link>
                  </div>
                  <span className="tabular-nums font-semibold text-white">
                    {formatCurrency(lookupResult.matchedCanonical.totalAmountILS, "ILS", localeStr)} ·{" "}
                    {lookupResult.matchedCanonical.recipientCount} {he ? "עמותות" : "NGOs"}
                  </span>
                </div>

                {lookupResult.similarNonDonors.length > 0 && (
                  <div className="border-t border-border/70 pt-2.5 space-y-1.5">
                    <p className="font-medium text-neutral-300 flex items-center gap-1.5">
                      <Split className="h-3.5 w-3.5 text-amber-400" />
                      {he ? "גופים בעלי שם דומה שאינם מאוחדים איתו:" : "Look-alike entities kept separate:"}
                    </p>
                    <ul className="space-y-1">
                      {lookupResult.similarNonDonors.slice(0, 4).map((other) => (
                        <li key={other.id} className="text-muted-foreground">
                          <strong className="text-neutral-200">{he ? other.nameHe : other.nameEn}:</strong>{" "}
                          {he ? other.whyDifferentHe : other.whyDifferentEn}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground">
                {he
                  ? `לא נמצאה התאמה לישות מאוחדת עבור "${lookupResult.query}".`
                  : `No canonical donor entity matched "${lookupResult.query}".`}
              </p>
            )}
          </div>
        )}
      </Card>

      {/* 4. Collapsible Technical Audit Details (Look-Alikes + Standardization Coverage) */}
      <div className="space-y-3">
        {/* Look-alike distinct entities + zero declarations */}
        <Card className="border-border">
          <button
            type="button"
            onClick={() => setShowDisambiguation((v) => !v)}
            aria-expanded={showDisambiguation}
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-start hover:bg-accent/30 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Split className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="text-sm font-medium text-white">
                {he
                  ? "דוגמאות לגופים דומים שלא אוחדו + הצהרות אפס במרשם"
                  : "Curated Look-Alike Entities Kept Separate & Zero-Donation Filings"}
              </span>
            </div>
            {showDisambiguation ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
          </button>

          {showDisambiguation && (
            <div className="border-t border-border p-5 space-y-4">
              {!disambiguationData ? (
                <p className="text-xs text-muted-foreground">
                  {he ? "טוען דוגמאות מאומתות..." : "Loading verified examples..."}
                </p>
              ) : (
                <>
                  <div className="grid gap-3 md:grid-cols-2">
                    {disambiguationData.distinctEntities.slice(0, 6).map((pair) => (
                      <div
                        key={pair.id}
                        className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3.5 space-y-1.5 text-xs"
                      >
                        <div className="font-semibold text-white">
                          {he ? pair.nameA.he : pair.nameA.en} <span className="text-amber-400 mx-1">≠</span>{" "}
                          {he ? pair.nameB.he : pair.nameB.en}
                        </div>
                        <p className="text-muted-foreground leading-relaxed">
                          {he ? pair.distinguishingCriteriaHe : pair.distinguishingCriteriaEn}
                        </p>
                      </div>
                    ))}
                  </div>

                  {disambiguationData.zeroDonations && (
                    <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3.5 text-xs space-y-1">
                      <p className="font-semibold text-white">
                        {he
                          ? `הצהרות אי-תרומה ("אפס") במאגר: ${disambiguationData.zeroDonations.totalZeroFilings.toLocaleString(localeStr)} שורות`
                          : `Statutory Zero-Donation Filings: ${disambiguationData.zeroDonations.totalZeroFilings.toLocaleString(localeStr)} rows`}
                      </p>
                      <p className="text-muted-foreground leading-relaxed">
                        {he
                          ? disambiguationData.zeroDonations.legalContextHe
                          : disambiguationData.zeroDonations.legalContextEn}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </Card>

        {/* Standardization coverage & official type discrepancy audit */}
        <Card className="border-border">
          <button
            type="button"
            onClick={() => setShowStandardizationAudit((v) => !v)}
            aria-expanded={showStandardizationAudit}
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-start hover:bg-accent/30 transition-colors"
          >
            <div className="flex items-center gap-2">
              <GitMerge className="h-4 w-4 text-sky-400 shrink-0" />
              <span className="text-sm font-medium text-white">
                {he
                  ? "דוח כיסוי סטנדרטיזציה ואי-אחידות במרשם (לביקורת טכנית)"
                  : "Technical Standardization & Register Consistency Audit"}
              </span>
            </div>
            {showStandardizationAudit ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
          </button>

          {showStandardizationAudit && standardizationAudit && (
            <div className="border-t border-border p-5 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
                  <p className="text-muted-foreground">{he ? "כיסוי סטנדרטיזציה (לפי סכום)" : "Standardization Coverage (by ILS)"}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-emerald-400">
                    {standardizationAudit.coverageByAmountPct.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
                  <p className="text-muted-foreground">{he ? "איחוד כתיבים גולמיים" : "Raw Spelling Compression"}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-white">
                    {standardizationAudit.uniqueRawNames.toLocaleString(localeStr)} →{" "}
                    {standardizationAudit.uniqueCanonicalDonors.toLocaleString(localeStr)}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
                  <p className="text-muted-foreground">
                    {he ? "תורמים עם סיווג רשם לא אחיד" : "Donors with Inconsistent Official Type"}
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-amber-300">
                    {standardizationAudit.officialTypeAudit.inconsistentDonorCount}
                  </p>
                </div>
              </div>
              <p className="text-muted-foreground leading-relaxed">
                {he
                  ? "הנתונים מחושבים בזמן אמת מתוך מאגר התרומות הפעיל (ללא חריגים מבניים). בכל תיק תורם ניתן לפתוח את טבלת הכתיבים הגולמיים המלאה."
                  : "Computed live over active civil-society donations (excluding structural outliers). Every donor page includes its full verbatim spelling table."}
              </p>

              <div className="pt-2 space-y-2">
                <p className="font-semibold text-white">
                  {he
                    ? `כללי איחוד פעילים ממקור האמת היחיד (${FUNDER_RULES.length} ישויות מאומתות)`
                    : `Active Single-Source Unification Rules (${FUNDER_RULES.length} verified entities)`}
                </p>
                <div className="max-h-72 overflow-y-auto rounded-lg border border-border bg-[rgb(16,16,16)] divide-y divide-border/60">
                  {FUNDER_RULES.map((rule) => (
                    <div key={rule.id} className="px-3 py-2 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/donors/${encodeURIComponent(rule.id)}`}
                          className="font-medium text-white hover:text-blue-400 transition-colors"
                        >
                          {he ? rule.nameHe : rule.nameEn}
                        </Link>
                        {rule.parentId && (
                          <span className="text-[11px] text-muted-foreground">
                            → {rule.parentId}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground truncate max-w-full sm:max-w-[55%]">
                        {rule.evidence.join(" · ")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* 5. Known Limitations */}
      <Card className="space-y-3 p-5 border-amber-500/20 bg-amber-500/5">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-amber-400">
            {he ? "מה חשוב לדעת (מגבלות)" : "Important Limitations"}
          </h2>
        </div>
        <ul className="space-y-2">
          {limitations.map((l, i) => (
            <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400/60" />
              <span>{l}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* 6. Corrections / Right of Reply */}
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-blue-400" />
          <h2 className="text-sm font-semibold">
            {he ? "תיקונים וזכות תגובה" : "Corrections & Right of Reply"}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {he ? (
            <>
              ראיתם נתון שגוי, חלקי או חסר הקשר? אנו מתקנים על בסיס מקור רשמי. כתבו אלינו ל-
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-400 hover:text-blue-300">
                {" "}
                {CONTACT_EMAIL}
              </a>{" "}
              או בלחיצה על הכפתור, וצרפו את המקור הרשמי התומך.
            </>
          ) : (
            <>
              Spotted a wrong, partial, or out-of-context data point? We correct based on official sources. Write to
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-400 hover:text-blue-300">
                {" "}
                {CONTACT_EMAIL}
              </a>{" "}
              or use the button below and attach the supporting official record.
            </>
          )}
        </p>
        <div>
          <ReportErrorButton context={he ? "תיקון כללי" : "General correction"} />
        </div>
      </Card>

      <CardDisclaimer />
    </div>
  )
}

export default function MethodologyPage() {
  return (
    <DataProvider>
      <MethodologyContent />
    </DataProvider>
  )
}
