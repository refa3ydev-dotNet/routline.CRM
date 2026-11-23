"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  Building2,
  Users,
  UserCheck,
  AlertTriangle,
  RefreshCw,
  AlertCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ReportsChartCard } from "@/app/reports/reports-chart-card"
import { ReportsSectionSkeleton } from "@/components/shared/LoadingSkeleton"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { getSaBadgeClassName } from "@/lib/badge-colors"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaBytes,
  formatSaNumber,
  saTenantStatusLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminUsageService,
  type PlatformUsageSummaryDto,
} from "@/services/super-admin/usage"
import type { ServiceError } from "@/lib/types/crm"

const UsageChartsSection = dynamic(
  () => import("./usage-charts-section").then((m) => ({ default: m.UsageChartsSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function UsagePage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [summary, setSummary] = React.useState<PlatformUsageSummaryDto | null>(null)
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
        const data = await superAdminUsageService.summary(controller.signal)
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

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="text-start">
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "usage.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {superAdminText(language, "usage.subtitle")}
          </p>
        </div>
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

          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "usage.totalTenants")}
                </span>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading ? (
                <div className="h-8 w-20 rounded bg-muted animate-pulse" />
              ) : (
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {formatSaNumber(language, summary?.total_tenants ?? 0, 0)}
                </p>
              )}
              <p className="text-[11px] text-muted-foreground">
                {superAdminText(language, "usage.acrossAllTenants")}
              </p>
            </div>

            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "usage.totalActiveUsers")}
                </span>
                <Users className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading ? (
                <div className="h-8 w-20 rounded bg-muted animate-pulse" />
              ) : (
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {formatSaNumber(language, summary?.total_active_users ?? 0, 0)}
                </p>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "usage.avgUsersPerTenant")}
                </span>
                <UserCheck className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading ? (
                <div className="h-8 w-16 rounded bg-muted animate-pulse" />
              ) : (
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {formatSaNumber(language, summary?.avg_users_per_tenant ?? 0, 1)}
                </p>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "usage.churnRate")}
                </span>
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
              </div>
              {loading ? (
                <div className="h-8 w-16 rounded bg-muted animate-pulse" />
              ) : (
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {formatSaNumber(language, summary?.churn_rate_percent ?? 0, 1)}%
                </p>
              )}
              <p className="text-[11px] text-muted-foreground">
                {superAdminText(language, "usage.tenantsChurned", {
                  count: formatSaNumber(language, summary?.churned_count ?? 0, 0),
                })}
              </p>
            </div>
          </div>

          {/* Explicit Unavailable Telemetry Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              data-testid="usage-api-calls-unavailable"
              className="rounded-xl border border-dashed border-border bg-card/50 p-4 flex items-center justify-between gap-3 text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {superAdminText(language, "usage.apiCalls")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {superAdminText(language, "usage.unavailableNotice")}
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs text-muted-foreground shrink-0">
                {superAdminText(language, "common.unavailable")}
              </Badge>
            </div>

            <div
              data-testid="usage-messages-sent-unavailable"
              className="rounded-xl border border-dashed border-border bg-card/50 p-4 flex items-center justify-between gap-3 text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {superAdminText(language, "usage.messagesSent")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {superAdminText(language, "usage.unavailableNotice")}
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs text-muted-foreground shrink-0">
                {superAdminText(language, "common.unavailable")}
              </Badge>
            </div>
          </div>

          {/* Charts */}
          <UsageChartsSection
            growth={summary?.growth ?? []}
            topTenants={summary?.top_tenants ?? []}
            moduleAdoption={summary?.module_adoption ?? []}
            loading={loading}
          />

          {/* Top Tenants Storage & Records Table */}
          <ReportsChartCard
            title={superAdminText(language, "usage.topTenantsByStorage")}
            loading={loading}
            empty={!loading && (summary?.top_tenants.length ?? 0) === 0}
          >
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/60">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "tenants.col.company")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "tenants.col.status")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "usage.activeUsers")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "usage.recordCount")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-end">
                      {superAdminText(language, "usage.storageBytes")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(summary?.top_tenants ?? []).map((t) => (
                    <TableRow key={t.tenant_id} className="border-b border-border hover:bg-muted/40">
                      <TableCell className="text-start">
                        <Link
                          href={`/super-admin/tenants/${t.tenant_id}`}
                          className="text-primary hover:underline font-medium"
                        >
                          {t.tenant_name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-start">
                        <Badge
                          variant="outline"
                          className={getSaBadgeClassName("sa:tenant_status", t.status)}
                        >
                          {saTenantStatusLabel(language, t.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="tabular-nums text-start">
                        {formatSaNumber(language, t.active_users, 0)}
                      </TableCell>
                      <TableCell className="tabular-nums text-start">
                        {formatSaNumber(language, t.record_count, 0)}
                      </TableCell>
                      <TableCell className="tabular-nums font-medium text-end">
                        {formatSaBytes(language, t.storage_bytes)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </ReportsChartCard>
        </div>
      </div>
    </div>
  )
}
