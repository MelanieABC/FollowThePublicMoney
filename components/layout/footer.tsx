"use client"

import Link from "next/link"
import { ExternalLink, BookMarked } from "lucide-react"
import { useLocale } from "@/lib/i18n/locale-context"
import { REPO_URL } from "@/lib/site-config"
import { ReportErrorButton } from "@/components/legal/legal-components"

export function Footer() {
  const { isRTL } = useLocale()

  return (
    <footer
      className="no-print border-t border-[rgb(38,38,38)] bg-[rgb(10,10,10)] px-4 sm:px-6 py-4 text-xs text-[rgb(145,145,145)]"
      dir={isRTL ? "rtl" : "ltr"}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link
            href="/methodology"
            className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-white transition-colors"
          >
            <BookMarked className="h-3.5 w-3.5 text-blue-400" />
            {isRTL ? "מקורות, מתודולוגיה וזכות תגובה" : "Sources, Methodology & Right of Reply"}
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-white transition-colors"
          >
            {isRTL ? "קוד פתוח (GitHub)" : "Open Source (GitHub)"}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="flex items-center gap-3">
          <ReportErrorButton context={isRTL ? "דיווח כללי מהאתר" : "General site report"} />
        </div>
      </div>
    </footer>
  )
}
