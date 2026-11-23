'use client'

import React from 'react'
import { CalendarIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import {
  formatReportDate,
  REPORT_GROUP_BY_LABELS,
  REPORT_PRESET_LABELS,
  reportText,
} from '@/lib/reports-i18n'
import { cn } from '@/lib/utils'
import type { ReportGroupBy, ReportPreset } from '@/services/reports'

interface ReportsDateRangeProps {
  preset: ReportPreset
  fromDate?: string
  toDate?: string
  groupBy: ReportGroupBy
  onChange: (next: {
    preset?: ReportPreset
    fromDate?: string
    toDate?: string
    groupBy?: ReportGroupBy
  }) => void
}

const PRESETS: ReportPreset[] = [
  'this_month',
  'last_month',
  'this_quarter',
  'last_quarter',
  'this_year',
  'last_year',
  'custom',
]

const GROUP_BYS: ReportGroupBy[] = ['auto', 'day', 'week', 'month']

function parseDate(iso?: string): Date | undefined {
  if (!iso) return undefined
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return undefined
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function ReportsDateRange({
  preset,
  fromDate,
  toDate,
  groupBy,
  onChange,
}: ReportsDateRangeProps) {
  const { language, dir } = useSettingsLanguage()
  const [fromOpen, setFromOpen] = React.useState(false)
  const [toOpen, setToOpen] = React.useState(false)

  const from = parseDate(fromDate)
  const to = parseDate(toDate)

  return (
    <div className="flex flex-wrap items-center gap-2" dir={dir}>
      <Select
        value={preset}
        onValueChange={(value) => {
          const nextPreset = value as ReportPreset
          if (nextPreset === 'custom') {
            const today = new Date()
            const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
            onChange({
              preset: 'custom',
              fromDate: fromDate || toIsoDate(monthStart),
              toDate: toDate || toIsoDate(today),
            })
          } else {
            onChange({ preset: nextPreset, fromDate: undefined, toDate: undefined })
          }
        }}
        dir={dir}
      >
        <SelectTrigger className="w-[155px] h-9 text-[13px] cursor-pointer" aria-label={reportText(language, 'Date Range')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent dir={dir}>
          {PRESETS.map((p) => (
            <SelectItem key={p} value={p} className="cursor-pointer">
              {reportText(language, REPORT_PRESET_LABELS[p])}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Popover open={fromOpen} onOpenChange={setFromOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'w-[135px] justify-start h-9 text-[13px] font-normal text-start cursor-pointer',
                  !from && 'text-muted-foreground'
                )}
              >
                <CalendarIcon className="me-2 h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {fromDate ? formatReportDate(language, fromDate) : reportText(language, 'From')}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start" dir={dir}>
              <Calendar
                mode="single"
                selected={from}
                onSelect={(date) => {
                  if (!date) return
                  const nextFrom = toIsoDate(date)
                  onChange({
                    preset: 'custom',
                    fromDate: nextFrom,
                    toDate: toDate && nextFrom > toDate ? nextFrom : toDate || nextFrom,
                  })
                  setFromOpen(false)
                }}
              />
            </PopoverContent>
          </Popover>

          <span className="text-muted-foreground text-[12px]">{reportText(language, 'to')}</span>

          <Popover open={toOpen} onOpenChange={setToOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'w-[135px] justify-start h-9 text-[13px] font-normal text-start cursor-pointer',
                  !to && 'text-muted-foreground'
                )}
              >
                <CalendarIcon className="me-2 h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {toDate ? formatReportDate(language, toDate) : reportText(language, 'To')}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start" dir={dir}>
              <Calendar
                mode="single"
                selected={to}
                onSelect={(date) => {
                  if (!date) return
                  const nextTo = toIsoDate(date)
                  onChange({
                    preset: 'custom',
                    fromDate: fromDate && nextTo < fromDate ? nextTo : fromDate || nextTo,
                    toDate: nextTo,
                  })
                  setToOpen(false)
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
      )}

      <Select
        value={groupBy}
        onValueChange={(value) => onChange({ groupBy: value as ReportGroupBy })}
        dir={dir}
      >
        <SelectTrigger className="w-[115px] h-9 text-[13px] cursor-pointer" aria-label={reportText(language, 'Granularity')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent dir={dir}>
          {GROUP_BYS.map((g) => (
            <SelectItem key={g} value={g} className="cursor-pointer">
              {reportText(language, REPORT_GROUP_BY_LABELS[g])}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
