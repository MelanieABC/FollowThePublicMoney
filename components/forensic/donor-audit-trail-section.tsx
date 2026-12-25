"use client"

import {
  ShieldCheck,
  AlertTriangle,
  GitMerge,
  Landmark,
  Info,
  Scale,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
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
  if (!profile) return null
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"
  const catMeta = STANDARD_CATEGORY_META[profile.standardCategory]

  return (
    <Card className="border-blue-500/20">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4.5 w-4.5 text-sky-400" />
          {he
            ? "ביקורת סטנדרטיזציה, כתיבים גולמיים וריכוזיות (Audit Trail)"
            : "Standardization Audit, Raw Spellings & Concentration"}
        </CardTitle>
        <CardDescription className="text-xs">
          {he
            ? "שקיפות מלאה של כל השמות הגולמיים שאוחדו מהמרשם, השוואת סיווג הרשם לסיווג המתוקנן, ופיזור הנמענים."
            : "Full auditability of every raw reported spelling unified from the register, official vs standardized taxonomy, and recipient concentration."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Top audit summary row */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground">
              {he ? "סיווג מתוקנן (תקן האתר)" : "Standardized Taxonomy"}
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
                  ? "סיווג לפי donor-canonicalization"
                  : "Classified via donor-canonicalization"}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Landmark className="h-3 w-3" />
              {he ? "היררכיית מדינת-אם" : "Parent State Hierarchy"}
            </p>
            <p className="mt-1 text-sm font-semibold text-white">
              {profile.parentEntityNameHe
                ? he
                  ? profile.parentEntityNameHe
                  : profile.parentEntityNameEn
                : he
                  ? "גוף עצמאי (ללא מדינת-אם)"
                  : "Independent entity (no parent state)"}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {profile.isStateOrgan
                ? he
                  ? "אורגן רשמי של המדינה (נכלל ב-Rollup)"
                  : "Official state organ (included in state rollup)"
                : he
                  ? "ישות משפטית נפרדת"
                  : "Distinct legal entity"}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <GitMerge className="h-3 w-3" />
              {he ? "פיצול שמות במרשם" : "Spelling Fragmentation"}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {profile.rawVariants.length}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {he ? "כתיבים גולמיים" : "raw spellings"}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {he ? "כל כתיב מקורי שמור לביקורת למטה" : "Every verbatim spelling preserved below"}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-[rgb(16,16,16)] p-3">
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Scale className="h-3 w-3" />
              {he ? "ריכוזיות נמענים (HHI)" : "Recipient Concentration (HHI)"}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-white">
              {profile.recipientHHI.toLocaleString(localeStr)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
              {profile.topRecipientName
                ? he
                  ? `${profile.topRecipientSharePct.toFixed(0)}% אל ${profile.topRecipientName}`
                  : `${profile.topRecipientSharePct.toFixed(0)}% to ${profile.topRecipientName}`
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
                  ? `סיווג רשמי לא אחיד במרשם: עמותות דיווחו ${profile.officialTypesReported.length} סיווגים רשמיים שונים עבור תורם זה`
                  : `Inconsistent official classification: filers reported ${profile.officialTypesReported.length} different statutory types for this donor`
                : he
                  ? "סיווג רשמי שדווח ברשם (data.gov.il):"
                  : "Official statutory classification reported in register (data.gov.il):"}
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
              {he ? "ראיות כלל האיחוד (funder-unification.ts):" : "Unification Rule Evidence (funder-unification.ts):"}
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
                ? `כל הכתיבים הגולמיים שאוחדו מהמרשם (${profile.rawVariants.length})`
                : `All Verbatim Reported Spellings Unified (${profile.rawVariants.length})`}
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
    </Card>
  )
}
