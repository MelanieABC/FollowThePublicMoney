"use client"

import * as React from "react"
import { ResponsiveContainer } from "recharts"
import { cn } from "@/lib/utils"

// Chart colors computed in JS (CSS variables don't work directly in Recharts)
// Using hex values instead of oklch for Recharts compatibility
export const chartColors = {
  primary: "#3b82f6",
  success: "#22c55e",
  warning: "#f59e0b",
  accent: "#ec4899",
  destructive: "#ef4444",
  muted: "#6b7280",
}

export const chartColorArray = [
  chartColors.primary,
  chartColors.success,
  chartColors.warning,
  chartColors.accent,
  chartColors.destructive,
  chartColors.muted,
]

type ChartConfig = Record<
  string,
  {
    label: string
    color: string
  }
>

interface ChartContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  config: ChartConfig
  height?: number
}

const ChartContainer = React.forwardRef<HTMLDivElement, ChartContainerProps>(
  ({ className, config, children, height = 300, ...props }, ref) => {
    const [mounted, setMounted] = React.useState(false)
    const containerRef = React.useRef<HTMLDivElement>(null)
    
    React.useEffect(() => {
      // Small delay to ensure DOM is ready and has dimensions
      const timer = setTimeout(() => setMounted(true), 50)
      return () => clearTimeout(timer)
    }, [])

    // Create CSS variables for each config color
    const colorStyle = Object.entries(config).reduce(
      (acc, [key, { color }]) => ({
        ...acc,
        [`--color-${key}`]: color,
      }),
      {} as React.CSSProperties
    )

    // Use explicit pixel height - this ensures ResponsiveContainer always has dimensions
    return (
      <div
        ref={(node) => {
          // Handle both refs
          if (typeof ref === "function") ref(node)
          else if (ref) ref.current = node
          containerRef.current = node
        }}
        className={cn("w-full", className)}
        style={{ ...colorStyle, height, minHeight: height, position: "relative" }}
        {...props}
      >
        {mounted ? (
          <ResponsiveContainer width="100%" height={height}>
            {children as React.ReactElement}
          </ResponsiveContainer>
        ) : (
          <div 
            style={{ height, width: "100%" }} 
            className="animate-pulse bg-neutral-800/50 rounded-lg" 
          />
        )}
      </div>
    )
  }
)
ChartContainer.displayName = "ChartContainer"

interface ChartTooltipContentProps {
  active?: boolean
  payload?: Array<{
    name: string
    value: number
    color?: string
    dataKey?: string
  }>
  label?: string
  formatter?: (value: number, name: string) => React.ReactNode
  labelFormatter?: (label: string) => React.ReactNode
  hideLabel?: boolean
}

const ChartTooltipContent = React.forwardRef<
  HTMLDivElement,
  ChartTooltipContentProps
>(
  (
    { active, payload, label, formatter, labelFormatter, hideLabel },
    ref
  ) => {
    if (!active || !payload?.length) return null

    return (
      <div
        ref={ref}
        className="rounded-lg border border-[#2e2e2e] bg-[#141414] px-3 py-2 shadow-lg"
      >
        {!hideLabel && label && (
          <p className="mb-1 text-sm font-medium text-[#fafafa]">
            {labelFormatter ? labelFormatter(label) : label}
          </p>
        )}
        <div className="space-y-1">
          {payload.map((item, index) => (
            <div key={index} className="flex items-center gap-2 text-sm">
              <div
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-[#a3a3a3]">{item.name}:</span>
              <span className="font-medium text-[#fafafa]">
                {formatter ? formatter(item.value, item.name) : item.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }
)
ChartTooltipContent.displayName = "ChartTooltipContent"

interface ChartLegendContentProps {
  payload?: Array<{
    value: string
    color?: string
    dataKey?: string
  }>
}

const ChartLegendContent = React.forwardRef<
  HTMLDivElement,
  ChartLegendContentProps
>(({ payload }, ref) => {
  if (!payload?.length) return null

  return (
    <div ref={ref} className="flex flex-wrap justify-center gap-4 pt-2">
      {payload.map((item, index) => (
        <div key={index} className="flex items-center gap-1.5 text-sm">
          <div
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: item.color }}
          />
          <span className="text-[#a3a3a3]">{item.value}</span>
        </div>
      ))}
    </div>
  )
})
ChartLegendContent.displayName = "ChartLegendContent"

// Re-export Recharts Tooltip for use with custom content
export { Tooltip as ChartTooltip } from "recharts"

export { ChartContainer, ChartTooltipContent, ChartLegendContent }
