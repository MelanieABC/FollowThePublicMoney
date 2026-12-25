"use client"

import { useState, useRef, useEffect } from "react"
import { Info, X, ExternalLink, AlertTriangle, CheckCircle2, FlaskConical } from "lucide-react"
import { useLocale } from "@/lib/i18n/locale-context"

interface MethodologySource {
  name: string
  url: string
  resourceId?: string
  retrievedAt?: string
}

export interface MethodologyPayload {
  formula: string
  formulaHe?: string
  sources: MethodologySource[]
  assumptions?: string[]
  assumptionsHe?: string[]
  limitations?: string[]
  limitationsHe?: string[]
  confidence?: "verified" | "estimated" | "exploratory"
  computedAt?: string
}

interface Props {
  methodology: MethodologyPayload
  /** Optional label shown next to the icon. Keep short. */
  label?: string
  size?: "xs" | "sm"
}

const confidenceMeta = {
  verified: {
    icon: CheckCircle2,
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    labelHe: "מאומת ממקור ראשוני",
    labelEn: "Verified — primary source",
  },
  estimated: {
    icon: AlertTriangle,
    color: "text-amber-400 bg-amber-500/10 border-amber-500/30",
    labelHe: "אומדן עם הנחות מוצהרות",
    labelEn: "Estimated — stated assumptions",
  },
  exploratory: {
    icon: FlaskConical,
    color: "text-violet-400 bg-violet-500/10 border-violet-500/30",
    labelHe: "חיפוש דפוסים — לא מובהק סטטיסטית",
    labelEn: "Exploratory — not statistically significant",
  },
} as const

export function MethodologyPopover({ methodology, label, size = "sm" }: Props) {
  const { locale, isRTL } = useLocale()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const isHe = locale === "he"

  useEffect(() => {
    if (!open) return
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onEsc)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onEsc)
    }
  }, [open])

  const conf = methodology.confidence ?? "estimated"
  const ConfIcon = confidenceMeta[conf].icon
  const iconSize = size === "xs" ? "h-3 w-3" : "h-3.5 w-3.5"
  const formula = isHe && methodology.formulaHe ? methodology.formulaHe : methodology.formula
  const assumptions = (isHe && methodology.assumptionsHe) || methodology.assumptions || []
  const limitations = (isHe && methodology.limitationsHe) || methodology.limitations || []

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen((v) => !v)
        }}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[rgb(140,140,140)] hover:text-white hover:bg-[rgb(38,38,38)] transition-colors"
        aria-label={isHe ? "הצג מתודולוגיה" : "Show methodology"}
      >
        <Info className={iconSize} />
        {label && <span>{label}</span>}
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-2 w-[min(420px,90vw)] rounded-xl border border-[rgb(46,46,46)] bg-[rgb(15,15,15)] p-4 shadow-2xl ${
            isRTL ? "end-0" : "start-0"
          }`}
          role="dialog"
        >
          <div className="flex items-start justify-between gap-2">
            <div className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${confidenceMeta[conf].color}`}>
              <ConfIcon className="h-3 w-3" />
              {isHe ? confidenceMeta[conf].labelHe : confidenceMeta[conf].labelEn}
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-[rgb(140,140,140)] hover:text-white hover:bg-[rgb(38,38,38)]"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Formula */}
          <div className="mt-3">
            <p className="text-[10px] uppercase tracking-wider font-semibold text-[rgb(140,140,140)]">
              {isHe ? "נוסחה" : "Formula"}
            </p>
            <code className="mt-1 block rounded-md bg-[rgb(20,20,20)] px-2 py-1.5 text-[11px] text-[rgb(220,220,220)] font-mono leading-relaxed">
              {formula}
            </code>
          </div>

          {/* Sources */}
          {methodology.sources?.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-[rgb(140,140,140)]">
                {isHe ? "מקורות ראשוניים" : "Primary sources"}
              </p>
              <ul className="mt-1 space-y-1">
                {methodology.sources.map((s, i) => (
                  <li key={i} className="text-[11px]">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                    >
                      {s.name}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    {s.resourceId && (
                      <span className="text-[rgb(110,110,110)] font-mono ms-1">
                        ({s.resourceId.slice(0, 8)}…)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Assumptions */}
          {assumptions.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-[rgb(140,140,140)]">
                {isHe ? "הנחות" : "Assumptions"}
              </p>
              <ul className="mt-1 space-y-1 text-[11px] text-[rgb(190,190,190)] list-disc ps-4 leading-relaxed">
                {assumptions.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          )}

          {/* Limitations */}
          {limitations.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-amber-400">
                {isHe ? "מגבלות — מה החישוב לא מודד" : "Limitations — what this does NOT measure"}
              </p>
              <ul className="mt-1 space-y-1 text-[11px] text-[rgb(190,190,190)] list-disc ps-4 leading-relaxed">
                {limitations.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </div>
          )}

          {methodology.computedAt && (
            <p className="mt-3 pt-2 border-t border-[rgb(38,38,38)] text-[10px] text-[rgb(110,110,110)]">
              {isHe ? "חושב ב-" : "Computed at "}{new Date(methodology.computedAt).toLocaleString(isHe ? "he-IL" : "en-US")}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
