"use client"

import * as React from "react"
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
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
  formatSaBytes,
  formatSaNumber,
  saModuleLabel,
  superAdminText,
} from "@/lib/super-admin-i18n"
import type {
  ModuleAdoptionDto,
  TenantUsageSnapshotDto,
  UsageGrowthPointDto,
} from "@/services/super-admin/usage"

const DONUT_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
]

interface UsageChartsSectionProps {
  growth: UsageGrowthPointDto[]
  topTenants: TenantUsageSnapshotDto[]
  moduleAdoption: ModuleAdoptionDto[]
  loading?: boolean
}

export function UsageChartsSection({
  growth,
  topTenants,
  moduleAdoption,
  loading = false,
}: UsageChartsSectionProps) {
  const { language } = useSettingsLanguage()

  const growthConfig: ChartConfig = {
    new_tenants: {
      label: superAdminText(language, "usage.newTenants"),
      color: "var(--color-chart-1)",
    },
    total_active_users: {
      label: superAdminText(language, "usage.activeUsers"),
      color: "var(--color-chart-2)",
    },
  }

  const usageConfig: ChartConfig = {
    record_count: {
      label: superAdminText(language, "usage.recordCount"),
      color: "var(--color-chart-1)",
    },
  }

  const barRows = topTenants.map((t) => ({
    name: t.tenant_name.length > 18 ? `${t.tenant_name.slice(0, 16)}…` : t.tenant_name,
    record_count: t.record_count,
    storage_label: formatSaBytes(language, t.storage_bytes),
  }))

  const adoptionData = moduleAdoption.map((m) => ({
    code: m.module,
    name: saModuleLabel(language, m.module),
    adopted: m.adopted_tenants,
    total: m.total_tenants,
    pct: m.total_tenants > 0 ? Math.round((m.adopted_tenants / m.total_tenants) * 100) : 0,
    records: m.total_records,
  }))

  const totalRecordsAllModules = moduleAdoption.reduce((sum, m) => sum + m.total_records, 0)

  return (
    <>
      <ReportsChartCard
        title={superAdminText(language, "usage.growthOverTime")}
        description={superAdminText(language, "usage.growthOverTimeDesc")}
        loading={loading}
        empty={!loading && growth.length === 0}
      >
        <div className="h-[320px]" dir="ltr">
          <ChartContainer config={growthConfig} className="h-full w-full">
            <AreaChart data={growth} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="saTenantsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="saUsersGrad" x1="0" y1="0" x2="0" y2="1">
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
                yAxisId="tenants"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
              />
              <YAxis
                yAxisId="users"
                orientation="right"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
              />
              <Tooltip content={<ChartTooltipContent />} />
              <Legend content={<ChartLegendContent />} />
              <Area
                yAxisId="tenants"
                type="monotone"
                dataKey="new_tenants"
                stroke="var(--color-chart-1)"
                strokeWidth={2.5}
                fill="url(#saTenantsGrad)"
                dot={{ fill: "var(--color-chart-1)", r: 3 }}
                name={superAdminText(language, "usage.newTenants")}
              />
              <Area
                yAxisId="users"
                type="monotone"
                dataKey="total_active_users"
                stroke="var(--color-chart-2)"
                strokeWidth={2}
                fill="url(#saUsersGrad)"
                dot={{ fill: "var(--color-chart-2)", r: 3 }}
                name={superAdminText(language, "usage.activeUsers")}
              />
            </AreaChart>
          </ChartContainer>
        </div>
      </ReportsChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ReportsChartCard
            title={superAdminText(language, "usage.topTenantsByRecords")}
            loading={loading}
            empty={!loading && barRows.length === 0}
          >
            <div className="h-[340px]" dir="ltr">
              <ChartContainer config={usageConfig} className="h-full w-full">
                <BarChart data={barRows} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }}
                    width={130}
                  />
                  <Tooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="record_count"
                    fill="var(--color-chart-1)"
                    radius={[0, 6, 6, 0]}
                    name={superAdminText(language, "usage.recordCount")}
                  />
                </BarChart>
              </ChartContainer>
            </div>
          </ReportsChartCard>
        </div>

        <div className="lg:col-span-1">
          <ReportsChartCard
            title={superAdminText(language, "usage.featureAdoption")}
            description={superAdminText(language, "usage.featureAdoptionDesc")}
            loading={loading}
            empty={!loading && adoptionData.length === 0}
          >
            <div className="h-[340px] flex flex-col items-center justify-center">
              <div className="relative w-full h-[170px]" dir="ltr">
                <ChartContainer config={{}} className="h-full w-full">
                  <PieChart>
                    <Pie
                      data={adoptionData}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="pct"
                    >
                      {adoptionData.map((entry, idx) => (
                        <Cell key={entry.code} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltipContent />} />
                  </PieChart>
                </ChartContainer>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-center">
                    <p className="text-[11px] text-muted-foreground">
                      {superAdminText(language, "usage.recordCount")}
                    </p>
                    <p className="text-base font-bold text-foreground tabular-nums">
                      {formatSaNumber(language, totalRecordsAllModules, 0)}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 justify-center mt-3">
                {adoptionData.map((item, idx) => (
                  <div key={item.code} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ background: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    />
                    <span>
                      {item.name} ({formatSaNumber(language, item.pct, 0)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </ReportsChartCard>
        </div>
      </div>
    </>
  )
}
