"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { useLocale } from "@/lib/i18n/locale-context"
import { cn, formatCurrency, formatNumber } from "@/lib/utils"
import { getCountryLabel } from "@/lib/data/countries"
import type { Donation } from "@/lib/data/types"
import {
  TableDisclaimer,
  StatusBadge,
  RawValueDisplay,
} from "@/components/legal/legal-components"
import { exportToCSV } from "@/lib/csv-export"
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Info,
} from "lucide-react"

interface DonationsTableProps {
  donations: Donation[]
  pageSize?: number
}

type SortField = "donorName" | "recipientOrganization" | "amountILS" | "year"
type SortDirection = "asc" | "desc"

function SortButton({
  field,
  children,
  isActive,
  sortDirection,
  onSort,
}: {
  field: SortField
  children: React.ReactNode
  isActive: boolean
  sortDirection: SortDirection
  onSort: (field: SortField) => void
}) {
  return (
    <button
      onClick={() => onSort(field)}
      className={cn(
        "flex items-center gap-1 font-medium",
        isActive && "text-primary"
      )}
    >
      {children}
      {isActive ? (
        sortDirection === "asc" ? (
          <ArrowUp className="h-3.5 w-3.5" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
      )}
    </button>
  )
}

export function DonationsTable({ donations, pageSize = 25 }: DonationsTableProps) {
  const { t, locale, isRTL } = useLocale()
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>("amountILS")
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc")

  const sortedDonations = useMemo(() => {
    return [...donations].sort((a, b) => {
      const aVal = a[sortField]
      const bVal = b[sortField]
      const direction = sortDirection === "asc" ? 1 : -1

      if (typeof aVal === "string" && typeof bVal === "string") {
        return aVal.localeCompare(bVal, locale === "he" ? "he" : "en") * direction
      }
      if (typeof aVal === "number" && typeof bVal === "number") {
        return (aVal - bVal) * direction
      }
      return 0
    })
  }, [donations, sortField, sortDirection, locale])

  const totalPages = Math.ceil(sortedDonations.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const paginatedDonations = sortedDonations.slice(startIndex, startIndex + pageSize)

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("desc")
    }
    setPage(1)
  }

  const handleExportCSV = () => {
    exportToCSV({
      filename: "donations-export",
      headers: ["Donor", "Raw Donor Name", "Organization", "Org Number", "Amount (ILS)", "Currency", "Exchange Rate", "Year", "Quarter", "Purpose", "Integrity Status", "Integrity Flags", "מקור / Source"],
      rows: sortedDonations.map((d) => [
        d.donorName,
        d.rawDonorName,
        d.recipientOrganization,
        d.recipientOrgNumber,
        d.amountILS,
        d.currency,
        d.exchangeRate,
        d.year,
        d.quarter,
        d.purpose || "",
        d.manualReviewRequired ? "needs manual review" : "verified official",
        d.integrityFlags.map((flag) => flag.code).join("; "),
        "data.gov.il resource 35cb40b5",
      ]),
    })
  }

  return (
    <div className="space-y-4">
      {/* Legal disclaimer */}
      <TableDisclaimer />

      {/* Header with count and export */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {locale === "he"
            ? `${formatNumber(donations.length, "he-IL")} תוצאות`
            : `${formatNumber(donations.length, "en-US")} results`}
        </p>
        <button
          onClick={handleExportCSV}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-1.5",
            "text-sm font-medium text-muted-foreground",
            "border border-border hover:bg-accent hover:text-foreground"
          )}
        >
          <Download className="h-4 w-4" />
          {t.search.exportCSV}
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="px-4 py-3 text-start">
                <SortButton field="donorName" isActive={sortField === "donorName"} sortDirection={sortDirection} onSort={handleSort}>{t.table.donor}</SortButton>
              </th>
              <th className="px-4 py-3 text-start hidden sm:table-cell">
                <SortButton field="recipientOrganization" isActive={sortField === "recipientOrganization"} sortDirection={sortDirection} onSort={handleSort}>{t.table.organization}</SortButton>
              </th>
              <th className="px-4 py-3 text-start">
                <SortButton field="amountILS" isActive={sortField === "amountILS"} sortDirection={sortDirection} onSort={handleSort}>{t.table.amount}</SortButton>
              </th>
              <th className="px-4 py-3 text-start hidden md:table-cell">
                {locale === "he" ? "מטבע" : "Currency"}
              </th>
              <th className="px-4 py-3 text-start hidden md:table-cell">{t.table.country}</th>
              <th className="px-4 py-3 text-start">
                <SortButton field="year" isActive={sortField === "year"} sortDirection={sortDirection} onSort={handleSort}>{t.table.year}</SortButton>
              </th>
              <th className="px-4 py-3 text-start hidden sm:table-cell">{t.table.quarter}</th>
              <th className="px-4 py-3 text-start hidden lg:table-cell">
                <span className="flex items-center gap-1">
                  {locale === "he" ? "מקור" : "Source"}
                  <Info className="h-3 w-3 text-muted-foreground" />
                </span>
              </th>
              <th className="px-4 py-3 text-start hidden lg:table-cell">
                {locale === "he" ? "סטטוס" : "Status"}
              </th>
            </tr>
          </thead>
          <tbody>
            {paginatedDonations.map((donation) => (
              <tr
                key={donation.id}
                className="border-b border-border transition-colors hover:bg-muted/30"
              >
                <td className="max-w-[200px] px-4 py-3 font-medium">
                  <Link
                    href={`/donors/${encodeURIComponent(donation.donorId)}`}
                    className="block text-foreground hover:text-primary transition-colors group"
                  >
                    <div className="flex items-start gap-1">
                      <div className="min-w-0 flex-1">
                        <RawValueDisplay
                          rawValue={donation.rawDonorName}
                          normalizedValue={donation.donorName}
                          attributionBasis={donation.attributionBasis}
                        />
                      </div>
                      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 opacity-0 group-hover:opacity-50" />
                    </div>
                  </Link>
                </td>
                <td className="max-w-[200px] px-4 py-3 hidden sm:table-cell">
                  <Link
                    href={`/organizations/${encodeURIComponent(donation.recipientOrgNumber)}`}
                    className="flex items-center gap-1 truncate text-foreground hover:text-primary transition-colors group"
                  >
                    <span className="truncate">{donation.recipientOrganization}</span>
                    <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-50 shrink-0" />
                  </Link>
                </td>
                <td className="px-4 py-3 font-mono">
                  {formatCurrency(donation.amountILS, "ILS", locale === "he" ? "he-IL" : "en-US")}
                </td>
                <td className="px-4 py-3 text-muted-foreground text-xs hidden md:table-cell">
                  {donation.currency}
                  {donation.exchangeRate > 0 && (
                    <span className="block text-[10px] opacity-70">
                      {locale === "he" ? `שער: ${donation.exchangeRate}` : `Rate: ${donation.exchangeRate}`}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                  {donation.donorCountry
                    ? getCountryLabel(donation.donorCountry, locale)
                    : "-"}
                </td>
                <td className="px-4 py-3">{donation.year}</td>
                <td className="px-4 py-3 hidden sm:table-cell">Q{donation.quarter}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">
                  <span title={donation.source.url}>
                    data.gov.il {donation.source.resourceId?.slice(0, 8)}
                  </span>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  <span title={donation.integrityFlags.map((flag) => flag.labelEn).join("; ")}>
                    <StatusBadge
                      status={donation.manualReviewRequired ? "needs-manual-review" : "verified-official"}
                      size="sm"
                      showIcon={false}
                    />
                  </span>
                </td>
              </tr>
            ))}
            {paginatedDonations.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                  {t.common.noResults}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {locale === "he"
              ? `מציג ${startIndex + 1}-${Math.min(startIndex + pageSize, donations.length)} מתוך ${formatNumber(donations.length, "he-IL")}`
              : `Showing ${startIndex + 1}-${Math.min(startIndex + pageSize, donations.length)} of ${formatNumber(donations.length, "en-US")}`}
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
    </div>
  )
}
