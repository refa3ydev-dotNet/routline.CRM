'use client'

import { useEffect } from 'react'
import { reportError } from '@/lib/error-reporter'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { displayText } from '@/lib/application-i18n'

export default function DealsError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    reportError('Deals', error)
  }, [error])

  const { language, dir } = useSettingsLanguage()
  const text = (value: string) => displayText({ language }, value)

  return (
    <div dir={dir} lang={language} className="flex flex-col items-center justify-center min-h-[400px] p-8">
      <h2 className="text-lg font-semibold text-foreground mb-2">{text('Deals Error')}</h2>
      <p className="text-sm text-muted-foreground mb-4">
        {text('Failed to load deals. Please try again.')}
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
