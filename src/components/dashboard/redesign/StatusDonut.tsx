"use client"

import * as React from "react"
import { PieChart, Pie, Cell } from "recharts"

import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart"
import { formatCount } from "@/lib/application-i18n"
import { DashboardEmpty } from "./DashboardCardShell"
import type { SliceDatum } from "./useDashboardData"

export function StatusDonut({
  data,
  total,
  centerLabel,
  emptyTitle,
  emptyDescription,
  language = "en",
}: {
  data: SliceDatum[]
  total: number
  centerLabel: string
  emptyTitle: string
  emptyDescription: string
  language?: string
}) {
  if (total <= 0) {
    return (
      <DashboardEmpty compact title={emptyTitle} description={emptyDescription} />
    )
  }

  const chartData = data
    .filter((slice) => slice.count > 0)
    .map((slice) => ({
      name: slice.label,
      value: slice.count,
      fill: slice.color,
    }))

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div dir="ltr" className="relative h-[170px] w-full shrink-0 sm:w-[170px]">
        <ChartContainer config={{}} className="h-full w-full">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={78}
              paddingAngle={3}
              isAnimationActive={false}
              stroke="none"
            >
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
            </Pie>
            <ChartTooltipContent />
          </PieChart>
        </ChartContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[20px] font-bold tabular-nums text-foreground">
            {formatCount(language, total)}
          </span>
          <span className="text-[11px] text-muted-foreground">{centerLabel}</span>
        </div>
      </div>

      <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
        {data.map((slice) => {
          const pct = total > 0 ? Math.round((slice.count / total) * 100) : 0
          return (
            <li key={slice.key} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="truncate text-[13px] font-medium text-muted-foreground">
                  {slice.label}
                </span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground">
                {formatCount(language, slice.count)}
                <span className="ms-1.5 text-muted-foreground">
                  ({formatCount(language, pct)}%)
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
