"use client"

import type { RedFlag } from "@/lib/data/types-extended"
import { useLocale } from "@/lib/i18n/locale-context"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, Info, AlertOctagon } from "lucide-react"

interface RedFlagsPanelProps {
  flags: RedFlag[]
}

export function RedFlagsPanel({ flags }: RedFlagsPanelProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"

  if (flags.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-emerald-500 flex items-center gap-2">
            <Info className="h-4 w-4" />
            {isHe
              ? "לא זוהו ממצאים חריגים במקורות הנתונים הציבוריים"
              : "No anomalies detected in public data sources"}
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          {isHe ? "ממצאים וחריגות" : "Findings & Anomalies"}
          <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-500">
            {flags.length}
          </span>
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {isHe
            ? "מבוסס על הצלבת נתונים ציבוריים בלבד — אינו מהווה הוכחה להפרה"
            : "Based on cross-referencing public data only — does not constitute proof of violation"}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {flags.map((flag) => (
          <div
            key={flag.id}
            className={`rounded-lg border p-3 ${
              flag.severity === "critical"
                ? "border-red-500/30 bg-red-500/5"
                : flag.severity === "warning"
                  ? "border-amber-500/30 bg-amber-500/5"
                  : "border-border bg-muted/30"
            }`}
          >
            <div className="flex items-start gap-2">
              {flag.severity === "critical" ? (
                <AlertOctagon className="h-4 w-4 mt-0.5 text-red-500 shrink-0" />
              ) : flag.severity === "warning" ? (
                <AlertTriangle className="h-4 w-4 mt-0.5 text-amber-500 shrink-0" />
              ) : (
                <Info className="h-4 w-4 mt-0.5 text-blue-400 shrink-0" />
              )}
              <div>
                <p className="text-sm font-medium">
                  {isHe ? flag.titleHe : flag.title}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {isHe ? flag.descriptionHe : flag.description}
                </p>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
