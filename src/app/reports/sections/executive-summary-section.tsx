'use client'

import React, { useMemo, useState } from 'react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { DollarSign, TrendingUp, UserCheck, Ticket, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  formatBucketLabel,
  formatReportCurrency,
  formatReportNumber,
  reportMetricLabel,
  reportReasonLabel,
  reportText,
} from '@/lib/reports-i18n'
import { cn } from '@/lib/utils'
import { useReportsFilters } from '../reports-filters'
import { ReportsFilterBar } from '../reports-filter-bar'
import { ReportsKpiCard } from '../reports-kpi-card'
import { ReportsChartCard } from '../reports-chart-card'
import { useReportSectionData } from '../use-report-section-data'
import { ReportSectionBody } from '@/components/reports/ReportSectionBody'

const KPI_ICONS: Record<string, React.ReactNode> = {
  total_revenue: <DollarSign className="w-4 h-4" />,
  new_deals: <TrendingUp className="w-4 h-4" />,
  new_customers: <UserCheck className="w-4 h-4" />,
  open_tickets: <Ticket className="w-4 h-4" />,
}

const CHART_STYLE = {
  tooltip: {
    backgroundColor: 'var(--color-card)',
    border: '1px solid var(--color-border)',
    borderRadius: '8px',
    fontSize: '12px',
  },
}

export function ExecutiveSummarySection() {
  const { language } = useSettingsLanguage()
  const { filters } = useReportsFilters()
  const current = filters.executive

  const params = useMemo(
    () => ({
      preset: current.preset,
      fromDate: current.fromDate,
      toDate: current.toDate,
      groupBy: current.groupBy,
      ownerIds: current.ownerIds,
      teamIds: current.teamIds,
      currencies: current.currencies,
    }),
    [current]
  )
  const depsKey = JSON.stringify(params)
  const { data, error, loading, refreshing, isForbidden, reload } = useReportSectionData(
    'executive',
    params,
    depsKey
  )

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>()
    for (const pt of data?.performance_trend ?? []) {
      for (const c of pt.currencies) set.add(c.currency)
    }
    return [...set]
  }, [data?.performance_trend])

  const [selectedCurrency, setSelectedCurrency] = useState<string>('')
  const activeCurrency =
    (selectedCurrency && availableCurrencies.includes(selectedCurrency)
      ? selectedCurrency
      : availableCurrencies[0]) || ''

  const trendRows = useMemo(() => {
    const groupBy = data?.meta.group_by || 'day'
    return (data?.performance_trend ?? []).map((pt) => {
      const money = activeCurrency
        ? pt.currencies.find((c) => c.currency === activeCurrency)
        : undefined
      return {
        label: formatBucketLabel(language, pt.bucket_key, groupBy),
        dealsCount: pt.current_count,
        revenue: money?.value ?? 0,
      }
    })
  }, [data?.performance_trend, data?.meta.group_by, activeCurrency, language])

  const comparisonBarRows = useMemo(
    () =>
      (data?.period_comparison ?? [])
        .filter((item) => item.unit === 'count' && item.status === 'available')
        .map((item) => ({
          metric: reportMetricLabel(language, item.metric_code),
          current: item.current_value ?? 0,
          previous: item.previous_value ?? 0,
        })),
    [data?.period_comparison, language]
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {loading && !data
            ? Array.from({ length: 4 }).map((_, i) => (
                <ReportsKpiCard
                  key={i}
                  loading
                  metric={{
                    metric_code: ['total_revenue', 'new_deals', 'new_customers', 'open_tickets'][i],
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
                <ReportsKpiCard
                  key={kpi.metric_code}
                  metric={kpi}
                  icon={KPI_ICONS[kpi.metric_code]}
                />
              ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ReportsChartCard
            title={reportText(language, 'Performance Trend')}
            description={
              activeCurrency
                ? `${reportText(language, 'Won Deals Revenue')} (${activeCurrency}) & ${reportText(language, 'New Deals')}`
                : reportText(language, 'New Deals')
            }
            loading={loading && !data}
            empty={trendRows.length === 0}
            action={
              availableCurrencies.length > 1 ? (
                <div className="flex items-center gap-1">
                  {availableCurrencies.map((c) => (
                    <Button
                      key={c}
                      type="button"
                      variant={activeCurrency === c ? 'default' : 'outline'}
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => setSelectedCurrency(c)}
                    >
                      {c}
                    </Button>
                  ))}
                </div>
              ) : undefined
            }
          >
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={trendRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
                  tickFormatter={(v) =>
                    activeCurrency
                      ? formatReportCurrency(language, Number(v), activeCurrency)
                      : formatReportNumber(language, Number(v), 0)
                  }
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
                  tickFormatter={(v) => formatReportNumber(language, Number(v), 0)}
                />
                <Tooltip
                  contentStyle={CHART_STYLE.tooltip}
                  formatter={(value, name) => {
                    const num = Number(value ?? 0)
                    if (name === 'revenue' && activeCurrency) {
                      return [
                        formatReportCurrency(language, num, activeCurrency),
                        reportText(language, 'Revenue'),
                      ]
                    }
                    return [formatReportNumber(language, num, 0), reportText(language, 'Deals')]
                  }}
                />
                {activeCurrency && (
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="revenue"
                    name="revenue"
                    stroke="#111827"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                )}
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="dealsCount"
                  name="dealsCount"
                  stroke="#6366f1"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Period Comparison')}
            description={`${reportText(language, 'Current')} vs ${reportText(language, 'Previous Period')}`}
            loading={loading && !data}
            empty={!data?.period_comparison.length}
          >
            <div className="space-y-4">
              {comparisonBarRows.length > 0 && (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={comparisonBarRows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }} />
                    <Tooltip contentStyle={CHART_STYLE.tooltip} />
                    <Bar dataKey="current" name={reportText(language, 'Current')} fill="#111827" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="previous" name={reportText(language, 'Previous Period')} fill="#9ca3af" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}

              <div className="divide-y divide-border rounded-lg border border-border">
                {(data?.period_comparison ?? []).map((item) => {
                  const reasonLabel = reportReasonLabel(language, item.reason)
                  return (
                    <div
                      key={item.metric_code}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-foreground">
                        {reportMetricLabel(language, item.metric_code)}
                      </span>
                      {item.status === 'unavailable' ? (
                        <Badge variant="outline" className="text-[11px] text-muted-foreground">
                          {reasonLabel || '—'}
                        </Badge>
                      ) : item.currency_values && item.currency_values.length > 0 ? (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {item.currency_values.map((cv) => (
                            <Badge key={cv.currency} variant="secondary" className="text-xs font-medium">
                              {formatReportCurrency(language, cv.value, cv.currency)}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <span className="font-semibold">
                            {item.current_value !== null
                              ? formatReportNumber(language, item.current_value, 0)
                              : '—'}
                          </span>
                          {item.change_percent !== null && (
                            <span
                              className={cn(
                                'inline-flex items-center text-xs font-medium',
                                item.trend_direction === 'up'
                                  ? 'text-emerald-600'
                                  : item.trend_direction === 'down'
                                    ? 'text-red-600'
                                    : 'text-muted-foreground'
                              )}
                            >
                              {item.trend_direction === 'up' ? (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              ) : item.trend_direction === 'down' ? (
                                <ArrowDownRight className="w-3.5 h-3.5" />
                              ) : (
                                <Minus className="w-3.5 h-3.5" />
                              )}
                              {item.change_percent > 0 ? '+' : ''}
                              {formatReportNumber(language, item.change_percent, 1)}%
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </ReportsChartCard>
        </div>
      </ReportSectionBody>
    </div>
  )
}
