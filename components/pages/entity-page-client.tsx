"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { useLocale } from "@/lib/i18n/locale-context"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { NeutralityNote, CardDisclaimer } from "@/components/legal/legal-components"
import type { EntityForensicDossier, EvidenceConfidence } from "@/lib/data/entity-forensic-dossier"
import {
  Building2,
  Users,
  Landmark,
  AlertCircle,
  Database,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  ArrowLeftRight,
  Tag,
  ShieldCheck,
  ExternalLink,
  MapPin,
  FileSearch,
  RefreshCw,
} from "lucide-react"

interface Connection {
  counterpartId: string
  counterpartName: string | null
  counterpartKind: string
  rel: string
  direction: "in" | "out"
  edgeClass: string
  totalAmount: number
  years: number[]
  count: number
}

interface Profile {
  entity: {
    id: string
    kind: string
    ngo_number: string | null
    name_he: string | null
    name_en: string | null
    country: string | null
    type: string | null
  }
  aliases: { raw_name: string; source: string; confidence: string }[]
  connections: Connection[]
  totalAmount: number
  counterpartCount: number
  years: number[]
}

const REL_META: Record<string, { he: string; en: string; money: boolean }> = {
  donated_to: { he: "תרומות מישויות זרות", en: "Foreign donations", money: true },
  gov_contracted: { he: "חוזים ממשלתיים", en: "Government contracts", money: true },
  gov_supported: { he: "תמיכות ממשלתיות", en: "Government supports", money: true },
  eu_granted: { he: "מענקי האיחוד האירופי", en: "EU grants", money: true },
  ceo_of: { he: "ניהול / שליטה", en: "Management / control", money: false },
  officer_of: { he: "נושא משרה", en: "Officer roles", money: false },
  director_of: { he: "דירקטוריון", en: "Directorships", money: false },
  lobbied_for: { he: "שדלנות", en: "Lobbying", money: false },
}

function relMeta(rel: string) {
  return REL_META[rel] ?? { he: rel, en: rel, money: true }
}

function confidenceMeta(c: EvidenceConfidence, he: boolean) {
  if (c === "verified") return { text: he ? "מאומת" : "Verified", cls: "text-emerald-400" }
  if (c === "likely") return { text: he ? "סביר" : "Likely", cls: "text-amber-400" }
  return { text: he ? "חלקי" : "Partial", cls: "text-muted-foreground" }
}

function severityMeta(s: "info" | "notable" | "adverse", he: boolean) {
  if (s === "adverse") return { text: he ? "ממצא רגולטורי" : "Regulatory finding", cls: "text-red-400" }
  if (s === "notable") return { text: he ? "דפוס בולט" : "Notable pattern", cls: "text-amber-400" }
  return { text: he ? "הקשר מבני" : "Structural context", cls: "text-blue-400" }
}

function safeExternalUrl(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null
  } catch {
    return null
  }
}

export default function EntityPageClient() {
  const params = useParams<{ id: string }>()
  const id = decodeURIComponent((params?.id as string) ?? "")
  const { isRTL } = useLocale()
  const he = isRTL
  const localeStr = he ? "he-IL" : "en-US"

  const [profile, setProfile] = useState<Profile | null>(null)
  const [dossier, setDossier] = useState<EntityForensicDossier | null>(null)
  const [sourceMode, setSourceMode] = useState<"supabase" | "live-fallback">("supabase")
  const [fetchedAt, setFetchedAt] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorCode, setErrorCode] = useState<"not_found" | "load_failed" | null>(null)
  const [expandedEvidence, setExpandedEvidence] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (!id || id === "_placeholder") return
    let cancelled = false
    async function load() {
      try {
        setLoading(true)
        setErrorCode(null)
        const res = await fetch(`/api/entity-profile?id=${encodeURIComponent(id)}`)
        if (cancelled) return
        if (res.status === 404) {
          setErrorCode("not_found")
          setProfile(null)
          setDossier(null)
          return
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        if (cancelled) return
        setProfile(data.profile ?? null)
        setDossier(data.dossier ?? null)
        setSourceMode(data.sourceMode === "supabase" ? "supabase" : "live-fallback")
        setFetchedAt(typeof data.fetchedAt === "string" ? data.fetchedAt : new Date().toISOString())
      } catch {
        if (!cancelled) setErrorCode("load_failed")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, reloadTick])

  if (loading) {
    return (
      <div className="space-y-4 p-4 sm:p-6">
        <Skeleton className="h-10 w-80" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    )
  }

  if (errorCode || (!profile && !dossier)) {
    const errorMessage =
      errorCode === "not_found"
        ? he
          ? "הישות לא נמצאה במאגר הידע או במרשמים הרשמיים"
          : "Entity not found in the knowledge graph or live official registries"
        : he
          ? "טעינת הנתונים נכשלה"
          : "Failed to load entity profile"

    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 p-6 text-center">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">{errorMessage}</p>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {he ? "נסה שוב" : "Retry"}
          </button>
          <Link href="/super-search" className="text-sm text-blue-400 hover:text-blue-300">
            {he ? "חזרה לחיפוש" : "Back to search"}
          </Link>
        </div>
      </div>
    )
  }

  const entity = profile?.entity ?? {
    id: dossier ? `org:${dossier.entityId}` : id,
    kind: "org",
    ngo_number: dossier?.entityId ?? null,
    name_he: dossier?.entityId ?? id,
    name_en: null,
    country: "IL",
    type: dossier?.entityNamespace ?? null,
  }
  const connections = profile?.connections ?? []
  const aliases = profile?.aliases ?? []
  const totalAmount = profile?.totalAmount ?? 0
  const counterpartCount = profile?.counterpartCount ?? 0
  const years = profile?.years ?? []

  const isDonor = entity.kind === "donor"
  const isGov = entity.kind === "gov"
  const isPerson = entity.kind === "person"
  const Icon = isPerson ? Users : isDonor ? Users : isGov ? Landmark : Building2
  const name = he ? entity.name_he ?? entity.name_en : entity.name_en ?? entity.name_he
  const yearRange = years.length ? `${years[0]}–${years[years.length - 1]}` : "—"

  const groups = new Map<string, Connection[]>()
  for (const c of connections) {
    const arr = groups.get(c.rel) ?? []
    arr.push(c)
    groups.set(c.rel, arr)
  }
  const relOrder = Array.from(groups.keys()).sort((a, b) => {
    const sum = (r: string) => (groups.get(r) ?? []).reduce((s, c) => s + c.totalAmount, 0)
    return sum(b) - sum(a)
  })

  const kindLabel = isPerson
    ? he ? "אדם" : "Person"
    : isDonor
      ? he ? "תורם" : "Donor"
      : isGov
        ? he ? "גוף ממשלתי" : "Government Body"
        : dossier?.entityNamespace === "company"
          ? he ? "חל״צ / חברה" : "PBC / Company"
          : he ? "עמותה / ארגון" : "NGO / Organization"

  const exemptSharePct =
    dossier && dossier.fundingBreakdown.govContractsILS > 0
      ? Math.round(
          (dossier.fundingBreakdown.exemptContractsILS / dossier.fundingBreakdown.govContractsILS) * 100
        )
      : 0

  return (
    <div className="space-y-6 p-4 sm:p-6" dir={he ? "rtl" : "ltr"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/super-search"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-white"
        >
          <ChevronLeft className={`h-3.5 w-3.5 ${he ? "" : "rotate-180"}`} />
          {he ? "חיפוש ישויות ומאגרים" : "Search entities & registries"}
        </Link>
        <Link
          href="/entity-unification"
          className="text-xs text-blue-400 hover:text-blue-300"
        >
          {he ? "לאיחוד והבחנת תורמים ←" : "Open entity unification →"}
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-500/10">
            <Icon className="h-5 w-5 text-blue-500" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight">{name || entity.id}</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="text-foreground font-medium">{kindLabel}</span>
              {entity.ngo_number && (
                <>
                  {" · "}
                  <span className="font-mono tabular-nums">{entity.ngo_number}</span>
                </>
              )}
              {dossier?.ngoStatus && ` · ${dossier.ngoStatus}`}
              {dossier?.hasArticle46 && (
                <>
                  {" · "}
                  <span className="text-blue-400">{he ? "סעיף 46 פעיל" : "Active Art. 46"}</span>
                </>
              )}
              {dossier?.ceo && ` · ${he ? "מנכ״ל: " : "CEO: "}${dossier.ceo}`}
              {dossier?.registeredAddress && ` · ${dossier.registeredAddress}`}
              {!dossier && entity.country && ` · ${entity.country}`}
            </p>
          </div>
        </div>
        {fetchedAt && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
            <Database className="h-3 w-3 shrink-0" />
            <span>
              {sourceMode === "supabase"
                ? he
                  ? "Supabase"
                  : "Supabase"
                : he
                  ? "מרשם רשמי חי"
                  : "Live Registry"}
            </span>
            <span className="tabular-nums">
              ·{" "}
              {new Intl.DateTimeFormat(localeStr, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }).format(new Date(fetchedAt))}
            </span>
          </div>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{he ? "סכום קשרים במאגר" : "Mapped Connections Total"}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-blue-400">
            {formatCurrency(totalAmount, "ILS", localeStr)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{he ? "קשרים ממופים" : "Mapped Connections"}</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{formatNumber(counterpartCount, localeStr)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{he ? "מחזור שנתי מדווח" : "Reported Yearly Turnover"}</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {dossier?.yearlyTurnover ? formatCurrency(dossier.yearlyTurnover, "ILS", localeStr) : "—"}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{he ? "טווח שנים" : "Year Range"}</p>
          <p className="mt-1 text-xl font-bold tabular-nums">{yearRange}</p>
        </Card>
      </div>

      {/* ── Official Identity & Who Is Behind Them ("מי הם ומה עומד מאחוריהם") ── */}
      {dossier && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-blue-400" />
              <h2 className="text-base font-bold text-foreground">
                {he ? "תעודת זהות רשמית וממשל תאגידי (מי הם ומה עומד מאחוריהם)" : "Official Entity Profile & Governance"}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {dossier.foundingYear && (
                <span>
                  {he ? `שנת הקמה: ${dossier.foundingYear}` : `Founded: ${dossier.foundingYear}`}
                </span>
              )}
              {dossier.classification && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{dossier.classification}</span>
                </>
              )}
              {dossier.properManagementCurrent !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={dossier.properManagementCurrent ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
                    {he
                      ? dossier.properManagementCurrent ? "ניהול תקין: בתוקף" : "ניהול תקין: ללא אישור עדכני"
                      : dossier.properManagementCurrent ? "Proper Management: Active" : "Proper Management: Inactive"}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Official Goals */}
          {dossier.officialGoals && (
            <div className="text-xs space-y-1">
              <span className="font-semibold text-foreground">
                {he ? "מטרות העמותה הרשמיות (רשם העמותות):" : "Official Statutory Goals (Amutot Registrar):"}
              </span>
              <p className="text-muted-foreground leading-relaxed bg-muted/20 p-3 rounded-lg border border-border/50">
                {dossier.officialGoals}
              </p>
            </div>
          )}

          {/* Governance & Who stands behind them */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            <div className="p-3 rounded-lg border border-border/60 bg-muted/10 space-y-1">
              <span className="text-[11px] text-muted-foreground">{he ? "הנהלה ראשית / מנכ״ל" : "Executive Leadership / CEO"}</span>
              <p className="text-sm font-semibold text-foreground">
                {dossier.ceo || (he ? "לא דווח במאגר" : "Not listed in registry")}
              </p>
              {dossier.sameCeoEntities.length > 0 && (
                <p className="text-[11px] text-amber-400 font-medium">
                  {he
                    ? `ניהול צולב: מנהל ${dossier.sameCeoEntities.length} עמותות נוספות`
                    : `Cross-management: Runs ${dossier.sameCeoEntities.length} other NGOs`}
                </p>
              )}
            </div>

            <div className="p-3 rounded-lg border border-border/60 bg-muted/10 space-y-1">
              <span className="text-[11px] text-muted-foreground">{he ? "מען רשום רשמי" : "Registered Physical Address"}</span>
              <p className="text-xs font-semibold text-foreground truncate">
                {dossier.registeredAddress || (he ? "לא רשום" : "Unspecified")}
              </p>
              {dossier.sameAddressEntities.length > 0 && (
                <p className="text-[11px] text-blue-400 font-medium">
                  {he
                    ? `${dossier.sameAddressEntities.length} עמותות נוספות באותה כתובת`
                    : `${dossier.sameAddressEntities.length} other NGOs at this address`}
                </p>
              )}
            </div>

            <div className="p-3 rounded-lg border border-border/60 bg-muted/10 space-y-1">
              <span className="text-[11px] text-muted-foreground">{he ? "סיווג תאגידי וסעיף 46" : "Corporate Status & Art. 46"}</span>
              <p className="text-xs font-semibold text-foreground">
                {dossier.hasArticle46
                  ? (he ? "מוכרת לפי סעיף 46 (הטבת מס)" : "Article 46 Approved (Tax Deductible)")
                  : (he ? "ללא אישור סעיף 46" : "No Article 46 Approval")}
              </p>
              {dossier.fieldOfActivity && (
                <p className="text-[11px] text-muted-foreground truncate">
                  {he ? `תחום: ${dossier.fieldOfActivity}` : `Field: ${dossier.fieldOfActivity}`}
                </p>
              )}
            </div>
          </div>

          {/* Funders Breakdown (Top Donors & Top Supporting Ministries) */}
          {((dossier.topForeignDonors && dossier.topForeignDonors.length > 0) || (dossier.topGovSupporters && dossier.topGovSupporters.length > 0)) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              {dossier.topForeignDonors && dossier.topForeignDonors.length > 0 && (
                <div className="p-3 rounded-lg border border-border/60 bg-muted/10 space-y-2">
                  <span className="text-xs font-semibold text-foreground">
                    {he ? "תורמים זרים מרכזיים מאחורי הישות:" : "Key Foreign Funders Behind Entity:"}
                  </span>
                  <div className="space-y-1.5">
                    {dossier.topForeignDonors.slice(0, 5).map((funder) => (
                      <div key={funder.donorId} className="flex items-center justify-between text-xs">
                        <span className="truncate pe-2 text-muted-foreground">
                          {funder.name}
                        </span>
                        <span className="font-semibold text-amber-400 tabular-nums shrink-0">
                          {formatCurrency(funder.amountILS, "ILS", localeStr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {dossier.topGovSupporters && dossier.topGovSupporters.length > 0 && (
                <div className="p-3 rounded-lg border border-border/60 bg-muted/10 space-y-2">
                  <span className="text-xs font-semibold text-foreground">
                    {he ? "משרדי ממשלה מתקצבים:" : "Supporting Government Ministries:"}
                  </span>
                  <div className="space-y-1.5">
                    {dossier.topGovSupporters.slice(0, 5).map((gov) => (
                      <div key={gov.ministry} className="flex items-center justify-between text-xs">
                        <span className="truncate pe-2 text-muted-foreground">
                          {gov.ministry}
                        </span>
                        <span className="font-semibold text-blue-400 tabular-nums shrink-0">
                          {formatCurrency(gov.amountILS, "ILS", localeStr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Forensic Evidence Dossier Section ─────────── */}
      {dossier && (
        <section className="space-y-5 border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSearch className="h-5 w-5 text-blue-400" />
              <h2 className="text-lg font-bold">
                {he ? "תיק ראיות פורנזי מאוחד" : "Unified Forensic Evidence Dossier"}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {he ? "הצלבה חיה מול 5 מרשמים רשמיים" : "Live reconciliation across 5 official registries"}
            </p>
          </div>

          {/* 4-Channel Funding Breakdown */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">{he ? "תרומות מישויות זרות" : "Foreign Donations"}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-amber-400">
                {dossier.fundingBreakdown.foreignDonationsILS > 0
                  ? formatCurrency(dossier.fundingBreakdown.foreignDonationsILS, "ILS", localeStr)
                  : "—"}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">{he ? "תמיכות ממשלתיות" : "Government Supports"}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-blue-400">
                {dossier.fundingBreakdown.govSupportsILS > 0
                  ? formatCurrency(dossier.fundingBreakdown.govSupportsILS, "ILS", localeStr)
                  : "—"}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">{he ? "התקשרויות ממשלתיות (פטור)" : "Gov Contracts (Exempt)"}</p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {dossier.fundingBreakdown.govContractsILS > 0
                  ? formatCurrency(dossier.fundingBreakdown.govContractsILS, "ILS", localeStr)
                  : "—"}
              </p>
              {dossier.fundingBreakdown.exemptContractsCount > 0 && (
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  {formatNumber(dossier.fundingBreakdown.exemptContractsCount, localeStr)}{" "}
                  {he ? "פטורים" : "exempt"} · {exemptSharePct}%
                </p>
              )}
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">{he ? "ועדת העיזבונות" : "Estates Committee"}</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-emerald-400">
                {dossier.fundingBreakdown.estatesApprovedILS > 0
                  ? formatCurrency(dossier.fundingBreakdown.estatesApprovedILS, "ILS", localeStr)
                  : "—"}
              </p>
              {dossier.fundingBreakdown.estatesCount > 0 && (
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  {formatNumber(dossier.fundingBreakdown.estatesCount, localeStr)}{" "}
                  {he ? "הקצאות מאושרות" : "approved allocations"}
                </p>
              )}
            </Card>
          </div>

          {/* Evidence Items */}
          <Card className="overflow-hidden">
            <div className="border-b border-border px-4 py-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {he
                  ? `ממצאים ואינדיקטורים נייטרליים (${dossier.evidenceItems.length})`
                  : `Neutral Evidence Indicators (${dossier.evidenceItems.length})`}
              </h3>
              <span className="text-xs text-muted-foreground">
                {he ? "לחצו על שורה לצפייה בהסבר חלופי ובמקור ראשוני" : "Click a row for alternative explanations & sources"}
              </span>
            </div>

            {dossier.evidenceItems.length === 0 ? (
              <div className="px-4 py-6 text-sm text-muted-foreground flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>
                  {he
                    ? "לא זוהו אינדיקטורים חריגים (סירוב/ביטול ניהול תקין, פטורי מכרז מרוכזים, כתובת משותפת או חפיפות מימון בולטות) במרשמים שנבדקו."
                    : "No notable indicators (adverse certifications, concentrated tender exemptions, shared addresses, or multi-channel overlaps) were detected across the checked registries."}
                </span>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {dossier.evidenceItems.map((item) => {
                  const isOpen = expandedEvidence === item.id
                  const conf = confidenceMeta(item.confidence, he)
                  const sev = severityMeta(item.severity, he)
                  return (
                    <div key={item.id}>
                      <div
                        onClick={() => setExpandedEvidence(isOpen ? null : item.id)}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">
                            {he ? item.titleHe : item.titleEn}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            <span className={cn("font-medium", sev.cls)}>{sev.text}</span>
                            {" · "}
                            <span className={conf.cls}>
                              {he ? "דרגת ודאות: " : "Confidence: "}
                              {conf.text}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {item.metricValue && (
                            <span className="text-xs font-semibold tabular-nums text-foreground">
                              {item.metricValue}
                            </span>
                          )}
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="border-t border-border/50 bg-muted/15 px-4 py-3 text-xs space-y-2">
                          <p className="text-foreground leading-relaxed">
                            {he ? item.summaryHe : item.summaryEn}
                          </p>
                          <p className="text-muted-foreground leading-relaxed">
                            <span className="font-medium text-foreground">
                              {he ? "הסבר חלופי אפשרי: " : "Alternative non-adversarial explanation: "}
                            </span>
                            {he ? item.alternativeExplanationHe : item.alternativeExplanationEn}
                          </p>
                          {item.sources.length > 0 && (
                            <div className="flex flex-wrap items-center gap-4 pt-1">
                              {item.sources.map((src, idx) => {
                                const href = safeExternalUrl(src.url)
                                if (!href) return null
                                return (
                                  <a
                                    key={idx}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-blue-400 hover:underline"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    {he ? src.labelHe : src.label}
                                  </a>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Multi-Year Proper Management Regulatory Timeline */}
          {dossier.certificationHistory.length > 0 && (
            <Card className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  {he ? "ציר זמן רגולטורי — אישור ניהול תקין (רשם העמותות)" : "Regulatory Timeline — Proper Management Certificates"}
                </h3>
                <span className="text-xs text-muted-foreground">
                  {he
                    ? "הבחנה מלאה בין 'נחתם אישור', 'אין אישור' (נייטרלי) ו-'מסורב / מבוטל'"
                    : "Distinguishes approved, neutral 'no certificate', and adverse 'refused / revoked'"}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {dossier.certificationHistory.map((row) => (
                  <div
                    key={row.year}
                    className="border border-border/70 rounded-md px-3 py-2 text-xs"
                  >
                    <p className="font-mono font-semibold tabular-nums text-foreground">{row.year}</p>
                    <p
                      className={cn(
                        "mt-0.5 truncate",
                        row.isAdverse
                          ? "text-red-400 font-medium"
                          : row.status.includes("נחתם") || row.status.includes("יש אישור")
                            ? "text-emerald-400"
                            : "text-muted-foreground"
                      )}
                      title={row.status}
                    >
                      {row.status}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Structural Links: Same CEO & Same Physical Address */}
          {(dossier.sameCeoEntities.length > 0 || dossier.sameAddressEntities.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {dossier.sameCeoEntities.length > 0 && (
                <Card className="p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-400" />
                    <h3 className="text-sm font-semibold">
                      {he
                        ? `ארגונים נוספים עם אותו מנכ״ל (${dossier.sameCeoEntities.length})`
                        : `Sibling Organizations Sharing CEO (${dossier.sameCeoEntities.length})`}
                    </h3>
                  </div>
                  <div className="divide-y divide-border/50">
                    {dossier.sameCeoEntities.map((s) => (
                      <Link
                        key={s.entityId}
                        href={`/entity/${encodeURIComponent(s.entityId)}`}
                        className="flex items-center justify-between gap-2 py-2 text-xs hover:text-blue-400 transition-colors"
                      >
                        <span className="truncate font-medium">
                          {s.name}{" "}
                          <span className="font-mono text-muted-foreground tabular-nums">{s.entityId}</span>
                        </span>
                        {s.turnover > 0 && (
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {formatCurrency(s.turnover, "ILS", localeStr)}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </Card>
              )}

              {dossier.sameAddressEntities.length > 0 && (
                <Card className="p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-amber-400" />
                    <h3 className="text-sm font-semibold">
                      {he
                        ? `ארגונים הרשומים באותה כתובת פיזית (${dossier.sameAddressEntities.length})`
                        : `Organizations at Same Physical Address (${dossier.sameAddressEntities.length})`}
                    </h3>
                  </div>
                  <div className="divide-y divide-border/50">
                    {dossier.sameAddressEntities.map((s) => (
                      <Link
                        key={s.entityId}
                        href={`/entity/${encodeURIComponent(s.entityId)}`}
                        className="flex items-center justify-between gap-2 py-2 text-xs hover:text-blue-400 transition-colors"
                      >
                        <span className="truncate font-medium">
                          {s.name}{" "}
                          <span className="font-mono text-muted-foreground tabular-nums">{s.entityId}</span>
                          {s.ceo && <span className="text-muted-foreground"> · {s.ceo}</span>}
                        </span>
                        {s.turnover > 0 && (
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {formatCurrency(s.turnover, "ILS", localeStr)}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </section>
      )}

      {/* Connections grouped by relation type */}
      {relOrder.map((rel) => {
        const meta = relMeta(rel)
        const items = (groups.get(rel) ?? []).slice().sort((a, b) => b.totalAmount - a.totalAmount)
        return (
          <section key={rel}>
            <div className="mb-3 flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-blue-400" />
              <h2 className="text-lg font-bold">
                {he ? meta.he : meta.en} ({items.length})
              </h2>
            </div>
            <div className="space-y-2">
              {items.map((c) => {
                const cname = c.counterpartName || c.counterpartId
                const cyears = c.years.length
                  ? `${Math.min(...c.years)}–${Math.max(...c.years)}`
                  : "—"
                return (
                  <Link
                    key={`${c.rel}|${c.counterpartId}|${c.direction}`}
                    href={`/entity/${encodeURIComponent(c.counterpartId)}`}
                  >
                    <Card className="flex items-center justify-between gap-3 p-3 transition-colors hover:border-blue-500/40">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{cname}</p>
                        <p className="text-xs text-muted-foreground">
                          {cyears} · {formatNumber(c.count, localeStr)} {he ? "תנועות" : "records"}
                        </p>
                      </div>
                      {meta.money && (
                        <p className="shrink-0 text-sm font-bold tabular-nums">
                          {formatCurrency(c.totalAmount, "ILS", localeStr)}
                        </p>
                      )}
                    </Card>
                  </Link>
                )
              })}
            </div>
          </section>
        )
      })}
      {connections.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {he ? "לא נמצאו קשרים במאגר הנוכחי." : "No connections in the current dataset."}
        </p>
      )}

      {/* Aliases */}
      {aliases.length > 0 && (
        <Card className="space-y-2 p-4">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">
              {he ? "שמות כפי שדווחו במקור" : "Names as reported in the source"}
            </h3>
          </div>
          <p className="font-mono text-xs text-muted-foreground leading-relaxed">
            {aliases.map((a) => a.raw_name).join(" · ")}
          </p>
        </Card>
      )}

      {/* Source */}
      <Card className="bg-muted/30 p-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Database className="h-3.5 w-3.5 shrink-0" />
          <span>
            {he
              ? sourceMode === "supabase"
                ? "מקורות: מאגר הידע (Supabase) + הצלבה חיה מול data.gov.il (35cb40b5, cb12ac14, 891ae797) ומפתח התקציב (guidestar, contract_spending, raw_supports)."
                : "מקורות: הצלבה חיה מול data.gov.il (תרומות זרות 35cb40b5, ניהול תקין cb12ac14, ועדת העיזבונות 891ae797) ומפתח התקציב (guidestar, contract_spending, raw_supports)."
              : sourceMode === "supabase"
                ? "Sources: Knowledge graph (Supabase) + live reconciliation against data.gov.il (35cb40b5, cb12ac14, 891ae797) and Open Budget (guidestar, contract_spending, raw_supports)."
                : "Sources: Live reconciliation against data.gov.il (35cb40b5, cb12ac14, 891ae797) and Open Budget (guidestar, contract_spending, raw_supports)."}
          </span>
        </div>
      </Card>

      <NeutralityNote context={name || entity.id} />
      <CardDisclaimer />
    </div>
  )
}
