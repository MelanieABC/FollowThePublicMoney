"use client"

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltipContent,
  chartColors,
} from "@/components/ui/chart"
import { formatCurrency } from "@/lib/utils"
import { useLocale } from "@/lib/i18n/locale-context"

interface TrendDataPoint {
  year: number
  amount: number
  count: number
}

interface DonationTrendsProps {
  data: TrendDataPoint[]
}

export function DonationTrends({ data }: DonationTrendsProps) {
  const { t, locale, isRTL } = useLocale()

  const chartConfig = {
    amount: {
      label: locale === "he" ? "סכום" : "Amount",
      color: chartColors.primary,
    },
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.dashboard.donationTrends}</CardTitle>
        <CardDescription>{t.dashboard.yearOverYear}</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} height={300}>
          <AreaChart
            data={data}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
              <defs>
                <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={chartColors.primary}
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="95%"
                    stopColor={chartColors.primary}
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#2e2e2e"
                vertical={false}
              />
              <XAxis
                dataKey="year"
                stroke="#a3a3a3"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                reversed={isRTL}
              />
              <YAxis
                stroke="#a3a3a3"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => {
                  if (value === 0) return "₪0"
                  const abs = Math.abs(value)
                  if (abs >= 1_000_000_000) return `₪${(value / 1_000_000_000).toFixed(1)}B`
                  if (abs >= 1_000_000) {
                    const m = value / 1_000_000
                    return `₪${m >= 10 ? m.toFixed(0) : m.toFixed(1)}M`
                  }
                  if (abs >= 1_000) return `₪${Math.round(value / 1_000)}K`
                  return `₪${Math.round(value)}`
                }}
                orientation={isRTL ? "right" : "left"}
              />
              <Tooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name) =>
                      formatCurrency(value, "ILS", locale === "he" ? "he-IL" : "en-US")
                    }
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="amount"
                name={chartConfig.amount.label}
                stroke={chartColors.primary}
                strokeWidth={2}
                fill="url(#colorAmount)"
              />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
