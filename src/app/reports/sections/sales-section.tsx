'use client'

import React, { useMemo, useState } from 'react'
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
import { DollarSign, Award, Percent, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  formatBucketLabel,
  formatReportCurrency,
  formatReportNumber,
  reportEnumLabel,
  reportText,
} from '@/lib/reports-i18n'
import { useReportsFilters } from '../reports-filters'
import { ReportsFilterBar } from '../reports-filter-bar'
import { ReportsKpiCard } from '../reports-kpi-card'
import { ReportsChartCard } from '../reports-chart-card'
import { useReportSectionData } from '../use-report-section-data'
import { ReportSectionBody } from '@/components/reports/ReportSectionBody'

const KPI_ICONS: Record<string, React.ReactNode> = {
  total_pipeline_value: <DollarSign className="w-4 h-4" />,
  won_deals_revenue: <Award className="w-4 h-4" />,
  win_rate: <Percent className="w-4 h-4" />,
  average_deal_size: <TrendingUp className="w-4 h-4" />,
}

const WIN_LOSS_COLORS = ['#10b981', '#ef4444', '#6366f1']

export function SalesSection() {
  const { language } = useSettingsLanguage()
  const { filters } = useReportsFilters()
  const current = filters.sales

  const params = useMemo(
    () => ({
      preset: current.preset,
      fromDate: current.fromDate,
      toDate: current.toDate,
      groupBy: current.groupBy,
      ownerIds: current.ownerIds,
      teamIds: current.teamIds,
      pipelineId: current.pipelineId,
      stageIds: current.stageIds,
      currencies: current.currencies,
    }),
    [current]
  )
  const depsKey = JSON.stringify(params)
  const { data, error, loading, refreshing, isForbidden, reload } = useReportSectionData(
    'sales',
    params,
    depsKey
  )

  const currencies = useMemo(() => {
    const set = new Set<string>()
    for (const s of data?.pipeline_overview ?? []) {
      for (const c of s.currencies) set.add(c.currency)
    }
    for (const t of data?.sales_trends ?? []) {
      for (const c of t.currencies) set.add(c.currency)
    }
    for (const f of data?.revenue_forecast ?? []) {
      for (const c of f.actual_currencies) set.add(c.currency)
      for (const c of f.forecast_currencies) set.add(c.currency)
    }
    return [...set]
  }, [data])

  const [selectedCurrency, setSelectedCurrency] = useState('')
  const activeCurrency =
    (selectedCurrency && currencies.includes(selectedCurrency)
      ? selectedCurrency
      : currencies[0]) || ''

  const pipelineRows = useMemo(
    () =>
      (data?.pipeline_overview ?? []).map((st) => ({
        stage: st.stage_name,
        count: st.count,
        value: activeCurrency
          ? (st.currencies.find((c) => c.currency === activeCurrency)?.value ?? 0)
          : 0,
      })),
    [data?.pipeline_overview, activeCurrency]
  )

  const winLossRows = useMemo(
    () =>
      (data?.win_loss ?? [])
        .filter((w) => w.count > 0)
        .map((w) => ({
          name: reportEnumLabel(language, w.outcome),
          value: w.count,
        })),
    [data?.win_loss, language]
  )

  const repRows = useMemo(
    () =>
      (data?.sales_by_rep ?? []).map((rep) => ({
        name: rep.is_other_bucket ? reportText(language, 'Other') : rep.name,
        wonDeals: rep.won_deals,
        revenue: activeCurrency
          ? (rep.won_currencies.find((c) => c.currency === activeCurrency)?.value ?? 0)
          : 0,
      })),
    [data?.sales_by_rep, activeCurrency, language]
  )

  const forecastRows = useMemo(
    () =>
      (data?.revenue_forecast ?? []).map((pt) => {
        const actual = activeCurrency
          ? pt.actual_currencies.find((c) => c.currency === activeCurrency)?.value ?? null
          : null
        const forecast = activeCurrency
          ? pt.forecast_currencies.find((c) => c.currency === activeCurrency)?.value ?? null
          : null
        return {
          month: formatBucketLabel(language, pt.month_key, 'month'),
          actual,
          forecast,
        }
      }),
    [data?.revenue_forecast, activeCurrency, language]
  )

  const trendRows = useMemo(() => {
    const groupBy = data?.meta.group_by || 'day'
    return (data?.sales_trends ?? []).map((pt) => {
      const m = activeCurrency
        ? pt.currencies.find((c) => c.currency === activeCurrency)
        : undefined
      return {
        label: formatBucketLabel(language, pt.bucket_key, groupBy),
        current: m?.value ?? 0,
        previous: m?.previous_value ?? 0,
      }
    })
  }, [data?.sales_trends, data?.meta.group_by, activeCurrency, language])

  const currencySwitcher =
    currencies.length > 1 ? (
      <div className="flex items-center gap-1">
        {currencies.map((c) => (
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
                    metric_code: ['total_pipeline_value', 'won_deals_revenue', 'win_rate', 'average_deal_size'][i],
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
            title={reportText(language, 'Pipeline Overview')}
            description={activeCurrency || undefined}
            loading={loading && !data}
            empty={pipelineRows.length === 0}
            action={currencySwitcher}
          >
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={pipelineRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="stage" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v, name) =>
                    name === 'value' && activeCurrency
                      ? [formatReportCurrency(language, Number(v ?? 0), activeCurrency), reportText(language, 'Revenue')]
                      : [formatReportNumber(language, Number(v ?? 0), 0), reportText(language, 'Deals')]
                  }
                />
                <Bar dataKey={activeCurrency ? 'value' : 'count'} fill="#111827" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Win vs Loss')}
            loading={loading && !data}
            empty={winLossRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={winLossRows} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3}>
                  {winLossRows.map((_, i) => (
                    <Cell key={i} fill={WIN_LOSS_COLORS[i % WIN_LOSS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Sales by Rep')}
            description={activeCurrency || undefined}
            loading={loading && !data}
            empty={repRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={repRows} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip />
                <Bar dataKey="wonDeals" name={reportText(language, 'Won')} fill="#111827" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Revenue Forecast')}
            description={activeCurrency || undefined}
            loading={loading && !data}
            empty={forecastRows.length === 0 || !activeCurrency}
          >
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={forecastRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v, name) => [
                    activeCurrency ? formatReportCurrency(language, Number(v ?? 0), activeCurrency) : String(v ?? 0),
                    name === 'forecast' ? reportText(language, 'Forecast') : reportText(language, 'Actual'),
                  ]}
                />
                <Line type="monotone" dataKey="actual" stroke="#111827" strokeWidth={2} connectNulls={false} />
                <Line type="monotone" dataKey="forecast" stroke="#6366f1" strokeWidth={2} strokeDasharray="5 5" connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </ReportsChartCard>
        </div>

        <ReportsChartCard
          title={reportText(language, 'Sales Trends')}
          description={activeCurrency || undefined}
          loading={loading && !data}
          empty={trendRows.length === 0}
          action={currencySwitcher}
        >
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={trendRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
              <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
              <Tooltip
                formatter={(v, name) => [
                  activeCurrency ? formatReportCurrency(language, Number(v ?? 0), activeCurrency) : String(v ?? 0),
                  name === 'current' ? reportText(language, 'Current') : reportText(language, 'Previous Period'),
                ]}
              />
              <Line type="monotone" dataKey="current" stroke="#111827" strokeWidth={2} />
              <Line type="monotone" dataKey="previous" stroke="#9ca3af" strokeWidth={2} strokeDasharray="4 4" />
            </LineChart>
          </ResponsiveContainer>
        </ReportsChartCard>
      </ReportSectionBody>
    </div>
  )
}
