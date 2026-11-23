"use client"

import * as React from "react"
import { AlertCircle, RotateCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { applicationText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"

import {
  DashboardPageHeader,
  DashboardPageHeaderSkeleton,
} from "./DashboardPageHeader"
import { KpiCardsRow, KpiCardsRowSkeleton } from "./KpiCardsRow"
import { ChartsRow, ChartsRowSkeleton } from "./ChartsRow"
import { OverdueTable, OverdueTableSkeleton } from "./OverdueTable"
import { RecentTasksTable, RecentTasksTableSkeleton } from "./RecentTasksTable"
import {
  DEFAULT_PERIOD,
  useDashboardData,
} from "./useDashboardData"
import { DateFilterProvider, useDateFilter } from "./DateFilterContext"

function DashboardViewInner() {
  const { language, dir } = useSettingsLanguage()
  const { globalRange, setGlobalRange } = useDateFilter()
  const data = useDashboardData(globalRange, language)

  const hasInitialError = !data.loading && data.error && data.authorizationRevision === null

  return (
    <div lang={language} dir={dir} className="h-full overflow-y-auto bg-muted/50">
      <div className="flex w-full flex-col gap-4 px-4 py-5 sm:px-6 sm:py-6">
        {data.loading ? (
          <DashboardPageHeaderSkeleton />
        ) : hasInitialError ? null : (
          <DashboardPageHeader
            period={globalRange}
            onPeriodChange={setGlobalRange}
            onCreated={data.refetch}
            language={language}
            dir={dir}
          />
        )}

        {data.error && !hasInitialError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-[13px] text-destructive"
          >
            <span className="flex items-center gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {serviceErrorText(
                language,
                data.error,
                applicationText(language, "Failed to load dashboard data.")
              )}
            </span>
            <Button variant="outline" size="sm" onClick={data.refetch} className="h-7 gap-1 text-[12px]">
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              {applicationText(language, "Retry")}
            </Button>
          </div>
        )}

        {hasInitialError ? (
          <Card className="border border-destructive/30 shadow-sm">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 rounded-full bg-destructive/10 p-3 text-destructive">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mb-1 text-base font-bold text-foreground">
                {applicationText(language, "Dashboard Error")}
              </h2>
              <p className="mb-4 max-w-md text-[13px] text-muted-foreground">
                {serviceErrorText(
                  language,
                  data.error,
                  applicationText(language, "Failed to load dashboard data. Please try again.")
                )}
              </p>
              <Button variant="outline" size="sm" onClick={data.refetch} className="gap-1.5">
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                {applicationText(language, "Try again")}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {data.loading ? (
              <KpiCardsRowSkeleton />
            ) : (
              <KpiCardsRow data={data} language={language} dir={dir} />
            )}

            {data.loading ? (
              <ChartsRowSkeleton language={language} />
            ) : (
              <ChartsRow data={data} language={language} dir={dir} />
            )}

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div>
                {data.loading ? (
                  <OverdueTableSkeleton />
                ) : (
                  <OverdueTable
                    data={data}
                    onTaskChange={data.refetch}
                    language={language}
                    dir={dir}
                  />
                )}
              </div>
              <div>
                {data.loading ? (
                  <RecentTasksTableSkeleton />
                ) : (
                  <RecentTasksTable
                    data={data}
                    onTaskChange={data.refetch}
                    language={language}
                    dir={dir}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function DashboardView() {
  return (
    <DateFilterProvider defaultPeriod={DEFAULT_PERIOD}>
      <DashboardViewInner />
    </DateFilterProvider>
  )
}
