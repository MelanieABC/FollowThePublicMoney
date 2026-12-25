"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ShieldCheck,
  Scale,
  TrendingUp,
  ExternalLink,
  Info,
  ChevronDown,
  ChevronUp,
  FileSearch,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import type { EntityForensicDossier } from "@/lib/data/entity-forensic-dossier"
import type { OrgForensicProfile } from "@/lib/data/forensic-metrics"
import type { OrgFinancialProfile } from "@/lib/data/types-extended"
import type { GovSupportSummary } from "@/lib/data/gov-supports"
import { formatCurrency } from "@/lib/utils"

function safeUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null
  } catch {
    return null
  }
}

export function OrgForensicAuditSection({
  orgId,
  profile,
  activeYearsCount,
  financialProfile,
  govSupports,
  dossier,
  dossierSourceMode,
  locale,
}: {
  orgId: string
  profile: OrgForensicProfile | null
  activeYearsCount: number
  financialProfile: OrgFinancialProfile | null
  govSupports: GovSupportSummary | null
  dossier: EntityForensicDossier | null
  dossierSourceMode: string | null
  locale: string
}) {
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"
  const [expandedItem, setExpandedItem] = useState<string | null>(null)

  const yearlyTurnover = financialProfile?.yearlyTurnover ?? dossier?.yearlyTurnover ?? 0
  const govSupportTotal = govSupports?.totalPaid ?? dossier?.fundingBreakdown.govSupportsILS ?? 0
  const govContractsTotal = dossier?.fundingBreakdown.govContractsILS ?? 0
  const foreignTotal = profile?.headlineTotalILS ?? 0
  const hasDualFunding = foreignTotal > 0 && (govSupportTotal > 0 || govContractsTotal > 0)

  const avgAnnualForeign =
    profile && profile.donationCount > 0 && activeYearsCount > 0
      ? foreignTotal / activeYearsCount
      : null

  const foreignShareOfTurnoverPct =
    yearlyTurnover > 0 && avgAnnualForeign !== null
      ? Math.min(999, Math.round((avgAnnualForeign / yearlyTurnover) * 1000) / 10)
      : null

  if (!profile && !dossier) return null

  return (
    <Card className="border-sky-500/20">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4.5 w-4.5 text-sky-400" />
              {he
                ? "מדדים פורנזיים ותיק ראיות רשמי (Audit Trail)"
                : "Forensic Metrics & Official Evidence Trail"}
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {he
                ? "מדדים עובדתיים הניתנים לשחזור מול data.gov.il (35cb40b5, cb12ac14, 891ae797) ומפתח התקציב — לכל ממצא מצורפים מקור והסבר חלופי ניטרלי."
                : "Reproducible factual indicators across data.gov.il (35cb40b5, cb12ac14, 891ae797) and Open Budget — every finding includes primary sources and a neutral alternative explanation."}
            </CardDescription>
          </div>
          <Link
            href={`/entity/${orgId}`}
            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 shrink-0"
          >
            <FileSearch className="h-3.5 w-3.5" />
            {he ? "למסך תיק הישות המלא" : "Open full entity screen"}
          </Link>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Core Factual Metrics */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {profile && (
            <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
              <p className="text-[11px] text-muted-foreground">
                {he ? "תלות בתורם מוביל / HHI" : "Top Donor Share / HHI"}
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-white">
                {profile.topDonorSharePct.toFixed(1)}%{" "}
                <span className="text-xs font-medium text-sky-400">
                  · HHI {profile.donorHHI.toLocaleString(localeStr)}
                </span>
              </p>
              {profile.topDonorNameHe && (
                <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                  {he ? profile.topDonorNameHe : profile.topDonorNameEn}
                </p>
              )}
            </div>
          )}

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground">
              {he ? "כפל מימון (זר + ממשלתי)" : "Dual Funding (Foreign + Gov)"}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {hasDualFunding
                ? he
                  ? "קיים בשני הערוצים"
                  : "Present in both"
                : govSupportTotal > 0 || govContractsTotal > 0
                  ? he
                    ? "ממשלתי בלבד"
                    : "Government only"
                  : he
                    ? "מימון זר ללא תמיכה ממשלתית"
                    : "Foreign only (no gov support)"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {he
                ? `תמיכות: ${formatCurrency(govSupportTotal, "ILS", localeStr)} · חוזים: ${formatCurrency(govContractsTotal, "ILS", localeStr)}`
                : `Supports: ${formatCurrency(govSupportTotal, "ILS", localeStr)} · Contracts: ${formatCurrency(govContractsTotal, "ILS", localeStr)}`}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground">
              {he ? "ממוצע זר שנתי מול מחזור" : "Avg Annual Foreign vs Turnover"}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {foreignShareOfTurnoverPct !== null ? `${foreignShareOfTurnoverPct}%` : "—"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {yearlyTurnover > 0
                ? he
                  ? `מחזור שנתי: ${formatCurrency(yearlyTurnover, "ILS", localeStr)}`
                  : `Yearly turnover: ${formatCurrency(yearlyTurnover, "ILS", localeStr)}`
                : he
                  ? "מחזור שנתי לא דווח ב-GuideStar"
                  : "Turnover not reported in GuideStar"}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground">
              {he ? "תנודתיות שנתית (YoY)" : "Annual Spike (YoY)"}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {profile?.yoySpike
                ? he
                  ? `${profile.yoySpike.year} (×${profile.yoySpike.ratioToMedian})`
                  : `${profile.yoySpike.year} (${profile.yoySpike.ratioToMedian}x)`
                : he
                  ? "ללא קפיצה ≥×3"
                  : "No ≥3x spike"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {profile?.yoySpike
                ? he
                  ? `חציון שנתי: ${formatCurrency(profile.yoySpike.medianAnnualILS, "ILS", localeStr)}`
                  : `Annual median: ${formatCurrency(profile.yoySpike.medianAnnualILS, "ILS", localeStr)}`
                : he
                  ? `${profile?.uniqueRawDonorVariants ?? 0} כתיבי תורם גולמיים`
                  : `${profile?.uniqueRawDonorVariants ?? 0} raw donor spellings`}
            </p>
          </div>
        </div>

        {/* YoY Spike neutral explanation callout */}
        {profile?.yoySpike && (
          <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-violet-200">
              <TrendingUp className="h-3.5 w-3.5" />
              {he
                ? `זינוק שנתי מדווח ב-${profile.yoySpike.year}: ${formatCurrency(profile.yoySpike.amountILS, "ILS", localeStr)} לעומת חציון של ${formatCurrency(profile.yoySpike.medianAnnualILS, "ILS", localeStr)}`
                : `Reported YoY spike in ${profile.yoySpike.year}: ${formatCurrency(profile.yoySpike.amountILS, "ILS", localeStr)} vs median ${formatCurrency(profile.yoySpike.medianAnnualILS, "ILS", localeStr)}`}
            </div>
            <p className="text-violet-100/80 leading-relaxed">
              <strong>{he ? "הסבר חלופי ניטרלי: " : "Neutral alternative explanation: "}</strong>
              {he ? profile.yoySpike.alternativeExplanationHe : profile.yoySpike.alternativeExplanationEn}
            </p>
          </div>
        )}

        {/* Official Forensic Dossier Evidence Items */}
        {dossier && dossier.evidenceItems.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-sky-400" />
                {he
                  ? `ממצאי הצלבה מול מרשמים רשמיים (${dossier.evidenceItems.length})`
                  : `Official Cross-Registry Findings (${dossier.evidenceItems.length})`}
              </h4>
              {dossierSourceMode && (
                <span className="text-[11px] text-muted-foreground">
                  {dossierSourceMode === "supabase"
                    ? "Supabase + live registries"
                    : he
                      ? "הצלבה חיה מהמרשמים"
                      : "Live official registries"}
                </span>
              )}
            </div>

            <div className="space-y-2">
              {dossier.evidenceItems.map((item) => {
                const isOpen = expandedItem === item.id
                const confLabel =
                  item.confidence === "verified"
                    ? he
                      ? "רמת ביטחון: מאומת"
                      : "Confidence: Verified"
                    : item.confidence === "likely"
                      ? he
                        ? "רמת ביטחון: סביר"
                        : "Confidence: Likely"
                      : he
                        ? "רמת ביטחון: חלקי"
                        : "Confidence: Partial"

                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-white">
                            {he ? item.titleHe : item.titleEn}
                          </span>
                          <span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-emerald-300">
                            {confLabel}
                          </span>
                          {item.metricValue && (
                            <span className="text-xs font-semibold tabular-nums text-sky-300">
                              {item.metricValue}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {he ? item.summaryHe : item.summaryEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedItem(isOpen ? null : item.id)}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] text-muted-foreground hover:text-white shrink-0"
                        aria-expanded={isOpen}
                      >
                        {he ? "ראיות והסבר חלופי" : "Evidence & caveat"}
                        {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="border-t border-border/70 pt-2.5 space-y-2 text-xs">
                        <div className="flex items-start gap-2 text-neutral-300">
                          <Info className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                          <p className="leading-relaxed">
                            <strong className="text-white">
                              {he ? "הסבר חלופי ניטרלי (מה הנתון לא מוכיח): " : "Neutral alternative explanation: "}
                            </strong>
                            {he ? item.alternativeExplanationHe : item.alternativeExplanationEn}
                          </p>
                        </div>
                        {item.sources.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {item.sources.map((src, i) => {
                              const href = safeUrl(src.url)
                              if (!href) return null
                              return (
                                <a
                                  key={i}
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded border border-border bg-[rgb(22,22,22)] px-2 py-1 text-[11px] text-blue-400 hover:text-blue-300"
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
          </div>
        )}
      </CardContent>
    </Card>
  )
}
