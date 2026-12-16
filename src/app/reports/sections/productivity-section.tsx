'use client'

import React, { useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { CheckSquare, AlertTriangle, Phone, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { codeLabel } from '@/lib/application-i18n'
import {
  formatBucketLabel,
  formatReportNumber,
  reportText,
} from '@/lib/reports-i18n'
import { ReportSectionBody } from '@/components/reports/ReportSectionBody'
import { useReportsFilters } from '../reports-filters'
import { ReportsFilterBar } from '../reports-filter-bar'
import { ReportsKpiCard } from '../reports-kpi-card'
import { ReportsChartCard } from '../reports-chart-card'
import { useReportSectionData } from '../use-report-section-data'

const KPI_ICONS: Record<string, React.ReactNode> = {
  task_completion_rate: <CheckSquare className="w-4 h-4" />,
  overdue_tasks: <AlertTriangle className="w-4 h-4" />,
  calls_logged: <Phone className="w-4 h-4" />,
  notes_created: <FileText className="w-4 h-4" />,
}

export function ProductivitySection() {
  const { language } = useSettingsLanguage()
  const { filters } = useReportsFilters()
  const current = filters.productivity

  const params = useMemo(
    () => ({
      preset: current.preset,
      fromDate: current.fromDate,
      toDate: current.toDate,
      groupBy: current.groupBy,
      ownerIds: current.ownerIds,
      teamIds: current.teamIds,
      taskStatuses: current.taskStatuses,
      taskPriorities: current.taskPriorities,
    }),
    [current]
  )
  const depsKey = JSON.stringify(params)
  const { data, error, loading, refreshing, isForbidden, reload } = useReportSectionData(
    'productivity',
    params,
    depsKey
  )

  const taskTrendRows = useMemo(() => {
    const groupBy = data?.meta.group_by || current.groupBy
    return (data?.task_completion_trend ?? []).map((pt) => ({
      label: formatBucketLabel(language, pt.bucket_key, groupBy),
      created: pt.created_count,
      completed: pt.completed_count,
    }))
  }, [data?.task_completion_trend, data?.meta.group_by, current.groupBy, language])

  const teamRows = useMemo(
    () =>
      (data?.team_activity ?? []).map((m) => ({
        member_id: m.member_id,
        name: m.name,
        calls: m.calls_count ?? 0,
        notes: m.notes_count ?? 0,
        tasks: m.tasks_completed_count ?? 0,
        deals: m.deals_created_count ?? 0,
        tickets: m.tickets_resolved_count ?? 0,
      })),
    [data?.team_activity]
  )

  const sources = data?.team_activity_sources
  const anyTeamSourceAvailable = sources
    ? sources.calls || sources.notes || sources.tasks || sources.deals || sources.tickets
    : false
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading && !data
            ? Array.from({ length: 4 }).map((_, i) => (
                <ReportsKpiCard
                  key={i}
                  loading
                  metric={{
                    metric_code: [
                      'task_completion_rate',
                      'overdue_tasks',
                      'calls_logged',
                      'notes_created',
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
            title={reportText(language, 'Task Completion Trend')}
            loading={loading && !data}
            unavailableReason={
              data && !data.task_trend_available ? data.task_trend_reason || 'permission_denied' : null
            }
            empty={taskTrendRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={taskTrendRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v, name) => [
                    formatReportNumber(language, Number(v ?? 0), 0),
                    name === 'completed'
                      ? reportText(language, 'Completed')
                      : codeLabel(language, 'report.tasks.created', 'Created'),
                  ]}
                />
                <Bar dataKey="created" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Team Activity Breakdown')}
            loading={loading && !data}
            unavailableReason={data && !anyTeamSourceAvailable ? 'permission_denied' : null}
            empty={teamRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={teamRows} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={110}
                  tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
                />
                <Tooltip
                  formatter={(v, name) => {
                    const labels: Record<string, string> = {
                      calls: reportText(language, 'Calls'),
                      notes: reportText(language, 'Notes'),
                      tasks: reportText(language, 'Tasks'),
                      deals: reportText(language, 'Deals'),
                      tickets: reportText(language, 'Tickets Resolved'),
                    }
                    return [
                      formatReportNumber(language, Number(v ?? 0), 0),
                      labels[String(name)] ?? String(name),
                    ]
                  }}
                />
                {sources?.calls && <Bar dataKey="calls" stackId="a" fill="#111827" />}
                {sources?.notes && <Bar dataKey="notes" stackId="a" fill="#4f46e5" />}
                {sources?.tasks && <Bar dataKey="tasks" stackId="a" fill="#10b981" />}
                {sources?.deals && <Bar dataKey="deals" stackId="a" fill="#f59e0b" />}
                {sources?.tickets && <Bar dataKey="tickets" stackId="a" fill="#06b6d4" />}
              </BarChart>
            </ResponsiveContainer>
          </ReportsChartCard>
        </div>

        {data && anyTeamSourceAvailable && teamRows.length > 0 && (
          <ReportsChartCard title={reportText(language, 'Team Activity Breakdown')}>
            <div className="divide-y divide-border">
              {data.team_activity.map((m) => (
                <div
                  key={m.member_id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="font-medium">{m.name}</span>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {sources?.calls && (
                      <Badge variant="outline">
                        {reportText(language, 'Calls')}: {formatReportNumber(language, m.calls_count ?? 0, 0)}
                      </Badge>
                    )}
                    {sources?.notes && (
                      <Badge variant="outline">
                        {reportText(language, 'Notes')}: {formatReportNumber(language, m.notes_count ?? 0, 0)}
                      </Badge>
                    )}
                    {sources?.tasks && (
                      <Badge variant="outline">
                        {reportText(language, 'Tasks')}: {formatReportNumber(language, m.tasks_completed_count ?? 0, 0)}
                      </Badge>
                    )}
                    {sources?.deals && (
                      <Badge variant="outline">
                        {reportText(language, 'Deals')}: {formatReportNumber(language, m.deals_created_count ?? 0, 0)}
                      </Badge>
                    )}
                    {sources?.tickets && (
                      <Badge variant="outline">
                        {reportText(language, 'Resolved')}: {formatReportNumber(language, m.tickets_resolved_count ?? 0, 0)}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ReportsChartCard>
        )}
      </ReportSectionBody>
    </div>
  )
}
