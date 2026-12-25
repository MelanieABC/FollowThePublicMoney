"use client"

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react"
import { translations, type Locale } from "./translations"

type TranslationObject = (typeof translations)[Locale]

interface LocaleContextType {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: TranslationObject
  dir: "ltr" | "rtl"
  isRTL: boolean
}

const LocaleContext = createContext<LocaleContextType | null>(null)

const STORAGE_KEY = "ftpm-locale"

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("he")

  // Load locale from storage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === "en" || stored === "he") {
      setLocaleState(stored)
    }
  }, [])

  // Update document attributes when locale changes
  useEffect(() => {
    const dir = locale === "he" ? "rtl" : "ltr"
    document.documentElement.dir = dir
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale)
    localStorage.setItem(STORAGE_KEY, newLocale)
  }, [])

  const dir = locale === "he" ? "rtl" : "ltr"
  const isRTL = locale === "he"
  const t = translations[locale]

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t, dir, isRTL }}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  const context = useContext(LocaleContext)
  if (!context) {
    throw new Error("useLocale must be used within a LocaleProvider")
  }
  return context
}

// Helper hook for interpolation
export function useTranslation() {
  const { t, locale, isRTL } = useLocale()

  const interpolate = useCallback(
    (template: string, values: Record<string, string | number>) => {
      return template.replace(/\{(\w+)\}/g, (_, key) =>
        String(values[key] ?? `{${key}}`)
      )
    },
    []
  )

  return { t, locale, isRTL, interpolate }
}
