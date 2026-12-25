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
                tickFormatter={(value) =>
                  `${(value / 1000000).toFixed(0)}M`
                }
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
