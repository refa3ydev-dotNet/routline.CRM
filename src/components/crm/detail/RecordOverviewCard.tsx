"use client"

import * as React from "react"
import { displayLanguage, displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"

export interface OverviewSegment {
  key: string
  label: string
  count: number
  /** Any valid CSS color, e.g. `hsl(var(--status-info))`. */
  color: string
}

export interface OverviewStat {
  key: string
  label: string
  value: React.ReactNode
}

interface RecordOverviewCardProps extends CrmDisplayProps {
  segments: OverviewSegment[]
  stats?: OverviewStat[]
}

/**
 * "Top activities" breakdown + quick facts.
 *
 * Mirrors Pipedrive's Overview block: a compact horizontal bar chart instead
 * of a raw property dump, so the record's shape is readable at a glance.
 */
export function RecordOverviewCard({ segments, stats = [], language, dir }: RecordOverviewCardProps) {
  const max = Math.max(1, ...segments.map((s) => s.count))
  const total = segments.reduce((sum, s) => sum + s.count, 0)
  const display: CrmDisplayProps = { language, dir }
  // The count is formatted before the fill so Arabic gets Latin digits, as in the list footers.
  const totalLabel = displayText(
    display,
    total === 1 ? "{count} total activity" : "{count} total activities",
    { count: formatCount(displayLanguage(display), total) }
  )

  return (
    <div className="bg-background border border-border rounded-md shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-2">
        <h3 className="font-bold text-[15px] text-foreground">{displayText(display, "Overview")}</h3>
        <span className="text-[13px] text-muted-foreground">{totalLabel}</span>
      </div>

      <div className="px-4 py-4 space-y-3">
        <p className="text-[13px] font-semibold text-muted-foreground">
          {displayText(display, "Top activities")}
        </p>

        {segments.map((segment) => {
          const pct = segment.count === 0 ? 0 : Math.round((segment.count / max) * 100)
          return (
            <div key={segment.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] text-foreground">{segment.label}</span>
                <span className="text-[13px] tabular-nums text-muted-foreground">
                  {formatCount(displayLanguage(display), segment.count)}
                  <span className="ms-2 text-[12px]">{pct}%</span>
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${Math.max(segment.count === 0 ? 0 : 4, pct)}%`,
                    backgroundColor: segment.color,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>

      {stats.length > 0 ? (
        <div className="border-t border-border divide-y divide-border">
          {stats.map((stat) => (
            <div key={stat.key} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
              <span className="text-[13px] text-muted-foreground">{stat.label}</span>
              <span className="text-[13px] font-semibold text-foreground text-end">
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
