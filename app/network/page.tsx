"use client"

import { useState, useMemo, useEffect, useRef, useCallback } from "react"
import Link from "next/link"
import { DataProvider, useData } from "@/lib/data/data-provider"
import { useLocale } from "@/lib/i18n/locale-context"
import {
  buildNetworkData,
  buildFlowData,
  analyzeHiddenPaths,
  detectSharedFundingClusters,
  detectHubEntities,
  findPathsBetweenNodes,
} from "@/lib/data/donations"
import { NetworkGraph } from "@/components/charts/network-graph"
import { FlowAnalysisPanel } from "@/components/charts/flow-analysis-panel"
import { MoneyFlowSankey } from "@/components/charts/money-flow-sankey"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn, formatCurrency } from "@/lib/utils"
import type { NetworkNode } from "@/lib/data/types"
import type { MultiOrgPerson } from "@/lib/data/people-network"
import {
  Users,
  Building2,
  Link2,
  AlertCircle,
  Info,
  Network,
  GitBranch,
  BarChart3,
  Route,
  X,
  PanelRightOpen,
  PanelRightClose,
  UserSearch,
  ExternalLink,
} from "lucide-react"
import { ENTITY_KIND, STATUS } from "@/lib/viz/palette"

/** Measured on the snapshot: ≥5M keeps 94 donor→NGO links across 141 nodes,
 *  which reads; ≥1M is 526 links across 544 and turns into a hairball. The
 *  slider still reaches 1M for anyone who wants the long tail. */
const DEFAULT_MIN_AMOUNT = 5_000_000

/** Breathing room under the canvas so the graph never runs to the window edge. */
const BOTTOM_GUTTER = 24
/** Below this the force layout has no room to separate anything. */
const MIN_GRAPH_HEIGHT = 480

type ViewTab = "network" | "flow" | "analysis"

function NetworkContent() {
  const { donations, isLoading, error } = useData()
  const { t, locale } = useLocale()
  const containerRef = useRef<HTMLDivElement>(null)

  const [dimensions, setDimensions] = useState({ width: 800, height: 600 })
  const [minAmount, setMinAmount] = useState(DEFAULT_MIN_AMOUNT)
  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null)
  const [activeTab, setActiveTab] = useState<ViewTab>("network")
  const [showAnalysisPanel, setShowAnalysisPanel] = useState(false)

  // Path tracing state
  const [tracingMode, setTracingMode] = useState(false)
  const [traceSource, setTraceSource] = useState<NetworkNode | null>(null)
  const [tracePath, setTracePath] = useState<string[]>([])
  const [traceInfo, setTraceInfo] = useState<string | null>(null)

  // People layer state
  const [peopleData, setPeopleData] = useState<MultiOrgPerson[]>([])
  const [showPeople, setShowPeople] = useState(false)

  // Highlighting state
  const [highlightedNodeIds, setHighlightedNodeIds] = useState<Set<string>>(new Set())

  // Update dimensions on resize
  useEffect(() => {
    const updateDimensions = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      // Measure the space actually left below the container's top edge rather
      // than guessing a fixed 250px of chrome. The header, tabs and stat row
      // vary with locale and wrapping, so a constant guess overflowed and the
      // canvas was cut off at the bottom.
      const available = window.innerHeight - rect.top - BOTTOM_GUTTER
      setDimensions({
        width: rect.width,
        height: Math.max(MIN_GRAPH_HEIGHT, available),
      })
    }

    updateDimensions()
    window.addEventListener("resize", updateDimensions)
    // The container also moves when the analysis panel opens or the legend
    // wraps, which no resize event reports — observe the element itself.
    const observer = new ResizeObserver(updateDimensions)
    if (containerRef.current) observer.observe(containerRef.current)
    return () => {
      window.removeEventListener("resize", updateDimensions)
      observer.disconnect()
    }
  }, [showAnalysisPanel])

  // Fetch people network data
  useEffect(() => {
    fetch("/api/people-network")
      .then((res) => res.json())
      .then((data) => {
        if (data.summary?.multiOrgCeos) {
          setPeopleData(data.summary.multiOrgCeos)
        }
      })
      .catch(() => {})
  }, [])

  // Build network data (with optional people layer)
  const networkData = useMemo(() => {
    if (donations.length === 0) return { nodes: [], links: [] }
    return buildNetworkData(donations, minAmount, showPeople ? peopleData : undefined)
  }, [donations, minAmount, peopleData, showPeople])

  // Build flow data
  const flowData = useMemo(() => {
    if (donations.length === 0) return { nodes: [], links: [] }
    return buildFlowData(donations)
  }, [donations])

  // Hidden path analysis
  const hiddenPaths = useMemo(() => {
    if (donations.length === 0) return []
    return analyzeHiddenPaths(donations, networkData)
  }, [donations, networkData])

  const clusters = useMemo(() => {
    if (donations.length === 0) return []
    return detectSharedFundingClusters(donations, 2)
  }, [donations])

  const hubs = useMemo(() => {
    if (donations.length === 0) return []
    return detectHubEntities(donations, 10)
  }, [donations])

  // Get stats
  const stats = useMemo(() => {
    const donorNodes = networkData.nodes.filter((n) => n.type === "donor")
    const orgNodes = networkData.nodes.filter((n) => n.type === "organization")
    const personNodes = networkData.nodes.filter((n) => n.type === "person")
    return {
      donors: donorNodes.length,
      organizations: orgNodes.length,
      people: personNodes.length,
      connections: networkData.links.length,
    }
  }, [networkData])

  // Get connected nodes for selected node
  const connectedNodes = useMemo(() => {
    if (!selectedNode) return []
    const connectedIds = new Set<string>()
    networkData.links.forEach((link) => {
      if (link.source === selectedNode.id) connectedIds.add(link.target as string)
      if (link.target === selectedNode.id) connectedIds.add(link.source as string)
    })
    return networkData.nodes.filter((n) => connectedIds.has(n.id))
  }, [selectedNode, networkData])

  // Handle node click (for path tracing source)
  const handleNodeClick = useCallback((node: NetworkNode) => {
    if (tracingMode && !traceSource) {
      setTraceSource(node)
      setHighlightedNodeIds(new Set([node.id]))
      setTraceInfo(locale === "he" ? "Shift+לחץ על צומת יעד" : "Shift+click target node")
    } else {
      setSelectedNode(node)
    }
  }, [tracingMode, traceSource, locale])

  // Handle shift+click for path tracing target
  const handleNodeShiftClick = useCallback((node: NetworkNode) => {
    if (!traceSource) return

    const paths = findPathsBetweenNodes(networkData, traceSource.id, node.id, 3)
    if (paths.length > 0) {
      setTracePath(paths[0].path)
      setHighlightedNodeIds(new Set(paths[0].path))
      setTraceInfo(
        locale === "he"
          ? `נמצא נתיב עם ${paths[0].path.length - 1} חוליות — ${formatCurrency(paths[0].totalAmount, "ILS", "he-IL")}`
          : `Path found: ${paths[0].path.length - 1} hops — ${formatCurrency(paths[0].totalAmount, "ILS", "en-US")}`
      )
    } else {
      setTraceInfo(locale === "he" ? "לא נמצא נתיב בין הישויות" : "No path found between these entities")
    }
  }, [traceSource, networkData, locale])

  // Clear trace
  const clearTrace = useCallback(() => {
    setTraceSource(null)
    setTracePath([])
    setTraceInfo(null)
    setHighlightedNodeIds(new Set())
  }, [])

  // Toggle tracing mode
  const toggleTracingMode = useCallback(() => {
    if (tracingMode) {
      clearTrace()
    }
    setTracingMode(!tracingMode)
  }, [tracingMode, clearTrace])

  // Handle highlight from analysis panel
  const handleHighlightEntities = useCallback((nodeIds: string[]) => {
    setHighlightedNodeIds(new Set(nodeIds))
    setActiveTab("network")
  }, [])

  const handleClearHighlight = useCallback(() => {
    setHighlightedNodeIds(new Set())
  }, [])

  if (isLoading) {
    return (
      <div className="p-6">
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-[600px] w-full rounded-xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 p-6">
        <div className="rounded-full bg-destructive/10 p-4">
          <AlertCircle className="h-8 w-8 text-destructive" />
        </div>
        <div className="text-center">
          <h3 className="text-lg font-semibold">{t.errors.loadingFailed}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    )
  }

  const viewTabs = [
    { id: "network" as const, label: t.network.title, icon: Network },
    { id: "flow" as const, label: t.network.moneyFlow, icon: GitBranch },
    { id: "analysis" as const, label: t.network.analysis, icon: BarChart3 },
  ]

  return (
    <div className="flex h-full flex-col p-6">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.network.title}</h1>
          <p className="text-muted-foreground">{t.network.subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          {/* People layer toggle */}
          {activeTab === "network" && (
            <button
              onClick={() => setShowPeople(!showPeople)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                showPeople
                  ? "border-pink-500/50 bg-pink-500/10 text-pink-400"
                  : "border-input bg-secondary/50 text-muted-foreground hover:text-foreground"
              )}
            >
              <UserSearch className="h-3.5 w-3.5" />
              {locale === "he" ? "מנכ״לים" : "CEOs"}
              {stats.people > 0 && (
                <span className="rounded-full bg-pink-500/20 px-1.5 py-0.5 text-[10px]">
                  {stats.people}
                </span>
              )}
            </button>
          )}

          {/* Path trace toggle */}
          {activeTab === "network" && (
            <button
              onClick={toggleTracingMode}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                tracingMode
                  ? "border-orange-500/50 bg-orange-500/10 text-orange-400"
                  : "border-input bg-secondary/50 text-muted-foreground hover:text-foreground"
              )}
            >
              <Route className="h-3.5 w-3.5" />
              {t.network.pathTrace}
            </button>
          )}

          {/* Analysis panel toggle */}
          <button
            onClick={() => setShowAnalysisPanel(!showAnalysisPanel)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              showAnalysisPanel
                ? "border-primary/50 bg-primary/10 text-primary"
                : "border-input bg-secondary/50 text-muted-foreground hover:text-foreground"
            )}
          >
            {showAnalysisPanel ? (
              <PanelRightClose className="h-3.5 w-3.5" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5" />
            )}
            {t.network.flowAnalysis}
            {hiddenPaths.length > 0 && (
              <span className="rounded-full bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-400">
                {hiddenPaths.length}
              </span>
            )}
          </button>

          {/* Min threshold filter (network tab only) */}
          {activeTab === "network" && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground text-xs">
                {locale === "he" ? "סף מינימלי:" : "Min threshold:"}
              </span>
              <select
                value={minAmount}
                onChange={(e) => setMinAmount(Number(e.target.value))}
                className="rounded-lg border border-input bg-secondary/50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value={100000}>100K</option>
                <option value={500000}>500K</option>
                <option value={1000000}>1M</option>
                <option value={5000000}>5M</option>
                <option value={10000000}>10M</option>
              </select>
            </label>
          )}
        </div>
      </div>

      {/* View tabs */}
      <div className="mb-4 flex items-center gap-1 rounded-lg bg-muted/50 p-1 w-fit">
        {viewTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === tab.id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Stats bar */}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="flex items-center gap-2 rounded-lg bg-card px-3 py-1.5">
          <Users className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs">
            {stats.donors} {t.network.donors}
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-card px-3 py-1.5">
          <Building2 className="h-3.5 w-3.5 text-success" />
          <span className="text-xs">
            {stats.organizations} {t.network.organizations}
          </span>
        </div>
        {stats.people > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-card px-3 py-1.5">
            <UserSearch className="h-3.5 w-3.5 text-pink-400" />
            <span className="text-xs">
              {stats.people} {locale === "he" ? "מנכ״לים" : "CEOs"}
            </span>
          </div>
        )}
        <div className="flex items-center gap-2 rounded-lg bg-card px-3 py-1.5">
          <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs">
            {stats.connections} {t.network.connections}
          </span>
        </div>
        {hiddenPaths.length > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-red-400" />
            <span className="text-xs text-red-400">
              {hiddenPaths.length} {locale === "he" ? "נתיבים מוסתרים" : "hidden paths"}
            </span>
          </div>
        )}

        {/* Trace info */}
        {traceInfo && (
          <div className="flex items-center gap-2 rounded-lg bg-orange-500/10 border border-orange-500/20 px-3 py-1.5">
            <Route className="h-3.5 w-3.5 text-orange-400" />
            <span className="text-xs text-orange-300">{traceInfo}</span>
            <button onClick={clearTrace} className="ml-1">
              <X className="h-3 w-3 text-orange-400 hover:text-orange-300" />
            </button>
          </div>
        )}
      </div>

      {/* Main content */}
      <div className="flex flex-col lg:flex-row flex-1 gap-4">
        {/* Graph / Flow / Analysis area */}
        <Card elevate={false} className="flex-1 overflow-hidden" ref={containerRef}>
          <CardContent className="p-0">
            {activeTab === "network" && (
              <>
                {networkData.nodes.length > 0 ? (
                  <NetworkGraph
                    data={networkData}
                    width={(showAnalysisPanel ? dimensions.width - 320 : dimensions.width) - 2}
                    height={dimensions.height}
                    onNodeClick={handleNodeClick}
                    highlightedNodeIds={highlightedNodeIds.size > 0 ? highlightedNodeIds : undefined}
                    tracePath={tracePath.length > 0 ? tracePath : undefined}
                    tracingMode={tracingMode}
                    onNodeShiftClick={handleNodeShiftClick}
                  />
                ) : (
                  <div className="flex h-[500px] items-center justify-center text-muted-foreground">
                    {locale === "he"
                      ? "אין מספיק נתונים להצגה. נסה להוריד את הסף המינימלי."
                      : "Not enough data to display. Try lowering the minimum threshold."}
                  </div>
                )}
              </>
            )}

            {activeTab === "flow" && (
              <MoneyFlowSankey
                data={flowData}
                width={dimensions.width - 2}
                height={dimensions.height}
              />
            )}

            {activeTab === "analysis" && (
              <div className="p-6">
                <FlowAnalysisPanel
                  hiddenPaths={hiddenPaths}
                  clusters={clusters}
                  hubs={hubs}
                  onHighlightEntities={handleHighlightEntities}
                  onClearHighlight={handleClearHighlight}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Analysis side panel (collapsible) */}
        {showAnalysisPanel && activeTab === "network" && (
          <Card className="w-full lg:w-80 shrink-0 overflow-hidden max-h-[50vh] lg:max-h-none overflow-y-auto">
            <CardHeader className="pb-2 px-3 pt-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">{t.network.flowAnalysis}</CardTitle>
                <button
                  onClick={() => setShowAnalysisPanel(false)}
                  className="rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="p-0 h-[calc(100%-44px)]">
              <FlowAnalysisPanel
                hiddenPaths={hiddenPaths}
                clusters={clusters}
                hubs={hubs}
                onHighlightEntities={handleHighlightEntities}
                onClearHighlight={handleClearHighlight}
              />
            </CardContent>
          </Card>
        )}

        {/* Node details panel */}
        {selectedNode && !showAnalysisPanel && activeTab === "network" && (
          <Card className="w-full lg:w-80 shrink-0">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {selectedNode.type === "donor"
                      ? locale === "he" ? "תורם" : "Donor"
                      : selectedNode.type === "person"
                        ? locale === "he" ? "מנכ״ל" : "CEO"
                        : locale === "he" ? "ארגון" : "Organization"}
                  </p>
                  <CardTitle className="text-base">{selectedNode.label}</CardTitle>
                </div>
                <div className="flex items-center gap-1">
                  <div
                    className={cn(
                      "rounded-full p-2",
                      selectedNode.type === "donor"
                        ? "bg-primary/10 text-primary"
                        : selectedNode.type === "person"
                          ? "bg-pink-500/10 text-pink-400"
                          : "bg-success/10 text-success"
                    )}
                  >
                    {selectedNode.type === "donor" ? (
                      <Users className="h-4 w-4" />
                    ) : selectedNode.type === "person" ? (
                      <UserSearch className="h-4 w-4" />
                    ) : (
                      <Building2 className="h-4 w-4" />
                    )}
                  </div>
                  <button
                    onClick={() => setSelectedNode(null)}
                    className="rounded-md p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">
                    {selectedNode.type === "person"
                      ? (locale === "he" ? "מחזור/כסף זר" : "Turnover/Foreign")
                      : (locale === "he" ? "סה״כ" : "Total")}
                  </p>
                  <p className="text-sm font-semibold">
                    {formatCurrency(
                      selectedNode.value,
                      "ILS",
                      locale === "he" ? "he-IL" : "en-US"
                    )}
                  </p>
                </div>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground">
                    {selectedNode.type === "person"
                      ? (locale === "he" ? "עמותות" : "Organizations")
                      : (locale === "he" ? "תרומות" : "Donations")}
                  </p>
                  <p className="text-sm font-semibold">{selectedNode.count}</p>
                </div>
              </div>

              {/* View entity details */}
              {selectedNode.type === "organization" && (
                <Link
                  href={`/organizations/${selectedNode.id}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/5 px-3 py-2 text-xs font-medium text-blue-400 hover:bg-blue-500/10 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {locale === "he" ? "צפה בפרטי הארגון" : "View Organization Details"}
                </Link>
              )}
              {selectedNode.type === "donor" && (
                <Link
                  href={`/donors/${selectedNode.id}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/5 px-3 py-2 text-xs font-medium text-blue-400 hover:bg-blue-500/10 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {locale === "he" ? "צפה בפרטי התורם" : "View Donor Details"}
                </Link>
              )}
              {selectedNode.type === "person" && (
                <Link
                  href={`/super-search?q=${encodeURIComponent(selectedNode.label)}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/5 px-3 py-2 text-xs font-medium text-blue-400 hover:bg-blue-500/10 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {locale === "he" ? "חפש אדם בכל המאגרים" : "Search Person Across Registries"}
                </Link>
              )}

              {/* Trace from this node */}
              {!tracingMode && (
                <button
                  onClick={() => {
                    setTracingMode(true)
                    setTraceSource(selectedNode)
                    setHighlightedNodeIds(new Set([selectedNode.id]))
                    setTraceInfo(
                      locale === "he"
                        ? `מקור: ${selectedNode.label} — Shift+לחץ על צומת יעד`
                        : `Source: ${selectedNode.label} — Shift+click target`
                    )
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-orange-500/30 bg-orange-500/5 px-3 py-2 text-xs font-medium text-orange-400 hover:bg-orange-500/10 transition-colors"
                >
                  <Route className="h-3.5 w-3.5" />
                  {locale === "he" ? "מעקב נתיב מצומת זה" : "Trace paths from this node"}
                </button>
              )}

              {/* Connected nodes */}
              <div>
                <p className="mb-2 text-sm font-medium">
                  {t.network.relatedEntities} ({connectedNodes.length})
                </p>
                <div className="max-h-[300px] space-y-1 overflow-y-auto">
                  {connectedNodes.slice(0, 20).map((node) => (
                    <button
                      key={node.id}
                      onClick={() => setSelectedNode(node)}
                      className="flex w-full items-center gap-2 rounded-lg p-2 text-start text-sm hover:bg-accent"
                    >
                      {node.type === "donor" ? (
                        <Users className="h-3 w-3 text-primary" />
                      ) : node.type === "person" ? (
                        <UserSearch className="h-3 w-3 text-pink-400" />
                      ) : (
                        <Building2 className="h-3 w-3 text-success" />
                      )}
                      <span className="flex-1 truncate">{node.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center justify-center gap-6 text-sm text-muted-foreground">
        {/* Swatches read from the same source the canvas draws from, so the
            legend can never drift out of sync with the marks. */}
        <div className="flex items-center gap-2">
          <div
            className="h-3 w-3 rounded-full"
            style={{ background: ENTITY_KIND.donor.color }}
          />
          <span>{locale === "he" ? "תורם זר" : "Foreign donor"}</span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className="h-3 w-3 rounded-full"
            style={{ background: ENTITY_KIND.org.color }}
          />
          <span>{locale === "he" ? "עמותה מקבלת" : "Recipient NGO"}</span>
        </div>
        {showPeople && stats.people > 0 && (
          <div className="flex items-center gap-2">
            <div
              className="h-3 w-3 rotate-45"
              style={{ background: ENTITY_KIND.person.color }}
            />
            <span>{locale === "he" ? "מנכ״ל" : "CEO"}</span>
          </div>
        )}
        {tracingMode && (
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full" style={{ background: STATUS.serious }} />
            <span>{locale === "he" ? "נתיב מעקב" : "Traced path"}</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <Info className="h-3 w-3" />
          <span>{t.network.nodeSize}</span>
        </div>
      </div>
    </div>
  )
}



export default function NetworkPage() {
  return (
    <DataProvider>
      <NetworkContent />
    </DataProvider>
  )
}
