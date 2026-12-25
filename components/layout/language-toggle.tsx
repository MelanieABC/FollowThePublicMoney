"use client"

import { useLocale } from "@/lib/i18n/locale-context"
import { Globe } from "lucide-react"

export function LanguageToggle() {
  const { locale, setLocale, t } = useLocale()

  const toggleLanguage = () => {
    setLocale(locale === "en" ? "he" : "en")
  }

  return (
    <button
      onClick={toggleLanguage}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[rgb(163,163,163)] transition-all hover:bg-[rgb(38,38,38)] hover:text-white"
      aria-label={t.header.language}
    >
      <Globe className="h-4 w-4" />
      <span className="font-medium">{locale === "en" ? "עב" : "EN"}</span>
    </button>
  )
}
