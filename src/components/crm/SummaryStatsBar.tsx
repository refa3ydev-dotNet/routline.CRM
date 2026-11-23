"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { formatCount, type CrmDisplayProps } from "@/lib/application-i18n"

export interface SummaryStat<T = unknown> {
  key: string
  label: string
  color?: string
  filterFn: (item: T) => boolean
  displayValue?: (data: T[]) => string
}

interface SummaryStatsBarProps<T> extends CrmDisplayProps {
  data: T[]
  stats: SummaryStat<T>[]
  activeFilter: string | null
  onFilterChange: (key: string | null) => void
  className?: string
}

export function SummaryStatsBar<T>({
  data,
  stats,
  activeFilter,
  onFilterChange,
  className,
  language = 'en',
  dir,
}: SummaryStatsBarProps<T>) {
  const statValues = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const stat of stats) {
      const count = data.filter(stat.filterFn).length
      map.set(stat.key, stat.displayValue ? stat.displayValue(data) : formatCount(language, count))
    }
    return map
  }, [data, stats, language])

  return (
    <div
      dir={dir}
      className={cn(
        "flex items-center gap-2 px-4 py-2.5 bg-background border-b border-border overflow-x-auto",
        className
      )}
    >
      {stats.map((stat) => {
        const isActive = activeFilter === stat.key
        const value = statValues.get(stat.key) ?? "0"
        const hasWarning = stat.color === "text-badge-warning-text"
        const hasDanger = stat.color === "text-destructive"

        return (
          <React.Fragment key={stat.key}>
            <button
              onClick={() => onFilterChange(isActive ? null : stat.key)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium transition-all shrink-0 cursor-pointer border",
                isActive
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : hasWarning
                    ? "bg-status-warning/10 text-status-warning border-status-warning/20 hover:bg-status-warning/20"
                    : hasDanger
                      ? "bg-status-danger/10 text-status-danger border-status-danger/20 hover:bg-status-danger/20"
                      : "bg-background text-foreground border-border hover:bg-muted dark:bg-white/5 dark:border-white/10 dark:text-white/80"
              )}
            >
              <span
                className={cn(
                  "font-bold text-sm tabular-nums",
                  isActive
                    ? "text-primary-foreground"
                    : hasWarning
                      ? "text-status-warning"
                      : hasDanger
                        ? "text-status-danger"
                        : "text-foreground dark:text-white"
                )}
              >
                {value}
              </span>
              <span className="opacity-70">{stat.label}</span>
            </button>
          </React.Fragment>
        )
      })}
    </div>
  )
}
