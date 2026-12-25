"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import { buildFlowData } from "@/lib/data/donations"
import { excludeStructuralOutliers } from "@/lib/data/concentration"
import { getHeadlineEligibleDonations } from "@/lib/data/source-integrity"
import {
  buildCanonicalOverviewNetwork,
  buildFocusedNetwork,
  computeNetworkHubs,
  computeSharedFunderGroups,
  getEntityHrefFromNodeId,
  parseFocusParam,
  serializeFocusParam,
  type NetworkFocus,
} from "@/lib/data/network-explorer"
import { NetworkGraph } from "@/components/charts/network-graph"
import { MoneyFlowSankey } from "@/components/charts/money-flow-sankey"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ShareLinkButton } from "@/components/ui/share-button"
import { CardDisclaimer } from "@/components/legal/legal-components"
import { getCountryFlag } from "@/lib/data/countries"
import { cn, formatCurrency } from "@/lib/utils"
import type { NetworkNode } from "@/lib/data/types"
import type { MultiOrgPerson } from "@/lib/data/people-network"
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  GitBranch,
  Link2,
  Network,
  Search,
  Share2,
  UserSearch,
  Users,
  X,
  Zap,
} from "lucide-react"

type NetworkMode = "flow" | "circle"
type DiscoveryTab = "people" | "shared" | "hubs"

const BOTTOM_GUTTER = 24
const MIN_GRAPH_HEIGHT = 480

function NetworkContent() {
  const { donations, isLoading, error } = useData()
  const { locale, isRTL } = useLocale()
  const he = locale === "he"
  const localeStr = he ? "he-IL" : "en-US"
  const searchParams = useSearchParams()
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  const urlFocus = useMemo(() => parseFocusParam(searchParams.get("focus")), [searchParams])

  const [mode, setMode] = useState<NetworkMode>(urlFocus ? "circle" : "flow")
  const [focus, setFocus] = useState<NetworkFocus | null>(urlFocus)
  const [fullNetworkMode, setFullNetworkMode] = useState(false)
  const [includeOutliers, setIncludeOutliers] = useState(false)
  const [minAmount, setMinAmount] = useState(5_000_000)
  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null)
  const [discoveryTab, setDiscoveryTab] = useState<DiscoveryTab>("people")

  // Entity picker state
  const [pickerQuery, setPickerQuery] = useState("")
  const [pickerOpen, setPickerOpen] = useState(false)

  // People layer (multi-org CEOs)
  const [peopleData, setPeopleData] = useState<MultiOrgPerson[]>([])

  // Container responsive sizing
  const [dimensions, setDimensions] = useState({ width: 800, height: 540 })

  useEffect(() => {
    fetch("/api/people-network")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.summary?.multiOrgCeos) {
          setPeopleData(data.summary.multiOrgCeos)
        }
      })
      .catch(() => {})
  }, [])

  // Sync URL ?focus= parameter when user navigates from detail pages
  useEffect(() => {
    if (urlFocus) {
      setFocus(urlFocus)
      setMode("circle")
      setFullNetworkMode(false)
      setSelectedNode(null)
    }
  }, [urlFocus])

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [])

  useEffect(() => {
    const updateDimensions = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const available = window.innerHeight - rect.top - BOTTOM_GUTTER
      setDimensions({
        width: Math.max(300, rect.width),
        height: Math.max(MIN_GRAPH_HEIGHT, Math.min(680, available)),
      })
    }
    updateDimensions()
    window.addEventListener("resize", updateDimensions)
    const observer = new ResizeObserver(updateDimensions)
    if (containerRef.current) observer.observe(containerRef.current)
    return () => {
      window.removeEventListener("resize", updateDimensions)
      observer.disconnect()
    }
  }, [mode, selectedNode])

  // Clean civil-society baseline by default (excludes Holocaust restitution + ZeroW suspected error)
  const activeDonations = useMemo(() => {
    if (includeOutliers) return donations
    return getHeadlineEligibleDonations(excludeStructuralOutliers(donations))
  }, [donations, includeOutliers])

  // Sankey flow data (clean by default)
  const flowData = useMemo(() => {
    if (activeDonations.length === 0) return { nodes: [], links: [] }
    return buildFlowData(activeDonations)
  }, [activeDonations])

  // Searchable entities & quick focus pills
  const { entityOptions, quickPills, defaultFocus } = useMemo(() => {
    const donorTotals = new Map<
      string,
      { id: string; labelHe: string; labelEn: string; amount: number; country: string | null }
    >()
    const orgTotals = new Map<string, { id: string; label: string; amount: number }>()

    for (const d of activeDonations) {
      if (d.donorId) {
        const cur = donorTotals.get(d.donorId) ?? {
          id: d.donorId,
          labelHe: d.donorNameHe || d.donorName,
          labelEn: d.donorNameEn || d.donorName,
          amount: 0,
          country: d.donorCountry || null,
        }
        cur.amount += d.amountILS
        donorTotals.set(d.donorId, cur)
      }
      if (d.recipientOrgNumber) {
        const cur = orgTotals.get(d.recipientOrgNumber) ?? {
          id: d.recipientOrgNumber,
          label: d.recipientOrganization || d.recipientOrgNumber,
          amount: 0,
        }
        cur.amount += d.amountILS
        orgTotals.set(d.recipientOrgNumber, cur)
      }
    }

    const topDonors = Array.from(donorTotals.values()).sort((a, b) => b.amount - a.amount)
    const topOrgs = Array.from(orgTotals.values()).sort((a, b) => b.amount - a.amount)

    const options: Array<{
      key: string
      focus: NetworkFocus
      type: "donor" | "org" | "person"
      label: string
      sublabel: string
      amount: number
      flag?: string
      searchText: string
    }> = []

    for (const d of topDonors) {
      const label = he ? d.labelHe : d.labelEn
      options.push({
        key: `donor:${d.id}`,
        focus: { type: "donor", id: d.id },
        type: "donor",
        label,
        sublabel: he ? "תורם / מדינה" : "Donor / State",
        amount: d.amount,
        flag: d.country ? getCountryFlag(d.country) : undefined,
        searchText: `${d.labelHe} ${d.labelEn} ${d.id}`.toLowerCase(),
      })
    }
    for (const o of topOrgs) {
      options.push({
        key: `org:${o.id}`,
        focus: { type: "org", id: o.id },
        type: "org",
        label: o.label,
        sublabel: `ע״ר ${o.id}`,
        amount: o.amount,
        searchText: `${o.label} ${o.id}`.toLowerCase(),
      })
    }
    for (const p of peopleData) {
      options.push({
        key: `person:${p.name}`,
        focus: { type: "person", id: p.name },
        type: "person",
        label: p.name,
        sublabel: he ? `${p.orgCount} עמותות` : `${p.orgCount} NGOs`,
        amount: p.totalTurnover || 0,
        searchText: `${p.name} ${p.organizations.map((o) => o.orgName).join(" ")}`.toLowerCase(),
      })
    }

    const pills: Array<{ label: string; focus: NetworkFocus; flag?: string }> = []
    for (const d of topDonors.slice(0, 2)) {
      pills.push({
        label: he ? d.labelHe : d.labelEn,
        focus: { type: "donor", id: d.id },
        flag: d.country ? getCountryFlag(d.country) : undefined,
      })
    }
    for (const o of topOrgs.slice(0, 2)) {
      pills.push({
        label: o.label,
        focus: { type: "org", id: o.id },
      })
    }
    if (peopleData.length > 0) {
      pills.push({
        label: `${he ? "מנכ״ל: " : "CEO: "}${peopleData[0].name}`,
        focus: { type: "person", id: peopleData[0].name },
      })
    }

    const fallback: NetworkFocus | null = topOrgs[0]
      ? { type: "org", id: topOrgs[0].id }
      : topDonors[0]
        ? { type: "donor", id: topDonors[0].id }
        : null

    return { entityOptions: options, quickPills: pills, defaultFocus: fallback }
  }, [activeDonations, peopleData, he])

  const pickerResults = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    if (!q) return entityOptions.slice(0, 6)
    return entityOptions.filter((o) => o.searchText.includes(q)).slice(0, 7)
  }, [entityOptions, pickerQuery])

  const effectiveFocus = focus ?? defaultFocus

  // Graph data for focused circle or optional full canonical network
  const focusedResult = useMemo(() => {
    if (!effectiveFocus || activeDonations.length === 0) return null
    return buildFocusedNetwork(activeDonations, effectiveFocus, peopleData, locale)
  }, [activeDonations, effectiveFocus, peopleData, locale])

  const overviewNetwork = useMemo(() => {
    if (!fullNetworkMode || activeDonations.length === 0) return { nodes: [], links: [] }
    return buildCanonicalOverviewNetwork(activeDonations, minAmount, peopleData, locale)
  }, [fullNetworkMode, activeDonations, minAmount, peopleData, locale])

  const activeGraphData = useMemo(
    () => (fullNetworkMode ? overviewNetwork : focusedResult?.data ?? { nodes: [], links: [] }),
    [fullNetworkMode, overviewNetwork, focusedResult]
  )

  // Factual discovery datasets
  const sharedGroups = useMemo(
    () => computeSharedFunderGroups(activeDonations, 8),
    [activeDonations]
  )
  const topHubs = useMemo(
    () => computeNetworkHubs(activeDonations, 10),
    [activeDonations]
  )

  // Highlight active focus node in focused circle mode
  const highlightedIds = useMemo(() => {
    if (fullNetworkMode || !focusedResult?.focusNodeId) return undefined
    return new Set([focusedResult.focusNodeId])
  }, [fullNetworkMode, focusedResult])

  // Focus selection helper that also updates the URL cleanly
  const applyFocus = useCallback(
    (nextFocus: NetworkFocus) => {
      setFocus(nextFocus)
      setMode("circle")
      setFullNetworkMode(false)
      setSelectedNode(null)
      setPickerOpen(false)
      setPickerQuery("")
      router.replace(`/network?focus=${encodeURIComponent(serializeFocusParam(nextFocus))}`, {
        scroll: false,
      })
    },
    [router]
  )

  const handleNodeClick = useCallback((node: NetworkNode) => {
    setSelectedNode(node)
  }, [])

  // Direct neighbors of selected node
  const connectedNodes = useMemo(() => {
    if (!selectedNode) return []
    const neighborIds = new Set<string>()
    for (const l of activeGraphData.links) {
      const src = typeof l.source === "object" ? (l.source as NetworkNode).id : String(l.source)
      const tgt = typeof l.target === "object" ? (l.target as NetworkNode).id : String(l.target)
      if (src === selectedNode.id) neighborIds.add(tgt)
      if (tgt === selectedNode.id) neighborIds.add(src)
    }
    return activeGraphData.nodes
      .filter((n) => neighborIds.has(n.id))
      .sort((a, b) => b.value - a.value)
  }, [selectedNode, activeGraphData])

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 space-y-5">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-[480px] w-full rounded-xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 p-6">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-muted-foreground">{error}</p>
      </div>
    )
  }

  const selectedHref = selectedNode ? getEntityHrefFromNodeId(selectedNode.id) : null
  const selectedDonorId =
    selectedNode && selectedNode.id.startsWith("donor:") ? selectedNode.id.slice(6) : null

  const discoveryTabs: Array<{ id: DiscoveryTab; label: string; count: number; icon: typeof Users }> = [
    {
      id: "people",
      label: he ? "מנכ״לים ביותר מעמותה אחת" : "Multi-NGO CEOs",
      count: peopleData.length,
      icon: UserSearch,
    },
    {
      id: "shared",
      label: he ? "עמותות עם אותם תורמים" : "Shared Funders",
      count: sharedGroups.length,
      icon: Share2,
    },
    {
      id: "hubs",
      label: he ? "הגופים המקושרים ביותר" : "Most Connected",
      count: topHubs.length,
      icon: Zap,
    },
  ]

  return (
    <div className="p-4 sm:p-6 space-y-5" dir={isRTL ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">
            {he ? "מפת קשרים וזרימת הכסף" : "Funding Map & Connections"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {he
              ? "ראו מאיזו מדינה מגיע הכסף, באיזה מסלול, ואילו עמותות, תורמים ומנכ״לים קשורים זה לזה."
              : "See where foreign money flows from, and explore how NGOs, funders, and CEOs connect."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <ShareLinkButton title={he ? "מפת קשרים וזרימת הכסף" : "Funding Map & Connections"} />
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeOutliers}
              onChange={(e) => setIncludeOutliers(e.target.checked)}
              className="rounded border-border"
            />
            {he ? "כלול פיצויי שואה ושגיאת דיווח" : "Include Holocaust restitution & error row"}
          </label>
        </div>
      </div>

      {/* Mode Switcher + Focused Controls */}
      <div className="rounded-xl border border-border bg-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-border bg-[rgb(12,12,12)] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode("flow")
                setFullNetworkMode(false)
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors",
                mode === "flow"
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-white"
              )}
            >
              <GitBranch className="h-3.5 w-3.5" />
              {he ? "זרימת הכסף (מדינה ← עמותה)" : "Money Flow (State → NGO)"}
            </button>
            <button
              type="button"
              onClick={() => setMode("circle")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors",
                mode === "circle"
                  ? "bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-white"
              )}
            >
              <Network className="h-3.5 w-3.5" />
              {he ? "מעגל קשרים ממוקד" : "Focused Circle"}
            </button>
          </div>

          {mode === "circle" && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFullNetworkMode((v) => !v)
                  setSelectedNode(null)
                }}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  fullNetworkMode
                    ? "border-sky-400/50 bg-sky-500/15 text-sky-200"
                    : "border-border bg-[rgb(14,14,14)] text-muted-foreground hover:text-white"
                )}
              >
                {fullNetworkMode
                  ? he
                    ? "חזרה למעגל ממוקד"
                    : "Back to focused circle"
                  : he
                    ? "תצוגת רשת מלאה"
                    : "Full network view"}
              </button>

              {fullNetworkMode && (
                <select
                  value={minAmount}
                  onChange={(e) => setMinAmount(Number(e.target.value))}
                  className="rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  aria-label={he ? "סף מינימלי" : "Minimum threshold"}
                >
                  <option value={1_000_000}>{he ? "מעל ₪1M" : "Above ₪1M"}</option>
                  <option value={5_000_000}>{he ? "מעל ₪5M" : "Above ₪5M"}</option>
                  <option value={10_000_000}>{he ? "מעל ₪10M" : "Above ₪10M"}</option>
                </select>
              )}
            </div>
          )}
        </div>

        {/* Inline Entity Picker & Quick Pills (circle mode) */}
        {mode === "circle" && !fullNetworkMode && (
          <div className="pt-2.5 border-t border-border/70 space-y-2.5">
            <div ref={pickerRef} className="relative max-w-lg">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={pickerQuery}
                onFocus={() => setPickerOpen(true)}
                onChange={(e) => {
                  setPickerQuery(e.target.value)
                  setPickerOpen(true)
                }}
                placeholder={
                  he
                    ? "חפשו עמותה, מדינה או מנכ״ל כדי לראות את מעגל הקשרים..."
                    : "Search an NGO, donor state, or CEO to focus their circle..."
                }
                className="w-full rounded-lg border border-input bg-background py-1.5 ps-8 pe-8 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {pickerQuery && (
                <button
                  type="button"
                  onClick={() => setPickerQuery("")}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                  aria-label={he ? "נקה" : "Clear"}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {pickerOpen && pickerResults.length > 0 && (
                <div className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-border bg-[rgb(16,18,22)] shadow-2xl shadow-black/60 divide-y divide-border/60">
                  {pickerResults.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => applyFocus(opt.focus)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-start text-xs hover:bg-blue-500/10 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-muted-foreground shrink-0">
                          {opt.flag ? opt.flag : opt.type === "org" ? "🏢" : opt.type === "person" ? "👤" : "🌍"}
                        </span>
                        <span className="truncate font-medium text-white">{opt.label}</span>
                        <span className="text-[11px] text-muted-foreground shrink-0">{opt.sublabel}</span>
                      </div>
                      {opt.amount > 0 && (
                        <span className="tabular-nums text-neutral-300 shrink-0">
                          {formatCurrency(opt.amount, "ILS", localeStr)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {quickPills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {he ? "מיקוד מהיר:" : "Quick focus:"}
                </span>
                {quickPills.map((pill) => {
                  const isActive =
                    effectiveFocus?.type === pill.focus.type && effectiveFocus?.id === pill.focus.id
                  return (
                    <button
                      key={`${pill.focus.type}:${pill.focus.id}`}
                      type="button"
                      onClick={() => applyFocus(pill.focus)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                        isActive
                          ? "border-blue-400/60 bg-blue-500/15 text-blue-200 font-medium"
                          : "border-border bg-[rgb(14,14,14)] text-muted-foreground hover:text-white"
                      )}
                    >
                      {pill.flag && <span aria-hidden="true">{pill.flag}</span>}
                      <span className="truncate max-w-[180px]">{pill.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Visualization + Selected Node Card */}
      <div className="flex flex-col lg:flex-row gap-4">
        <Card elevate={false} className="flex-1 overflow-hidden min-w-0" ref={containerRef}>
          {mode === "circle" && !fullNetworkMode && focusedResult && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[rgb(14,14,14)] px-4 py-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <span className="font-semibold text-white truncate">{focusedResult.focusLabel}</span>
                <span className="text-muted-foreground tabular-nums">
                  {he
                    ? `· ${focusedResult.neighborCount} קשרים ישירים ומשניים`
                    : `· ${focusedResult.neighborCount} connected nodes`}
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {he ? "לחצו על כל נקודה כדי לראות פרטים וקישור לתיק" : "Click any node for details & profile link"}
              </span>
            </div>
          )}

          <CardContent className="p-0">
            {mode === "flow" ? (
              <div className="overflow-x-auto">
                <MoneyFlowSankey
                  data={flowData}
                  width={Math.max(640, dimensions.width - 2)}
                  height={dimensions.height}
                />
              </div>
            ) : activeGraphData.nodes.length > 0 ? (
              <NetworkGraph
                data={activeGraphData}
                width={dimensions.width - 2}
                height={dimensions.height}
                onNodeClick={handleNodeClick}
                highlightedNodeIds={highlightedIds}
              />
            ) : (
              <div className="flex h-[420px] items-center justify-center px-6 text-center text-sm text-muted-foreground">
                {he
                  ? "לא נמצאו קשרים להצגה עבור הבחירה הנוכחית. נסו לבחור עמותה או מדינה אחרת."
                  : "No connections to show for this selection. Try another NGO or donor."}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Selected Node Details Side Card */}
        {mode === "circle" && selectedNode && (
          <Card className="w-full lg:w-80 shrink-0 self-start">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span
                    className={cn(
                      "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium mb-1",
                      selectedNode.type === "donor"
                        ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                        : selectedNode.type === "person"
                          ? "border-pink-500/30 bg-pink-500/10 text-pink-300"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    )}
                  >
                    {selectedNode.type === "donor"
                      ? he
                        ? "תורם"
                        : "Donor"
                      : selectedNode.type === "person"
                        ? he
                          ? "מנכ״ל"
                          : "CEO"
                        : he
                          ? "עמותה"
                          : "NGO"}
                  </span>
                  <CardTitle className="text-base leading-snug">{selectedNode.label}</CardTitle>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="rounded-md p-1 text-muted-foreground hover:text-white shrink-0"
                  aria-label={he ? "סגור" : "Close"}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-2.5">
                  <p className="text-muted-foreground">
                    {selectedNode.type === "person"
                      ? he
                        ? "מחזור משותף"
                        : "Combined turnover"
                      : he
                        ? "סכום במעגל"
                        : "Circle total"}
                  </p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-white">
                    {formatCurrency(selectedNode.value, "ILS", localeStr)}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-[rgb(14,14,14)] p-2.5">
                  <p className="text-muted-foreground">
                    {selectedNode.type === "person"
                      ? he
                        ? "עמותות"
                        : "NGOs"
                      : he
                        ? "דיווחים"
                        : "Filings"}
                  </p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-white">
                    {selectedNode.count.toLocaleString(localeStr)}
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="space-y-2">
                {selectedHref && (
                  <Link
                    href={selectedHref}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 transition-colors"
                  >
                    {selectedNode.type === "donor"
                      ? he
                        ? "לתיק התורם המלא"
                        : "Open full donor profile"
                      : he
                        ? "לתיק העמותה המלא"
                        : "Open full NGO profile"}
                    <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-0 ltr:rotate-180" />
                  </Link>
                )}

                {selectedDonorId && (
                  <Link
                    href={`/organizations?donor=${encodeURIComponent(selectedDonorId)}`}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-[rgb(16,16,16)] px-3 py-2 font-medium text-emerald-300 hover:bg-accent/40 transition-colors"
                  >
                    {he ? "הצג את כל העמותות שמימן" : "View all funded NGOs"}
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (selectedNode.id.startsWith("org:")) {
                      applyFocus({ type: "org", id: selectedNode.id.slice(4) })
                    } else if (selectedNode.id.startsWith("donor:")) {
                      applyFocus({ type: "donor", id: selectedNode.id.slice(6) })
                    } else if (selectedNode.id.startsWith("person:")) {
                      applyFocus({ type: "person", id: selectedNode.id.slice(7) })
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-[rgb(16,16,16)] px-3 py-2 font-medium text-neutral-200 hover:text-white hover:bg-accent/40 transition-colors"
                >
                  <Network className="h-3.5 w-3.5" />
                  {he ? "מקד את המפה בישות זו" : "Focus circle on this entity"}
                </button>
              </div>

              {/* Direct connections */}
              {connectedNodes.length > 0 && (
                <div className="space-y-1.5 border-t border-border/70 pt-3">
                  <p className="font-semibold text-neutral-300">
                    {he
                      ? `קשרים ישירים (${connectedNodes.length})`
                      : `Direct connections (${connectedNodes.length})`}
                  </p>
                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {connectedNodes.slice(0, 15).map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedNode(node)}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start hover:bg-accent/40 transition-colors"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {node.type === "donor" ? (
                            <Users className="h-3 w-3 text-sky-400 shrink-0" />
                          ) : node.type === "person" ? (
                            <UserSearch className="h-3 w-3 text-pink-400 shrink-0" />
                          ) : (
                            <Building2 className="h-3 w-3 text-emerald-400 shrink-0" />
                          )}
                          <span className="truncate text-neutral-200">{node.label}</span>
                        </span>
                        {node.value > 0 && (
                          <span className="tabular-nums text-muted-foreground shrink-0">
                            {formatCurrency(node.value, "ILS", localeStr)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* 3 Factual Discovery Tabs Below the Visual */}
      <section className="space-y-3 pt-2">
        <div>
          <h2 className="text-lg font-semibold text-white">
            {he ? "קשרים מעניינים מהנתונים" : "Notable Factual Connections"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {he
              ? "לחצו על כל פריט כדי למקד עליו את מעגל הקשרים למעלה."
              : "Click any item below to focus its circle in the map above."}
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-0.5">
          {discoveryTabs.map((tab) => {
            const Icon = tab.icon
            const active = discoveryTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDiscoveryTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-blue-400/60 bg-blue-500/15 text-blue-200"
                    : "border-border bg-card text-muted-foreground hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] tabular-nums">
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Tab 1: Multi-NGO CEOs */}
        {discoveryTab === "people" && (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {peopleData.length === 0 ? (
              <Card className="col-span-full p-6 text-center text-xs text-muted-foreground">
                {he
                  ? "נתוני מנכ״לים נטענים ממפתח התקציב או שאינם זמינים כרגע."
                  : "Multi-NGO CEO data is loading from Open Budget or currently unavailable."}
              </Card>
            ) : (
              peopleData.slice(0, 9).map((person) => (
                <button
                  key={person.name}
                  type="button"
                  onClick={() => applyFocus({ type: "person", id: person.name })}
                  className="text-start rounded-xl border border-border bg-card p-4 hover:border-pink-400/50 hover:bg-[rgb(24,22,26)] transition-colors space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserSearch className="h-4 w-4 text-pink-400 shrink-0" />
                      <span className="text-sm font-semibold text-white truncate">{person.name}</span>
                    </div>
                    <span className="rounded-full bg-pink-500/15 px-2 py-0.5 text-[10px] font-medium text-pink-300 shrink-0 tabular-nums">
                      {person.orgCount} {he ? "עמותות" : "NGOs"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {person.organizations.slice(0, 3).map((org) => (
                      <span
                        key={org.orgId}
                        className="rounded border border-border bg-[rgb(14,14,14)] px-2 py-0.5 text-[11px] text-neutral-300 truncate max-w-full"
                      >
                        {org.orgName}
                      </span>
                    ))}
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* Tab 2: NGOs sharing the same foreign funders */}
        {discoveryTab === "shared" && (
          <div className="grid gap-3 md:grid-cols-2">
            {sharedGroups.length === 0 ? (
              <Card className="col-span-full p-6 text-center text-xs text-muted-foreground">
                {he ? "לא נמצאו אשכולות משותפים בסינון הנוכחי." : "No shared-funder groups found."}
              </Card>
            ) : (
              sharedGroups.map((group) => (
                <Card key={group.id} className="p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-muted-foreground">
                        {he ? "תורמים משותפים:" : "Shared funders:"}
                      </span>
                      {group.sharedDonors.map((d) => (
                        <button
                          key={d.donorId}
                          type="button"
                          onClick={() => applyFocus({ type: "donor", id: d.donorId })}
                          className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 font-medium text-sky-200 hover:bg-sky-500/20"
                        >
                          {he ? d.nameHe : d.nameEn}
                        </button>
                      ))}
                    </div>
                    <span className="font-semibold tabular-nums text-white">
                      {formatCurrency(group.totalAmountILS, "ILS", localeStr)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {group.orgs.map((o) => (
                      <button
                        key={o.orgNumber}
                        type="button"
                        onClick={() => applyFocus({ type: "org", id: o.orgNumber })}
                        className="rounded border border-border bg-[rgb(14,14,14)] px-2.5 py-1 text-neutral-200 hover:border-emerald-400/50 hover:text-emerald-200 transition-colors"
                      >
                        {o.orgName}
                      </button>
                    ))}
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Most connected entities */}
        {discoveryTab === "hubs" && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topHubs.map((hub, idx) => (
              <button
                key={hub.nodeId}
                type="button"
                onClick={() => applyFocus(hub.focus)}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-start hover:border-blue-500/45 hover:bg-[rgb(24,24,24)] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                    #{idx + 1}
                  </span>
                  {hub.country ? (
                    <span className="text-lg shrink-0" aria-hidden="true">
                      {getCountryFlag(hub.country)}
                    </span>
                  ) : hub.type === "donor" ? (
                    <Users className="h-4 w-4 text-sky-400 shrink-0" />
                  ) : (
                    <Building2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {he ? hub.labelHe : hub.labelEn}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {hub.type === "donor"
                        ? he
                          ? `מקושר ל-${hub.connectionCount} עמותות`
                          : `Connected to ${hub.connectionCount} NGOs`
                        : he
                          ? `מקושרת ל-${hub.connectionCount} תורמים`
                          : `Connected to ${hub.connectionCount} funders`}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold tabular-nums text-neutral-200 shrink-0">
                  {formatCurrency(hub.totalAmountILS, "ILS", localeStr)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <CardDisclaimer />
    </div>
  )
}

function NetworkFallback() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-[480px] w-full rounded-xl" />
    </div>
  )
}

export default function NetworkPage() {
  return (
    <DataProvider>
      <Suspense fallback={<NetworkFallback />}>
        <NetworkContent />
      </Suspense>
    </DataProvider>
  )
}
