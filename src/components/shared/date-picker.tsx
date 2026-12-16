"use client"

import * as React from "react"
import { format } from "date-fns"
import { CalendarIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

interface DatePickerProps {
  dir?: "ltr" | "rtl"
  locale?: React.ComponentProps<typeof Calendar>["locale"]
  "aria-label"?: string
  value?: string
  onChange?: (date: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  invalid?: boolean
}

function DatePicker({
  dir,
  locale,
  "aria-label": ariaLabel,
  value,
  onChange,
  placeholder = "mm/dd/yyyy",
  className,
  disabled,
  invalid,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)

  const parsedDate = React.useMemo(() => {
    if (!value) return undefined
    const d = new Date(value + "T00:00:00")
    return isNaN(d.getTime()) ? undefined : d
  }, [value])

  const handleSelect = (date: Date | undefined) => {
    if (date) {
      const iso = format(date, "yyyy-MM-dd")
      onChange?.(iso)
      setOpen(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div className="relative">
          <Input
            dir="ltr"
            aria-label={ariaLabel}
            aria-invalid={invalid || undefined}
            aria-haspopup="dialog"
            aria-expanded={open}
            readOnly
            value={parsedDate ? format(parsedDate, "MM/dd/yyyy") : ""}
            placeholder={placeholder}
            disabled={disabled}
            className={cn(
              "border-border focus-visible:ring-primary text-[13px] cursor-pointer",
              dir === "rtl" ? "pl-9" : "pr-9",
              !parsedDate && "text-muted-foreground",
              invalid && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20",
              className
            )}
            onClick={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
                event.preventDefault()
                setOpen(true)
              }
            }}
          />
          <CalendarIcon className="absolute end-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        </div>
      </PopoverTrigger>
      <PopoverContent dir={dir} className="w-auto p-0" align="start" sideOffset={4}>
        <Calendar
          dir={dir}
          locale={locale}
          mode="single"
          selected={parsedDate}
          onSelect={handleSelect}
        />
      </PopoverContent>
    </Popover>
  )
}

export { DatePicker }
