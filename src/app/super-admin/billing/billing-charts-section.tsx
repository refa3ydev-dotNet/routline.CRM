"use client"

import * as React from "react"
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import {
  ChartContainer,
  ChartTooltipContent,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { ReportsChartCard } from "@/app/reports/reports-chart-card"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import {
  formatSaCurrency,
  formatSaNumber,
  saPlanLabel,
  superAdminText,
} from "@/lib/super-admin-i18n"
import type {
  CurrencyRevenueTrendSeriesDto,
  PlanDistributionItemDto,
} from "@/services/super-admin/billing"

const PLAN_COLORS: Record<string, string> = {
  starter: "var(--color-chart-2)",
  pro: "var(--color-chart-1)",
  enterprise: "var(--color-chart-3)",
}

interface BillingChartsSectionProps {
  planDistribution: PlanDistributionItemDto[]
  revenueTrendByCurrency: CurrencyRevenueTrendSeriesDto[]
  loading?: boolean
}

export function BillingChartsSection({
  planDistribution,
  revenueTrendByCurrency,
  loading = false,
}: BillingChartsSectionProps) {
  const { language } = useSettingsLanguage()

  const totalTenants = planDistribution.reduce((sum, p) => sum + p.count, 0)
  const donutData = planDistribution.map((p) => ({
    code: p.plan,
    name: saPlanLabel(language, p.plan),
    value: p.count,
  }))

  const egpSeries = revenueTrendByCurrency.find((s) => s.currency === "EGP")
  const usdSeries = revenueTrendByCurrency.find((s) => s.currency === "USD")
  const monthKeys = Array.from(
    new Set([
      ...(usdSeries?.points.map((p) => p.month) ?? []),
      ...(egpSeries?.points.map((p) => p.month) ?? []),
    ])
  ).sort()

  const trendRows = monthKeys.map((month) => ({
    month,
    usd: usdSeries?.points.find((p) => p.month === month)?.mrr ?? 0,
    egp: egpSeries?.points.find((p) => p.month === month)?.mrr ?? 0,
  }))

  const trendConfig: ChartConfig = {
    usd: {
      label: `${superAdminText(language, "billing.mrr")} (USD)`,
      color: "var(--color-chart-1)",
    },
    egp: {
      label: `${superAdminText(language, "billing.mrr")} (EGP)`,
      color: "var(--color-chart-2)",
    },
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-1">
        <ReportsChartCard
          title={superAdminText(language, "billing.planDistribution")}
          loading={loading}
          empty={!loading && totalTenants === 0}
        >
          <div className="h-[300px] flex flex-col items-center justify-center">
            <div className="relative w-full h-[180px]" dir="ltr">
              <ChartContainer config={{}} className="h-full w-full">
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {donutData.map((entry) => (
                      <Cell
                        key={entry.code}
                        fill={PLAN_COLORS[entry.code.toLowerCase()] || "var(--color-chart-4)"}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltipContent />} />
                </PieChart>
              </ChartContainer>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">
                    {superAdminText(language, "billing.totalTenants")}
                  </p>
                  <p className="text-[18px] font-bold text-foreground tabular-nums">
                    {formatSaNumber(language, totalTenants, 0)}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center mt-3">
              {donutData.map((d) => (
                <div key={d.code} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{
                      background: PLAN_COLORS[d.code.toLowerCase()] || "var(--color-chart-4)",
                    }}
                  />
                  <span>
                    {d.name} ({formatSaNumber(language, d.value, 0)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </ReportsChartCard>
      </div>

      <div className="lg:col-span-2">
        <ReportsChartCard
          title={superAdminText(language, "billing.revenueTrend")}
          description={superAdminText(language, "billing.revenueTrendDesc")}
          loading={loading}
          empty={!loading && trendRows.length === 0}
        >
          <div className="h-[300px]" dir="ltr">
            <ChartContainer config={trendConfig} className="h-full w-full">
              <AreaChart data={trendRows} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mrrUsdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="mrrEgpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-chart-2)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--color-chart-2)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }}
                />
                <YAxis
                  yAxisId="usd"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
                  tickFormatter={(v: number) => formatSaCurrency(language, v, "USD")}
                />
                {egpSeries && (
                  <YAxis
                    yAxisId="egp"
                    orientation="right"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
                    tickFormatter={(v: number) => formatSaCurrency(language, v, "EGP")}
                  />
                )}
                <Tooltip content={<ChartTooltipContent />} />
                <Legend content={<ChartLegendContent />} />
                {usdSeries && (
                  <Area
                    yAxisId="usd"
                    type="monotone"
                    dataKey="usd"
                    stroke="var(--color-chart-1)"
                    strokeWidth={2.5}
                    fill="url(#mrrUsdGrad)"
                    dot={{ fill: "var(--color-chart-1)", r: 3 }}
                    name={`${superAdminText(language, "billing.mrr")} (USD)`}
                  />
                )}
                {egpSeries && (
                  <Area
                    yAxisId="egp"
                    type="monotone"
                    dataKey="egp"
                    stroke="var(--color-chart-2)"
                    strokeWidth={2.5}
                    fill="url(#mrrEgpGrad)"
                    dot={{ fill: "var(--color-chart-2)", r: 3 }}
                    name={`${superAdminText(language, "billing.mrr")} (EGP)`}
                  />
                )}
              </AreaChart>
            </ChartContainer>
          </div>
        </ReportsChartCard>
      </div>
    </div>
  )
}
