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

  return (
    <MotionCardWrapper index={index} liftPx={2}>
      <article className="rounded-xl border border-border bg-card overflow-hidden transition-[border-color,box-shadow] duration-200 hover:border-neutral-600 hover:shadow-xl hover:shadow-black/40">
        <div className="p-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0 flex-1">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  conf.className
                )}
              >
                <ConfIcon className="h-3 w-3 shrink-0" />
                {he ? conf.he : conf.en}
              </span>
              <h3 className="mt-2.5 text-lg font-semibold leading-snug">
                {he ? finding.titleHe : finding.titleEn}
              </h3>
            </div>
            {/* Deliberately not a hero figure. A view gets exactly one of those,
                and it belongs to MoneySummary — five competing large numbers left
                the reader unable to tell which one mattered. */}
            <div className="text-end shrink-0">
              <div className="text-xl font-semibold tracking-tight tabular-nums">
                {formatHeadline(finding.headline, locale)}
              </div>
            </div>
          </div>

          {/* Paragraphs are separated by blank lines in the source text. */}
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
            {body.split("\n\n").map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          {/* The caveat is part of the finding, not fine print — same weight as
              the body, visually marked so it cannot be skimmed past. */}
          {caveat && (
            <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200/90">
              {caveat}
            </p>
          )}

          <button
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {he ? "מקורות ושיטת החישוב" : "Sources and method"}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_SETTLE }}
              className="border-t border-border bg-muted/30 px-5 py-4 space-y-3"
            >
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {he ? "מקורות" : "Sources"}
                </div>
                <ul className="mt-1.5 space-y-1">
                  {finding.sources.map((s, i) => (
                    <li key={i} className="text-sm">
                      {s.url ? (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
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
                <p className="mt-1 text-sm text-muted-foreground">{finding.method}</p>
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
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">{he ? "ממצאים" : "Findings"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {he
            ? "כל ממצא מגיע ממקור ציבורי רשמי, עם הנתון כפי שדווח ועם שיטת החישוב. מה שהנתונים אינם יכולים לקבוע — כתוב במפורש."
            : "Every finding comes from an official public source, shown as reported and with its method. Where the data cannot settle a question, that is stated."}
        </p>
      </div>

      <div className="grid gap-4">
        {VERIFIED_FINDINGS.map((f, idx) => (
          <FindingCard key={f.id} finding={f} index={idx} />
        ))}
      </div>
    </section>
  )
}
