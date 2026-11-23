'use client'

import React, { useMemo, useState } from 'react'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { ShoppingBag, DollarSign, TrendingUp, PackageCheck, PackageSearch } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  formatBucketLabel,
  formatReportCurrency,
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
  total_orders: <ShoppingBag className="w-4 h-4" />,
  orders_revenue: <DollarSign className="w-4 h-4" />,
  matched_product_revenue: <PackageSearch className="w-4 h-4" />,
  average_order_value: <TrendingUp className="w-4 h-4" />,
  fulfillment_rate: <PackageCheck className="w-4 h-4" />,
}

export function OrdersSection() {
  const { language } = useSettingsLanguage()
  const { filters } = useReportsFilters()
  const current = filters['orders-products']

  const params = useMemo(
    () => ({
      preset: current.preset,
      fromDate: current.fromDate,
      toDate: current.toDate,
      groupBy: current.groupBy,
      ownerIds: current.ownerIds,
      teamIds: current.teamIds,
      orderStatuses: current.orderStatuses,
      productIds: current.productIds,
      currencies: current.currencies,
    }),
    [current]
  )
  const depsKey = JSON.stringify(params)
  const { data, error, loading, refreshing, isForbidden, reload } = useReportSectionData(
    'orders-products',
    params,
    depsKey
  )

  const currencies = useMemo(() => {
    const set = new Set<string>()
    for (const p of data?.top_products ?? []) {
      if (p.currency) set.add(p.currency)
    }
    for (const t of data?.order_trends ?? []) {
      for (const c of t.currencies) set.add(c.currency)
    }
    return [...set]
  }, [data])

  const [selectedCurrency, setSelectedCurrency] = useState('')
  const activeCurrency =
    (selectedCurrency && currencies.includes(selectedCurrency)
      ? selectedCurrency
      : currencies[0]) || ''

  const topProducts = useMemo(() => {
    const items = data?.top_products ?? []
    const filtered = activeCurrency
      ? items.filter((p) => p.currency === activeCurrency)
      : items
    return filtered.map((p) => ({
      id: p.product_id ?? (p.is_other_bucket ? '__other__' : p.product_name),
      name: p.is_other_bucket ? reportText(language, 'Other') : p.product_name,
      units: p.units_sold,
      revenue: p.line_revenue,
      orders: p.orders_count,
      currency: p.currency,
    }))
  }, [data?.top_products, activeCurrency, language])

  const trendRows = useMemo(() => {
    const groupBy = data?.meta.group_by || current.groupBy
    return (data?.order_trends ?? []).map((pt) => {
      const m = activeCurrency
        ? pt.currencies.find((c) => c.currency === activeCurrency)
        : pt.currencies[0]
      return {
        label: formatBucketLabel(language, pt.bucket_key, groupBy),
        current: m?.value ?? 0,
        previous: m?.previous_value ?? 0,
      }
    })
  }, [data?.order_trends, data?.meta.group_by, activeCurrency, current.groupBy, language])

  const currencySwitcher =
    currencies.length > 1 ? (
      <div className="flex items-center gap-1">
        {currencies.map((c) => (
          <Button
            key={c}
            type="button"
            variant={activeCurrency === c ? 'default' : 'outline'}
            size="sm"
            className="h-7 px-2 text-xs cursor-pointer"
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
                    metric_code: [
                      'total_orders',
                      'orders_revenue',
                      'average_order_value',
                      'fulfillment_rate',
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
            title={reportText(language, 'Order Trends')}
            description={activeCurrency || undefined}
            loading={loading && !data}
            empty={trendRows.length === 0}
            action={currencySwitcher}
          >
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trendRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip
                  formatter={(v, name) => [
                    activeCurrency
                      ? formatReportCurrency(language, Number(v ?? 0), activeCurrency)
                      : formatReportNumber(language, Number(v ?? 0), 2),
                    name === 'current'
                      ? reportText(language, 'Current')
                      : reportText(language, 'Previous Period'),
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="current"
                  stroke="#111827"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="previous"
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Top Products')}
            description={activeCurrency || undefined}
            loading={loading && !data}
            unavailableReason={
              data && !data.top_products_available ? data.top_products_reason || 'permission_denied' : null
            }
            empty={topProducts.length === 0}
            action={currencySwitcher}
          >
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={topProducts} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={120}
                  tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }}
                />
                <Tooltip
                  formatter={(v) => [
                    activeCurrency
                      ? formatReportCurrency(language, Number(v ?? 0), activeCurrency)
                      : formatReportNumber(language, Number(v ?? 0), 2),
                    reportText(language, 'Revenue'),
                  ]}
                />
                <Bar dataKey="revenue" fill="#111827" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ReportsChartCard>
        </div>

        {data?.top_products_available && topProducts.length > 0 && (
          <ReportsChartCard
            title={reportText(language, 'Top Products')}
            description={activeCurrency || undefined}
            action={currencySwitcher}
          >
            <div className="divide-y divide-border">
              {topProducts.map((p) => (
                <div
                  key={`${p.id}-${p.currency}`}
                  className="py-2.5 flex items-center justify-between gap-4 text-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">{p.name}</span>
                    <Badge variant="secondary" className="text-[11px] shrink-0">
                      {formatReportNumber(language, p.units, 0)} {reportText(language, 'Units Sold')}
                    </Badge>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatReportNumber(language, p.orders, 0)} {reportText(language, 'Orders')}
                    </span>
                  </div>
                  <span className="font-semibold tabular-nums shrink-0">
                    {formatReportCurrency(language, p.revenue, p.currency)}
                  </span>
                </div>
              ))}
            </div>
          </ReportsChartCard>
        )}
      </ReportSectionBody>
    </div>
  )
}
