"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useLocale } from "@/lib/i18n/locale-context"
import { Search, Command as CommandIcon } from "lucide-react"

export function SearchCommand() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const router = useRouter()
  const { t, isRTL } = useLocale()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
      if (e.key === "Escape") {
        setOpen(false)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (query.trim()) {
        router.push(`/search?q=${encodeURIComponent(query.trim())}`)
        setOpen(false)
        setQuery("")
      }
    },
    [query, router]
  )

  return (
    <>
      {/* Search trigger button */}
      <button
        onClick={() => setOpen(true)}
        className="flex w-full min-w-0 max-w-md items-center gap-2 sm:gap-3 rounded-xl border border-[rgb(46,46,46)] bg-[rgb(20,20,20)] px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm text-[rgb(163,163,163)] transition-all hover:border-[rgb(59,130,246)] hover:bg-[rgb(26,26,26)]"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 min-w-0 truncate text-start">
          {t.header.searchPlaceholder}
        </span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded-md border border-[rgb(46,46,46)] bg-[rgb(38,38,38)] px-1.5 font-mono text-[10px] font-medium sm:flex">
          <CommandIcon className="h-3 w-3" />K
        </kbd>
      </button>

      {/* Search modal */}
      {open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />

          <div className="fixed left-1/2 top-[20%] z-50 w-full max-w-lg -translate-x-1/2 px-4 animate-fade-in">
            <div className="overflow-hidden rounded-2xl border border-[rgb(46,46,46)] bg-[rgb(20,20,20)] shadow-2xl shadow-black/50">
              <form onSubmit={handleSearch}>
                <div className="flex items-center gap-3 border-b border-[rgb(38,38,38)] px-4">
                  <Search className="h-5 w-5 shrink-0 text-[rgb(115,115,115)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.header.searchPlaceholder}
                    className="flex-1 bg-transparent py-4 text-base text-white outline-none placeholder:text-[rgb(115,115,115)]"
                    autoFocus
                    dir={isRTL ? "rtl" : "ltr"}
                  />
                  <kbd className="rounded-md border border-[rgb(46,46,46)] bg-[rgb(38,38,38)] px-2 py-0.5 font-mono text-xs text-[rgb(115,115,115)]">
                    ESC
                  </kbd>
                </div>
              </form>

              <div className="p-2">
                <div className="px-3 py-2 text-xs font-medium uppercase tracking-wider text-[rgb(115,115,115)]">
                  {isRTL ? "פעולות מהירות" : "Quick Actions"}
                </div>
                <button
                  onClick={() => {
                    router.push("/search")
                    setOpen(false)
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[rgb(229,229,229)] transition-colors hover:bg-[rgb(38,38,38)]"
                >
                  <Search className="h-4 w-4 text-[rgb(115,115,115)]" />
                  <span>{t.search.advancedSearch}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
