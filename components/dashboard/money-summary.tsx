"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { useLocale } from "@/lib/i18n/locale-context"
import { NEUTRAL, SERIES } from "@/lib/viz/palette"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"

/**
 * The financial summary the dashboard leads with.
 *
 * One hero figure, then the tiles that qualify it. The rule is that a view has
 * exactly one hero — five competing large numbers is what the findings list was
 * doing, and it left the reader with no idea which number mattered.
 *
 * Every figure here is measured from the stored snapshot of the official
 * register, and the two structural outliers are shown as their own tiles rather
 * than folded into the total, because two recipients account for ~70% of it and
 * a single headline figure that includes them describes them rather than the
 * dataset.
 */

const FIGURES = {
  totalAll: 10_721_203_863,
  holocaustFund: 5_043_142_896,
  zeroWRow: 2_465_183_984,
  /** totalAll minus the two structural outliers above. */
  restOfCivilSociety: 3_212_876_983,
  ngos: 514,
  years: "2012–2026",
  rows: 13_804,
}

/** Compact for display; the exact value goes in the title attribute so nothing
 *  is lost. Hebrew gets the same compact notation the locale expects. */
function compact(n: number, locale: string): string {
  return new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n)
}

function exact(n: number, locale: string): string {
  return new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-US").format(n)
}

interface TileProps {
  label: string
  value: string
  exactValue?: string
  /** Colour reinforces a grouping; it never carries the meaning on its own. */
  accent?: string
  note?: string
  /** Where this figure's underlying rows live. Every number should open. */
  href?: string
  /** What the reader will find there, e.g. "412 rows". */
  drillLabel?: string
  index?: number
}

function Tile({ label, value, exactValue, accent, note, href, drillLabel, index = 0 }: TileProps) {
  const body = (
    <>
      <div className="flex items-center gap-2">
        {accent && (
          <span
            aria-hidden
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: accent }}
          />
        )}
        <span className="text-xs" style={{ color: NEUTRAL.textSecondary }}>
          {label}
        </span>
      </div>
      {/* Proportional figures: tabular-nums makes a standalone display number
          look loose, and is reserved for columns that must align. */}
      <div
        className="mt-1.5 text-2xl font-semibold"
        style={{ color: NEUTRAL.textPrimary }}
        title={exactValue}
      >
        {value}
      </div>
      {note && (
        <div className="mt-1 text-xs leading-snug" style={{ color: NEUTRAL.textSecondary }}>
          {note}
        </div>
      )}
      {href && drillLabel && (
        <div className="mt-2 inline-flex items-center gap-1 text-xs" style={{ color: SERIES[0] }}>
          {drillLabel}
          <ArrowLeft className="h-3 w-3 rtl:rotate-0 ltr:rotate-180 transition-transform duration-150 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5" />
        </div>
      )}
    </>
  )

  const className =
    "group block h-full rounded-xl border p-4 text-start transition-[border-color,box-shadow] duration-200"
  const style = { borderColor: NEUTRAL.grid, background: NEUTRAL.surfaceRaised }

  // Only render a link when there is somewhere real to go — a dead affordance
  // is worse than none.
  return href ? (
    <MotionCardWrapper index={index} liftPx={3}>
      <Link
        href={href}
        className={className + " hover:!border-neutral-500 hover:shadow-xl hover:shadow-black/45"}
        style={style}
      >
        {body}
      </Link>
    </MotionCardWrapper>
  ) : (
    <MotionCardWrapper index={index} interactive={false}>
      <div className={className} style={style}>
        {body}
      </div>
    </MotionCardWrapper>
  )
}

export function MoneySummary() {
  const { locale } = useLocale()
  const he = locale === "he"
  const c = (n: number) => `₪${compact(n, locale)}`
  const e = (n: number) => `₪${exact(n, locale)}`

  return (
    <FadeInSection index={0}>
      <section
        className="rounded-xl border p-5 shadow-lg shadow-black/20"
        style={{ borderColor: NEUTRAL.grid, background: NEUTRAL.surface }}
        dir={he ? "rtl" : "ltr"}
      >
        <div className="text-sm" style={{ color: NEUTRAL.textSecondary }}>
          {he
            ? `מימון זר לעמותות ישראליות · ${FIGURES.ngos} עמותות · ${FIGURES.years}`
            : `Foreign funding of Israeli NGOs · ${FIGURES.ngos} NGOs · ${FIGURES.years}`}
        </div>

        {/* The one hero figure for this view. */}
        <div
          className="mt-1 text-5xl font-semibold tracking-tight"
          style={{ color: NEUTRAL.textPrimary }}
          title={e(FIGURES.totalAll)}
        >
          {c(FIGURES.totalAll)}
        </div>
        <Link
          href="/super-search"
          className="mt-1 inline-flex items-center gap-1 text-xs hover:underline"
          style={{ color: NEUTRAL.textSecondary }}
        >
          {he
            ? `סך הדיווחים במרשם הרשמי — ${exact(FIGURES.rows, locale)} שורות`
            : `Total reported in the official register — ${exact(FIGURES.rows, locale)} rows`}
          <ArrowLeft className="h-3 w-3 rtl:rotate-0 ltr:rotate-180" />
        </Link>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Tile
            index={1}
            accent={SERIES[0]}
            href="/donors"
            drillLabel={he ? "כל התורמים" : "All donors"}
            label={he ? "שאר החברה האזרחית" : "Rest of civil society"}
            value={c(FIGURES.restOfCivilSociety)}
            exactValue={e(FIGURES.restOfCivilSociety)}
            note={
              he
                ? "הסכום ללא שני החריגים שלהלן — זה המספר שמתאר את המאגר"
                : "Excluding the two outliers below — the figure that describes the dataset"
            }
          />
          <Tile
            index={2}
            accent={SERIES[1]}
            href="/search?q=%D7%A8%D7%95%D7%95%D7%97%D7%AA%20%D7%A0%D7%A4%D7%92%D7%A2%D7%99%20%D7%94%D7%A9%D7%95%D7%90%D7%94"
            drillLabel={he ? "73 הדיווחים" : "All 73 filings"}
            label={he ? "פיצויי שואה" : "Holocaust restitution"}
            value={c(FIGURES.holocaustFund)}
            exactValue={e(FIGURES.holocaustFund)}
            note={
              he
                ? "47% מהמאגר. תוכנית פיצויים בין-מדינתית, לא תרומה לפעילות ציבורית"
                : "47% of the dataset. An inter-state restitution programme, not funding for public advocacy"
            }
          />
          <Tile
            index={3}
            accent={SERIES[7]}
            href="/search?q=%D7%A8%D7%95%D7%91%D7%99%D7%9F%20%D7%A4%D7%95%D7%93"
            drillLabel={he ? "שלוש השורות" : "All three rows"}
            label={he ? "שורה אחת חשודה כשגיאה" : "One row, suspected error"}
            value={c(FIGURES.zeroWRow)}
            exactValue={e(FIGURES.zeroWRow)}
            note={
              he
                ? "23% מהמאגר. המקור האירופי מתעד €125,375 לאותו מענק"
                : "23% of the dataset. The EU's own record shows €125,375 for the same grant"
            }
          />
        </div>

        <p className="mt-4 text-xs leading-relaxed" style={{ color: NEUTRAL.textSecondary }}>
          {he
            ? "מה שלא מופיע כאן אינו בהכרח לא קיים: חוק חובת הגילוי חל על עמותות ותאגידים רשומים, ולא על קק\"ל, הסוכנות היהודית, רשויות מקומיות או קופות חולים. היעדרם מהמאגר אינו ראיה להיעדר כסף."
            : "What is absent here is not necessarily absent in reality: the disclosure law applies to registered NGOs and corporations, not to the JNF, the Jewish Agency, local authorities or health funds. Their absence from the register is not evidence that no money flowed."}
        </p>
      </section>
    </FadeInSection>
  )
}
