"use client"

import Link from "next/link"
import { Database, Menu, Radio } from "lucide-react"
import { useLocale } from "@/lib/i18n/locale-context"
import { useData } from "@/lib/data/data-provider"
import { LanguageToggle } from "./language-toggle"
import { SearchCommand } from "@/components/search/search-command"

function formatFreshness(iso: string | null, isRTL: boolean): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(isRTL ? "he-IL" : "en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function Header() {
  const { t, isRTL } = useLocale()
  const { sourceMode, fetchedAt, isLoading } = useData()

  const isSnapshot = sourceMode === "supabase-snapshot"
  const formattedTime = formatFreshness(fetchedAt, isRTL)
  const sourceLabel = isSnapshot
    ? isRTL
      ? "נתונים רשמיים · data.gov.il"
      : "Official data · data.gov.il"
    : isRTL
      ? "מרשם רשמי חי"
      : "Live Registry"

  return (
    <header className="no-print sticky top-0 z-40 flex h-14 sm:h-16 w-full max-w-full items-center justify-between gap-2 sm:gap-4 border-b border-[rgb(38,38,38)] bg-[rgb(10,10,10)]/95 px-3 sm:px-6 backdrop-blur-sm">
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Mobile menu button inside header (no floating bottom-corner overlap) */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("ftpm:open-mobile-nav"))}
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-[rgb(46,46,46)] bg-[rgb(18,18,18)] text-neutral-200 hover:text-white hover:border-blue-500/50 transition-colors"
          aria-label={isRTL ? "פתח תפריט ניווט" : "Open navigation menu"}
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        {/* Clickable brand link (not an <h1>, so each page has a single semantic <h1>) */}
        <Link
          href="/"
          className="flex items-center gap-2 text-sm sm:text-base font-semibold tracking-tight text-white hover:text-blue-200 transition-colors whitespace-nowrap"
        >
          <span className="lg:hidden inline-flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-blue-500 to-blue-600 text-xs font-bold text-white">
            FTM
          </span>
          <span className="hidden sm:inline">{t.header.title}</span>
        </Link>
      </div>

      <div className="flex flex-1 min-w-0 items-center md:justify-center md:px-4">
        <SearchCommand />
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {!isLoading && (
          <div
            className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[rgb(42,42,42)] bg-[rgb(20,20,20)] px-2.5 py-1 text-[11px] text-[rgb(180,180,180)]"
            title={fetchedAt ? `${sourceLabel} — ${fetchedAt}` : sourceLabel}
          >
            {isSnapshot ? (
              <Database className="h-3 w-3 text-emerald-400 shrink-0" />
            ) : (
              <Radio className="h-3 w-3 text-sky-400 shrink-0" />
            )}
            <span className="font-medium text-neutral-200">{sourceLabel}</span>
            {formattedTime && (
              <span className="hidden xl:inline text-[rgb(130,130,130)] tabular-nums">
                · {formattedTime}
              </span>
            )}
          </div>
        )}
        <LanguageToggle />
      </div>
    </header>
  )
}
