"use client"

import { useState, useMemo } from "react"
import { useLocale } from "@/lib/i18n/locale-context"
import { cn } from "@/lib/utils"
import { getCountryOptions } from "@/lib/data/countries"
import type { SearchFilters } from "@/lib/data/types"
import {
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  Calendar,
  Building2,
  Users,
  Globe,
  DollarSign,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface DonorOption {
  id: string
  name: string
}

interface FilterPanelProps {
  filters: SearchFilters
  onChange: (filters: SearchFilters) => void
  filterOptions: {
    organizations: string[]
    donors: DonorOption[]
    countries: string[]
    years: number[]
    amountRange: { min: number; max: number }
  }
}

export function FilterPanel({ filters, onChange, filterOptions }: FilterPanelProps) {
  const { t, locale, isRTL } = useLocale()
  const [expanded, setExpanded] = useState(true)
  const [orgSearch, setOrgSearch] = useState("")
  const [donorSearch, setDonorSearch] = useState("")

  const countryOptions = useMemo(() => getCountryOptions(locale), [locale])

  const updateFilter = <K extends keyof SearchFilters>(
    key: K,
    value: SearchFilters[K]
  ) => {
    onChange({ ...filters, [key]: value })
  }

  const clearFilters = () => {
    onChange({})
    setOrgSearch("")
    setDonorSearch("")
  }

  const hasFilters = Object.values(filters).some(
    (v) => v !== undefined && (Array.isArray(v) ? v.length > 0 : true)
  )

  const filteredOrgs = filterOptions.organizations.filter((org) =>
    org.toLowerCase().includes(orgSearch.toLowerCase())
  )

  // donors is now { id, name }[] — filter on the display name
  const filteredDonors = filterOptions.donors.filter((donor) =>
    donor.name.toLowerCase().includes(donorSearch.toLowerCase())
  )

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-[#a3a3a3]" />
            <CardTitle className="text-base">{t.common.filters}</CardTitle>
            {hasFilters && (
              <span className="rounded-full bg-[#3b82f6] px-2 py-0.5 text-xs font-medium text-white">
                {locale === "he" ? "פעיל" : "Active"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#a3a3a3] hover:bg-[#1a1a1a] hover:text-[#fafafa]"
              >
                <X className="h-3 w-3" />
                {t.search.clearFilters}
              </button>
            )}
            <button
              onClick={() => setExpanded(!expanded)}
              className="rounded-lg p-1 hover:bg-[#1a1a1a]"
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4 text-[#a3a3a3]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#a3a3a3]" />
              )}
            </button>
          </div>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="space-y-4">
          {/* Text search */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-[#fafafa]">
              <Search className="h-4 w-4 text-[#a3a3a3]" />
              {t.search.quickSearch}
            </label>
            <input
              type="text"
              value={filters.query || ""}
              onChange={(e) => updateFilter("query", e.target.value || undefined)}
              placeholder={t.header.searchPlaceholder}
              className={cn(
                "w-full rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2",
                "text-sm text-[#fafafa] placeholder:text-[#525252]",
                "focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              )}
              dir={isRTL ? "rtl" : "ltr"}
            />
          </div>

          {/* Year range */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-[#fafafa]">
              <Calendar className="h-4 w-4 text-[#a3a3a3]" />
              {t.search.filterByDateRange}
            </label>
            <div className="flex items-center gap-2">
              <select
                value={filters.yearStart || ""}
                onChange={(e) =>
                  updateFilter("yearStart", e.target.value ? Number(e.target.value) : undefined)
                }
                className={cn(
                  "flex-1 rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2",
                  "text-sm text-[#fafafa] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                )}
              >
                <option value="">{t.search.startDate}</option>
                {filterOptions.years.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              <span className="text-[#525252]">–</span>
              <select
                value={filters.yearEnd || ""}
                onChange={(e) =>
                  updateFilter("yearEnd", e.target.value ? Number(e.target.value) : undefined)
                }
                className={cn(
                  "flex-1 rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2",
                  "text-sm text-[#fafafa] focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                )}
              >
                <option value="">{t.search.endDate}</option>
                {filterOptions.years.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount range */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-[#fafafa]">
              <DollarSign className="h-4 w-4 text-[#a3a3a3]" />
              {t.search.filterByAmount}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={filters.amountMin || ""}
                onChange={(e) =>
                  updateFilter("amountMin", e.target.value ? Number(e.target.value) : undefined)
                }
                placeholder={t.search.minAmount}
                className={cn(
                  "flex-1 rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2",
                  "text-sm text-[#fafafa] placeholder:text-[#525252]",
                  "focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                )}
              />
              <span className="text-[#525252]">–</span>
              <input
                type="number"
                value={filters.amountMax || ""}
                onChange={(e) =>
                  updateFilter("amountMax", e.target.value ? Number(e.target.value) : undefined)
                }
                placeholder={t.search.maxAmount}
                className={cn(
                  "flex-1 rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2",
                  "text-sm text-[#fafafa] placeholder:text-[#525252]",
                  "focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
                )}
              />
            </div>
          </div>

          {/* Country filter */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-[#fafafa]">
              <Globe className="h-4 w-4 text-[#a3a3a3]" />
              {t.search.filterByCountry}
            </label>
            <div className="flex flex-wrap gap-2">
              {countryOptions.slice(0, 12).map((country) => {
                const isSelected = filters.countries?.includes(country.value)
                return (
                  <button
                    key={country.value}
                    onClick={() => {
                      const current = filters.countries || []
                      const updated = isSelected
                        ? current.filter((c) => c !== country.value)
                        : [...current, country.value]
                      updateFilter("countries", updated.length ? updated : undefined)
                    }}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      isSelected
                        ? "bg-[#3b82f6] text-white"
                        : "bg-[#1a1a1a] text-[#a3a3a3] hover:bg-[#262626] hover:text-[#fafafa]"
                    )}
                  >
                    {country.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Organization filter */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-[#fafafa]">
              <Building2 className="h-4 w-4 text-[#a3a3a3]" />
              {t.search.filterByOrganization}
            </label>
            <input
              type="text"
              value={orgSearch}
              onChange={(e) => setOrgSearch(e.target.value)}
              placeholder={t.search.selectOrganization}
              className={cn(
                "w-full rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2",
                "text-sm text-[#fafafa] placeholder:text-[#525252]",
                "focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              )}
              dir={isRTL ? "rtl" : "ltr"}
            />
            {orgSearch && (
              <div className="max-h-40 overflow-y-auto rounded-lg border border-[#2a2a2a] bg-[#0f0f0f] p-1">
                {filteredOrgs.slice(0, 10).map((org) => (
                  <button
                    key={org}
                    onClick={() => {
                      const current = filters.organizations || []
                      if (!current.includes(org)) {
                        updateFilter("organizations", [...current, org])
                      }
                      setOrgSearch("")
                    }}
                    className="w-full rounded px-2 py-1.5 text-start text-sm text-[#fafafa] hover:bg-[#1a1a1a]"
                  >
                    {org}
                  </button>
                ))}
                {filteredOrgs.length === 0 && (
                  <p className="px-2 py-1.5 text-sm text-[#525252]">
                    {locale === "he" ? "לא נמצאו תוצאות" : "No results found"}
                  </p>
                )}
              </div>
            )}
            {filters.organizations && filters.organizations.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {filters.organizations.map((org) => (
                  <span
                    key={org}
                    className="flex items-center gap-1 rounded-full bg-[#3b82f6]/15 px-2 py-0.5 text-xs text-[#3b82f6]"
                  >
                    {org.length > 30 ? org.slice(0, 30) + "…" : org}
                    <button
                      onClick={() => {
                        const updated = filters.organizations!.filter((o) => o !== org)
                        updateFilter("organizations", updated.length ? updated : undefined)
                      }}
                      className="hover:text-red-400"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Donor filter — donors is { id, name }[] */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-[#fafafa]">
              <Users className="h-4 w-4 text-[#a3a3a3]" />
              {t.search.filterByDonor}
            </label>
            <input
              type="text"
              value={donorSearch}
              onChange={(e) => setDonorSearch(e.target.value)}
              placeholder={t.search.selectDonor}
              className={cn(
                "w-full rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2",
                "text-sm text-[#fafafa] placeholder:text-[#525252]",
                "focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              )}
              dir={isRTL ? "rtl" : "ltr"}
            />
            {donorSearch && (
              <div className="max-h-40 overflow-y-auto rounded-lg border border-[#2a2a2a] bg-[#0f0f0f] p-1">
                {filteredDonors.slice(0, 10).map((donor) => (
                  <button
                    key={donor.id}
                    onClick={() => {
                      // Store canonical id in filters.donors
                      const current = filters.donors || []
                      if (!current.includes(donor.id)) {
                        updateFilter("donors", [...current, donor.id])
                      }
                      setDonorSearch("")
                    }}
                    className="w-full rounded px-2 py-1.5 text-start text-sm text-[#fafafa] hover:bg-[#1a1a1a]"
                  >
                    {donor.name}
                  </button>
                ))}
                {filteredDonors.length === 0 && (
                  <p className="px-2 py-1.5 text-sm text-[#525252]">
                    {locale === "he" ? "לא נמצאו תורמים" : "No donors found"}
                  </p>
                )}
              </div>
            )}
            {filters.donors && filters.donors.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {filters.donors.map((donorId) => {
                  // Resolve display name from the canonical id
                  const match = filterOptions.donors.find((d) => d.id === donorId)
                  const label = match?.name ?? donorId
                  return (
                    <span
                      key={donorId}
                      className="flex items-center gap-1 rounded-full bg-[#3b82f6]/15 px-2 py-0.5 text-xs text-[#3b82f6]"
                    >
                      {label.length > 30 ? label.slice(0, 30) + "…" : label}
                      <button
                        onClick={() => {
                          const updated = filters.donors!.filter((d) => d !== donorId)
                          updateFilter("donors", updated.length ? updated : undefined)
                        }}
                        className="hover:text-red-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )
                })}
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}
