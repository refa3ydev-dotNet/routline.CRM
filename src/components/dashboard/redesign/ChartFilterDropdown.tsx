"use client"

import * as React from "react"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { applicationText } from "@/lib/application-i18n"

import { PERIOD_PRESETS, type DashboardPeriod } from "./useDashboardData"
import { CustomRangePicker } from "./CustomRangePicker"

interface ChartFilterDropdownProps {
  value: DashboardPeriod
  onChange: (value: DashboardPeriod) => void
  customRange?: { from: Date | undefined; to: Date | undefined }
  onCustomRangeChange?: (range: { from: Date | undefined; to: Date | undefined }) => void
  label?: string
  disabled?: boolean
  language?: string
  dir?: "ltr" | "rtl"
}

export function ChartFilterDropdown({
  value,
  onChange,
  customRange,
  onCustomRangeChange,
  label,
  disabled,
  language = "en",
  dir = "ltr",
}: ChartFilterDropdownProps) {
  const [isCustomOpen, setIsCustomOpen] = React.useState(false)

  const isCustom = value === "custom"

  const handleSelectChange = (newValue: DashboardPeriod) => {
    onChange(newValue)
    if (newValue === "custom") {
      setIsCustomOpen(true)
    } else {
      setIsCustomOpen(false)
    }
  }

  const presets = PERIOD_PRESETS.filter((p) => p.value !== "custom")

  return (
    <div className="flex items-center gap-2">
      <Select value={value} onValueChange={handleSelectChange} disabled={disabled}>
        <SelectTrigger
          className="w-[160px] min-w-0"
          aria-label={label || applicationText(language, "Date range")}
        >
          <SelectValue placeholder={applicationText(language, "Select period")} />
        </SelectTrigger>
        <SelectContent align="end" position="popper" dir={dir}>
          {presets.map((preset) => (
            <SelectItem key={preset.value} value={preset.value}>
              {applicationText(language, preset.label)}
            </SelectItem>
          ))}
          <SelectItem value="custom">{applicationText(language, "Custom Range")}</SelectItem>
        </SelectContent>
      </Select>

      {isCustom && (
        <Popover open={isCustomOpen} onOpenChange={setIsCustomOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex h-9 items-center gap-1 px-2 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
              aria-label={applicationText(language, "Custom date range")}
            >
              <span className="text-xs">{applicationText(language, "Custom")}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={5} className="p-0" dir={dir}>
            <CustomRangePicker
              value={{ from: customRange?.from, to: customRange?.to }}
              onChange={(range) => onCustomRangeChange?.(range)}
              placeholder={applicationText(language, "Select range")}
              language={language}
              dir={dir}
              onApplied={() => setIsCustomOpen(false)}
            />
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
