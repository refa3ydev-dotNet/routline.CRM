'use client'

import React from 'react'
import { AlertCircle, RefreshCw, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { reportText } from '@/lib/reports-i18n'
import type { ServiceError } from '@/lib/types/crm'

interface ReportSectionBodyProps {
  loading: boolean
  refreshing: boolean
  isForbidden: boolean
  error: ServiceError | null
  onRetry: () => void
  children: React.ReactNode
}

export function ReportSectionBody({
  refreshing,
  isForbidden,
  error,
  onRetry,
  children,
}: ReportSectionBodyProps) {
  const { language, dir } = useSettingsLanguage()

  if (isForbidden) {
    return (
      <div
        dir={dir}
        className="rounded-xl border border-border bg-card p-10 text-center max-w-lg mx-auto my-8"
      >
        <ShieldAlert className="w-10 h-10 text-destructive mx-auto mb-3" />
        <h2 className="text-base font-semibold mb-1">
          {reportText(language, 'No permission to view reports')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {reportText(
            language,
            'You need reports access and at least one readable CRM module to view this section.'
          )}
        </p>
      </div>
    )
  }

  return (
    <div dir={dir} className="space-y-4">
      {refreshing && (
        <div className="flex items-center justify-end text-xs text-muted-foreground gap-1.5">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>{reportText(language, 'Refreshing…')}</span>
        </div>
      )}

      {error && !isForbidden && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error.message || reportText(language, 'Failed to load report')}</span>
          </div>
          <Button variant="outline" size="sm" onClick={onRetry}>
            {reportText(language, 'Try again')}
          </Button>
        </div>
      )}

      {children}
    </div>
  )
}
