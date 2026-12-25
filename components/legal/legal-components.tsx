"use client"

import { useEffect, useState } from "react"
import { useLocale } from "@/lib/i18n/locale-context"
import { cn } from "@/lib/utils"
import {
  type DisplayStatus,
  type SourceInfo,
  type MissingDataLabel,
  type AttributionBasis,
  type ReviewStatus,
  type ReliabilityLevel,
  type SourceGap,
  STATUS_COLORS,
  STATUS_LABELS_HE,
  STATUS_LABELS_EN,
  MISSING_LABELS_HE,
  MISSING_LABELS_EN,
  ATTRIBUTION_LABELS_HE,
  ATTRIBUTION_LABELS_EN,
  REVIEW_LABELS_HE,
  RELIABILITY_LABELS_HE,
  LEGAL_DISCLAIMERS,
} from "@/lib/legal/display-types"
import {
  Info,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  ExternalLink,
  HelpCircle,
  Scale,
  Flag,
} from "lucide-react"
import { CONTACT_EMAIL } from "@/lib/site-config"

// ============================================================================
// Legal Top Banner - Always visible, not collapsible
// ============================================================================

export function LegalTopBanner() {
  const { locale } = useLocale()
  const disclaimers = locale === "he" ? LEGAL_DISCLAIMERS.topBanner.he : LEGAL_DISCLAIMERS.topBanner.en

  return (
    // Tinted fill and a readable ink step, not a light-mode swatch: the app
    // surface is #0a0a0a, against which bg-amber-50 reads as a broken white bar.
    <div className="bg-amber-500/10 border-b border-amber-500/25 px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm">
      <div className="max-w-7xl mx-auto space-y-0.5 sm:space-y-1">
        <p className="text-amber-200 font-medium leading-snug">
          <AlertCircle className="inline-block h-3.5 w-3.5 sm:h-4 sm:w-4 me-1.5 -mt-0.5" />
          {disclaimers.primary}
        </p>
        <p className="text-amber-200/70 text-[11px] sm:text-xs leading-snug">
          {disclaimers.secondary}
        </p>
      </div>
    </div>
  )
}

// ============================================================================
// Status Badge
// ============================================================================

interface StatusBadgeProps {
  status: DisplayStatus
  size?: "sm" | "md"
  showIcon?: boolean
}

export function StatusBadge({ status, size = "sm", showIcon = true }: StatusBadgeProps) {
  const { locale } = useLocale()
  const labels = locale === "he" ? STATUS_LABELS_HE : STATUS_LABELS_EN
  const colors = STATUS_COLORS[status]

  const icons: Record<DisplayStatus, React.ReactNode> = {
    "verified-official": <CheckCircle2 className="h-3 w-3" />,
    "found-in-report": <FileText className="h-3 w-3" />,
    "found-in-secondary": <FileText className="h-3 w-3" />,
    "not-found": <AlertCircle className="h-3 w-3" />,
    "partial": <HelpCircle className="h-3 w-3" />,
    "needs-manual-review": <Clock className="h-3 w-3" />,
    "not-applicable": <Info className="h-3 w-3" />,
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
        colors,
        size === "sm" ? "text-[10px]" : "text-xs"
      )}
    >
      {showIcon && icons[status]}
      {labels[status]}
    </span>
  )
}

// ============================================================================
// Source Info Tooltip
// ============================================================================

interface SourceInfoTooltipProps {
  source: SourceInfo
  children: React.ReactNode
}

export function SourceInfoTooltip({ source, children }: SourceInfoTooltipProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"

  const sourceTypeLabels: Record<string, { he: string; en: string }> = {
    "law": { he: "חוק", en: "Law" },
    "regulations": { he: "תקנות", en: "Regulations" },
    "official-guideline": { he: "הנחיה רשמית", en: "Official Guideline" },
    "quarterly-report": { he: "דיווח רבעוני", en: "Quarterly Report" },
    "annual-report": { he: "דיווח שנתי", en: "Annual Report" },
    "narrative-report": { he: "דוח מילולי", en: "Narrative Report" },
    "guidestar": { he: "גיידסטאר", en: "GuideStar" },
    "org-website": { he: "אתר הארגון", en: "Organization Website" },
  }

  const sourceStatusLabels: Record<string, { he: string; en: string }> = {
    "official": { he: "רשמי", en: "Official" },
    "secondary": { he: "משני", en: "Secondary" },
    "display-only": { he: "תצוגתי בלבד", en: "Display Only" },
    "needs-verification": { he: "טעון אימות", en: "Needs Verification" },
  }

  return (
    <div className="group relative inline-flex items-center">
      {children}
      <button className="me-1 text-muted-foreground hover:text-foreground">
        <Info className="h-3.5 w-3.5" />
      </button>
      <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block z-50">
        <div className="bg-popover border border-border rounded-lg shadow-lg p-3 text-xs min-w-[200px]">
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{isHe ? "מקור:" : "Source:"}</span>
              <span className="font-medium">{source.primarySource}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{isHe ? "סוג:" : "Type:"}</span>
              <span>{sourceTypeLabels[source.sourceType]?.[locale] ?? source.sourceType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{isHe ? "עדכון:" : "Updated:"}</span>
              <span>{source.retrievalDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{isHe ? "סטטוס:" : "Status:"}</span>
              <span>{sourceStatusLabels[source.sourceStatus]?.[locale] ?? source.sourceStatus}</span>
            </div>
            {source.relianceNote && (
              <div className="pt-1 border-t border-border text-muted-foreground">
                {source.relianceNote}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// Missing Data Label
// ============================================================================

interface MissingDataDisplayProps {
  reason: MissingDataLabel
}

export function MissingDataDisplay({ reason }: MissingDataDisplayProps) {
  const { locale } = useLocale()
  const labels = locale === "he" ? MISSING_LABELS_HE : MISSING_LABELS_EN

  return (
    <span className="text-muted-foreground italic text-sm">
      {labels[reason]}
    </span>
  )
}

// ============================================================================
// Attribution Badge
// ============================================================================

interface AttributionBadgeProps {
  basis: AttributionBasis
}

export function AttributionBadge({ basis }: AttributionBadgeProps) {
  const { locale } = useLocale()
  const labels = locale === "he" ? ATTRIBUTION_LABELS_HE : ATTRIBUTION_LABELS_EN

  const colors: Record<AttributionBasis, string> = {
    "explicit-in-text": "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    "canonical-verified": "bg-blue-500/15 text-blue-300 border-blue-500/30",
    "alias-dictionary": "bg-amber-500/15 text-amber-300 border-amber-500/30",
    "needs-manual-review": "bg-orange-500/15 text-orange-300 border-orange-500/30",
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] border",
        colors[basis]
      )}
    >
      {labels[basis]}
    </span>
  )
}

// ============================================================================
// Review Status Badge
// ============================================================================

interface ReviewBadgeProps {
  status: ReviewStatus
}

export function ReviewBadge({ status }: ReviewBadgeProps) {
  const { locale } = useLocale()
  const label = locale === "he" ? REVIEW_LABELS_HE[status] : status

  const colors: Record<ReviewStatus, string> = {
    "not-reviewed": "bg-neutral-500/15 text-neutral-300",
    "manually-reviewed": "bg-blue-500/15 text-blue-300",
    "manually-verified": "bg-emerald-500/15 text-emerald-300",
    "disputed": "bg-red-500/15 text-red-300",
    "returned-for-review": "bg-orange-500/15 text-orange-300",
  }

  return (
    <span className={cn("text-[10px] px-1.5 py-0.5 rounded", colors[status])}>
      {label}
    </span>
  )
}

// ============================================================================
// Reliability Indicator
// ============================================================================

interface ReliabilityIndicatorProps {
  level: ReliabilityLevel
  showLabel?: boolean
}

export function ReliabilityIndicator({ level, showLabel = false }: ReliabilityIndicatorProps) {
  const { locale } = useLocale()

  const colors: Record<ReliabilityLevel, string> = {
    1: "bg-green-500",
    2: "bg-green-400",
    3: "bg-blue-400",
    4: "bg-yellow-400",
    5: "bg-orange-400",
  }

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className={cn(
              "w-1.5 h-3 rounded-sm",
              i <= (6 - level) ? colors[level] : "bg-neutral-200"
            )}
          />
        ))}
      </div>
      {showLabel && locale === "he" && (
        <span className="text-[10px] text-muted-foreground">
          {RELIABILITY_LABELS_HE[level]}
        </span>
      )}
    </div>
  )
}

// ============================================================================
// Source Gap Display
// ============================================================================

interface SourceGapDisplayProps {
  gap: SourceGap
}

export function SourceGapDisplay({ gap }: SourceGapDisplayProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"

  const gapTypeLabels: Record<string, { he: string; en: string }> = {
    "amount": { he: "סכום", en: "Amount" },
    "date": { he: "תאריך", en: "Date" },
    "donor": { he: "תורם", en: "Donor" },
    "purpose": { he: "מטרה", en: "Purpose" },
    "publication": { he: "פרסום", en: "Publication" },
  }

  return (
    <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-3 text-sm">
      <div className="flex items-start gap-2">
        <AlertCircle className="h-4 w-4 text-orange-600 mt-0.5 shrink-0" />
        <div className="space-y-2">
          <p className="font-medium text-orange-200">
            {isHe ? "נמצא פער בין המקורות שנבדקו" : "Gap found between checked sources"}
          </p>
          <div className="text-xs space-y-1 text-orange-200/80">
            <p>
              <span className="font-medium">{gap.sourceA.name}:</span>{" "}
              {gap.sourceA.status === "found"
                ? (isHe ? "אותר" : "Found") + (gap.sourceA.value ? ` (${gap.sourceA.value})` : "")
                : (isHe ? "לא אותר" : "Not found")}
            </p>
            <p>
              <span className="font-medium">{gap.sourceB.name}:</span>{" "}
              {gap.sourceB.status === "found"
                ? (isHe ? "אותר" : "Found") + (gap.sourceB.value ? ` (${gap.sourceB.value})` : "")
                : (isHe ? "לא אותר" : "Not found")}
            </p>
            <p className="pt-1 text-muted-foreground">
              {isHe ? "מהות הפער:" : "Gap type:"} {gapTypeLabels[gap.gapType]?.[locale] ?? gap.gapType}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// Table Disclaimer
// ============================================================================

export function TableDisclaimer() {
  const { locale } = useLocale()
  const text = locale === "he" ? LEGAL_DISCLAIMERS.table.he : LEGAL_DISCLAIMERS.table.en

  return (
    <p className="text-xs text-muted-foreground mb-2">
      <Info className="inline-block h-3 w-3 me-1 -mt-0.5" />
      {text}
    </p>
  )
}

// ============================================================================
// Chart Methodology Note
// ============================================================================

export function ChartMethodologyNote() {
  const { locale } = useLocale()
  const text = locale === "he" ? LEGAL_DISCLAIMERS.chart.he : LEGAL_DISCLAIMERS.chart.en

  return (
    <p className="text-[10px] text-muted-foreground mt-2 leading-tight">
      {text}
    </p>
  )
}

// ============================================================================
// Card Disclaimer
// ============================================================================

export function CardDisclaimer() {
  const { locale } = useLocale()
  const text = locale === "he" ? LEGAL_DISCLAIMERS.card.he : LEGAL_DISCLAIMERS.card.en

  return (
    <div className="bg-muted/50 rounded-md p-2 mt-4">
      <p className="text-[10px] text-muted-foreground">
        <Info className="inline-block h-3 w-3 me-1 -mt-0.5" />
        {text}
      </p>
    </div>
  )
}

// ============================================================================
// Field Info Tooltip
// ============================================================================

export function FieldInfoTooltip() {
  const { locale } = useLocale()
  const text = locale === "he" ? LEGAL_DISCLAIMERS.field.he : LEGAL_DISCLAIMERS.field.en

  return (
    <span className="group relative">
      <Info className="h-3 w-3 text-muted-foreground hover:text-foreground cursor-help" />
      <span className="absolute bottom-full right-0 mb-1 hidden group-hover:block z-50 bg-popover border border-border rounded p-2 text-[10px] w-48 shadow-lg">
        {text}
      </span>
    </span>
  )
}

// ============================================================================
// Deadline Status Display
// ============================================================================

interface DeadlineStatusProps {
  deadlinePassed: boolean
  reportFound: boolean | null
}

export function DeadlineStatus({ deadlinePassed, reportFound }: DeadlineStatusProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"

  if (!deadlinePassed) {
    return (
      <span className="text-xs text-muted-foreground">
        {isHe ? "מועד הדיווח טרם חלף" : "Deadline not yet passed"}
      </span>
    )
  }

  if (reportFound === true) {
    return (
      <span className="text-xs text-green-600">
        {isHe ? "דיווח אותר במועד" : "Report found on time"}
      </span>
    )
  }

  if (reportFound === false) {
    return (
      <span className="text-xs text-orange-600">
        {locale === "he"
          ? LEGAL_DISCLAIMERS.deadlinePassed.he
          : LEGAL_DISCLAIMERS.deadlinePassed.en}
      </span>
    )
  }

  return (
    <span className="text-xs text-yellow-600">
      {isHe ? "דורש בדיקה" : "Requires verification"}
    </span>
  )
}

// ============================================================================
// Raw Value Display - Shows original value alongside normalized
// ============================================================================

interface RawValueDisplayProps {
  rawValue: string
  normalizedValue?: string
  attributionBasis?: AttributionBasis
}

export function RawValueDisplay({ rawValue, normalizedValue, attributionBasis }: RawValueDisplayProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"

  if (!normalizedValue || rawValue === normalizedValue) {
    return <span>{rawValue}</span>
  }

  return (
    <div className="space-y-0.5">
      <div className="font-medium">{normalizedValue}</div>
      <div className="text-xs text-muted-foreground flex items-center gap-1.5">
        <span>{isHe ? "כפי שדווח:" : "As reported:"}</span>
        <span className="font-mono bg-muted px-1 rounded">{rawValue}</span>
        {attributionBasis && <AttributionBadge basis={attributionBasis} />}
      </div>
    </div>
  )
}

// ============================================================================
// Source Card - Required on every page
// ============================================================================

interface SourceCardProps {
  sources: SourceInfo[]
}

export function SourceCard({ sources }: SourceCardProps) {
  const { locale } = useLocale()
  const isHe = locale === "he"

  const sourceTypeLabels: Record<string, { he: string; en: string }> = {
    "law": { he: "חוק", en: "Law" },
    "regulations": { he: "תקנות", en: "Regulations" },
    "official-guideline": { he: "הנחיה רשמית", en: "Official Guideline" },
    "quarterly-report": { he: "דיווח רבעוני", en: "Quarterly Report" },
    "annual-report": { he: "דיווח שנתי", en: "Annual Report" },
    "narrative-report": { he: "דוח מילולי", en: "Narrative Report" },
    "guidestar": { he: "גיידסטאר", en: "GuideStar" },
    "org-website": { he: "אתר הארגון", en: "Organization Website" },
  }

  const sourceStatusLabels: Record<string, { he: string; en: string }> = {
    "official": { he: "רשמי", en: "Official" },
    "secondary": { he: "משני", en: "Secondary" },
    "display-only": { he: "תצוגתי בלבד", en: "Display Only" },
    "needs-verification": { he: "טעון אימות", en: "Needs Verification" },
  }

  const relianceLevelLabels: Record<string, { he: string; en: string }> = {
    "normative": { he: "מקור נורמטיבי", en: "Normative Source" },
    "reporting": { he: "מקור דיווח", en: "Reporting Source" },
    "reflective": { he: "מקור משקף", en: "Reflective Source" },
    "supplementary": { he: "מקור משלים", en: "Supplementary Source" },
  }

  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
        <FileText className="h-4 w-4" />
        {isHe ? "מקור המידע" : "Data Source"}
      </h3>
      <div className="space-y-3">
        {sources.map((source, i) => (
          <div key={i} className="text-xs space-y-1 pb-2 border-b border-border last:border-0 last:pb-0">
            <div className="flex justify-between items-start">
              <span className="font-medium">{source.primarySource}</span>
              <span className={cn(
                "px-1.5 py-0.5 rounded text-[10px]",
                source.sourceStatus === "official" ? "bg-emerald-500/15 text-emerald-300" :
                source.sourceStatus === "secondary" ? "bg-blue-500/15 text-blue-300" :
                "bg-amber-500/15 text-amber-300"
              )}>
                {sourceStatusLabels[source.sourceStatus]?.[locale]}
              </span>
            </div>
            <div className="text-muted-foreground grid grid-cols-2 gap-1">
              <span>{isHe ? "סוג:" : "Type:"} {sourceTypeLabels[source.sourceType]?.[locale]}</span>
              <span>{isHe ? "עדכון:" : "Updated:"} {source.retrievalDate}</span>
              <span className="col-span-2">
                {isHe ? "רמת הסתמכות:" : "Reliance:"} {relianceLevelLabels[source.relianceLevel]?.[locale]}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ============================================================================
// Report Error Button — opens a prefilled correction / right-of-reply email
// ============================================================================

interface ReportErrorButtonProps {
  /** Short context (e.g. entity name or page) added to the email subject. */
  context?: string
}

export function ReportErrorButton({ context }: ReportErrorButtonProps) {
  const { t, isRTL } = useLocale()
  const [pageUrl, setPageUrl] = useState("")

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPageUrl(window.location.href)
    }
  }, [])

  const subject = context
    ? `${t.common.reportErrorSubject} — ${context}`
    : t.common.reportErrorSubject
  const body = isRTL
    ? `נא לפרט את הנתון לתיקון ואת המקור הרשמי התומך:\n\nכתובת העמוד: ${pageUrl}`
    : `Please describe the data point to correct and the supporting official source:\n\nPage URL: ${pageUrl}`
  const href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  return (
    <a
      href={href}
      className="no-print inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-blue-500/50 hover:text-white"
    >
      <Flag className="h-3.5 w-3.5" />
      {t.common.reportError}
    </a>
  )
}

// ============================================================================
// Neutrality Note — uniform, reusable across every cross-reference page
// ============================================================================

interface NeutralityNoteProps {
  /** Optional context passed to the embedded "report an error" button. */
  context?: string
  /** Hide the report-error button (e.g. when one already exists nearby). */
  hideReport?: boolean
  className?: string
}

export function NeutralityNote({ context, hideReport, className }: NeutralityNoteProps) {
  const { t } = useLocale()

  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground sm:text-xs">
        <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span className="max-w-3xl">{t.common.neutralityNote}</span>
      </p>
      {!hideReport && (
        <div className="shrink-0">
          <ReportErrorButton context={context} />
        </div>
      )}
    </div>
  )
}
