'use client'

import React from 'react'
import { AlertCircle, Lock } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { reportReasonLabel, reportText } from '@/lib/reports-i18n'
import { cn } from '@/lib/utils'

interface ReportsChartCardProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
  action?: React.ReactNode
  loading?: boolean
  unavailableReason?: string | null
  empty?: boolean
  emptyLabel?: string
}

export function ReportsChartCard({
  title,
  description,
  children,
  className,
  action,
  loading = false,
  unavailableReason = null,
  empty = false,
  emptyLabel,
}: ReportsChartCardProps) {
  const { language, dir } = useSettingsLanguage()
  const reasonText = reportReasonLabel(language, unavailableReason)

  return (
    <Card className={cn('bg-card border border-border rounded-xl shadow-none', className)} dir={dir}>
      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2 space-y-0">
        <div className="space-y-0.5 min-w-0">
          <CardTitle className="text-[15px] font-semibold tracking-tight text-foreground truncate">
            {title}
          </CardTitle>
          {description && (
            <CardDescription className="text-[12px] text-muted-foreground">
              {description}
            </CardDescription>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </CardHeader>
      <CardContent className="pt-2">
        {loading ? (
          <div className="h-[240px] rounded-lg bg-muted/40 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
            {reportText(language, 'Loading report…')}
          </div>
        ) : unavailableReason ? (
          <div className="h-[220px] rounded-lg border border-dashed border-border flex flex-col items-center justify-center gap-2 text-center px-4">
            {unavailableReason === 'permission_denied' ? (
              <Lock className="w-6 h-6 text-muted-foreground" />
            ) : (
              <AlertCircle className="w-6 h-6 text-muted-foreground" />
            )}
            <p className="text-xs text-muted-foreground max-w-sm">{reasonText}</p>
          </div>
        ) : empty ? (
          <div className="h-[220px] rounded-lg border border-dashed border-border flex items-center justify-center text-center px-4">
            <p className="text-xs text-muted-foreground">
              {emptyLabel || reportText(language, 'No data available for current filters.')}
            </p>
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}
