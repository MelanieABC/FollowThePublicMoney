"use client"

import { useRef, useCallback, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { useLocale } from "@/lib/i18n/locale-context"
import { formatCurrency } from "@/lib/utils"
import type { NetworkData, NetworkNode, NetworkLink } from "@/lib/data/types"
import { ENTITY_KIND, NEUTRAL, STATUS, SEQUENTIAL } from "@/lib/viz/palette"

// Dynamically import ForceGraph2D to avoid SSR issues (uses window)
const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="text-sm text-neutral-400">Loading network graph...</div>
    </div>
  ),
})

// Type for the ForceGraph ref methods (avoid importing from the module to prevent SSR issues)
type ForceGraphRef = {
  zoomToFit: (duration?: number, padding?: number) => void
}

interface NetworkGraphProps {
  data: NetworkData
  width: number
  height: number
  onNodeClick?: (node: NetworkNode) => void
  highlightedNodeIds?: Set<string>
  highlightedLinkIds?: Set<string>
  tracePath?: string[]  // Ordered list of node IDs forming a path
  tracingMode?: boolean
  onNodeShiftClick?: (node: NetworkNode) => void
}

export function NetworkGraph({
  data,
  width,
  height,
  onNodeClick,
  highlightedNodeIds,
  highlightedLinkIds,
  tracePath,
  tracingMode,
  onNodeShiftClick,
}: NetworkGraphProps) {
  const { locale } = useLocale()
   
  const graphRef = useRef<any>(undefined)
  const [hoveredNode, setHoveredNode] = useState<NetworkNode | null>(null)
  const [hoveredConnections, setHoveredConnections] = useState<Set<string>>(new Set())

  // Colors for node types
  const nodeColors = useMemo<Record<string, string>>(
    () => ({
      donor: ENTITY_KIND.donor.color,
      organization: ENTITY_KIND.org.color,
      person: ENTITY_KIND.person.color,
    }),
    []
  )

  // Build Sets of trace-path link keys and node IDs for fast lookup
  const { tracePathLinks, tracePathNodes } = useMemo(() => {
    const links = new Set<string>()
    const nodes = new Set<string>()
    if (tracePath && tracePath.length > 1) {
      for (const nodeId of tracePath) {
        nodes.add(nodeId)
      }
      for (let i = 0; i < tracePath.length - 1; i++) {
        links.add(`${tracePath[i]}→${tracePath[i + 1]}`)
        links.add(`${tracePath[i + 1]}→${tracePath[i]}`)
      }
    }
    return { tracePathLinks: links, tracePathNodes: nodes }
  }, [tracePath])

  const hasHighlighting = (highlightedNodeIds && highlightedNodeIds.size > 0) ||
    tracePathNodes.size > 0

  // On hover, compute connected node IDs
  const handleNodeHover = useCallback(
     
    (node: any) => {
      setHoveredNode(node as NetworkNode | null)
      if (!node) {
        setHoveredConnections(new Set())
        return
      }
      const connected = new Set<string>()
      connected.add(node.id)
      for (const link of data.links) {
        const src = typeof link.source === "string" ? link.source : (link.source as unknown as { id: string }).id
        const tgt = typeof link.target === "string" ? link.target : (link.target as unknown as { id: string }).id
        if (src === node.id) connected.add(tgt)
        if (tgt === node.id) connected.add(src)
      }
      setHoveredConnections(connected)
    },
    [data.links]
  )

  // Scale node size based on value
  const getNodeSize = useCallback((node: NetworkNode) => {
    const maxVal = Math.max(...data.nodes.map((n) => n.value))
    const minSize = 4
    const maxSize = 20
    const scale = (node.value / maxVal) * (maxSize - minSize) + minSize
    return Math.min(scale, maxSize)
  }, [data.nodes])

  // Get link width based on value
   
  const getLinkWidth = useCallback((link: any) => {
    const maxVal = Math.max(...data.links.map((l) => l.value))
    const minWidth = 0.5
    const maxWidth = 4
    const src = typeof link.source === "string" ? link.source : link.source?.id
    const tgt = typeof link.target === "string" ? link.target : link.target?.id
    const linkKey1 = `${src}→${tgt}`
    const linkKey2 = `${tgt}→${src}`

    // Trace path links are thicker
    if (tracePathLinks.has(linkKey1) || tracePathLinks.has(linkKey2)) {
      return maxWidth + 2
    }

    // Highlighted links
    const hlKey = `${src}→${tgt}`
    if (highlightedLinkIds?.has(hlKey) || highlightedLinkIds?.has(`${tgt}→${src}`)) {
      return maxWidth + 1
    }

    return ((link.value ?? 0) / maxVal) * (maxWidth - minWidth) + minWidth
  }, [data.links, tracePathLinks, highlightedLinkIds])

  // Link color with highlighting support
   
  const getLinkColor = useCallback((link: any) => {
    const src = typeof link.source === "string" ? link.source : link.source?.id
    const tgt = typeof link.target === "string" ? link.target : link.target?.id
    const linkKey1 = `${src}→${tgt}`
    const linkKey2 = `${tgt}→${src}`

    // Trace path: bright orange
    if (tracePathLinks.has(linkKey1) || tracePathLinks.has(linkKey2)) {
      return "rgba(249, 115, 22, 0.9)"
    }

    // Highlighted links
    if (highlightedLinkIds?.has(linkKey1) || highlightedLinkIds?.has(linkKey2)) {
      return "rgba(234, 179, 8, 0.7)"
    }

    // Hovered node connections
    if (hoveredNode && hoveredConnections.has(src) && hoveredConnections.has(tgt)) {
      return "rgba(147, 197, 253, 0.7)"
    }

    // Dim if something is highlighted but this link isn't part of it
    if (hasHighlighting || hoveredNode) {
      return "rgba(100, 100, 120, 0.08)"
    }

    // Default: intensity based on amount
    const maxVal = Math.max(...data.links.map((l) => l.value))
    const intensity = Math.max(0.1, Math.min(0.5, (link.value ?? 0) / maxVal))
    return `rgba(100, 140, 200, ${intensity})`
  }, [data.links, tracePathLinks, highlightedLinkIds, hoveredNode, hoveredConnections, hasHighlighting])

  // Draw node with label and highlighting
  const drawNode = useCallback(
     
    (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const size = getNodeSize(node as NetworkNode)
      const baseColor = nodeColors[node.type] || NEUTRAL.mark
      const x = node.x ?? 0
      const y = node.y ?? 0

      const isInTracePath = tracePathNodes.has(node.id)
      const isHighlighted = highlightedNodeIds?.has(node.id)
      const isHoveredOrConnected = hoveredConnections.has(node.id)

      // Determine opacity
      let alpha = 1
      if (hasHighlighting && !isHighlighted && !isInTracePath) {
        alpha = hoveredNode ? (isHoveredOrConnected ? 1 : 0.08) : 0.12
      } else if (hoveredNode && !isHoveredOrConnected) {
        alpha = 0.08
      }

      // Draw glow for trace path nodes
      if (isInTracePath) {
        ctx.beginPath()
        ctx.arc(x, y, size + 6, 0, 2 * Math.PI)
        ctx.fillStyle = "rgba(249, 115, 22, 0.3)"
        ctx.fill()
      }

      // Draw glow for highlighted nodes
      if (isHighlighted && !isInTracePath) {
        ctx.beginPath()
        ctx.arc(x, y, size + 5, 0, 2 * Math.PI)
        ctx.fillStyle = "rgba(234, 179, 8, 0.3)"
        ctx.fill()
      }

      // Draw node shape: diamond for person, circle for others
      ctx.beginPath()
      if (node.type === "person") {
        // Diamond shape
        const d = size * 1.3
        ctx.moveTo(x, y - d)
        ctx.lineTo(x + d, y)
        ctx.lineTo(x, y + d)
        ctx.lineTo(x - d, y)
        ctx.closePath()
      } else {
        ctx.arc(x, y, size, 0, 2 * Math.PI)
      }
      ctx.globalAlpha = alpha
      ctx.fillStyle = baseColor
      ctx.fill()
      ctx.globalAlpha = 1

      // Draw border for hovered node or tracing mode source/target
      if (hoveredNode?.id === node.id || isInTracePath) {
        ctx.strokeStyle = isInTracePath ? STATUS.serious : NEUTRAL.textPrimary
        ctx.lineWidth = isInTracePath ? 3 : 2
        ctx.stroke()
      }

      // Labels are SELECTIVE, never one per node. With 1,333 nodes the old rule
      // (globalScale > 1 || size > 8) painted hundreds of overlapping strings
      // into an unreadable smear. Three cases earn a label:
      //   - the node the reader is pointing at, or its direct neighbours
      //   - a node on the traced path, or an explicitly highlighted one
      //   - a genuinely large node, and only once zoomed in far enough to fit
      const isFocused = hoveredNode?.id === node.id || isInTracePath || isHighlighted
      const isNeighbour = Boolean(hoveredNode) && isHoveredOrConnected
      const isBigAndZoomed = globalScale > 2.5 && size > 10
      if ((isFocused || isNeighbour || isBigAndZoomed) && alpha > 0.3) {
        const label = node.label.length > 24 ? node.label.slice(0, 24) + "…" : node.label
        // Constant on-screen size: dividing by globalScale keeps the text the
        // same physical size at any zoom instead of shrinking to a smudge.
        const fontSize = 12 / globalScale
        ctx.font = `${fontSize}px sans-serif`
        ctx.textAlign = "center"
        ctx.textBaseline = "top"
        const ty = y + size + 3 / globalScale

        // Plate behind the text — on a dense graph the edges cross underneath
        // and make an unbacked label unreadable.
        const w = ctx.measureText(label).width
        const padX = 4 / globalScale
        const padY = 2 / globalScale
        ctx.globalAlpha = alpha * 0.85
        ctx.fillStyle = NEUTRAL.surface
        ctx.fillRect(x - w / 2 - padX, ty - padY, w + padX * 2, fontSize + padY * 2)

        ctx.globalAlpha = alpha
        ctx.fillStyle = NEUTRAL.textPrimary
        ctx.fillText(label, x, ty)
        ctx.globalAlpha = 1
      }
    },
    [getNodeSize, hoveredNode, hoveredConnections, nodeColors, highlightedNodeIds, tracePathNodes, hasHighlighting]
  )

  // Handle click with shift detection for path tracing
   
  const handleNodeClick = useCallback((node: any, event: MouseEvent) => {
    if (tracingMode && event.shiftKey && onNodeShiftClick) {
      onNodeShiftClick(node as NetworkNode)
    } else {
      onNodeClick?.(node as NetworkNode)
    }
  }, [tracingMode, onNodeClick, onNodeShiftClick])

  // Zoom to fit on load
  useEffect(() => {
    if (graphRef.current) {
      setTimeout(() => {
        graphRef.current?.zoomToFit(400, 50)
      }, 500)
    }
  }, [data])

  return (
    <div className="relative">
      <ForceGraph2D
        ref={graphRef}
        graphData={data}
        width={width}
        height={height}
        nodeId="id"
        nodeLabel={(node:   any) =>
          `${node.label}\n${locale === "he" ? "סכום:" : "Amount:"} ${formatCurrency(
            node.value,
            "ILS",
            locale === "he" ? "he-IL" : "en-US"
          )}\n${locale === "he" ? "תרומות:" : "Donations:"} ${node.count}`
        }
        nodeCanvasObject={drawNode}
        nodeCanvasObjectMode={() => "replace"}
        linkColor={getLinkColor}
        linkWidth={getLinkWidth}
        linkDirectionalParticles={(link:   any) => {
          const src = typeof link.source === "string" ? link.source : link.source?.id
          const tgt = typeof link.target === "string" ? link.target : link.target?.id
          const key1 = `${src}→${tgt}`
          const key2 = `${tgt}→${src}`
          if (tracePathLinks.has(key1) || tracePathLinks.has(key2)) return 6
          return 2
        }}
        linkDirectionalParticleWidth={(link:   any) => {
          const src = typeof link.source === "string" ? link.source : link.source?.id
          const tgt = typeof link.target === "string" ? link.target : link.target?.id
          const key1 = `${src}→${tgt}`
          const key2 = `${tgt}→${src}`
          if (tracePathLinks.has(key1) || tracePathLinks.has(key2)) return 4
          return 2
        }}
        linkDirectionalParticleColor={(link:   any) => {
          const src = typeof link.source === "string" ? link.source : link.source?.id
          const tgt = typeof link.target === "string" ? link.target : link.target?.id
          const key1 = `${src}→${tgt}`
          const key2 = `${tgt}→${src}`
          if (tracePathLinks.has(key1) || tracePathLinks.has(key2)) return STATUS.serious
          return SEQUENTIAL[1]
        }}
        linkDirectionalParticleSpeed={0.005}
        onNodeHover={handleNodeHover}
        onNodeClick={handleNodeClick}
        backgroundColor="transparent"
        cooldownTicks={100}
        d3AlphaDecay={0.02}
        d3VelocityDecay={0.3}
      />

      {/* Tracing mode indicator */}
      {tracingMode && (
        <div className="absolute top-3 left-3 rounded-lg border border-orange-500/30 bg-orange-950/80 px-3 py-2 text-xs text-orange-300">
          {locale === "he" ? "מצב מעקב נתיבים פעיל — Shift+לחץ על צומת יעד" : "Path tracing active — Shift+click target node"}
        </div>
      )}

      {/* Tooltip for hovered node */}
      {hoveredNode && (
        <div
          className="pointer-events-none absolute rounded-lg border border-neutral-700 bg-neutral-900 p-3 shadow-lg"
          style={{
            left: "50%",
            top: 20,
            transform: "translateX(-50%)",
          }}
        >
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-neutral-100">{hoveredNode.label}</p>
            <p className="text-neutral-400">
              {hoveredNode.type === "donor"
                ? locale === "he" ? "תורם" : "Donor"
                : hoveredNode.type === "person"
                  ? locale === "he" ? "מנכ״ל" : "CEO"
                  : locale === "he" ? "ארגון" : "Organization"}
            </p>
            <p className="text-neutral-200">
              {hoveredNode.type === "person"
                ? (locale === "he" ? "מחזור/כסף זר:" : "Turnover/Foreign:")
                : (locale === "he" ? "סכום:" : "Amount:")}{" "}
              {formatCurrency(hoveredNode.value, "ILS", locale === "he" ? "he-IL" : "en-US")}
            </p>
            <p className="text-neutral-200">
              {hoveredNode.type === "person"
                ? (locale === "he" ? "עמותות:" : "Organizations:")
                : (locale === "he" ? "מספר תרומות:" : "Donations:")}{" "}
              {hoveredNode.count}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
