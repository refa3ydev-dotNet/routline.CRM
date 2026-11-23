'use client'

import { useEffect } from 'react'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { displayText } from '@/lib/application-i18n'
import { reportError } from '@/lib/error-reporter'

export default function DocumentsError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { language, dir } = useSettingsLanguage()
  const text = (value: string) => displayText({ language }, value)

  useEffect(() => {
    reportError('Documents', error)
  }, [error])

  return (
    <div
      lang={language}
      dir={dir}
      className="flex flex-col items-center justify-center min-h-[400px] p-8"
    >
      <h2 className="text-lg font-semibold text-foreground mb-2">
        {text('Documents Error')}
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        {text('Failed to load documents. Please try again.')}
      </p>
      <button
        onClick={reset}
        className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
      >
        {text('Try again')}
      </button>
    </div>
  )
}
