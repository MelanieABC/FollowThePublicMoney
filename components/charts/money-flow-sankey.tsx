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

// Simple Sankey layout engine
function computeSankeyLayout(
  data: FlowData,
  width: number,
  height: number,
  padding: number = 40
) {
  const layers: FlowNode[][] = [[], [], []]
  for (const node of data.nodes) {
    if (node.layer >= 0 && node.layer < 3) {
      layers[node.layer].push(node)
    }
  }

  // Sort nodes within each layer by value (descending)
  for (const layer of layers) {
    layer.sort((a, b) => b.value - a.value)
  }

  const layerCount = layers.length
  const layerWidth = (width - padding * 2) / (layerCount - 1)
  const nodeWidth = 16
  const verticalPadding = 60
  const nodeGap = 4

  // Position nodes
  const nodePositions = new Map<string, { x: number; y: number; h: number }>()

  for (let li = 0; li < layerCount; li++) {
    const layer = layers[li]
    const x = padding + li * layerWidth - (li === layerCount - 1 ? nodeWidth : 0)
    const totalValue = layer.reduce((s, n) => s + n.value, 0)
    const availableHeight = height - verticalPadding * 2 - (layer.length - 1) * nodeGap

    let y = verticalPadding
    for (const node of layer) {
      const h = Math.max(3, (node.value / totalValue) * availableHeight)
      nodePositions.set(node.id, { x, y, h })
      y += h + nodeGap
    }
  }

  // Compute link paths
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

  // Track used vertical space on each side of each node
  const nodeSourceOffset = new Map<string, number>()
  const nodeTargetOffset = new Map<string, number>()

  // Process links by source layer order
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

    // Calculate thickness proportional to value relative to source
    const sourceTotal = data.links
      .filter((l) => l.source === link.source)
      .reduce((s, l) => s + l.value, 0)
    const targetTotal = data.links
      .filter((l) => l.target === link.target)
      .reduce((s, l) => s + l.value, 0)

    const thickness = Math.max(1, (link.value / sourceTotal) * sp.h)

    const sOff = nodeSourceOffset.get(link.source) ?? 0
    const tOff = nodeTargetOffset.get(link.target) ?? 0

    const sy = sp.y + sOff + thickness / 2
    const ty = tp.y + tOff + thickness / 2

    nodeSourceOffset.set(link.source, sOff + thickness)
    nodeTargetOffset.set(link.target, tOff + Math.max(1, (link.value / targetTotal) * tp.h))

    const sx = sp.x + nodeWidth
    const tx = tp.x

    // Cubic bezier for smooth S-curve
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
  eu: { en: "EU", he: "אה״א" },
  un: { en: "UN", he: 'או"ם' },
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
  un_agency: { en: "UN Agency", he: 'סוכנות או"ם' },
  embassy: { en: "Embassy", he: "שגרירות" },
  religious: { en: "Religious", he: "דתי" },
  country: { en: "Country", he: "מדינה" },
  other: { en: "Other", he: "אחר" },
}

export function MoneyFlowSankey({ data, width, height }: MoneyFlowSankeyProps) {
  const { locale } = useLocale()
  const [hoveredLink, setHoveredLink] = useState<FlowLink | null>(null)
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)

  const layout = useMemo(
    () => computeSankeyLayout(data, width, height),
    [data, width, height]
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
    // Organizations: truncate long names
    return node.label.length > 25 ? node.label.slice(0, 25) + "..." : node.label
  }

  return (
    <div className="relative" style={{ width, height }}>
      {/* Layer labels */}
      <div className="absolute top-2 left-0 right-0 flex justify-between px-10 text-[11px] font-medium text-muted-foreground">
        <span>{locale === "he" ? "מדינה" : "Country"}</span>
        <span>{locale === "he" ? "סוג תורם" : "Donor Type"}</span>
        <span>{locale === "he" ? "ארגון מקבל" : "Recipient Org"}</span>
      </div>

      <svg width={width} height={height} className="overflow-visible">
        {/* Links */}
        {layout.linkPaths.map((lp, i) => {
          const isHovered =
            hoveredLink === lp.link ||
            hoveredNode === lp.link.source ||
            hoveredNode === lp.link.target
          const isOtherHovered =
            (hoveredLink || hoveredNode) && !isHovered

          return (
            <g key={i}>
              <path
                d={lp.path}
                fill="none"
                stroke={lp.sourceColor}
                strokeWidth={Math.max(1, lp.thickness)}
                strokeOpacity={isOtherHovered ? 0.05 : isHovered ? 0.6 : 0.2}
                onMouseEnter={() => setHoveredLink(lp.link)}
                onMouseLeave={() => setHoveredLink(null)}
                style={{ cursor: "pointer", transition: "stroke-opacity 0.2s" }}
              />
            </g>
          )
        })}

        {/* Nodes */}
        {data.nodes.map((node) => {
          const pos = layout.nodePositions.get(node.id)
          if (!pos) return null

          const isHovered = hoveredNode === node.id
          const isLinkedToHovered =
            hoveredNode &&
            data.links.some(
              (l) =>
                (l.source === hoveredNode && l.target === node.id) ||
                (l.target === hoveredNode && l.source === node.id)
            )
          const isOtherHovered = hoveredNode && !isHovered && !isLinkedToHovered

          return (
            <g
              key={node.id}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={pos.x}
                y={pos.y}
                width={layout.nodeWidth}
                height={pos.h}
                rx={3}
                fill={node.color ?? "#6b7280"}
                opacity={isOtherHovered ? 0.15 : 1}
                style={{ transition: "opacity 0.2s" }}
              />
              {/* Node label */}
              {pos.h > 10 && (
                <text
                  x={node.layer < 2 ? pos.x + layout.nodeWidth + 6 : pos.x - 6}
                  y={pos.y + pos.h / 2}
                  textAnchor={node.layer < 2 ? "start" : "end"}
                  dominantBaseline="middle"
                  fill={isOtherHovered ? "rgba(200,200,200,0.2)" : "rgba(200,200,200,0.9)"}
                  fontSize={11}
                  fontFamily="sans-serif"
                  style={{ transition: "fill 0.2s" }}
                >
                  {getNodeLabel(node)}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {/* Hover tooltip */}
      {hoveredLink && (
        <div
          className="pointer-events-none absolute rounded-lg border border-neutral-700 bg-neutral-900 p-2.5 shadow-lg text-xs"
          style={{ left: width / 2 - 100, top: height - 60 }}
        >
          <p className="font-medium text-neutral-200">
            {(() => {
              const src = data.nodes.find((n) => n.id === hoveredLink.source)
              const tgt = data.nodes.find((n) => n.id === hoveredLink.target)
              return `${src ? getNodeLabel(src) : ""} → ${tgt ? getNodeLabel(tgt) : ""}`
            })()}
          </p>
          <p className="text-neutral-400 mt-0.5">
            {formatCurrency(hoveredLink.value, "ILS", locale === "he" ? "he-IL" : "en-US")}
          </p>
        </div>
      )}
    </div>
  )
}
