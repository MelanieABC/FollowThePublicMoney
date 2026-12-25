"use client"

import { PieChart, Pie, Cell, Tooltip, Legend } from "recharts"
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
  ChartLegendContent,
  chartColorArray,
} from "@/components/ui/chart"
import { formatCurrency, percentage } from "@/lib/utils"
import { getCountryLabel } from "@/lib/data/countries"
import { useLocale } from "@/lib/i18n/locale-context"

interface CountryDataPoint {
  country: string
  amount: number
  count: number
}

interface CountryDistributionProps {
  data: CountryDataPoint[]
  limit?: number
}

export function CountryDistribution({ data, limit = 8 }: CountryDistributionProps) {
  const { t, locale, isRTL } = useLocale()

  const totalAmount = data.reduce((sum, item) => sum + item.amount, 0)

  // Take top N and group rest as "Other"
  const topCountries = data.slice(0, limit - 1)
  const otherCountries = data.slice(limit - 1)
  const otherTotal = otherCountries.reduce((sum, item) => sum + item.amount, 0)
  const otherCount = otherCountries.reduce((sum, item) => sum + item.count, 0)

  const chartData = [
    ...topCountries.map((item) => ({
      name: getCountryLabel(item.country, locale),
      value: item.amount,
      count: item.count,
      percentage: percentage(item.amount, totalAmount),
    })),
    ...(otherTotal > 0
      ? [
          {
            name: locale === "he" ? "אחר" : "Other",
            value: otherTotal,
            count: otherCount,
            percentage: percentage(otherTotal, totalAmount),
          },
        ]
      : []),
  ]

  const chartConfig = chartData.reduce(
    (acc, item, index) => ({
      ...acc,
      [item.name]: {
        label: item.name,
        color: chartColorArray[index % chartColorArray.length],
      },
    }),
    {} as Record<string, { label: string; color: string }>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.dashboard.donationsByCountry}</CardTitle>
        <CardDescription>
          {locale === "he"
            ? "התפלגות תרומות לפי מדינת מקור"
            : "Distribution of donations by source country"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} height={350}>
          <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="45%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                dataKey="value"
                nameKey="name"
                label={({ cx, cy, midAngle, innerRadius, outerRadius, index }: { cx?: number; cy?: number; midAngle?: number; innerRadius: number; outerRadius: number; index: number }) => {
                  const RADIAN = Math.PI / 180
                  const radius = innerRadius + (outerRadius - innerRadius) * 1.35
                  const angle = midAngle ?? 0
                  const x = (cx as number) + radius * Math.cos(-angle * RADIAN)
                  const y = (cy as number) + radius * Math.sin(-angle * RADIAN)
                  const entry = chartData[index]
                  if (!entry || entry.percentage < 3) return null
                  return (
                    <text
                      x={x}
                      y={y}
                      fill="#a3a3a3"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={11}
                    >
                      {entry.percentage}%
                    </text>
                  )
                }}
                labelLine={false}
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={chartColorArray[index % chartColorArray.length]}
                    stroke="#0a0a0a"
                    strokeWidth={2}
                  />
                ))}
              </Pie>
              <Tooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name) =>
                      formatCurrency(value, "ILS", locale === "he" ? "he-IL" : "en-US")
                    }
                  />
                }
              />
              <Legend
                content={<ChartLegendContent />}
                verticalAlign="bottom"
              />
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
