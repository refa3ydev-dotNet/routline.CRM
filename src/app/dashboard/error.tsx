'use client'

import { useEffect } from 'react'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { applicationText } from '@/lib/application-i18n'
import { reportError } from '@/lib/error-reporter'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { language, dir } = useSettingsLanguage()

  useEffect(() => {
    reportError('Dashboard', error)
  }, [error])

  return (
    <div
      lang={language}
      dir={dir}
      className="flex min-h-[400px] flex-col items-center justify-center p-8"
    >
      <h2 className="mb-2 text-lg font-semibold text-foreground">
        {applicationText(language, 'Dashboard Error')}
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        {applicationText(language, 'Failed to load dashboard data. Please try again.')}
      </p>
      <button
        onClick={reset}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {applicationText(language, 'Try again')}
      </button>
    </div>
  )
}
