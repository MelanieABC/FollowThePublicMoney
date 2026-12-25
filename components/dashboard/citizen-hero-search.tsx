"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search, Building2, Users, ArrowLeft, X } from "lucide-react"
import { useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import { getHeadlineEligibleDonations } from "@/lib/data/source-integrity"
import { computeStandardizationAudit } from "@/lib/data/forensic-metrics"
import { getCountryFlag } from "@/lib/data/countries"
import { formatCurrency } from "@/lib/utils"

interface SearchHit {
  key: string
  kind: "org" | "donor"
  label: string
  sublabel: string
  amountILS: number
  href: string
  flag?: string
}

export function CitizenHeroSearch() {
  const { donations } = useData()
  const { locale } = useLocale()
  const router = useRouter()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"

  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("keydown", handleKey)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("keydown", handleKey)
    }
  }, [])

  // Build searchable index of NGOs and donors + live quick example pills
  const { searchableItems, quickPills } = useMemo(() => {
    const orgMap = new Map<string, { orgNumber: string; orgName: string; amount: number; count: number }>()
    const donorMap = new Map<
      string,
      { donorId: string; nameHe: string; nameEn: string; country: string | null; amount: number; count: number; rawNames: Set<string> }
    >()

    for (const d of donations) {
      if (d.recipientOrgNumber) {
        const o = orgMap.get(d.recipientOrgNumber) ?? {
          orgNumber: d.recipientOrgNumber,
          orgName: d.recipientOrganization || d.recipientOrgNumber,
          amount: 0,
          count: 0,
        }
        o.amount += d.amountILS
        o.count += 1
        orgMap.set(d.recipientOrgNumber, o)
      }

      const dKey = d.donorId || d.donorName
      if (dKey) {
        const dn = donorMap.get(dKey) ?? {
          donorId: dKey,
          nameHe: d.donorNameHe || d.donorName,
          nameEn: d.donorNameEn || d.donorName,
          country: d.donorCountry || null,
          amount: 0,
          count: 0,
          rawNames: new Set<string>(),
        }
        dn.amount += d.amountILS
        dn.count += 1
        if (d.rawDonorName) dn.rawNames.add(d.rawDonorName)
        donorMap.set(dKey, dn)
      }
    }

    const items: Array<SearchHit & { searchText: string }> = []
    for (const o of orgMap.values()) {
      items.push({
        key: `org:${o.orgNumber}`,
        kind: "org",
        label: o.orgName,
        sublabel: `ע״ר ${o.orgNumber} · ${o.count} ${he ? "דיווחים" : "filings"}`,
        amountILS: o.amount,
        href: `/organizations/${encodeURIComponent(o.orgNumber)}`,
        searchText: `${o.orgName} ${o.orgNumber}`.toLowerCase(),
      })
    }
    for (const dn of donorMap.values()) {
      const displayName = he ? dn.nameHe : dn.nameEn
      items.push({
        key: `donor:${dn.donorId}`,
        kind: "donor",
        label: displayName,
        sublabel: `${dn.count} ${he ? "דיווחים" : "filings"}`,
        amountILS: dn.amount,
        href: `/donors/${encodeURIComponent(dn.donorId)}`,
        flag: dn.country ? getCountryFlag(dn.country) : undefined,
        searchText: `${dn.nameHe} ${dn.nameEn} ${Array.from(dn.rawNames).join(" ")}`.toLowerCase(),
      })
    }
    items.sort((a, b) => b.amountILS - a.amountILS)

    // Quick example pills derived from live clean civil-society data
    const cleanRows = getHeadlineEligibleDonations(excludeStructuralOutliers(donations))
    const topParents = computeStandardizationAudit(cleanRows).parentRollups.slice(0, 2)
    const cleanOrgTotals = new Map<string, { orgNumber: string; orgName: string; amount: number }>()
    for (const d of cleanRows) {
      if (!d.recipientOrgNumber) continue
      const cur = cleanOrgTotals.get(d.recipientOrgNumber) ?? {
        orgNumber: d.recipientOrgNumber,
        orgName: d.recipientOrganization || d.recipientOrgNumber,
        amount: 0,
      }
      cur.amount += d.amountILS
      cleanOrgTotals.set(d.recipientOrgNumber, cur)
    }
    const topCleanOrgs = Array.from(cleanOrgTotals.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 2)

    const pills: { label: string; href: string; flag?: string; kind: "state" | "org" | "outlier" }[] = []
    for (const p of topParents) {
      pills.push({
        label: he ? p.nameHe : p.nameEn,
        href: `/organizations?parent=${encodeURIComponent(p.parentId)}`,
        flag: p.country ? getCountryFlag(p.country) : undefined,
        kind: "state",
      })
    }
    for (const o of topCleanOrgs) {
      pills.push({
        label: o.orgName,
        href: `/organizations/${encodeURIComponent(o.orgNumber)}`,
        kind: "org",
      })
    }
    pills.push({
      label: he ? "ועידת התביעות (פיצויי שואה)" : "Claims Conference (restitution)",
      href: "/organizations/580185700",
      kind: "outlier",
    })

    return { searchableItems: items, quickPills: pills }
  }, [donations, he])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return searchableItems.filter((item) => item.searchText.includes(q)).slice(0, 6)
  }, [searchableItems, query])

  return (
    <section
      className="relative rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-950/35 via-[rgb(16,18,22)] to-[rgb(14,14,14)] p-5 sm:p-7 shadow-lg shadow-black/25"
      dir={he ? "rtl" : "ltr"}
    >
      <div className="max-w-3xl space-y-2">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          {he ? "מי מממן את העמותות בישראל?" : "Who funds Israeli NGOs?"}
        </h2>
        <p className="text-sm text-[rgb(185,190,200)] leading-relaxed">
          {he
            ? "בדקו כל עמותה שאתם תורמים לה, שומעים עליה בחדשות או פועלת בעיר שלכם — מתוך רשם העמותות ומפתח התקציב."
            : "Look up any NGO you donate to, read about in the news, or see in your city — sourced from the Registrar and Open Budget."}
        </p>
      </div>

      {/* Inline Instant Search */}
      <div ref={containerRef} className="relative mt-5 max-w-2xl">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute start-3.5 h-4.5 w-4.5 text-[rgb(150,160,175)]" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
              setOpen(true)
            }}
            onKeyDown={(e) => {
              if (!open || results.length === 0) return
              if (e.key === "ArrowDown") {
                e.preventDefault()
                setActiveIndex((prev) => (prev + 1) % results.length)
              } else if (e.key === "ArrowUp") {
                e.preventDefault()
                setActiveIndex((prev) => (prev - 1 + results.length) % results.length)
              } else if (e.key === "Enter") {
                e.preventDefault()
                const picked = results[activeIndex] ?? results[0]
                if (picked) {
                  setOpen(false)
                  router.push(picked.href)
                }
              }
            }}
            placeholder={
              he
                ? "הקלידו שם עמותה, מספר ע״ר או מדינה זרה (למשל: האיחוד האירופי, בצלם, יד ביד)..."
                : "Type an NGO name, registration #, or foreign state (e.g., European Union, B'Tselem)..."
            }
            className="w-full rounded-xl border border-[rgb(60,68,82)] bg-[rgb(10,12,16)]/95 py-3 ps-11 pe-10 text-sm text-white placeholder:text-[rgb(125,132,145)] focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 transition-colors"
            aria-label={he ? "חיפוש עמותה או תורם" : "Search NGO or donor"}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("")
                setActiveIndex(0)
              }}
              aria-label={he ? "נקה חיפוש" : "Clear search"}
              className="absolute end-3 rounded p-0.5 text-[rgb(140,145,155)] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Dropdown Results */}
        {open && query.trim().length > 0 && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-[rgb(50,55,65)] bg-[rgb(16,18,22)] shadow-2xl shadow-black/60">
            {results.length === 0 ? (
              <div className="px-4 py-4 text-xs text-[rgb(160,165,175)]">
                {he
                  ? `לא נמצאו תוצאות עבור "${query.trim()}". נסו לחפש שם קצר יותר או מספר עמותה.`
                  : `No matches found for "${query.trim()}". Try a shorter name or registration number.`}
              </div>
            ) : (
              <div className="divide-y divide-[rgb(35,38,44)]">
                {results.map((item, idx) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`flex items-center justify-between gap-3 px-4 py-2.5 transition-colors ${
                      idx === activeIndex ? "bg-blue-500/15" : "hover:bg-blue-500/10"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={
                          item.kind === "org"
                            ? "inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300"
                            : "inline-flex shrink-0 items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300"
                        }
                      >
                        {item.kind === "org" ? (
                          <Building2 className="h-3 w-3" />
                        ) : (
                          <Users className="h-3 w-3" />
                        )}
                        {item.kind === "org" ? (he ? "עמותה" : "NGO") : he ? "תורם" : "Donor"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">
                          {item.flag ? `${item.flag} ` : ""}
                          {item.label}
                        </p>
                        <p className="truncate text-xs text-[rgb(155,160,170)] tabular-nums">
                          {item.sublabel}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold tabular-nums text-neutral-200">
                        {formatCurrency(item.amountILS, "ILS", localeStr)}
                      </span>
                      <ArrowLeft className="h-3.5 w-3.5 text-[rgb(140,145,155)] rtl:rotate-0 ltr:rotate-180" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Example Pills */}
      {quickPills.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[rgb(155,160,170)] shrink-0">
            {he ? "דוגמאות מהירות:" : "Try:"}
          </span>
          {quickPills.map((pill) => (
            <Link
              key={pill.href}
              href={pill.href}
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgb(48,54,64)] bg-[rgb(20,22,26)] px-3 py-1 text-xs text-neutral-200 hover:border-blue-400/50 hover:text-white transition-colors"
            >
              {pill.flag && <span aria-hidden="true">{pill.flag}</span>}
              <span className="truncate max-w-[200px]">{pill.label}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
