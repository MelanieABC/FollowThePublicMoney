"use client"

import { useState } from "react"
import {
  ShieldCheck,
  AlertTriangle,
  GitMerge,
  Landmark,
  Info,
  Building2,
  ChevronDown,
  ChevronUp,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import {
  STANDARD_CATEGORY_META,
  type DonorForensicProfile,
} from "@/lib/data/forensic-metrics"
import { formatCurrency } from "@/lib/utils"

export function DonorAuditTrailSection({
  profile,
  locale,
}: {
  profile: DonorForensicProfile | null
  locale: string
}) {
  const [open, setOpen] = useState(false)
  if (!profile) return null

  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"
  const catMeta = STANDARD_CATEGORY_META[profile.standardCategory]

  return (
    <Card className="border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-start hover:bg-accent/30 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldCheck className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="text-sm font-medium text-white">
            {he
              ? "פירוט כתיבים גולמיים וכללי איחוד (לביקורת)"
              : "Verbatim Raw Spellings & Unification Rules (Audit)"}
          </span>
          <span className="hidden sm:inline-block rounded-full border border-border bg-[rgb(16,16,16)] px-2 py-0.5 text-[11px] text-muted-foreground tabular-nums">
            {he
              ? `${profile.rawVariants.length} כתיבים במרשם`
              : `${profile.rawVariants.length} raw spellings`}
          </span>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </button>

      {open && (
        <CardContent className="border-t border-border pt-4 space-y-4">
          {/* Plain-language audit summary row */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
              <p className="text-[11px] text-muted-foreground">
                {he ? "סיווג מתוקנן" : "Standardized Category"}
              </p>
              <p className="mt-1 text-sm font-semibold text-sky-300">
                {he ? catMeta.labelHe : catMeta.labelEn}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {profile.funderRule
                  ? he
                    ? `כלל מאומת: ${profile.funderRule.id}`
                    : `Verified rule: ${profile.funderRule.id}`
                  : he
                    ? "לפי מילון ישויות האתר"
                    : "Matched via canonical entity map"}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Landmark className="h-3 w-3" />
                {he ? "שיוך למדינה" : "Parent State"}
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {profile.parentEntityNameHe
                  ? he
                    ? profile.parentEntityNameHe
                    : profile.parentEntityNameEn
                  : he
                    ? "גוף עצמאי"
                    : "Independent entity"}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {profile.isStateOrgan
                  ? he
                    ? "כלול בסיכום המדינה"
                    : "Included in state total"
                  : he
                    ? "ישות משפטית נפרדת"
                    : "Distinct legal entity"}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <GitMerge className="h-3 w-3" />
                {he ? "כתיבים שאוחדו" : "Unified Spellings"}
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-white">
                {profile.rawVariants.length}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  {he ? "כתיבים גולמיים" : "raw spellings"}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {he ? "שמורים מילה במילה למטה" : "Preserved verbatim below"}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Building2 className="h-3 w-3" />
                {he ? "העמותה המובילה" : "Top Recipient"}
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-white">
                {profile.topRecipientSharePct.toFixed(0)}%
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
                {profile.topRecipientName
                  ? he
                    ? `הועברו אל ${profile.topRecipientName}`
                    : `Went to ${profile.topRecipientName}`
                  : "—"}
              </p>
            </div>
          </div>

          {/* Official Register Classification vs Standardized */}
          <div
            className={`rounded-lg border p-3 text-xs space-y-1.5 ${
              profile.hasOfficialTypeConflict
                ? "border-amber-500/35 bg-amber-500/10 text-amber-100"
                : "border-border bg-[rgb(16,16,16)] text-neutral-300"
            }`}
          >
            <div className="flex items-center gap-1.5 font-medium">
              {profile.hasOfficialTypeConflict ? (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              ) : (
                <Info className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              )}
              <span>
                {profile.hasOfficialTypeConflict
                  ? he
                    ? `במרשם דווחו ${profile.officialTypesReported.length} סיווגים שונים עבור תורם זה:`
                    : `Filers reported ${profile.officialTypesReported.length} different statutory types for this donor:`
                  : he
                    ? "סיווג רשמי שדווח ברשם (data.gov.il):"
                    : "Official statutory classification reported in register:"}
              </span>
            </div>
            {profile.officialTypesReported.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {profile.officialTypesReported.map((ot) => (
                  <span
                    key={ot}
                    className="rounded border border-white/15 bg-black/25 px-2 py-0.5 text-[11px]"
                  >
                    {ot}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">
                {he ? "לא צוין סיווג רשמי בשורות המקור." : "No official type reported in source rows."}
              </p>
            )}
          </div>

          {/* Explicit Unification Rule Evidence */}
          {profile.funderRule && (
            <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3 text-xs space-y-1.5">
              <p className="font-medium text-neutral-200">
                {he ? "בסיס כלל האיחוד:" : "Unification Rule Basis:"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {profile.funderRule.evidence.map((ev) => (
                  <span
                    key={ev}
                    className="rounded bg-[rgb(26,26,26)] px-2 py-0.5 font-mono text-[11px] text-neutral-300"
                  >
                    {ev}
                  </span>
                ))}
              </div>
              {profile.funderRule.note && (
                <p className="text-muted-foreground leading-relaxed">{profile.funderRule.note}</p>
              )}
            </div>
          )}

          {/* Verbatim raw spelling variants table */}
          {profile.rawVariants.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground">
                {he
                  ? `כתיבים גולמיים שאוחדו מהמרשם (${profile.rawVariants.length})`
                  : `Verbatim Reported Spellings Unified (${profile.rawVariants.length})`}
              </h4>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-[rgb(18,18,18)] text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-start font-medium">
                        {he ? "שם מדווח גולמי (data.gov.il)" : "Verbatim Reported Name"}
                      </th>
                      <th className="px-3 py-2 text-end font-medium">
                        {he ? "דיווחים" : "Filings"}
                      </th>
                      <th className="px-3 py-2 text-end font-medium">
                        {he ? "סכום (₪)" : "Amount (ILS)"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {profile.rawVariants.slice(0, 15).map((v) => (
                      <tr key={v.rawName} className="hover:bg-accent/30">
                        <td className="px-3 py-2 font-mono text-neutral-200">{v.rawName}</td>
                        <td className="px-3 py-2 text-end tabular-nums text-muted-foreground">
                          {v.count.toLocaleString(localeStr)}
                        </td>
                        <td className="px-3 py-2 text-end tabular-nums font-medium text-white">
                          {formatCurrency(v.amountILS, "ILS", localeStr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}
