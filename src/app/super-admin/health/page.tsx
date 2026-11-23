"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import {
  Activity,
  Clock,
  Database,
  HardDrive,
  Server,
  RefreshCw,
  AlertCircle,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ReportsChartCard } from "@/app/reports/reports-chart-card"
import { ReportsSectionSkeleton } from "@/components/shared/LoadingSkeleton"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { getSaBadgeClassName } from "@/lib/badge-colors"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaBytes,
  formatSaNumber,
  saHealthStatusLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminHealthService,
  type PlatformHealthSummaryDto,
} from "@/services/super-admin/health"
import type { ServiceError } from "@/lib/types/crm"

const HealthChartsSection = dynamic(
  () => import("./health-charts-section").then((m) => ({ default: m.HealthChartsSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

function formatDurationSeconds(language: string, seconds: number): string {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  if (hrs > 0) return `${formatSaNumber(language, hrs, 0)}h ${formatSaNumber(language, mins, 0)}m`
  if (mins > 0) return `${formatSaNumber(language, mins, 0)}m ${formatSaNumber(language, secs, 0)}s`
  return `${formatSaNumber(language, secs, 0)}s`
}

function queueDisplayName(language: string, name: string): string {
  switch (name) {
    case "change_notifications":
      return superAdminText(language, "health.queueNames.changeNotifications")
    case "document_storage_cleanups":
      return superAdminText(language, "health.queueNames.documentStorageCleanups")
    default:
      return name
  }
}

export default function HealthPage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [summary, setSummary] = React.useState<PlatformHealthSummaryDto | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [reloadTick, setReloadTick] = React.useState(0)

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError(null)

      try {
        const data = await superAdminHealthService.summary(controller.signal)
        if (active) setSummary(data)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadTick, language])

  const unhealthyQueueCount =
    summary?.queues.filter((q) => q.status.toLowerCase() !== "healthy").length ?? 0

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="text-start">
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "health.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {superAdminText(language, "health.subtitle")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => setReloadTick((n) => n + 1)}
          disabled={loading}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{superAdminText(language, "common.reload")}</span>
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <div className="p-6 space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-sm text-destructive">
                {superAdminErrorText(language, error, superAdminText(language, "common.loadFailed"))}
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
                <RefreshCw className="h-3.5 w-3.5 me-1.5" />
                {superAdminText(language, "common.retry")}
              </Button>
            </div>
          )}

          {/* Live Telemetry KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "health.dbStatus")}
                </span>
                <Database className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading || !summary ? (
                <div className="h-8 w-24 rounded bg-muted animate-pulse" />
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={getSaBadgeClassName("sa:queue_status", summary.database.status)}
                    >
                      {saHealthStatusLabel(language, summary.database.status)}
                    </Badge>
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      {formatSaNumber(language, summary.database.latency_ms, 1)} ms
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {superAdminText(language, "health.dbSize")}:{" "}
                    {formatSaBytes(language, summary.database.database_size_bytes)} ·{" "}
                    {superAdminText(language, "health.dbActiveConnections")}:{" "}
                    {formatSaNumber(language, summary.database.active_connections, 0)}
                  </p>
                </>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "health.storageStatus")}
                </span>
                <HardDrive className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading || !summary ? (
                <div className="h-8 w-24 rounded bg-muted animate-pulse" />
              ) : (
                <>
                  <Badge
                    variant="outline"
                    className={getSaBadgeClassName("sa:queue_status", summary.storage.status)}
                  >
                    {saHealthStatusLabel(language, summary.storage.status)}
                  </Badge>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    <bdi dir="ltr" className="font-mono">{summary.storage.provider}</bdi> ·{" "}
                    {formatSaBytes(language, summary.storage.max_upload_bytes)}
                  </p>
                </>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "health.apiUptime")}
                </span>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading || !summary ? (
                <div className="h-8 w-24 rounded bg-muted animate-pulse" />
              ) : (
                <>
                  <p className="text-2xl font-bold text-foreground tabular-nums">
                    {formatDurationSeconds(language, summary.process.uptime_seconds)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {superAdminText(language, "health.apiMemoryMb")}:{" "}
                    {formatSaBytes(language, summary.process.working_set_bytes)}
                  </p>
                </>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "health.unhealthyQueues")}
                </span>
                <Server className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading || !summary ? (
                <div className="h-8 w-16 rounded bg-muted animate-pulse" />
              ) : (
                <>
                  <p className="text-2xl font-bold text-foreground tabular-nums">
                    {formatSaNumber(language, unhealthyQueueCount, 0)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    <Activity className="inline h-3 w-3 me-1" />
                    {formatSaNumber(language, summary.queues.length, 0)}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Background Queues */}
          <ReportsChartCard
            title={superAdminText(language, "health.queuesTitle")}
            description={superAdminText(language, "health.queuesDesc")}
            loading={loading}
            empty={!loading && (summary?.queues.length ?? 0) === 0}
          >
            <div className="space-y-3">
              {(summary?.queues ?? []).map((q) => (
                <div
                  key={q.name}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 px-4 rounded-lg border border-border bg-muted/30"
                >
                  <div className="flex items-center gap-3">
                    <Badge
                      variant="outline"
                      className={getSaBadgeClassName("sa:queue_status", q.status)}
                    >
                      {saHealthStatusLabel(language, q.status)}
                    </Badge>
                    <span className="text-sm font-medium text-foreground">
                      {queueDisplayName(language, q.name)}
                    </span>
                  </div>
                  <div className="flex items-center gap-6 text-xs text-muted-foreground tabular-nums">
                    <div className="text-center">
                      <p className="font-semibold mb-0.5">{superAdminText(language, "health.pending")}</p>
                      <p className="font-medium text-foreground">
                        {formatSaNumber(language, q.pending_count, 0)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold mb-0.5">
                        {superAdminText(language, "health.failedOrRetried")}
                      </p>
                      <p className="font-medium text-foreground">
                        {formatSaNumber(language, q.retrying_count, 0)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold mb-0.5">
                        {superAdminText(language, "health.oldestPendingAge")}
                      </p>
                      <p className="font-medium text-foreground">
                        {q.oldest_pending_age_seconds !== null
                          ? formatDurationSeconds(language, q.oldest_pending_age_seconds)
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ReportsChartCard>

          {/* Explicit Unavailable APM Charts */}
          <HealthChartsSection
            uptime30d={summary?.uptime_30d}
            responseTime24h={summary?.response_time_24h}
            loading={loading}
          />

          {/* Explicit Unavailable Centralized Error Logs */}
          <ReportsChartCard
            title={superAdminText(language, "health.errorLogs")}
            loading={loading}
          >
            <div
              data-testid="health-error-logs-unavailable"
              className="py-10 rounded-lg border border-dashed border-border flex flex-col items-center justify-center gap-2 text-center px-4"
            >
              <AlertCircle className="h-5 w-5 text-muted-foreground" />
              <Badge variant="outline" className="text-xs text-muted-foreground">
                {superAdminText(language, "common.unavailable")}
              </Badge>
              <p className="text-xs text-muted-foreground max-w-md">
                {superAdminText(language, "health.errorLogsUnavailableReason")}
              </p>
              {summary?.error_logs.reason && (
                <code className="text-[10px] text-muted-foreground/80 font-mono">
                  {summary.error_logs.reason}
                </code>
              )}
            </div>
          </ReportsChartCard>
        </div>
      </div>
    </div>
  )
}
