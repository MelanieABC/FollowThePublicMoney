"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "motion/react"
import { useLocale } from "@/lib/i18n/locale-context"
import { cn } from "@/lib/utils"
import { VERIFIED_FINDINGS, type VerifiedFinding } from "@/lib/data/verified-findings"
import { MotionCardWrapper } from "@/components/ui/motion-primitives"
import { EASE_SETTLE } from "@/lib/motion/variants"
import { ChevronDown, ChevronUp, ExternalLink, ShieldCheck, Ruler, HelpCircle } from "lucide-react"

const CONFIDENCE = {
  verified: {
    icon: ShieldCheck,
    he: "אומת מול מקור נוסף",
    en: "Verified against a second source",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  measured: {
    icon: Ruler,
    he: "נמדד מהמקור הרשמי",
    en: "Measured from the official source",
    className: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  },
  "open-question": {
    icon: HelpCircle,
    he: "שאלה פתוחה",
    en: "Open question",
    className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
} as const

function formatHeadline(
  { value, unit }: VerifiedFinding["headline"],
  locale: string
): string {
  const n = new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-US")
  switch (unit) {
    case "ILS":
      return `₪${n.format(value)}`
    case "EUR":
      return `€${n.format(value)}`
    case "percent":
      return `${value}%`
    default:
      return n.format(value)
  }
}

function FindingCard({ finding, index }: { finding: VerifiedFinding; index: number }) {
  const { locale } = useLocale()
  const [open, setOpen] = useState(false)
  const he = locale === "he"
  const conf = CONFIDENCE[finding.confidence]
  const ConfIcon = conf.icon

  const body = he ? finding.bodyHe : finding.bodyEn
  const caveat = he ? finding.caveatHe : finding.caveatEn
  const firstParagraph = body.split("\n\n")[0] ?? body

  return (
    <MotionCardWrapper index={index} liftPx={2}>
      <article className="rounded-xl border border-border bg-card overflow-hidden transition-[border-color,box-shadow] duration-200 hover:border-neutral-600 hover:shadow-lg hover:shadow-black/30">
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                    conf.className
                  )}
                >
                  <ConfIcon className="h-3 w-3 shrink-0" />
                  {he ? conf.he : conf.en}
                </span>
              </div>
              <h3 className="text-base font-semibold leading-snug text-white">
                {he ? finding.titleHe : finding.titleEn}
              </h3>
              {!open && (
                <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
                  {firstParagraph}
                </p>
              )}
            </div>

            <div className="flex sm:flex-col items-center sm:items-end gap-3 sm:gap-1.5 shrink-0">
              <div className="text-lg font-semibold tracking-tight tabular-nums text-white">
                {formatHeadline(finding.headline, locale)}
              </div>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-[rgb(18,18,18)] px-2.5 py-1 text-xs font-medium text-blue-400 hover:text-blue-300 hover:border-blue-500/40 transition-colors"
              >
                {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {open
                  ? he
                    ? "סגור"
                    : "Close"
                  : he
                    ? "קרא פירוט ומקורות"
                    : "Read details & sources"}
              </button>
            </div>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_SETTLE }}
              className="border-t border-border bg-muted/25 px-4 sm:px-5 py-4 space-y-3"
            >
              <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                {body.split("\n\n").map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              {caveat && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs sm:text-sm text-amber-200/90">
                  {caveat}
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-border/60">
                <div>
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {he ? "מקורות" : "Sources"}
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {finding.sources.map((s, i) => (
                      <li key={i} className="text-xs sm:text-sm">
                        {s.url ? (
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-400 hover:underline"
                          >
                            {s.label}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          s.label
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {he ? "איך חושב" : "Method"}
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {finding.method}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </article>
    </MotionCardWrapper>
  )
}

export function FindingsPanel() {
  const { locale } = useLocale()
  const he = locale === "he"

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-white">
          {he ? "ממצאים מרכזיים מהנתונים" : "Key Findings from the Data"}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {he
            ? "כל ממצא מבוסס על מקור רשמי וניתן לפתיחה לפירוט מלא, סייגים ומקורות."
            : "Every finding is grounded in official sources — expand any row for full details, caveats, and links."}
        </p>
      </div>

      <div className="grid gap-3">
        {VERIFIED_FINDINGS.map((f, idx) => (
          <FindingCard key={f.id} finding={f} index={idx} />
        ))}
      </div>
    </section>
  )
}
