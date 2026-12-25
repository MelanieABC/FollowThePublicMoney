"use client"

import type { GovSupportSummary } from "@/lib/data/gov-supports"
import { useLocale } from "@/lib/i18n/locale-context"
import { formatCurrency } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { exportToCSV } from "@/lib/csv-export"
import { Landmark, ExternalLink, CheckCircle2, Building2, Download } from "lucide-react"

interface GovSupportsPanelProps {
  summary: GovSupportSummary
}

export function GovSupportsPanel({ summary }: GovSupportsPanelProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"
  const fmt = (n: number) => formatCurrency(n, "ILS", isHe ? "he-IL" : "en-US")

  if (summary.supportCount === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Landmark className="h-5 w-5 text-sky-500" />
            {isHe ? "תמיכות ממשלתיות" : "Government Supports"}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {isHe
              ? "מקור: מפתח התקציב — תמיכות ממשלתיות (raw_supports)"
              : "Source: Open Budget — Government Supports (raw_supports)"}
          </p>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {isHe ? "לא נמצאו תמיכות ממשלתיות" : "No government supports found"}
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Landmark className="h-5 w-5 text-sky-500" />
          {isHe ? "תמיכות ממשלתיות" : "Government Supports"}
          <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-medium text-sky-500">
            {summary.supportCount}
          </span>
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {isHe
            ? "מקור: מפתח התקציב — תמיכות ממשלתיות (raw_supports)"
            : "Source: Open Budget — Government Supports (raw_supports)"}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Totals */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="text-xs text-muted-foreground mb-1">
              {isHe ? "סה״כ אושר" : "Total Approved"}
            </div>
            <div className="text-sm font-bold">{fmt(summary.totalApproved)}</div>
          </div>
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="text-xs text-muted-foreground mb-1">
              {isHe ? "סה״כ שולם" : "Total Paid"}
            </div>
            <div className="text-sm font-bold text-emerald-500">{fmt(summary.totalPaid)}</div>
          </div>
        </div>

        {/* Grant count */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {isHe ? "מספר תמיכות" : "Support Grants"}
          </span>
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <CheckCircle2 className="h-4 w-4 text-sky-500" />
            {summary.supportCount}
          </span>
        </div>

        {/* By ministry */}
        {summary.ministries.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              {isHe ? "לפי משרד" : "By Ministry"}
            </p>
            <div className="space-y-1.5">
              {summary.ministries.map((m) => (
                <div
                  key={m.name}
                  className="flex items-center justify-between gap-3 rounded-lg p-2 hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="text-sm truncate">{m.name || (isHe ? "לא ידוע" : "Unknown")}</span>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-sm font-semibold">{fmt(m.amount)}</div>
                    <div className="text-xs text-muted-foreground">
                      {m.count} {isHe ? "תמיכות" : "grants"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* By year */}
        {summary.byYear.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              {isHe ? "לפי שנה" : "By Year"}
            </p>
            <div className="space-y-1.5">
              {summary.byYear.map((y) => (
                <div
                  key={y.year}
                  className="flex items-center justify-between gap-3 rounded-lg p-2 hover:bg-accent/50 transition-colors"
                >
                  <span className="text-sm font-medium">{y.year}</span>
                  <div className="text-end">
                    <div className="text-sm font-semibold">{fmt(y.paid)}</div>
                    {y.approved !== y.paid && (
                      <div className="text-xs text-muted-foreground">
                        {isHe ? "אושר:" : "Approved:"} {fmt(y.approved)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Export + Link */}
        <div className="flex items-center justify-between pt-1">
          <a
            href={`https://next.obudget.org/s/?q=${summary.orgNumber}&dd=supports`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
          >
            <ExternalLink className="h-3 w-3" />
            {isHe ? "צפה בתמיכות במפתח התקציב" : "View supports on Open Budget"}
          </a>
          <button
            onClick={() => {
              const rows = [
                ...summary.ministries.map((m) => [
                  m.name || (isHe ? "לא ידוע" : "Unknown"),
                  "",
                  m.amount,
                  m.count,
                  "next.obudget.org guidestar (raw_supports)",
                ]),
                ...summary.byYear.map((y) => [
                  "",
                  y.year,
                  y.paid,
                  "",
                  "next.obudget.org guidestar (raw_supports)",
                ]),
              ]
              exportToCSV({
                filename: `gov-supports-${summary.orgNumber}`,
                headers: ["Ministry", "Year", "Amount (ILS)", "Count", "מקור / Source"],
                rows,
              })
            }}
            className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Download className="h-3 w-3" />
            {isHe ? "ייצוא" : "Export"}
          </button>
        </div>
      </CardContent>
    </Card>
  )
}
