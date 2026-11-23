"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import {
  startOfMonth,
  endOfMonth,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  startOfWeek,
  endOfWeek,
  addDays,
} from "date-fns"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { applicationText, formatCount } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"

interface CustomRangePickerProps {
  value: { from: Date | undefined; to: Date | undefined }
  onChange: (value: { from: Date | undefined; to: Date | undefined }) => void
  placeholder?: string
  disabled?: boolean
  language?: string
  dir?: "ltr" | "rtl"
  onApplied?: () => void
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

export function CustomRangePicker({
  value,
  onChange,
  placeholder,
  disabled,
  language = "en",
  dir = "ltr",
  onApplied,
}: CustomRangePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [hoveredDate, setHoveredDate] = React.useState<Date | undefined>()
  const [viewMonth, setViewMonth] = React.useState(() =>
    value.from ? startOfMonth(value.from) : startOfMonth(new Date())
  )

  const locale = language === "ar" ? "ar-EG-u-nu-latn" : "en-US"
  const monthYearFormatter = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }),
    [locale]
  )
  const shortDateFormatter = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" }),
    [locale]
  )

  const from = value.from
  const to = value.to

  const daysInMonth = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth))
    const end = endOfWeek(endOfMonth(viewMonth))
    const days: Date[] = []
    let current = start
    while (current <= end) {
      days.push(current)
      current = addDays(current, 1)
    }
    return days
  }, [viewMonth])

  const isInRange = (day: Date) => {
    if (!from || !to) return false
    return day >= startOfDay(from) && day <= endOfDay(to)
  }

  const isSelected = (day: Date) => {
    if (!from) return false
    return isSameDay(day, from) || (to && isSameDay(day, to))
  }

  const isHovered = (day: Date) => {
    if (!from || to || !hoveredDate) return false
    return (
      (day >= startOfDay(from) && day <= endOfDay(hoveredDate)) ||
      (day >= startOfDay(hoveredDate) && day <= endOfDay(from))
    )
  }

  const handleDayClick = (day: Date) => {
    if (!from || (from && to)) {
      onChange({ from: day, to: undefined })
    } else if (!to && day >= from) {
      onChange({ from, to: day })
    } else if (day < from) {
      onChange({ from: day, to: undefined })
    }
  }

  const resolvedPlaceholder = placeholder ?? applicationText(language, "Custom Range")

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-9 w-[220px] justify-start text-start font-normal"
          disabled={disabled}
        >
          {value.from && value.to ? (
            <span className="truncate">
              {shortDateFormatter.format(value.from)} - {shortDateFormatter.format(value.to)}
            </span>
          ) : value.from ? (
            <span className="truncate">
              {applicationText(language, "From {date}", {
                date: shortDateFormatter.format(value.from),
              })}
            </span>
          ) : (
            <span className="text-muted-foreground">{resolvedPlaceholder}</span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0" align="end" sideOffset={5} dir={dir}>
        <div className="w-64 p-4">
          <div className="mb-3 flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMonth(subMonths(viewMonth, 1))}
              aria-label={applicationText(language, "Previous month")}
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </Button>
            <span className="text-sm font-medium capitalize">
              {monthYearFormatter.format(viewMonth)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMonth(addMonths(viewMonth, 1))}
              aria-label={applicationText(language, "Next month")}
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1 text-xs font-medium text-muted-foreground">
                {applicationText(language, day)}
              </div>
            ))}
            {daysInMonth.map((day) => {
              const isCurrentMonthDay = isSameMonth(day, viewMonth)
              const isToday = isSameDay(day, new Date())
              const inRange = isInRange(day)
              const selected = isSelected(day)
              const hovered = isHovered(day)

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => handleDayClick(day)}
                  onMouseEnter={() => {
                    if (from && !to) setHoveredDate(day)
                  }}
                  onMouseLeave={() => setHoveredDate(undefined)}
                  disabled={disabled || !isCurrentMonthDay}
                  className={cn(
                    "relative h-8 w-8 rounded-full text-sm font-medium tabular-nums transition-colors",
                    !isCurrentMonthDay && "text-muted-foreground/50",
                    isToday && !selected && "ring-1 ring-primary/50",
                    selected && "bg-primary text-primary-foreground",
                    inRange && !selected && "bg-primary/10",
                    hovered && "bg-primary/5",
                    "hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  )}
                >
                  {formatCount(language, day.getDate())}
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex gap-2 border-t pt-3">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => onChange({ from: undefined, to: undefined })}
            >
              {applicationText(language, "Clear")}
            </Button>
            <Button
              size="sm"
              className="flex-1"
              disabled={!from || !to}
              onClick={() => {
                setOpen(false)
                onApplied?.()
              }}
            >
              {applicationText(language, "Apply")}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function endOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(23, 59, 59, 999)
  return d
}
