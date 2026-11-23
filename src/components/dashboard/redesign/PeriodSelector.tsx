"use client"

import * as React from "react"
import { CalendarDays } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { applicationText } from "@/lib/application-i18n"

import {
  PERIOD_PRESETS,
  formatPeriodRange,
  resolvePeriodWindow,
  type DashboardPeriod,
} from "./useDashboardData"

/**
 * Date-range selector for the global dashboard filter.
 * Excludes "Custom Range" which is available per-chart.
 */
export function PeriodSelector({
  value,
  onChange,
  language = "en",
  dir = "ltr",
  size = "default",
  className,
}: {
  value: DashboardPeriod
  onChange: (value: DashboardPeriod) => void
  language?: string
  dir?: "ltr" | "rtl"
  size?: "default" | "sm"
  className?: string
}) {
  const rangeLabel = React.useMemo(
    () => formatPeriodRange(value, resolvePeriodWindow(value), language),
    [value, language]
  )

  const presets = PERIOD_PRESETS.filter((p) => p.value !== "custom")

  return (
    <Select value={value} onValueChange={(v) => onChange(v as DashboardPeriod)}>
      <SelectTrigger
        size={size}
        className={className}
        aria-label={applicationText(language, "Date range")}
      >
        <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <SelectValue>{rangeLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end" dir={dir}>
        {presets.map((preset) => (
          <SelectItem key={preset.value} value={preset.value}>
            {applicationText(language, preset.label)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
