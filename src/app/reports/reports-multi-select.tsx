'use client'

import React from 'react'
import { ChevronDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'

export interface MultiSelectOption {
  value: string
  label: string
}

interface ReportsMultiSelectProps {
  label: string
  options: Array<string | MultiSelectOption>
  selected: string[]
  onChange: (selected: string[]) => void
  placeholder?: string
}

export function ReportsMultiSelect({
  label,
  options,
  selected,
  onChange,
  placeholder,
}: ReportsMultiSelectProps) {
  const { language, dir } = useSettingsLanguage()
  const [open, setOpen] = React.useState(false)

  const normalized: MultiSelectOption[] = React.useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  )

  const toggleOption = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((s) => s !== val))
    } else {
      onChange([...selected, val])
    }
  }

  const clearAll = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange([])
  }

  const summary =
    selected.length === 0
      ? placeholder || label
      : selected.length === 1
        ? normalized.find((o) => o.value === selected[0])?.label ?? selected[0]
        : language === 'ar'
          ? `${selected.length} محدد`
          : `${selected.length} selected`

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={label}
          className="w-full justify-between h-9 text-[13px] font-normal text-foreground cursor-pointer"
        >
          <span className="truncate text-start">{summary}</span>
          <div className="flex items-center gap-1 shrink-0 ms-1">
            {selected.length > 0 && (
              <X
                className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground"
                onClick={clearAll}
              />
            )}
            <ChevronDown className="h-3.5 w-3.5 opacity-50" />
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[200px] p-0" align="start" dir={dir}>
        <div className="max-h-60 overflow-auto p-2 space-y-0.5">
          {normalized.length === 0 ? (
            <div className="px-2 py-2 text-xs text-muted-foreground text-center">
              {language === 'ar' ? 'لا توجد خيارات' : 'No options'}
            </div>
          ) : (
            normalized.map((option) => (
              <label
                key={option.value}
                className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-[13px] cursor-pointer hover:bg-accent"
              >
                <Checkbox
                  checked={selected.includes(option.value)}
                  onCheckedChange={() => toggleOption(option.value)}
                />
                <span className="text-foreground truncate">{option.label}</span>
              </label>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
