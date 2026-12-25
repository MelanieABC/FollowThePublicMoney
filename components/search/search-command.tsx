"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { useLocale } from "@/lib/i18n/locale-context"
import { useData } from "@/lib/data/data-provider"
import { formatCurrency } from "@/lib/utils"
import { Search, Command as CommandIcon, Building2, Users } from "lucide-react"

interface QuickResult {
  kind: "donor" | "org"
  id: string
  label: string
  sublabel: string
  amountILS: number
  href: string
}

export function SearchCommand() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const router = useRouter()
  const { locale, isRTL } = useLocale()
  const { donations } = useData()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
      if (e.key === "Escape") {
        setOpen(false)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  // Build compact searchable index once donations load
  const index = useMemo<QuickResult[]>(() => {
    if (donations.length === 0) return []
    const orgMap = new Map<string, { name: string; amount: number; donors: Set<string> }>()
    const donorMap = new Map<
      string,
      { nameHe: string; nameEn: string; amount: number; orgs: Set<string>; rawNames: Set<string> }
    >()

    for (const d of donations) {
      if (d.excludeFromHeadlineStats) continue
      if (d.recipientOrgNumber) {
        const o = orgMap.get(d.recipientOrgNumber) ?? {
          name: d.recipientOrganization,
          amount: 0,
          donors: new Set<string>(),
        }
        o.amount += d.amountILS
        o.donors.add(d.donorId)
        orgMap.set(d.recipientOrgNumber, o)
      }
      if (d.donorId) {
        const dn = donorMap.get(d.donorId) ?? {
          nameHe: d.donorNameHe || d.donorName,
          nameEn: d.donorNameEn || d.donorName,
          amount: 0,
          orgs: new Set<string>(),
          rawNames: new Set<string>(),
        }
        dn.amount += d.amountILS
        if (d.recipientOrgNumber) dn.orgs.add(d.recipientOrgNumber)
        if (d.rawDonorName) dn.rawNames.add(d.rawDonorName.toLowerCase())
        donorMap.set(d.donorId, dn)
      }
    }

    const items: QuickResult[] = []
    for (const [id, o] of orgMap.entries()) {
      items.push({
        kind: "org",
        id,
        label: o.name,
        sublabel: `#${id}`,
        amountILS: o.amount,
        href: `/organizations/${id}`,
      })
    }
    for (const [id, dn] of donorMap.entries()) {
      items.push({
        kind: "donor",
        id,
        label: he ? dn.nameHe : dn.nameEn,
        sublabel: he
          ? `${dn.orgs.size} עמותות`
          : `${dn.orgs.size} NGOs`,
        amountILS: dn.amount,
        href: `/donors/${encodeURIComponent(id)}`,
      })
    }
    return items.sort((a, b) => b.amountILS - a.amountILS)
  }, [donations, he])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return index.slice(0, 8)
    return index
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          item.sublabel.toLowerCase().includes(q)
      )
      .slice(0, 10)
  }, [index, query])

  const goTo = (href: string) => {
    router.push(href)
    setOpen(false)
    setQuery("")
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full min-w-0 max-w-md items-center gap-2 sm:gap-3 rounded-xl border border-[rgb(46,46,46)] bg-[rgb(20,20,20)] px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm text-[rgb(163,163,163)] transition-all hover:border-[rgb(59,130,246)] hover:bg-[rgb(26,26,26)]"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 min-w-0 truncate text-start">
          {he ? "חיפוש עמותה, מדינה או תורם..." : "Search an NGO, country, or donor..."}
        </span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded-md border border-[rgb(46,46,46)] bg-[rgb(38,38,38)] px-1.5 font-mono text-[10px] font-medium sm:flex">
          <CommandIcon className="h-3 w-3" />K
        </kbd>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={he ? "חיפוש מהיר באתר" : "Quick search"}
            className="fixed left-1/2 top-[15%] z-50 w-full max-w-lg -translate-x-1/2 px-4 animate-fade-in"
          >
            <div className="overflow-hidden rounded-2xl border border-[rgb(46,46,46)] bg-[rgb(20,20,20)] shadow-2xl shadow-black/50">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const picked = results[activeIndex] ?? results[0]
                  if (picked) goTo(picked.href)
                }}
              >
                <div className="flex items-center gap-3 border-b border-[rgb(38,38,38)] px-4">
                  <Search className="h-5 w-5 shrink-0 text-[rgb(115,115,115)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setActiveIndex(0)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault()
                        setActiveIndex((prev) =>
                          results.length > 0 ? (prev + 1) % results.length : 0
                        )
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault()
                        setActiveIndex((prev) =>
                          results.length > 0
                            ? (prev - 1 + results.length) % results.length
                            : 0
                        )
                      }
                    }}
                    placeholder={
                      he
                        ? "הקלידו שם עמותה, מספר עמותה, מדינה או תורם..."
                        : "Type an NGO name, ID, country, or donor..."
                    }
                    className="flex-1 bg-transparent py-4 text-base text-white outline-none placeholder:text-[rgb(115,115,115)]"
                    autoFocus
                    dir={isRTL ? "rtl" : "ltr"}
                  />
                  <kbd className="rounded-md border border-[rgb(46,46,46)] bg-[rgb(38,38,38)] px-2 py-0.5 font-mono text-xs text-[rgb(115,115,115)]">
                    ESC
                  </kbd>
                </div>
              </form>

              <div className="max-h-80 overflow-y-auto p-2" dir={isRTL ? "rtl" : "ltr"}>
                <div className="px-3 py-1.5 text-[11px] font-medium text-[rgb(115,115,115)]">
                  {query.trim()
                    ? he
                      ? `תוצאות (${results.length})`
                      : `Results (${results.length})`
                    : he
                      ? "מובילים לפי סכום"
                      : "Top by amount"}
                </div>

                {results.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                    {he ? "לא נמצאו תוצאות תואמות" : "No matching results"}
                  </p>
                ) : (
                  results.map((item, idx) => (
                    <button
                      key={`${item.kind}-${item.id}`}
                      type="button"
                      onClick={() => goTo(item.href)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start text-sm text-[rgb(229,229,229)] transition-colors ${
                        idx === activeIndex ? "bg-[rgb(34,34,34)]" : "hover:bg-[rgb(34,34,34)]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.kind === "org" ? (
                          <Building2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Users className="h-4 w-4 text-blue-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium">{item.label}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {item.kind === "org"
                              ? he
                                ? `עמותה · ${item.sublabel}`
                                : `NGO · ${item.sublabel}`
                              : he
                                ? `תורם · ${item.sublabel}`
                                : `Donor · ${item.sublabel}`}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-neutral-300 shrink-0">
                        {formatCurrency(item.amountILS, "ILS", localeStr)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}
