'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { Download, Loader2, ShieldAlert, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { ReportsSidebar } from '@/components/reports/ReportsSidebar'
import { reportText, REPORT_SECTION_TITLES } from '@/lib/reports-i18n'
import type { ReportSectionKey } from '@/services/reports'
import { ReportsFilterProvider, useReportsFilters } from '@/app/reports/reports-filters'

interface ReportsPageShellProps {
  section: ReportSectionKey
  children: React.ReactNode
  onSelectSection?: (tab: ReportSectionKey, href: string) => void
}

function ReportsShellInner({ section, children, onSelectSection }: ReportsPageShellProps) {
  const router = useRouter()
  const { language, dir } = useSettingsLanguage()
  const {
    activeTab,
    metadata,
    metadataError,
    permissionBanner,
    exporting,
    exportActiveReport,
    reloadMetadata,
  } = useReportsFilters()

  const currentSection = section || activeTab
  const title = reportText(language, REPORT_SECTION_TITLES[currentSection])

  const handleTabChange = (tab: ReportSectionKey, href: string) => {
    if (onSelectSection) {
      onSelectSection(tab, href)
    } else {
      router.push(href)
    }
  }

  const isGlobalForbidden = metadataError?.status === 403

  return (
    <div
      lang={language}
      dir={dir}
      className="flex flex-col h-full min-h-screen bg-background text-foreground"
    >
      <header className="h-[60px] shrink-0 border-b border-border px-6 flex items-center justify-between gap-4 bg-background">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-[18px] font-semibold tracking-tight truncate">{title}</h1>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-md font-medium shrink-0">
            {reportText(language, 'CRM Analytics')}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-2 text-xs font-medium cursor-pointer"
            disabled={exporting || isGlobalForbidden}
            onClick={() => void exportActiveReport()}
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{exporting ? reportText(language, 'Exporting…') : reportText(language, 'Export Report')}</span>
          </Button>
        </div>
      </header>

      {permissionBanner && !isGlobalForbidden && (
        <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between gap-3">
          <span>{reportText(language, 'Permissions changed. Refreshing access…')}</span>
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={reloadMetadata}>
            <RefreshCw className="w-3 h-3 me-1" />
            {reportText(language, 'Try again')}
          </Button>
        </div>
      )}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <ReportsSidebar
          activeTab={currentSection}
          onTabChange={handleTabChange}
          allowedSections={metadata?.allowed_sections}
        />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-[1400px] mx-auto">
            {isGlobalForbidden ? (
              <div className="rounded-xl border border-border bg-card p-10 text-center max-w-lg mx-auto mt-10">
                <ShieldAlert className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h2 className="text-base font-semibold mb-1">
                  {reportText(language, 'No permission to view reports')}
                </h2>
                <p className="text-sm text-muted-foreground mb-4">
                  {reportText(
                    language,
                    'You need reports access and at least one readable CRM module to view this section.'
                  )}
                </p>
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

export function ReportsPageShell(props: ReportsPageShellProps) {
  return (
    <ReportsFilterProvider key={props.section} initialTab={props.section}>
      <ReportsShellInner {...props} />
    </ReportsFilterProvider>
  )
}
