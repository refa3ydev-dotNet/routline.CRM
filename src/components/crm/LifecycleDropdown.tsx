"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLifecycleStages } from "@/hooks/use-lifecycle-stages"
import { ObjectType } from "@/lib/default-object-configs"
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface LifecycleDropdownProps extends CrmDisplayProps {
  value: string | null
  onChange: (value: string) => void
  className?: string
  size?: "sm" | "md"
  objectType?: ObjectType
  /** Pill fill for the trigger and the menu items. */
  pillStyle?: "solid" | "tinted"
  /** Extra classes for the trigger button (merged last over the defaults). */
  triggerClassName?: string
  invalid?: boolean
}

export function LifecycleDropdown({
  value,
  onChange,
  className,
  size = "md",
  objectType,
  pillStyle = "solid",
  triggerClassName,
  invalid,
  language,
  dir,
}: LifecycleDropdownProps) {
  const display: CrmDisplayProps = { language, dir }
  const [open, setOpen] = React.useState(false)

  // Stages come from the CRM read contract, which is authorized by the object's own read key.
  const { stages: stageOptions, loading, error, reload } = useLifecycleStages(objectType ?? 'contact')

  const stages = React.useMemo(() => stageOptions.map(s => ({
    value: s.id,
    label: s.name,
    color: s.color,
  })), [stageOptions])

  const selected = stages.find(s => s.value === value)

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={`lifecycle-${objectType ?? "contact"}-listbox`}
            aria-invalid={invalid || undefined}
            className={cn(
              "w-full rounded-sm border border-border px-3 flex items-center justify-between bg-background focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition cursor-pointer",
              size === "sm" ? "h-8" : "h-10",
              invalid && "border-destructive focus:ring-destructive/25 focus:border-destructive",
              triggerClassName
            )}
          >
            <StatusBadge
              color={selected?.color ?? undefined}
              label={selected?.label || value || displayText(display, 'Unset')}
              displayStyle="colored_badge"
              pillStyle={pillStyle}
            />
            <ChevronDown className={cn("text-muted-foreground", size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4")} />
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[--radix-popover-trigger-width] p-1"
          align="start"
          dir={displayDir(display)}
        >
          {loading && <p className="p-2 text-sm text-muted-foreground">{displayText(display, 'Loading stages…')}</p>}
          {!loading && error && (
            <div className="p-2" role="alert">
              <p className="text-sm text-destructive">{error}</p>
              <button
                type="button"
                onClick={reload}
                className="mt-2 text-sm font-medium text-primary hover:underline"
              >
                {displayText(display, 'Retry')}
              </button>
            </div>
          )}
          {!loading && !error && stages.length === 0 && (
            <p className="p-2 text-sm text-muted-foreground">
              {displayText(display, 'No stages configured in Objects settings.')}
            </p>
          )}
          {!loading && !error && stages.map(stage => (
            <button
              key={stage.value}
              type="button"
              onClick={() => { onChange(stage.value); setOpen(false) }}
              className={cn(
                "w-full flex items-center px-3 py-2 hover:bg-accent transition text-start rounded-sm",
                stage.value === value ? "bg-muted" : ""
              )}
            >
              <StatusBadge
                color={stage.color}
                label={stage.label}
                displayStyle="colored_badge"
                pillStyle={pillStyle}
              />
            </button>
          ))}
        </PopoverContent>
      </Popover>
      <input type="hidden" value={value ?? ''} />
    </div>
  )
}
