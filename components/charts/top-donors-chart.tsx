"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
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
  chartColorArray,
} from "@/components/ui/chart"
import { formatCurrency, truncate } from "@/lib/utils"
import { useLocale } from "@/lib/i18n/locale-context"

interface DonorDataPoint {
  name: string
  amount: number
  count: number
}

interface TopDonorsChartProps {
  data: DonorDataPoint[]
  limit?: number
}

export function TopDonorsChart({ data, limit = 10 }: TopDonorsChartProps) {
  const { t, locale, isRTL } = useLocale()

  const chartData = data.slice(0, limit).map((item) => ({
    ...item,
    displayName: truncate(item.name, 25),
  }))

  const chartConfig = {
    amount: {
      label: locale === "he" ? "סכום" : "Amount",
      color: chartColors.primary,
    },
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.dashboard.topDonors}</CardTitle>
        <CardDescription>
          {locale === "he" ? `${limit} התורמים המובילים` : `Top ${limit} donors by amount`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} height={400}>
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#2e2e2e"
                horizontal={true}
                vertical={false}
              />
              <XAxis
                type="number"
                stroke="#a3a3a3"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) =>
                  `${(value / 1000000).toFixed(0)}M`
                }
              />
              <YAxis
                type="category"
                dataKey="displayName"
                stroke="#a3a3a3"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={150}
                orientation={isRTL ? "right" : "left"}
              />
              <Tooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(label) => {
                      const item = chartData.find((d) => d.displayName === label)
                      return item?.name || label
                    }}
                    formatter={(value, name) =>
                      formatCurrency(value, "ILS", locale === "he" ? "he-IL" : "en-US")
                    }
                  />
                }
              />
              <Bar
                dataKey="amount"
                name={chartConfig.amount.label}
                radius={[0, 4, 4, 0]}
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={chartColorArray[index % chartColorArray.length]}
                  />
                ))}
              </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
