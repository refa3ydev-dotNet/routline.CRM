'use client'

import React, { useMemo } from 'react'
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { UserPlus, Users, Building2, Repeat } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
  new_customers: <UserPlus className="w-4 h-4" />,
  total_contacts: <Users className="w-4 h-4" />,
  active_companies: <Building2 className="w-4 h-4" />,
  customer_retention: <Repeat className="w-4 h-4" />,
}

const COLORS = ['#111827', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6']

export function CustomersSection() {
  const { language } = useSettingsLanguage()
  const { filters } = useReportsFilters()
  const current = filters.customers

  const params = useMemo(
    () => ({
      preset: current.preset,
      fromDate: current.fromDate,
      toDate: current.toDate,
      groupBy: current.groupBy,
      ownerIds: current.ownerIds,
      teamIds: current.teamIds,
      sources: current.sources,
      currencies: current.currencies,
    }),
    [current]
  )
  const depsKey = JSON.stringify(params)
  const { data, error, loading, refreshing, isForbidden, reload } = useReportSectionData(
    'customers',
    params,
    depsKey
  )

  const newCustomerTrend = useMemo(() => {
    const groupBy = data?.meta.group_by || 'day'
    return (data?.new_customers_trend ?? []).map((pt) => ({
      label: formatBucketLabel(language, pt.bucket_key, groupBy),
      count: pt.current_count,
    }))
  }, [data?.new_customers_trend, data?.meta.group_by, language])

  const sourceRows = useMemo(
    () =>
      (data?.lead_source_breakdown ?? []).map((s) => ({
        name: s.is_other_bucket ? reportText(language, 'Other') : reportEnumLabel(language, s.source),
        value: s.count,
      })),
    [data?.lead_source_breakdown, language]
  )

  const accounts = data?.top_accounts ?? []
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
                    metric_code: ['new_customers', 'total_contacts', 'active_companies', 'customer_retention'][i],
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
            title={reportText(language, 'New Customers Over Time')}
            loading={loading && !data}
            unavailableReason={
              data && !data.new_customers_trend_available ? data.new_customers_trend_reason : null
            }
            empty={newCustomerTrend.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={newCustomerTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--color-muted-foreground)' }} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#111827" fill="#11182722" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </ReportsChartCard>

          <ReportsChartCard
            title={reportText(language, 'Lead Source Breakdown')}
            loading={loading && !data}
            empty={sourceRows.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={sourceRows} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
                  {sourceRows.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </ReportsChartCard>
        </div>

        <ReportsChartCard
          title={reportText(language, 'Top Accounts')}
          loading={loading && !data}
          empty={accounts.length === 0}
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{reportText(language, 'Company')}</TableHead>
                  <TableHead>{reportText(language, 'Contacts')}</TableHead>
                  <TableHead>{reportText(language, 'Deals')}</TableHead>
                  <TableHead>{reportText(language, 'Orders')}</TableHead>
                  <TableHead>{reportText(language, 'Revenue')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((acc) => {
                  const dealsText = acc.deals_revenue_available
                    ? acc.deals_revenue.map((m) => formatReportCurrency(language, m.value, m.currency)).join(' · ') || '—'
                    : reportText(language, 'Restricted')
                  const ordersText = acc.orders_revenue_available
                    ? acc.orders_revenue.map((m) => formatReportCurrency(language, m.value, m.currency)).join(' · ') || '—'
                    : reportText(language, 'Restricted')
                  return (
                    <TableRow key={acc.company_id}>
                      <TableCell className="font-medium">{acc.company_name}</TableCell>
                      <TableCell>{formatReportNumber(language, acc.contacts_count, 0)}</TableCell>
                      <TableCell>{formatReportNumber(language, acc.won_deals_count, 0)}</TableCell>
                      <TableCell>{formatReportNumber(language, acc.orders_count, 0)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {dealsText} / {ordersText}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </ReportsChartCard>
      </ReportSectionBody>
    </div>
  )
}
