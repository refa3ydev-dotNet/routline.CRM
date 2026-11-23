"use client"

import * as React from "react"

import { applicationText } from "@/lib/application-i18n"
import { DealsPipelineChart } from "./DealsPipelineChart"
import { StatusDonut } from "./StatusDonut"
import type { DashboardData } from "./useDashboardData"
import {
  DashboardCard,
  DashboardChartSkeleton,
  DashboardRestricted,
  DashboardSectionError,
} from "./DashboardCardShell"
import { ChartFilterDropdown } from "./ChartFilterDropdown"
import { useDateFilter } from "./DateFilterContext"

export function ChartsRowSkeleton({ language = "en" }: { language?: string }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <DashboardCard
          key={i}
          title={applicationText(language, "Loading...")}
          bodyClassName="p-3"
        >
          <DashboardChartSkeleton />
        </DashboardCard>
      ))}
    </div>
  )
}

export function ChartsRow({
  data,
  language = "en",
  dir = "ltr",
}: {
  data: DashboardData
  language?: string
  dir?: "ltr" | "rtl"
}) {
  const {
    effectiveRanges,
    setLocalRange,
    customRanges,
    setCustomRange,
  } = useDateFilter()

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      {/* ------------- Pipeline chart card ------------- */}
      <DashboardCard
        title={applicationText(language, "Deals Pipeline Overview")}
        count={data.pipelineChartState === "ready" ? data.activeTotal : undefined}
        language={language}
        actions={
          data.pipelineChartState === "ready" ? (
            <ChartFilterDropdown
              label={applicationText(language, "Deals Pipeline date range")}
              value={effectiveRanges.deals}
              onChange={(v) => setLocalRange("deals", v)}
              customRange={customRanges.deals ?? undefined}
              onCustomRangeChange={(r) => setCustomRange("deals", r)}
              disabled={data.chartsStatus.deals.loading}
              language={language}
              dir={dir}
            />
          ) : undefined
        }
        bodyClassName="p-3 pt-1"
        bodyFlex={false}
      >
        {data.pipelineChartState === "forbidden" ? (
          <DashboardRestricted compact language={language} />
        ) : data.chartsStatus.deals.loading ? (
          <DashboardChartSkeleton />
        ) : data.chartsStatus.deals.error ? (
          <DashboardSectionError
            compact
            message={applicationText(language, "Failed to update chart.")}
            onRetry={data.chartsStatus.deals.retry}
            language={language}
          />
        ) : (
          <DealsPipelineChart
            activeStages={data.activeStages}
            activeTotal={data.activeTotal}
            language={language}
          />
        )}
      </DashboardCard>

      {/* ------------- Tasks by Type donut card ------------- */}
      <DashboardCard
        title={applicationText(language, "Tasks by Type")}
        count={data.taskTypesChartState === "ready" ? data.taskTypeTotal : undefined}
        language={language}
        actions={
          data.taskTypesChartState === "ready" ? (
            <ChartFilterDropdown
              label={applicationText(language, "Tasks by Type date range")}
              value={effectiveRanges.tasks}
              onChange={(v) => setLocalRange("tasks", v)}
              customRange={customRanges.tasks ?? undefined}
              onCustomRangeChange={(r) => setCustomRange("tasks", r)}
              disabled={data.chartsStatus.tasks.loading}
              language={language}
              dir={dir}
            />
          ) : undefined
        }
        bodyClassName="p-3 pt-1"
        bodyFlex={false}
      >
        {data.taskTypesChartState === "forbidden" ? (
          <DashboardRestricted compact language={language} />
        ) : data.chartsStatus.tasks.loading ? (
          <DashboardChartSkeleton />
        ) : data.chartsStatus.tasks.error ? (
          <DashboardSectionError
            compact
            message={applicationText(language, "Failed to update chart.")}
            onRetry={data.chartsStatus.tasks.retry}
            language={language}
          />
        ) : (
          <StatusDonut
            data={data.taskTypeSlices}
            total={data.taskTypeTotal}
            centerLabel={applicationText(language, "Total Tasks")}
            emptyTitle={applicationText(language, "No open tasks in this period")}
            emptyDescription={applicationText(
              language,
              "Open tasks created in this period will be shown here."
            )}
            language={language}
          />
        )}
      </DashboardCard>

      {/* ------------- Tickets by Status donut card ------------- */}
      <DashboardCard
        title={applicationText(language, "Tickets by Status")}
        count={data.ticketStatusesChartState === "ready" ? data.ticketStatusTotal : undefined}
        language={language}
        actions={
          data.ticketStatusesChartState === "ready" ? (
            <ChartFilterDropdown
              label={applicationText(language, "Tickets by Status date range")}
              value={effectiveRanges.tickets}
              onChange={(v) => setLocalRange("tickets", v)}
              customRange={customRanges.tickets ?? undefined}
              onCustomRangeChange={(r) => setCustomRange("tickets", r)}
              disabled={data.chartsStatus.tickets.loading}
              language={language}
              dir={dir}
            />
          ) : undefined
        }
        bodyClassName="p-3 pt-1"
        bodyFlex={false}
      >
        {data.ticketStatusesChartState === "forbidden" ? (
          <DashboardRestricted compact language={language} />
        ) : data.chartsStatus.tickets.loading ? (
          <DashboardChartSkeleton />
        ) : data.chartsStatus.tickets.error ? (
          <DashboardSectionError
            compact
            message={applicationText(language, "Failed to update chart.")}
            onRetry={data.chartsStatus.tickets.retry}
            language={language}
          />
        ) : (
          <StatusDonut
            data={data.ticketStatusSlices}
            total={data.ticketStatusTotal}
            centerLabel={applicationText(language, "Total Tickets")}
            emptyTitle={applicationText(language, "No tickets in this period")}
            emptyDescription={applicationText(
              language,
              "Tickets created in this period will be shown here."
            )}
            language={language}
          />
        )}
      </DashboardCard>
    </div>
  )
}
