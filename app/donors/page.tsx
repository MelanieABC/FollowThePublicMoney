"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { Skeleton } from "@/components/ui/skeleton"
import { Card } from "@/components/ui/card"
import { FadeInSection, MotionCardWrapper } from "@/components/ui/motion-primitives"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { groupBy, sum } from "@/lib/utils"
import { getCountryLabel, getCountryFlag } from "@/lib/data/countries"
import {
  User,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  Globe,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type SortField = "name" | "totalAmount" | "donationCount" | "uniqueOrgs"
type SortDirection = "asc" | "desc"

function DonorsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>("totalAmount")
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc")
  const [countryFilter, setCountryFilter] = useState<string>("")
  const pageSize = 20

  // Aggregate donors from donations
  const donors = useMemo(() => {
    const byDonor = groupBy(donations, (d) => d.donorId)
    return Object.entries(byDonor).map(([donorId, donorDonations]) => {
      const uniqueOrgs = new Set(donorDonations.map((d) => d.recipientOrgNumber)).size
      return {
        id: donorId,
        name: donorDonations[0].donorName,
        nameEn: donorDonations[0].donorNameEn,
        nameHe: donorDonations[0].donorNameHe,
        country: donorDonations[0].donorCountry,
        type: donorDonations[0].donorType,
        totalAmount: sum(donorDonations, (d) => d.amountILS),
        donationCount: donorDonations.length,
        uniqueOrgs,
        years: [...new Set(donorDonations.map((d) => d.year))].sort(),
      }
    })
  }, [donations])

  // Get unique countries for filter
  const countries = useMemo(() => {
    const countrySet = new Set(donors.map((d) => d.country).filter(Boolean) as string[])
    return Array.from(countrySet).sort((a, b) => 
      getCountryLabel(a, locale).localeCompare(getCountryLabel(b, locale), locale === "he" ? "he" : "en")
    )
  }, [donors, locale])

  // Filter and sort
  const filtered = useMemo(() => {
    let result = donors
    
    // Search
    if (search) {
      const query = search.toLowerCase()
      result = result.filter(
        (donor) =>
          donor.name.toLowerCase().includes(query) ||
          donor.nameEn?.toLowerCase().includes(query) ||
          donor.nameHe?.includes(query)
      )
    }

    // Country filter
    if (countryFilter) {
      result = result.filter((donor) => donor.country === countryFilter)
    }

    // Sort
    result = [...result].sort((a, b) => {
      const direction = sortDirection === "asc" ? 1 : -1
      if (sortField === "name") {
        return a.name.localeCompare(b.name, locale === "he" ? "he" : "en") * direction
      }
      return ((a[sortField] as number) - (b[sortField] as number)) * direction
    })

    return result
  }, [donors, search, countryFilter, sortField, sortDirection, locale])

  const totalPages = Math.ceil(filtered.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const paginated = filtered.slice(startIndex, startIndex + pageSize)

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("desc")
    }
    setPage(1)
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full max-w-md" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 p-6">
        <div className="rounded-full bg-destructive/10 p-4">
          <AlertCircle className="h-8 w-8 text-destructive" />
        </div>
        <p className="text-muted-foreground">{error}</p>
      </div>
    )
  }

  const SortButton = ({ field, children }: { field: SortField; children: React.ReactNode }) => {
    const isActive = sortField === field
    return (
      <button
        onClick={() => handleSort(field)}
        className={cn(
          "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded hover:bg-accent",
          isActive && "text-primary"
        )}
      >
        {children}
        {isActive ? (
          sortDirection === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50" />
        )}
      </button>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <FadeInSection index={0}>
        <h1 className="text-2xl font-bold tracking-tight">
          {locale === "he" ? "תורמים" : "Donors"}
        </h1>
        <p className="text-muted-foreground">
          {locale === "he"
            ? "כל הגורמים הזרים שתרמו לארגונים בישראל"
            : "All foreign entities that donated to organizations in Israel"}
        </p>
      </FadeInSection>

      {/* Search and filters */}
      <FadeInSection index={1} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 gap-3">
          <div className="relative max-w-md flex-1">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={locale === "he" ? "חיפוש תורם..." : "Search donors..."}
              className={cn(
                "w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3",
                "text-sm placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-2 focus:ring-ring"
              )}
              dir={isRTL ? "rtl" : "ltr"}
            />
          </div>

          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">{locale === "he" ? "כל המדינות" : "All countries"}</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {getCountryFlag(c)} {getCountryLabel(c, locale)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {locale === "he" ? "מיין לפי:" : "Sort by:"}
          </span>
          <SortButton field="totalAmount">{locale === "he" ? "סכום" : "Amount"}</SortButton>
          <SortButton field="donationCount">{locale === "he" ? "תרומות" : "Donations"}</SortButton>
          <SortButton field="uniqueOrgs">{locale === "he" ? "ארגונים" : "Orgs"}</SortButton>
        </div>
      </FadeInSection>

      {/* Results count */}
      <p className="text-sm text-muted-foreground tabular-nums">
        {locale === "he"
          ? `${formatNumber(filtered.length, "he-IL")} תורמים`
          : `${formatNumber(filtered.length, "en-US")} donors`}
      </p>

      {/* Donors grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {paginated.map((donor, idx) => (
          <MotionCardWrapper key={donor.id} index={idx} liftPx={3}>
            <Link href={`/donors/${encodeURIComponent(donor.id)}`} className="block h-full">
              <Card
                elevate={false}
                className="group p-4 h-full cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 hover:border-blue-500/45 hover:bg-[rgb(24,24,24)] hover:shadow-xl hover:shadow-black/50"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 shrink-0 transition-colors duration-200 group-hover:bg-blue-500/20">
                    {donor.country ? (
                      <span className="text-lg">{getCountryFlag(donor.country)}</span>
                    ) : (
                      <User className="h-5 w-5 text-blue-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium truncate transition-colors duration-200 group-hover:text-blue-300">
                      {locale === "he" && donor.nameHe ? donor.nameHe : donor.nameEn || donor.name}
                    </h3>
                    {donor.country && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Globe className="h-3 w-3" />
                        {getCountryLabel(donor.country, locale)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center tabular-nums">
                  <div>
                    <div className="text-sm font-semibold">
                      {formatCurrency(donor.totalAmount, "ILS", locale === "he" ? "he-IL" : "en-US")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {locale === "he" ? "סה״כ" : "Total"}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{donor.donationCount}</div>
                    <div className="text-xs text-muted-foreground">
                      {locale === "he" ? "תרומות" : "Donations"}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{donor.uniqueOrgs}</div>
                    <div className="text-xs text-muted-foreground">
                      {locale === "he" ? "ארגונים" : "Orgs"}
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
          </MotionCardWrapper>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {locale === "he"
              ? `מציג ${startIndex + 1}-${Math.min(startIndex + pageSize, filtered.length)} מתוך ${formatNumber(filtered.length, "he-IL")}`
              : `Showing ${startIndex + 1}-${Math.min(startIndex + pageSize, filtered.length)} of ${formatNumber(filtered.length, "en-US")}`}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className={cn(
                "rounded-lg border border-border p-2",
                "hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              {isRTL ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <span className="min-w-[100px] text-center text-sm">
              {locale === "he"
                ? `עמוד ${page} מתוך ${totalPages}`
                : `Page ${page} of ${totalPages}`}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className={cn(
                "rounded-lg border border-border p-2",
                "hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              {isRTL ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}

      <CardDisclaimer />
    </div>
  )
}

export default function DonorsPage() {
  return (
    <DataProvider>
      <DonorsContent />
    </DataProvider>
  )
}
