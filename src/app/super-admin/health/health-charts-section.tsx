"use client"

import * as React from "react"
import { AlertCircle } from "lucide-react"
import { ReportsChartCard } from "@/app/reports/reports-chart-card"
import { Badge } from "@/components/ui/badge"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { superAdminText } from "@/lib/super-admin-i18n"
import type { UnavailableMetricDto } from "@/services/super-admin/usage"

interface HealthChartsSectionProps {
  uptime30d?: UnavailableMetricDto | null
  responseTime24h?: UnavailableMetricDto | null
  loading?: boolean
}

export function HealthChartsSection({
  uptime30d,
  responseTime24h,
  loading = false,
}: HealthChartsSectionProps) {
  const { language } = useSettingsLanguage()

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ReportsChartCard
        title={superAdminText(language, "health.uptime30d")}
        loading={loading}
      >
        <div
          data-testid="health-uptime-unavailable"
          className="h-[180px] rounded-lg border border-dashed border-border flex flex-col items-center justify-center gap-2 text-center px-4"
        >
          <AlertCircle className="h-5 w-5 text-muted-foreground" />
          <Badge variant="outline" className="text-xs text-muted-foreground">
            {superAdminText(language, "common.unavailable")}
          </Badge>
          <p className="text-xs text-muted-foreground max-w-sm">
            {superAdminText(language, "health.apmUnavailableReason")}
          </p>
          {uptime30d?.reason && (
            <code className="text-[10px] text-muted-foreground/80 font-mono">
              {uptime30d.reason}
            </code>
          )}
        </div>
      </ReportsChartCard>

      <ReportsChartCard
        title={superAdminText(language, "health.responseTime24h")}
        loading={loading}
      >
        <div
          data-testid="health-response-time-unavailable"
          className="h-[180px] rounded-lg border border-dashed border-border flex flex-col items-center justify-center gap-2 text-center px-4"
        >
          <AlertCircle className="h-5 w-5 text-muted-foreground" />
          <Badge variant="outline" className="text-xs text-muted-foreground">
            {superAdminText(language, "common.unavailable")}
          </Badge>
          <p className="text-xs text-muted-foreground max-w-sm">
            {superAdminText(language, "health.apmUnavailableReason")}
          </p>
          {responseTime24h?.reason && (
            <code className="text-[10px] text-muted-foreground/80 font-mono">
              {responseTime24h.reason}
            </code>
          )}
        </div>
      </ReportsChartCard>
    </div>
  )
}
