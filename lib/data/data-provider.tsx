"use client"

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from "react"
import {
  fetchAllDonations,
  computeStats,
  filterDonations,
  getFilterOptions,
  getDonationsFetchMeta,
  type DonationsSourceMode,
} from "./donations"
import type { Donation, DashboardStats, SearchFilters } from "./types"

interface DataContextType {
  donations: Donation[]
  stats: DashboardStats | null
  isLoading: boolean
  error: string | null
  sourceMode: DonationsSourceMode
  fetchedAt: string | null
  filterOptions: {
    organizations: string[]
    donors: { id: string; name: string }[]
    countries: string[]
    years: number[]
    amountRange: { min: number; max: number }
  } | null
  applyFilters: (filters: SearchFilters) => Donation[]
  refresh: () => Promise<void>
}

const DataContext = createContext<DataContextType | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  // If an ancestor DataProvider already exists (e.g., in RootLayout), reuse it
  // instead of re-fetching and recomputing stats on every page navigation.
  const parent = useContext(DataContext)
  if (parent) {
    return <>{children}</>
  }
  return <DataProviderRoot>{children}</DataProviderRoot>
}

function DataProviderRoot({ children }: { children: ReactNode }) {
  const [donations, setDonations] = useState<Donation[]>([])
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [filterOptions, setFilterOptions] = useState<DataContextType["filterOptions"]>(null)
  const [sourceMode, setSourceMode] = useState<DonationsSourceMode>("live-registry")
  const [fetchedAt, setFetchedAt] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      const data = await fetchAllDonations()
      const meta = getDonationsFetchMeta()
      setDonations(data)
      setStats(computeStats(data))
      setFilterOptions(getFilterOptions(data))
      setSourceMode(meta.sourceMode)
      setFetchedAt(meta.fetchedAt ?? new Date().toISOString())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const applyFilters = useCallback(
    (filters: SearchFilters) => filterDonations(donations, filters),
    [donations]
  )

  const value = useMemo<DataContextType>(
    () => ({
      donations,
      stats,
      isLoading,
      error,
      sourceMode,
      fetchedAt,
      filterOptions,
      applyFilters,
      refresh: loadData,
    }),
    [donations, stats, isLoading, error, sourceMode, fetchedAt, filterOptions, applyFilters, loadData]
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const context = useContext(DataContext)
  if (!context) {
    throw new Error("useData must be used within a DataProvider")
  }
  return context
}
