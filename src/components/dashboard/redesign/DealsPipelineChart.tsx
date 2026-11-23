"use client"

import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts"

import { ChartContainer } from "@/components/ui/chart"
import { applicationPlural, applicationText, formatCount } from "@/lib/application-i18n"
import { DashboardEmpty } from "./DashboardCardShell"
import type { SliceDatum } from "./useDashboardData"

function StageTooltip({
  active,
  payload,
  language = "en",
}: {
  active?: boolean
  payload?: Array<{ payload?: { name?: string; value?: number } }>
  language?: string
}) {
  if (!active || !payload?.length) return null
  const entry = payload[0]?.payload
  const value = entry?.value ?? 0
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-md">
      <span className="font-semibold text-foreground">{entry?.name}</span>
      <span className="ms-2 tabular-nums text-muted-foreground">
        {applicationPlural(language, value, {
          one: "{count} deal",
          other: "{count} deals",
        })}
      </span>
    </div>
  )
}

export function DealsPipelineChart({
  activeStages,
  activeTotal,
  language = "en",
}: {
  activeStages: SliceDatum[]
  activeTotal: number
  language?: string
}) {
  const hasActive = activeTotal > 0

  if (!hasActive) {
    return (
      <DashboardEmpty
        compact
        title={applicationText(language, "No deals in this period")}
        description={applicationText(language, "Deals created in this period will be shown here.")}
      />
    )
  }

  const maxCount = Math.max(1, ...activeStages.map((s) => s.count))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 lg:flex-row">
        <div dir="ltr" className="h-[190px] w-full min-w-0 shrink-0 lg:w-[55%]">
          <ChartContainer config={{}} className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={activeStages.map((s) => ({
                  name: s.label,
                  value: s.count,
                  fill: s.color,
                }))}
                layout="vertical"
                margin={{ top: 0, right: 8, bottom: 0, left: 0 }}
                barCategoryGap="22%"
              >
                <XAxis type="number" hide domain={[0, maxCount]} tick={{ fontSize: 12 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={104}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                />
                <RechartsTooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.5)" }}
                  content={<StageTooltip language={language} />}
                />
                <Bar dataKey="value" isAnimationActive={false} radius={[0, 4, 4, 0]}>
                  {activeStages.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        </div>

        <ul className="flex min-w-0 shrink-0 flex-col gap-1.5 self-start px-4 lg:w-[45%] lg:pe-6">
          {activeStages.map((slice) => {
            const pct =
              activeTotal > 0 ? Math.round((slice.count / activeTotal) * 100) : 0
            return (
              <li
                key={slice.key}
                className="flex min-w-0 items-center justify-between gap-2"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-[11px] font-medium text-muted-foreground">
                    {slice.label}
                  </span>
                </span>
                <span className="shrink-0 text-end text-[11px] font-semibold tabular-nums text-foreground">
                  {formatCount(language, slice.count)}
                  <span className="ms-0.5 text-muted-foreground">
                    ({formatCount(language, pct)}%)
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
