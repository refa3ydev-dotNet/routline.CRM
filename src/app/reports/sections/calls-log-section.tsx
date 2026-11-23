'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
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
import {
  Phone,
  PhoneCall,
  Clock,
  PhoneMissed,
  ArrowUpDown,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  formatBucketLabel,
  formatDurationSeconds,
  formatReportDateTime,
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
  total_calls: <Phone className="w-4 h-4" />,
  connected_calls: <PhoneCall className="w-4 h-4" />,
  avg_call_duration_seconds: <Clock className="w-4 h-4" />,
  missed_calls: <PhoneMissed className="w-4 h-4" />,
}

const PIE_COLORS = ['#111827', '#10b981', '#f59e0b', '#ef4444', '#64748b']

export function CallsLogSection() {
  const { language, dir } = useSettingsLanguage()
  const { filters, setFilters } = useReportsFilters()
  const current = filters['calls-log']

  const [searchDraft, setSearchDraft] = useState<{ syncedQ: string; value: string }>({
    syncedQ: current.q,
    value: current.q,
  })
  const searchInput = searchDraft.syncedQ === current.q ? searchDraft.value : current.q

  useEffect(() => {
    if (searchInput === current.q) return
    const timer = window.setTimeout(() => {
      setFilters('calls-log', { q: searchInput })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput, current.q, setFilters])

  const params = useMemo(
    () => ({
      preset: current.preset,
      fromDate: current.fromDate,
      toDate: current.toDate,
      groupBy: current.groupBy,
      ownerIds: current.ownerIds,
      teamIds: current.teamIds,
      callDirections: current.callDirections,
      callOutcomes: current.callOutcomes,
      q: current.q,
      page: current.page,
      limit: current.limit,
      sortBy: current.sortBy,
      sortDir: current.sortDir,
    }),
    [current]
  )
  const depsKey = JSON.stringify(params)
  const { data, error, loading, refreshing, isForbidden, reload } = useReportSectionData(
    'calls-log',
    params,
    depsKey
  )

  const trendRows = useMemo(() => {
    const groupBy = data?.meta.group_by || current.groupBy
    return (data?.calls_over_time ?? []).map((pt) => ({
      label: formatBucketLabel(language, pt.bucket_key, groupBy),
      inbound: pt.inbound_count,
      outbound: pt.outbound_count,
      connected: pt.connected_count,
      missed: pt.missed_count,
    }))
  }, [data?.calls_over_time, data?.meta.group_by, current.groupBy, language])

  const directionRows = useMemo(
    () =>
      (data?.by_direction ?? []).map((c) => ({
        name: reportEnumLabel(language, c.key),
        value: c.count,
      })),
    [data?.by_direction, language]
  )

  const outcomeRows = useMemo(
    () =>
      (data?.by_outcome ?? []).map((c) => ({
        name: reportEnumLabel(language, c.key),
        value: c.count,
      })),
    [data?.by_outcome, language]
  )

  const toggleSort = (col: string) => {
    if (current.sortBy === col) {
      setFilters('calls-log', { sortDir: current.sortDir === 'asc' ? 'desc' : 'asc' })
    } else {
      setFilters('calls-log', { sortBy: col, sortDir: 'desc' })
    }
  }

  const total = data?.meta.total ?? 0
  const page = data?.meta.page ?? current.page
  const limit = data?.meta.limit ?? current.limit
  const totalPages = Math.max(1, data?.meta.total_pages ?? 1)
  const startEntry = total === 0 ? 0 : (page - 1) * limit + 1
  const endEntry = Math.min(total, page * limit)

  const kpis = data?.kpis ?? []
  const rows = data?.rows ?? []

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
                      'total_calls',
                      'connected_calls',
                      'avg_call_duration_seconds',
                      'missed_calls',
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <ReportsChartCard
            title={reportText(language, 'Calls Over Time')}
            className="lg:col-span-2"
            loading={loading && !data}
            empty={trendRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={trendRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v, name) => {
                    const labels: Record<string, string> = {
                      inbound: reportText(language, 'Inbound'),
                      outbound: reportText(language, 'Outbound'),
                      connected: reportText(language, 'Connected'),
                      missed: reportText(language, 'No answer'),
                    }
                    return [
                      formatReportNumber(language, Number(v ?? 0), 0),
                      labels[String(name)] ?? String(name),
                    ]
                  }}
                />
                <Line type="monotone" dataKey="inbound" stroke="#111827" strokeWidth={2} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="outbound" stroke="#4f46e5" strokeWidth={2} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="connected" stroke="#10b981" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="missed" stroke="#ef4444" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Calls by Direction')}
            loading={loading && !data}
            empty={directionRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={directionRows} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={3}>
                  {directionRows.map((_, i) => (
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
        </div>

        <ReportsChartCard
          title={reportText(language, 'Calls by Outcome')}
          loading={loading && !data}
          empty={outcomeRows.length === 0}
        >
          <div className="flex flex-wrap gap-3">
            {outcomeRows.map((o) => (
              <div
                key={o.name}
                className="rounded-lg border border-border px-4 py-2.5 flex items-center gap-3 bg-muted/20"
              >
                <span className="text-sm font-medium">{o.name}</span>
                <Badge variant="secondary" className="tabular-nums">
                  {formatReportNumber(language, o.value, 0)}
                </Badge>
              </div>
            ))}
          </div>
        </ReportsChartCard>

        <ReportsChartCard
          title={reportText(language, 'Calls Log')}
          loading={loading && !data}
          action={
            <div className="relative w-64 max-w-full">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute start-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchDraft({ syncedQ: current.q, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setFilters('calls-log', { q: searchInput })
                  }
                }}
                placeholder={reportText(language, 'Search phone, title, or owner…')}
                className="h-8 ps-8 text-xs"
              />
            </div>
          }
        >
          {rows.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              {reportText(language, 'No data available for current filters.')}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <Table dir={dir}>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-start">{reportText(language, 'Title')}</TableHead>
                      <TableHead className="text-start">{reportText(language, 'Lead')}</TableHead>
                      <TableHead className="text-start">{reportText(language, 'Phone')}</TableHead>
                      <TableHead className="text-start">{reportText(language, 'Owner')}</TableHead>
                      <TableHead className="text-start">
                        <button
                          type="button"
                          onClick={() => toggleSort('direction')}
                          className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                        >
                          {reportText(language, 'Direction')}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </TableHead>
                      <TableHead className="text-start">
                        <button
                          type="button"
                          onClick={() => toggleSort('outcome')}
                          className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                        >
                          {reportText(language, 'Outcome')}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </TableHead>
                      <TableHead className="text-start">
                        <button
                          type="button"
                          onClick={() => toggleSort('duration')}
                          className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                        >
                          {reportText(language, 'Duration')}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </TableHead>
                      <TableHead className="text-start">
                        <button
                          type="button"
                          onClick={() => toggleSort('call_at')}
                          className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                        >
                          {reportText(language, 'Call Time')}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium max-w-[200px] truncate">{r.title}</TableCell>
                        <TableCell className="text-muted-foreground">{r.lead_name || '—'}</TableCell>
                        <TableCell className="tabular-nums text-muted-foreground" dir="ltr">
                          {r.phone_number || '—'}
                        </TableCell>
                        <TableCell>{r.owner_name || '—'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {reportEnumLabel(language, r.call_direction)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-[11px]">
                            {reportEnumLabel(language, r.call_outcome)}
                          </Badge>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatDurationSeconds(language, r.duration_seconds)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatReportDateTime(language, r.call_at, data?.meta.time_zone)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border text-xs text-muted-foreground">
                <span>
                  {reportText(language, 'Showing')} {formatReportNumber(language, startEntry, 0)}{' '}
                  {reportText(language, 'to')} {formatReportNumber(language, endEntry, 0)}{' '}
                  {reportText(language, 'of')} {formatReportNumber(language, total, 0)}{' '}
                  {reportText(language, 'entries')}
                </span>

                <div className="flex items-center gap-2">
                  <Select
                    value={String(limit)}
                    onValueChange={(val) => setFilters('calls-log', { limit: Number(val) })}
                  >
                    <SelectTrigger className="h-7 w-[74px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs cursor-pointer"
                    disabled={page <= 1}
                    onClick={() => setFilters('calls-log', { page: page - 1 })}
                  >
                    <ChevronLeft className="w-3.5 h-3.5 me-1 rtl:rotate-180" />
                    {reportText(language, 'Previous')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs cursor-pointer"
                    disabled={page >= totalPages || total === 0}
                    onClick={() => setFilters('calls-log', { page: page + 1 })}
                  >
                    {reportText(language, 'Next')}
                    <ChevronRight className="w-3.5 h-3.5 ms-1 rtl:rotate-180" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </ReportsChartCard>
      </ReportSectionBody>
    </div>
  )
}
