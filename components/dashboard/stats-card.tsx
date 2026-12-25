"use client"

import { cn, formatNumber, formatCurrency } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { MotionCardWrapper } from "@/components/ui/motion-primitives"
import type { LucideIcon } from "lucide-react"

interface StatsCardProps {
  title: string
  value: number
  icon: LucideIcon
  type?: "number" | "currency"
  locale?: string
  index?: number
  trend?: {
    value: number
    isPositive: boolean
  }
  className?: string
}

export function StatsCard({
  title,
  value,
  icon: Icon,
  type = "number",
  locale = "he-IL",
  index = 0,
  trend,
  className,
}: StatsCardProps) {
  const formattedValue =
    type === "currency"
      ? formatCurrency(value, "ILS", locale)
      : formatNumber(value, locale)

  return (
    <MotionCardWrapper index={index} liftPx={3}>
      <Card
        elevate={false}
        className={cn(
          "group h-full overflow-hidden transition-[border-color,box-shadow,background-color] duration-200 hover:border-[rgb(59,130,246)]/50 hover:bg-[rgb(23,23,23)] hover:shadow-xl hover:shadow-black/50",
          className
        )}
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <p className="text-sm font-medium text-[rgb(163,163,163)]">{title}</p>
              <p className="text-2xl font-bold tracking-tight text-white tabular-nums">
                {formattedValue}
              </p>
              {trend && (
                <div
                  className={cn(
                    "flex items-center gap-1 text-xs font-medium tabular-nums",
                    trend.isPositive ? "text-[rgb(34,197,94)]" : "text-[rgb(239,68,68)]"
                  )}
                >
                  <span>{trend.isPositive ? "+" : ""}{trend.value}%</span>
                  <span className="text-[rgb(115,115,115)]">vs last year</span>
                </div>
              )}
            </div>
            <div className="rounded-xl bg-[rgb(59,130,246)]/10 p-3 transition-colors duration-200 group-hover:bg-[rgb(59,130,246)]/20">
              <Icon className="h-5 w-5 text-[rgb(59,130,246)] transition-transform duration-200 group-hover:scale-105" />
            </div>
          </div>
        </CardContent>
      </Card>
    </MotionCardWrapper>
  )
}
