"use client"

import { useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, Database, Radio } from "lucide-react"
import { useLocale } from "@/lib/i18n/locale-context"
import { useData } from "@/lib/data/data-provider"
import { computeLiveMoneySummary } from "@/lib/data/forensic-metrics"
import { NEUTRAL, SERIES } from "@/lib/viz/palette"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"

/**
 * The financial summary the dashboard leads with.
 *
 * Computes live figures from the loaded official register via `concentration.ts`
 * (single source of truth), falling back to the verified stored snapshot only
 * while loading or when upstream is unreachable — and transparently labeling which
 * basis is currently shown.
 */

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
  accent?: string
  note?: string
  href?: string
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
  const { donations } = useData()
  const he = locale === "he"

  const summary = useMemo(() => computeLiveMoneySummary(donations), [donations])

  const zeroWOrgId = useMemo(() => {
    const hit = donations.find((d) => d.recipientOrganization?.includes("רובין פוד"))
    return hit?.recipientOrgNumber ?? null
  }, [donations])

  const c = (n: number) => `₪${compact(n, locale)}`
  const e = (n: number) => `₪${exact(n, locale)}`
  const pct = (part: number) =>
    summary.totalAll > 0 ? Math.round((part / summary.totalAll) * 100) : 0

  const holocaustPct = pct(summary.holocaustFund)
  const zeroWPct = pct(summary.zeroWRow)

  return (
    <FadeInSection index={0}>
      <section
        className="rounded-xl border p-5 shadow-lg shadow-black/20"
        style={{ borderColor: NEUTRAL.grid, background: NEUTRAL.surface }}
        dir={he ? "rtl" : "ltr"}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm" style={{ color: NEUTRAL.textSecondary }}>
            {he
              ? `מימון זר לעמותות ישראליות · ${exact(summary.ngos, locale)} עמותות · ${summary.years}`
              : `Foreign funding of Israeli NGOs · ${exact(summary.ngos, locale)} NGOs · ${summary.years}`}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgb(42,42,42)] bg-[rgb(16,16,16)] px-2.5 py-0.5 text-[11px] text-[rgb(175,175,175)]">
            {summary.isLive ? (
              <Radio className="h-3 w-3 text-emerald-400" />
            ) : (
              <Database className="h-3 w-3 text-amber-400" />
            )}
            {summary.isLive
              ? he
                ? "נתונים חיים מהמרשם הרשמי"
                : "Live from official register"
              : he
                ? "תמונת מצב מאומתת"
                : "Verified snapshot"}
          </span>
        </div>

        {/* The one hero figure for this view. */}
        <div
          className="mt-1 text-5xl font-semibold tracking-tight"
          style={{ color: NEUTRAL.textPrimary }}
          title={e(summary.totalAll)}
        >
          {c(summary.totalAll)}
        </div>
        <Link
          href="/organizations"
          className="mt-1 inline-flex items-center gap-1 text-xs hover:underline"
          style={{ color: NEUTRAL.textSecondary }}
        >
          {he
            ? `סך הדיווחים במרשם הרשמי — ${exact(summary.rows, locale)} שורות`
            : `Total reported in the official register — ${exact(summary.rows, locale)} rows`}
          <ArrowLeft className="h-3 w-3 rtl:rotate-0 ltr:rotate-180" />
        </Link>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Tile
            index={1}
            accent={SERIES[0]}
            href="/donors"
            drillLabel={he ? "מי מממן" : "See who funds"}
            label={he ? "שאר החברה האזרחית" : "Rest of civil society"}
            value={c(summary.restOfCivilSociety)}
            exactValue={e(summary.restOfCivilSociety)}
            note={
              he
                ? "הסכום הנקי ללא שני החריגים שלהלן — זה המספר האמיתי שמתאר את העמותות"
                : "Net figure excluding the two outliers below — what actually describes civil society"
            }
          />
          <Tile
            index={2}
            accent={SERIES[1]}
            href="/organizations/580185700"
            drillLabel={
              he
                ? `לעמוד הקרן (${exact(summary.holocaustRows, locale)} דיווחים)`
                : `Open fund page (${exact(summary.holocaustRows, locale)} filings)`
            }
            label={he ? "פיצויי שואה" : "Holocaust restitution"}
            value={c(summary.holocaustFund)}
            exactValue={e(summary.holocaustFund)}
            note={
              he
                ? `${holocaustPct}% מהמאגר. תוכנית פיצויים בין-מדינתית לסיעוד ניצולים, לא תרומה לפעילות ציבורית`
                : `${holocaustPct}% of the dataset. Inter-state survivor care restitution, not public advocacy`
            }
          />
          <Tile
            index={3}
            accent={SERIES[7]}
            href={zeroWOrgId ? `/organizations/${zeroWOrgId}` : "/organizations"}
            drillLabel={
              he
                ? `לפירוט העמותה (${exact(summary.zeroWRows, locale)} שורות)`
                : `Open NGO record (${exact(summary.zeroWRows, locale)} rows)`
            }
            label={he ? "שורה אחת חשודה כשגיאה" : "One row, suspected error"}
            value={c(summary.zeroWRow)}
            exactValue={e(summary.zeroWRow)}
            note={
              he
                ? `${zeroWPct}% מהמאגר. המקור האירופי מתעד €125,375 לאותו מענק`
                : `${zeroWPct}% of the dataset. The EU's own record shows €125,375 for the same grant`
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
