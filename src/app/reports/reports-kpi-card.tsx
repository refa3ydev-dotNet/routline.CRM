'use client'

import React from 'react'
import { ArrowDownRight, ArrowUpRight, Minus, AlertCircle, Lock, TrendingUp, TrendingDown } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  formatMetricScalar,
  formatReportCurrency,
  formatReportNumber,
  reportMetricLabel,
  reportReasonLabel,
  reportText,
} from '@/lib/reports-i18n'
import { cn } from '@/lib/utils'
import type { ReportMetric } from '@/services/reports'

interface MetricReportsKpiCardProps {
  metric: ReportMetric
  icon?: React.ReactNode
  loading?: boolean
  className?: string
}

interface LegacyReportsKpiCardProps {
  metric?: undefined
  title: string
  value: string
  trend: string
  trendUp: boolean
  icon: React.ElementType
  className?: string
}

export type ReportsKpiCardProps = MetricReportsKpiCardProps | LegacyReportsKpiCardProps

export function ReportsKpiCard(props: ReportsKpiCardProps) {
  if (props.metric) {
    return (
      <MetricReportsKpiCard
        metric={props.metric}
        icon={props.icon}
        loading={props.loading}
        className={props.className}
      />
    )
  }
  return <LegacyReportsKpiCard {...props} />
}

function LegacyReportsKpiCard({
  title,
  value,
  trend,
  trendUp,
  icon: Icon,
  className,
}: LegacyReportsKpiCardProps) {
  return (
    <div
      className={cn(
        'bg-card rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow',
        className
      )}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-[13px] font-bold text-muted-foreground">{title}</span>
        <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-muted/50">
          <Icon className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>
      <div className="text-[26px] font-bold text-foreground leading-none mb-2">{value}</div>
      <div
        className={cn(
          'flex items-center gap-1 text-[12px] font-bold',
          trendUp ? 'text-status-success' : 'text-destructive/70'
        )}
      >
        {trendUp ? (
          <TrendingUp className="h-3.5 w-3.5" />
        ) : (
          <TrendingDown className="h-3.5 w-3.5" />
        )}
        {trend}
      </div>
    </div>
  )
}

function MetricReportsKpiCard({ metric, icon, loading = false, className }: MetricReportsKpiCardProps) {
  const { language, dir } = useSettingsLanguage()
  const title = reportMetricLabel(language, metric.metric_code)
  const reasonLabel = reportReasonLabel(language, metric.reason)
  const hasMultiCurrency = Boolean(metric.currency_values && metric.currency_values.length > 0)

  const renderTrend = (change: number | null, direction: string) => {
    if (change === null) {
      return (
        <span className="text-[11px] text-muted-foreground">
          {reportText(language, 'No baseline in previous period')}
        </span>
      )
    }
    const isUp = direction === 'up' || change > 0
    const isDown = direction === 'down' || change < 0
    const formatted = `${change > 0 ? '+' : ''}${formatReportNumber(language, change, 1)}%`
    return (
      <span
        className={cn(
          'inline-flex items-center gap-0.5 text-[12px] font-medium',
          isUp
            ? 'text-emerald-600 dark:text-emerald-400'
            : isDown
              ? 'text-red-600 dark:text-red-400'
              : 'text-muted-foreground'
        )}
      >
        {isUp ? (
          <ArrowUpRight className="w-3.5 h-3.5" />
        ) : isDown ? (
          <ArrowDownRight className="w-3.5 h-3.5" />
        ) : (
          <Minus className="w-3.5 h-3.5" />
        )}
        <span>{formatted}</span>
        <span className="text-muted-foreground font-normal ms-1">
          {reportText(language, 'vs prev')}
        </span>
      </span>
    )
  }

  return (
    <Card className={cn('bg-card border border-border rounded-xl shadow-none', className)} dir={dir}>
      <CardContent className="p-5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-muted-foreground truncate">{title}</span>
          {icon && <div className="text-muted-foreground shrink-0">{icon}</div>}
        </div>

        {loading ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-7 w-28 rounded bg-muted" />
            <div className="h-4 w-20 rounded bg-muted" />
          </div>
        ) : metric.status === 'unavailable' ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-muted-foreground">
              {metric.reason === 'permission_denied' ? (
                <Lock className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span className="text-[18px] font-semibold text-muted-foreground">—</span>
            </div>
            {reasonLabel && (
              <p className="text-[11px] text-muted-foreground leading-relaxed">{reasonLabel}</p>
            )}
          </div>
        ) : metric.unit === 'currency' ? (
          hasMultiCurrency ? (
            <div className="space-y-2">
              {metric.currency_values!.map((item) => (
                <div key={item.currency} className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[22px] font-semibold tracking-tight text-foreground leading-none">
                      {formatReportCurrency(language, item.value, item.currency)}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-medium px-1.5 py-0">
                      {item.currency}
                    </Badge>
                  </div>
                  <div>{renderTrend(item.change_percent, item.trend_direction)}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1">
              <div className="text-[26px] font-semibold tracking-tight text-foreground leading-none">
                —
              </div>
              {reasonLabel && (
                <p className="text-[11px] text-muted-foreground">{reasonLabel}</p>
              )}
            </div>
          )
        ) : (
          <div className="space-y-1.5">
            <div className="text-[26px] font-semibold tracking-tight text-foreground leading-none">
              {formatMetricScalar(language, metric)}
            </div>
            <div>{renderTrend(metric.change_percent, metric.trend_direction)}</div>
            {reasonLabel && metric.value === null && (
              <p className="text-[11px] text-muted-foreground">{reasonLabel}</p>
            )}
          </div>
        )}

        {metric.missing_count > 0 && (
          <div className="pt-1 border-t border-border/60">
            <span className="text-[11px] text-amber-600 dark:text-amber-400">
              {reportText(language, '{count} records missing dates/amounts', {
                count: formatReportNumber(language, metric.missing_count, 0),
              })}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
