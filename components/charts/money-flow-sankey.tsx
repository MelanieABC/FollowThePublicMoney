"use client"

import { useMemo, useState } from "react"
import { useLocale } from "@/lib/i18n/locale-context"
import { formatCurrency } from "@/lib/utils"
import type { FlowData, FlowNode, FlowLink } from "@/lib/data/types"

interface MoneyFlowSankeyProps {
  data: FlowData
  width: number
  height: number
}

// Simple Sankey layout engine with full RTL direction support
function computeSankeyLayout(
  data: FlowData,
  width: number,
  height: number,
  isRTL: boolean,
  padding: number = 40
) {
  const layers: FlowNode[][] = [[], [], []]
  for (const node of data.nodes) {
    if (node.layer >= 0 && node.layer < 3) {
      layers[node.layer].push(node)
    }
  }

  for (const layer of layers) {
    layer.sort((a, b) => b.value - a.value)
  }

  const layerCount = layers.length
  const layerWidth = (width - padding * 2) / (layerCount - 1)
  const nodeWidth = 16
  const verticalPadding = 60
  const nodeGap = 4

  const nodePositions = new Map<string, { x: number; y: number; h: number }>()

  for (let li = 0; li < layerCount; li++) {
    const layer = layers[li]
    // In RTL, flow runs right-to-left: layer 0 (Country) on right, layer 2 (NGO) on left
    const visualIndex = isRTL ? layerCount - 1 - li : li
    const x =
      padding +
      visualIndex * layerWidth -
      (visualIndex === layerCount - 1 ? nodeWidth : 0)
    const totalValue = layer.reduce((s, n) => s + n.value, 0) || 1
    const availableHeight = Math.max(
      100,
      height - verticalPadding * 2 - Math.max(0, layer.length - 1) * nodeGap
    )

    let y = verticalPadding
    for (const node of layer) {
      const h = Math.max(3, (node.value / totalValue) * availableHeight)
      nodePositions.set(node.id, { x, y, h })
      y += h + nodeGap
    }
  }

  const linkPaths: {
    link: FlowLink
    sourceNode: FlowNode
    targetNode: FlowNode
    path: string
    sourceY: number
    targetY: number
    thickness: number
    sourceColor: string
  }[] = []

  const nodeSourceOffset = new Map<string, number>()
  const nodeTargetOffset = new Map<string, number>()

  const sortedLinks = [...data.links].sort((a, b) => {
    const aNode = data.nodes.find((n) => n.id === a.source)
    const bNode = data.nodes.find((n) => n.id === b.source)
    return (bNode?.value ?? 0) - (aNode?.value ?? 0)
  })

  for (const link of sortedLinks) {
    const sp = nodePositions.get(link.source)
    const tp = nodePositions.get(link.target)
    if (!sp || !tp) continue

    const sourceNode = data.nodes.find((n) => n.id === link.source)!
    const targetNode = data.nodes.find((n) => n.id === link.target)!

    const sourceTotal =
      data.links
        .filter((l) => l.source === link.source)
        .reduce((s, l) => s + l.value, 0) || 1
    const targetTotal =
      data.links
        .filter((l) => l.target === link.target)
        .reduce((s, l) => s + l.value, 0) || 1

    const thickness = Math.max(1, (link.value / sourceTotal) * sp.h)

    const sOff = nodeSourceOffset.get(link.source) ?? 0
    const tOff = nodeTargetOffset.get(link.target) ?? 0

    const sy = sp.y + sOff + thickness / 2
    const ty = tp.y + tOff + thickness / 2

    nodeSourceOffset.set(link.source, sOff + thickness)
    nodeTargetOffset.set(link.target, tOff + Math.max(1, (link.value / targetTotal) * tp.h))

    // Connect from the facing edges of source and target bars
    const sx = isRTL ? sp.x : sp.x + nodeWidth
    const tx = isRTL ? tp.x + nodeWidth : tp.x

    const cx1 = sx + (tx - sx) * 0.4
    const cx2 = sx + (tx - sx) * 0.6
    const path = `M ${sx} ${sy} C ${cx1} ${sy}, ${cx2} ${ty}, ${tx} ${ty}`

    linkPaths.push({
      link,
      sourceNode,
      targetNode,
      path,
      sourceY: sy,
      targetY: ty,
      thickness,
      sourceColor: sourceNode.color ?? "#6b7280",
    })
  }

  return { nodePositions, linkPaths, layers, nodeWidth }
}

// Country label translations
const COUNTRY_LABELS: Record<string, Record<string, string>> = {
  usa: { en: "USA", he: "ארה״ב" },
  germany: { en: "Germany", he: "גרמניה" },
  uk: { en: "UK", he: "בריטניה" },
  norway: { en: "Norway", he: "נורווגיה" },
  eu: { en: "EU", he: "האיחוד האירופי" },
  un: { en: "UN", he: "או״ם" },
  switzerland: { en: "Switzerland", he: "שווייץ" },
  netherlands: { en: "Netherlands", he: "הולנד" },
  sweden: { en: "Sweden", he: "שוודיה" },
  france: { en: "France", he: "צרפת" },
  canada: { en: "Canada", he: "קנדה" },
  denmark: { en: "Denmark", he: "דנמרק" },
  belgium: { en: "Belgium", he: "בלגיה" },
  other: { en: "Other", he: "אחר" },
}

const TYPE_LABELS: Record<string, Record<string, string>> = {
  government: { en: "Government", he: "ממשלתי" },
  ngo: { en: "NGO", he: "עמותה" },
  foundation: { en: "Foundation", he: "קרן" },
  un_agency: { en: "UN Agency", he: "סוכנות או״ם" },
  embassy: { en: "Embassy", he: "שגרירות" },
  religious: { en: "Religious", he: "ארגון כנסייתי" },
  country: { en: "Country", he: "מדינה" },
  other: { en: "Other", he: "אחר" },
}

export function MoneyFlowSankey({ data, width, height }: MoneyFlowSankeyProps) {
  const { locale, isRTL } = useLocale()
  const [hoveredLink, setHoveredLink] = useState<FlowLink | null>(null)
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)
  const [pinnedLink, setPinnedLink] = useState<FlowLink | null>(null)
  const [pinnedNode, setPinnedNode] = useState<string | null>(null)

  const activeLink = hoveredLink ?? pinnedLink
  const activeNode = hoveredNode ?? pinnedNode

  const layout = useMemo(
    () => computeSankeyLayout(data, width, height, isRTL),
    [data, width, height, isRTL]
  )

  if (data.nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        {locale === "he" ? "אין נתונים להצגה" : "No data to display"}
      </div>
    )
  }

  const getNodeLabel = (node: FlowNode): string => {
    if (node.layer === 0) {
      const key = node.label.replace("country-", "")
      return COUNTRY_LABELS[key]?.[locale] ?? node.label
    }
    if (node.layer === 1) {
      const key = node.label.replace("type-", "")
      return TYPE_LABELS[key]?.[locale] ?? node.label
    }
    return node.label.length > 25 ? node.label.slice(0, 25) + "..." : node.label
  }

  return (
    <div className="relative" style={{ width, height }} dir={isRTL ? "rtl" : "ltr"}>
      {/* Layer labels aligned with visual direction */}
      <div className="absolute top-2 left-0 right-0 flex justify-between px-10 text-[11px] font-medium text-muted-foreground">
        <span>{locale === "he" ? "מדינה" : "Country"}</span>
        <span>{locale === "he" ? "סוג תורם" : "Donor Type"}</span>
        <span>{locale === "he" ? "ארגון מקבל" : "Recipient Org"}</span>
      </div>

      <svg
        width={width}
        height={height}
        className="overflow-visible"
        onClick={() => {
          setPinnedLink(null)
          setPinnedNode(null)
        }}
      >
        {/* Links */}
        {layout.linkPaths.map((lp, i) => {
          const isHighlighted =
            activeLink === lp.link ||
            activeNode === lp.link.source ||
            activeNode === lp.link.target
          const isOtherActive = Boolean(activeLink || activeNode) && !isHighlighted

          return (
            <g key={i}>
              <path
                d={lp.path}
                fill="none"
                stroke={lp.sourceColor}
                strokeWidth={Math.max(1.5, lp.thickness)}
                strokeOpacity={isOtherActive ? 0.06 : isHighlighted ? 0.65 : 0.22}
                onMouseEnter={() => setHoveredLink(lp.link)}
                onMouseLeave={() => setHoveredLink(null)}
                onClick={(e) => {
                  e.stopPropagation()
                  setPinnedNode(null)
                  setPinnedLink((prev) => (prev === lp.link ? null : lp.link))
                }}
                style={{ cursor: "pointer", transition: "stroke-opacity 0.2s" }}
              />
            </g>
          )
        })}

        {/* Nodes */}
        {data.nodes.map((node) => {
          const pos = layout.nodePositions.get(node.id)
          if (!pos) return null

          const isHighlighted = activeNode === node.id
          const isLinkedToActive =
            Boolean(activeNode) &&
            data.links.some(
              (l) =>
                (l.source === activeNode && l.target === node.id) ||
                (l.target === activeNode && l.source === node.id)
            )
          const isOtherActive = Boolean(activeNode) && !isHighlighted && !isLinkedToActive

          // Place labels inward so they never clip outside the SVG viewport
          const labelOnRight = isRTL ? node.layer === 2 : node.layer < 2
          const textX = labelOnRight ? pos.x + layout.nodeWidth + 6 : pos.x - 6
          const textAnchor = labelOnRight ? "start" : "end"

          return (
            <g
              key={node.id}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
              onClick={(e) => {
                e.stopPropagation()
                setPinnedLink(null)
                setPinnedNode((prev) => (prev === node.id ? null : node.id))
              }}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={pos.x}
                y={pos.y}
                width={layout.nodeWidth}
                height={pos.h}
                rx={3}
                fill={node.color ?? "#6b7280"}
                opacity={isOtherActive ? 0.15 : 1}
                style={{ transition: "opacity 0.2s" }}
              />
              {pos.h > 10 && (
                <text
                  x={textX}
                  y={pos.y + pos.h / 2}
                  textAnchor={textAnchor}
                  dominantBaseline="middle"
                  fill={isOtherActive ? "rgba(200,200,200,0.2)" : "rgba(220,220,220,0.92)"}
                  fontSize={11}
                  fontFamily="inherit"
                  style={{ transition: "fill 0.2s" }}
                >
                  {getNodeLabel(node)}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {/* Hover / touch-pinned tooltip */}
      {activeLink && (
        <div
          className="pointer-events-none absolute rounded-lg border border-neutral-700 bg-neutral-900/95 p-2.5 shadow-lg text-xs"
          style={{ left: Math.max(16, width / 2 - 110), top: height - 64 }}
        >
          <p className="font-medium text-neutral-100">
            {(() => {
              const src = data.nodes.find((n) => n.id === activeLink.source)
              const tgt = data.nodes.find((n) => n.id === activeLink.target)
              const arrow = isRTL ? "←" : "→"
              return `${src ? getNodeLabel(src) : ""} ${arrow} ${tgt ? getNodeLabel(tgt) : ""}`
            })()}
          </p>
          <p className="text-neutral-300 mt-0.5 tabular-nums">
            {formatCurrency(activeLink.value, "ILS", locale === "he" ? "he-IL" : "en-US")}
          </p>
        </div>
      )}
    </div>
  )
}
