"use client"

import { useState } from "react"
import {
  ShieldCheck,
  Scale,
  TrendingUp,
  ExternalLink,
  Info,
  ChevronDown,
  ChevronUp,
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
  profile,
  activeYearsCount,
  financialProfile,
  govSupports,
  dossier,
  locale,
}: {
  orgId: string
  profile: OrgForensicProfile | null
  activeYearsCount: number
  financialProfile: OrgFinancialProfile | null
  govSupports: GovSupportSummary | null
  dossier: EntityForensicDossier | null
  dossierSourceMode?: string | null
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
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4.5 w-4.5 text-sky-400" />
          {he ? "תמונת מצב מהמרשמים הרשמיים" : "Official Registry Snapshot"}
        </CardTitle>
        <CardDescription className="text-xs mt-0.5">
          {he
            ? "עובדות עיקריות מתוך דיווחי רשם העמותות ומפתח התקציב. כל ממצא כולל מקור והסבר חלופי ניטרלי."
            : "Key facts from the Registrar of Associations and Open Budget. Every finding includes primary sources and a neutral alternative explanation."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 4 Plain-Language Essential Facts */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {profile && (
            <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
              <p className="text-[11px] text-muted-foreground">
                {he ? "תלות בתורם המוביל" : "Top Foreign Donor Share"}
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-white">
                {he
                  ? `${profile.topDonorSharePct.toFixed(0)}% מהמימון הזר`
                  : `${profile.topDonorSharePct.toFixed(0)}% of foreign funding`}
              </p>
              {profile.topDonorNameHe && (
                <p className="mt-0.5 text-[11px] text-sky-300 truncate">
                  {he ? `מגיע מ-${profile.topDonorNameHe}` : `From ${profile.topDonorNameEn}`}
                </p>
              )}
            </div>
          )}

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground">
              {he ? "כסף מממשלת ישראל" : "Israeli Government Funding"}
            </p>
            <p className="mt-1 text-base font-bold text-white">
              {hasDualFunding
                ? he
                  ? "מקבלת גם כסף ממשלתי"
                  : "Also receives gov funding"
                : govSupportTotal > 0 || govContractsTotal > 0
                  ? he
                    ? "תמיכה ממשלתית בלבד"
                    : "Government funding only"
                  : he
                    ? "ללא תמיכה ממשלתית מדווחת"
                    : "No reported gov support"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {govSupportTotal > 0 || govContractsTotal > 0
                ? he
                  ? `תמיכות: ${formatCurrency(govSupportTotal, "ILS", localeStr)} · חוזים: ${formatCurrency(govContractsTotal, "ILS", localeStr)}`
                  : `Supports: ${formatCurrency(govSupportTotal, "ILS", localeStr)} · Contracts: ${formatCurrency(govContractsTotal, "ILS", localeStr)}`
                : he
                  ? "לא נמצאו תמיכות או חוזים במפתח התקציב"
                  : "No supports or contracts found in Open Budget"}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground">
              {he ? "מימון זר ביחס למחזור השנתי" : "Avg Annual Foreign vs Turnover"}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {foreignShareOfTurnoverPct !== null ? `${foreignShareOfTurnoverPct}%` : "—"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {yearlyTurnover > 0
                ? he
                  ? `מחזור שנתי מדווח: ${formatCurrency(yearlyTurnover, "ILS", localeStr)}`
                  : `Reported yearly turnover: ${formatCurrency(yearlyTurnover, "ILS", localeStr)}`
                : he
                  ? "מחזור שנתי לא דווח ב-GuideStar"
                  : "Yearly turnover not reported in GuideStar"}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground">
              {he ? "קפיצה חריגה בשנה אחת" : "Single-Year Jump"}
            </p>
            <p className="mt-1 text-base font-bold tabular-nums text-white">
              {profile?.yoySpike
                ? he
                  ? `ב-${profile.yoySpike.year} (פי ${profile.yoySpike.ratioToMedian} מהרגיל)`
                  : `In ${profile.yoySpike.year} (${profile.yoySpike.ratioToMedian}x median)`
                : he
                  ? "ללא קפיצה חריגה"
                  : "No unusual spike"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {profile?.yoySpike
                ? he
                  ? `מול חציון שנתי של ${formatCurrency(profile.yoySpike.medianAnnualILS, "ILS", localeStr)}`
                  : `Vs annual median of ${formatCurrency(profile.yoySpike.medianAnnualILS, "ILS", localeStr)}`
                : he
                  ? `${activeYearsCount} שנות דיווח פעילות`
                  : `${activeYearsCount} active reporting years`}
            </p>
          </div>
        </div>

        {/* YoY Spike plain-language neutral note */}
        {profile?.yoySpike && (
          <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-violet-200">
              <TrendingUp className="h-3.5 w-3.5" />
              {he
                ? `בשנת ${profile.yoySpike.year} דווחו ${formatCurrency(profile.yoySpike.amountILS, "ILS", localeStr)} — פי ${profile.yoySpike.ratioToMedian} מהחציון השנתי`
                : `In ${profile.yoySpike.year}, ${formatCurrency(profile.yoySpike.amountILS, "ILS", localeStr)} was reported — ${profile.yoySpike.ratioToMedian}x the annual median`}
            </div>
            <p className="text-violet-100/80 leading-relaxed">
              <strong>{he ? "חשוב לדעת: " : "Context: "}</strong>
              {he ? profile.yoySpike.alternativeExplanationHe : profile.yoySpike.alternativeExplanationEn}
            </p>
          </div>
        )}

        {/* Official Cross-Registry Findings */}
        {dossier && dossier.evidenceItems.length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5 text-sky-400" />
              {he
                ? `ממצאים מהצלבת מרשמים רשמיים (${dossier.evidenceItems.length})`
                : `Official Cross-Registry Findings (${dossier.evidenceItems.length})`}
            </h4>

            <div className="space-y-2">
              {dossier.evidenceItems.map((item) => {
                const isOpen = expandedItem === item.id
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
                        {he ? "מקורות והסבר חלופי" : "Sources & caveat"}
                        {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="border-t border-border/70 pt-2.5 space-y-2 text-xs">
                        <div className="flex items-start gap-2 text-neutral-300">
                          <Info className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                          <p className="leading-relaxed">
                            <strong className="text-white">
                              {he ? "הסבר חלופי ניטרלי: " : "Neutral alternative explanation: "}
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
