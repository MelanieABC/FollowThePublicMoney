"use client"

import { useState } from "react"
import { Share2, Check } from "lucide-react"
import { useLocale } from "@/lib/i18n/locale-context"

export function ShareLinkButton({ title }: { title?: string }) {
  const { locale } = useLocale()
  const he = locale === "he"
  const [copied, setCopied] = useState(false)

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : ""
    if (!url) return

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: title || document.title, url })
        return
      } catch {
        // User canceled native share or browser refused — fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked in non-secure context
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="no-print inline-flex items-center gap-1.5 rounded-lg border border-border bg-[rgb(16,16,16)] px-3 py-1.5 text-xs text-muted-foreground hover:text-white hover:border-blue-500/40 transition-colors shrink-0"
      aria-label={he ? "העתק קישור לשיתוף" : "Copy share link"}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span className="text-emerald-300">{he ? "הועתק!" : "Copied!"}</span>
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5" />
          <span>{he ? "שתף" : "Share"}</span>
        </>
      )}
    </button>
  )
}
