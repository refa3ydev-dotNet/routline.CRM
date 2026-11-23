'use client'

import React, { useMemo } from 'react'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { Ticket, CheckCircle2, Clock, Smile } from 'lucide-react'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  formatBucketLabel,
  formatReportNumber,
  reportEnumLabel,
  reportText,
} from '@/lib/reports-i18n'
import { ReportSectionBody } from '@/components/reports/ReportSectionBody'
import { useReportsFilters } from '../reports-filters'
import { ReportsFilterBar } from '../reports-filter-bar'
import { ReportsKpiCard } from '../reports-kpi-card'
import { ReportsChartCard } from '../reports-chart-card'
import { useReportSectionData } from '../use-report-section-data'

const KPI_ICONS: Record<string, React.ReactNode> = {
  open_tickets: <Ticket className="w-4 h-4" />,
  resolved_tickets: <CheckCircle2 className="w-4 h-4" />,
  avg_resolution_hours: <Clock className="w-4 h-4" />,
  first_response_time: <Clock className="w-4 h-4" />,
  csat_score: <Smile className="w-4 h-4" />,
}

const PIE_COLORS = ['#111827', '#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#64748b']

export function SupportSection() {
  const { language } = useSettingsLanguage()
  const { filters } = useReportsFilters()
  const current = filters.support

  const params = useMemo(
    () => ({
      preset: current.preset,
      fromDate: current.fromDate,
      toDate: current.toDate,
      groupBy: current.groupBy,
      ownerIds: current.ownerIds,
      teamIds: current.teamIds,
      ticketStatuses: current.ticketStatuses,
      ticketPriorities: current.ticketPriorities,
      ticketCategories: current.ticketCategories,
    }),
    [current]
  )
  const depsKey = JSON.stringify(params)
  const { data, error, loading, refreshing, isForbidden, reload } = useReportSectionData(
    'support',
    params,
    depsKey
  )

  const volumeRows = useMemo(() => {
    const groupBy = data?.meta.group_by || current.groupBy
    return (data?.ticket_volume_trend ?? []).map((pt) => ({
      label: formatBucketLabel(language, pt.bucket_key, groupBy),
      opened: pt.opened_count,
      resolved: pt.resolved_count,
    }))
  }, [data?.ticket_volume_trend, data?.meta.group_by, current.groupBy, language])

  const categoryRows = useMemo(
    () =>
      (data?.by_category ?? []).map((c) => ({
        name: c.is_other_bucket
          ? reportText(language, 'Other')
          : reportEnumLabel(language, c.key),
        value: c.count,
      })),
    [data?.by_category, language]
  )

  const priorityRows = useMemo(
    () =>
      (data?.by_priority ?? []).map((c) => ({
        name: reportEnumLabel(language, c.key),
        value: c.count,
      })),
    [data?.by_priority, language]
  )

  const statusRows = useMemo(
    () =>
      (data?.by_status ?? []).map((c) => ({
        name: reportEnumLabel(language, c.key),
        value: c.count,
      })),
    [data?.by_status, language]
  )

  const kpis = data?.kpis ?? []

  return (
    <div className="space-y-6">
      <ReportsFilterBar />

      <ReportSectionBody
        loading={loading}
        refreshing={refreshing}
        isForbidden={isForbidden}
        error={error}
        onRetry={reload}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {loading && !data
            ? Array.from({ length: 5 }).map((_, i) => (
                <ReportsKpiCard
                  key={i}
                  loading
                  metric={{
                    metric_code: [
                      'open_tickets',
                      'resolved_tickets',
                      'avg_resolution_hours',
                      'first_response_time',
                      'csat_score',
                    ][i],
                    status: 'available',
                    reason: null,
                    unit: 'count',
                    currency: null,
                    value: null,
                    previous_value: null,
                    change_percent: null,
                    trend_direction: 'neutral',
                    missing_count: 0,
                    excluded_count: 0,
                  }}
                />
              ))
            : kpis.map((kpi) => (
                <ReportsKpiCard key={kpi.metric_code} metric={kpi} icon={KPI_ICONS[kpi.metric_code]} />
              ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ReportsChartCard
            title={reportText(language, 'Ticket Volume Trend')}
            loading={loading && !data}
            empty={volumeRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={volumeRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v, name) => [
                    formatReportNumber(language, Number(v ?? 0), 0),
                    name === 'opened'
                      ? reportText(language, 'Opened')
                      : reportText(language, 'Resolved'),
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="opened"
                  stroke="#111827"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Tickets by Category')}
            loading={loading && !data}
            empty={categoryRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryRows}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={95}
                  paddingAngle={3}
                >
                  {categoryRows.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v, name) => [
                    formatReportNumber(language, Number(v ?? 0), 0),
                    String(name ?? ''),
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Tickets by Priority')}
            loading={loading && !data}
            empty={priorityRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={priorityRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v) => [
                    formatReportNumber(language, Number(v ?? 0), 0),
                    reportText(language, 'Count'),
                  ]}
                />
                <Bar dataKey="value" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Tickets by Status')}
            loading={loading && !data}
            empty={statusRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={statusRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v) => [
                    formatReportNumber(language, Number(v ?? 0), 0),
                    reportText(language, 'Count'),
                  ]}
                />
                <Bar dataKey="value" fill="#111827" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ReportsChartCard>
        </div>
      </ReportSectionBody>
    </div>
  )
}
