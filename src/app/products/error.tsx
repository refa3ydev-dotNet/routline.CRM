'use client'

import { useEffect } from 'react'
import { reportError } from '@/lib/error-reporter'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { displayText } from '@/lib/application-i18n'

export default function ProductsError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { language, dir } = useSettingsLanguage()
  const text = (key: string) => displayText({ language }, key)

  useEffect(() => {
    reportError('Products', error)
  }, [error])

  return (
    <div dir={dir} className="flex flex-col items-center justify-center min-h-[400px] p-8 text-center">
      <h2 className="text-lg font-semibold text-foreground mb-2">
        {text('Products Error')}
      </h2>
      <p className="text-sm text-muted-foreground mb-4 max-w-md">
        {language === 'ar'
          ? 'تعذّر تحميل المنتجات. يرجى إعادة المحاولة.'
          : 'Failed to load products. Please try again.'}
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
