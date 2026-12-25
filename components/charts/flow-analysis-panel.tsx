"use client"

import { useState } from "react"
import { useLocale } from "@/lib/i18n/locale-context"
import { formatCurrency } from "@/lib/utils"
import { cn } from "@/lib/utils"
import type { HiddenPath, FundingCluster, HubEntity } from "@/lib/data/types"
import {
  AlertTriangle,
  Network,
  Eye,
  ChevronDown,
  ChevronUp,
  Zap,
  Share2,
} from "lucide-react"

interface FlowAnalysisPanelProps {
  hiddenPaths: HiddenPath[]
  clusters: FundingCluster[]
  hubs: HubEntity[]
  onHighlightEntities?: (nodeIds: string[]) => void
  onClearHighlight?: () => void
}

export function FlowAnalysisPanel({
  hiddenPaths,
  clusters,
  hubs,
  onHighlightEntities,
  onClearHighlight,
}: FlowAnalysisPanelProps) {
  const { t, locale } = useLocale()
  const [activeTab, setActiveTab] = useState<"paths" | "clusters" | "hubs">("paths")
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const tabs = [
    { id: "paths" as const, label: t.network.hiddenPaths, icon: AlertTriangle, count: hiddenPaths.length },
    { id: "clusters" as const, label: t.network.sharedFunding, icon: Share2, count: clusters.length },
    { id: "hubs" as const, label: t.network.hubEntities, icon: Zap, count: hubs.length },
  ]

  return (
    <div className="flex h-full flex-col">
      {/* Tabs */}
      <div className="flex border-b border-neutral-800">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium transition-colors",
              activeTab === tab.id
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{tab.label}</span>
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px]">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {activeTab === "paths" && (
          <HiddenPathsList
            paths={hiddenPaths}
            expandedId={expandedId}
            onToggle={setExpandedId}
            onHighlight={onHighlightEntities}
            onClear={onClearHighlight}
            locale={locale}
          />
        )}

        {activeTab === "clusters" && (
          <ClustersList
            clusters={clusters}
            expandedId={expandedId}
            onToggle={setExpandedId}
            onHighlight={onHighlightEntities}
            onClear={onClearHighlight}
            locale={locale}
          />
        )}

        {activeTab === "hubs" && (
          <HubsList
            hubs={hubs}
            onHighlight={onHighlightEntities}
            onClear={onClearHighlight}
            locale={locale}
          />
        )}
      </div>
    </div>
  )
}

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 70
      ? "bg-red-500/20 text-red-400 border-red-500/30"
      : score >= 40
        ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
        : "bg-blue-500/20 text-blue-400 border-blue-500/30"

  return (
    <span className={cn("rounded-md border px-1.5 py-0.5 text-[10px] font-semibold", color)}>
      {score}
    </span>
  )
}

function HiddenPathsList({
  paths,
  expandedId,
  onToggle,
  onHighlight,
  onClear,
  locale,
}: {
  paths: HiddenPath[]
  expandedId: string | null
  onToggle: (id: string | null) => void
  onHighlight?: (ids: string[]) => void
  onClear?: () => void
  locale: string
}) {
  if (paths.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Network className="mb-2 h-8 w-8 opacity-50" />
        <p className="text-xs">{locale === "he" ? "לא נמצאו נתיבים מוסתרים" : "No hidden paths detected"}</p>
      </div>
    )
  }

  return (
    <>
      {paths.map((path) => (
        <div
          key={path.id}
          className="rounded-lg border border-neutral-800 bg-neutral-900/50"
        >
          <button
            onClick={() => onToggle(expandedId === path.id ? null : path.id)}
            className="flex w-full items-center gap-2 p-3 text-start text-xs"
          >
            <div className={cn(
              "rounded p-1",
              path.type === "shared_donors" ? "bg-yellow-500/10" :
              path.type === "hub_entity" ? "bg-red-500/10" : "bg-blue-500/10"
            )}>
              {path.type === "shared_donors" ? (
                <Share2 className="h-3.5 w-3.5 text-yellow-400" />
              ) : path.type === "hub_entity" ? (
                <Zap className="h-3.5 w-3.5 text-red-400" />
              ) : (
                <Network className="h-3.5 w-3.5 text-blue-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="truncate font-medium text-neutral-200">
                {locale === "he" ? path.descriptionHe : path.description}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {formatCurrency(path.totalAmount, "ILS", locale === "he" ? "he-IL" : "en-US")}
              </p>
            </div>
            <ScoreBadge score={path.score} />
            {expandedId === path.id ? (
              <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </button>

          {expandedId === path.id && (
            <div className="border-t border-neutral-800 px-3 pb-3 pt-2">
              <div className="space-y-1.5 mb-2">
                {path.entityLabels.map((label, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[11px]">
                    <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                    <span className="truncate text-neutral-300">{label}</span>
                  </div>
                ))}
              </div>
              <button
                onClick={() => onHighlight?.(path.entities)}
                className="flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary hover:bg-primary/20 transition-colors"
              >
                <Eye className="h-3 w-3" />
                {locale === "he" ? "הצג בגרף" : "Show on graph"}
              </button>
            </div>
          )}
        </div>
      ))}
    </>
  )
}

function ClustersList({
  clusters,
  expandedId,
  onToggle,
  onHighlight,
  onClear,
  locale,
}: {
  clusters: FundingCluster[]
  expandedId: string | null
  onToggle: (id: string | null) => void
  onHighlight?: (ids: string[]) => void
  onClear?: () => void
  locale: string
}) {
  if (clusters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Share2 className="mb-2 h-8 w-8 opacity-50" />
        <p className="text-xs">{locale === "he" ? "לא נמצאו אשכולות מימון" : "No funding clusters found"}</p>
      </div>
    )
  }

  return (
    <>
      {clusters.slice(0, 15).map((cluster) => (
        <div
          key={cluster.id}
          className="rounded-lg border border-neutral-800 bg-neutral-900/50"
        >
          <button
            onClick={() => onToggle(expandedId === cluster.id ? null : cluster.id)}
            className="flex w-full items-center gap-2 p-3 text-start text-xs"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0 text-yellow-400" />
            <div className="flex-1 min-w-0">
              <p className="truncate font-medium text-neutral-200">
                {cluster.organizationLabels.join(locale === "he" ? " ← → " : " ↔ ")}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {cluster.sharedDonorLabels.length} {locale === "he" ? "תורמים משותפים" : "shared donors"}
                {" · "}
                {formatCurrency(cluster.totalSharedAmount, "ILS", locale === "he" ? "he-IL" : "en-US")}
              </p>
            </div>
            <span className="rounded-md bg-yellow-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-yellow-400 border border-yellow-500/30">
              {Math.round(cluster.overlapRatio * 100)}%
            </span>
            {expandedId === cluster.id ? (
              <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </button>

          {expandedId === cluster.id && (
            <div className="border-t border-neutral-800 px-3 pb-3 pt-2">
              <p className="mb-1.5 text-[10px] font-medium text-muted-foreground">
                {locale === "he" ? "תורמים משותפים:" : "Shared donors:"}
              </p>
              <div className="space-y-1 mb-2">
                {cluster.sharedDonorLabels.map((label, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[11px]">
                    <div className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                    <span className="truncate text-neutral-300">{label}</span>
                  </div>
                ))}
              </div>
              <button
                onClick={() => onHighlight?.([...cluster.organizationIds, ...cluster.sharedDonorIds])}
                className="flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary hover:bg-primary/20 transition-colors"
              >
                <Eye className="h-3 w-3" />
                {locale === "he" ? "הצג בגרף" : "Show on graph"}
              </button>
            </div>
          )}
        </div>
      ))}
    </>
  )
}

function HubsList({
  hubs,
  onHighlight,
  onClear,
  locale,
}: {
  hubs: HubEntity[]
  onHighlight?: (ids: string[]) => void
  onClear?: () => void
  locale: string
}) {
  if (hubs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Zap className="mb-2 h-8 w-8 opacity-50" />
        <p className="text-xs">{locale === "he" ? "לא נמצאו ישויות מרכזיות" : "No hub entities found"}</p>
      </div>
    )
  }

  return (
    <>
      {hubs.map((hub) => (
        <div
          key={hub.nodeId}
          className="flex items-center gap-3 rounded-lg border border-neutral-800 bg-neutral-900/50 p-3"
        >
          <div className={cn(
            "rounded-full p-2",
            hub.type === "donor" ? "bg-blue-500/10" : "bg-green-500/10"
          )}>
            <Zap className={cn(
              "h-4 w-4",
              hub.type === "donor" ? "text-blue-400" : "text-green-400"
            )} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate text-xs font-medium text-neutral-200">{hub.label}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[10px] text-muted-foreground">
                {hub.connections} {locale === "he" ? "קשרים" : "connections"}
              </span>
              <span className="text-[10px] text-muted-foreground">·</span>
              <span className="text-[10px] text-muted-foreground">
                {(hub.concentrationRatio * 100).toFixed(1)}% {locale === "he" ? "מכלל הכספים" : "of funds"}
              </span>
            </div>
            <p className="text-[10px] text-neutral-400 mt-0.5">
              {formatCurrency(hub.totalAmount, "ILS", locale === "he" ? "he-IL" : "en-US")}
            </p>
          </div>
          <button
            onClick={() => onHighlight?.([hub.nodeId])}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
            title={locale === "he" ? "הצג בגרף" : "Show on graph"}
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </>
  )
}
