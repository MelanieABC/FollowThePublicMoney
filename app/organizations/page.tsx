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
import {
  Building2,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  AlertCircle,
} from "lucide-react"
import { CardDisclaimer } from "@/components/legal/legal-components"

type SortField = "name" | "totalAmount" | "donationCount" | "uniqueDonors"
type SortDirection = "asc" | "desc"

function OrganizationsContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>("totalAmount")
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc")
  const pageSize = 20

  // Aggregate organizations from donations
  const organizations = useMemo(() => {
    const byOrg = groupBy(donations, (d) => d.recipientOrgNumber)
    return Object.entries(byOrg).map(([orgNumber, orgDonations]) => {
      const uniqueDonors = new Set(orgDonations.map((d) => d.donorId)).size
      return {
        id: orgNumber,
        name: orgDonations[0].recipientOrganization,
        totalAmount: sum(orgDonations, (d) => d.amountILS),
        donationCount: orgDonations.length,
        uniqueDonors,
        years: [...new Set(orgDonations.map((d) => d.year))].sort(),
      }
    })
  }, [donations])

  // Filter and sort
  const filtered = useMemo(() => {
    let result = organizations
    
    // Search
    if (search) {
      const query = search.toLowerCase()
      result = result.filter(
        (org) =>
          org.name.toLowerCase().includes(query) ||
          org.id.includes(query)
      )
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
  }, [organizations, search, sortField, sortDirection, locale])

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
      <div className="p-4 sm:p-6 space-y-6">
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
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <FadeInSection index={0}>
        <h1 className="text-2xl font-bold tracking-tight">
          {locale === "he" ? "ארגונים" : "Organizations"}
        </h1>
        <p className="text-muted-foreground">
          {locale === "he"
            ? "כל הארגונים שקיבלו תרומות מגורמים זרים"
            : "All organizations that received foreign donations"}
        </p>
      </FadeInSection>

      {/* Search and filters */}
      <FadeInSection index={1} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder={locale === "he" ? "חיפוש ארגון..." : "Search organizations..."}
            className={cn(
              "w-full rounded-lg border border-input bg-background py-2 ps-9 pe-3",
              "text-sm placeholder:text-muted-foreground",
              "focus:outline-none focus:ring-2 focus:ring-ring"
            )}
            dir={isRTL ? "rtl" : "ltr"}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {locale === "he" ? "מיין לפי:" : "Sort by:"}
          </span>
          <SortButton field="totalAmount">{locale === "he" ? "סכום" : "Amount"}</SortButton>
          <SortButton field="donationCount">{locale === "he" ? "תרומות" : "Donations"}</SortButton>
          <SortButton field="uniqueDonors">{locale === "he" ? "תורמים" : "Donors"}</SortButton>
        </div>
      </FadeInSection>

      {/* Results count */}
      <p className="text-sm text-muted-foreground tabular-nums">
        {locale === "he"
          ? `${formatNumber(filtered.length, "he-IL")} ארגונים`
          : `${formatNumber(filtered.length, "en-US")} organizations`}
      </p>

      {/* Organizations grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {paginated.map((org, idx) => (
          <MotionCardWrapper key={org.id} index={idx} liftPx={3}>
            <Link href={`/organizations/${org.id}`} className="block h-full">
              <Card
                elevate={false}
                className="group p-4 h-full cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 hover:border-emerald-500/45 hover:bg-[rgb(24,24,24)] hover:shadow-xl hover:shadow-black/50"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 shrink-0 transition-colors duration-200 group-hover:bg-emerald-500/20">
                    <Building2 className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium truncate transition-colors duration-200 group-hover:text-emerald-300">
                      {org.name}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono tabular-nums">#{org.id}</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center tabular-nums">
                  <div>
                    <div className="text-sm font-semibold">
                      {formatCurrency(org.totalAmount, "ILS", locale === "he" ? "he-IL" : "en-US")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {locale === "he" ? "סה״כ" : "Total"}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{org.donationCount}</div>
                    <div className="text-xs text-muted-foreground">
                      {locale === "he" ? "תרומות" : "Donations"}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{org.uniqueDonors}</div>
                    <div className="text-xs text-muted-foreground">
                      {locale === "he" ? "תורמים" : "Donors"}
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

export default function OrganizationsPage() {
  return (
    <DataProvider>
      <OrganizationsContent />
    </DataProvider>
  )
}
