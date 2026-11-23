'use client'

import { useEffect } from 'react'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { reportError } from '@/lib/error-reporter'
import { reportText } from '@/lib/reports-i18n'

export default function ReportsError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { language, dir } = useSettingsLanguage()

  useEffect(() => {
    reportError('Reports', error)
  }, [error])

  return (
    <div dir={dir} lang={language} className="flex flex-col items-center justify-center min-h-[400px] p-8">
      <h2 className="text-lg font-semibold text-foreground mb-2">
        {reportText(language, 'Failed to load report')}
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        {error?.message || reportText(language, 'Failed to load report')}
      </p>
      <button
        onClick={reset}
        className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors cursor-pointer"
      >
        {reportText(language, 'Try again')}
      </button>
    </div>
  )
}
