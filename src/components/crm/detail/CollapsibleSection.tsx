"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface CollapsibleSectionProps {
  /** Section heading, e.g. "Details" or "Overview". */
  title: string
  /** Right-aligned controls rendered in the header (settings, add…). */
  actions?: React.ReactNode
  /** Small muted text appended to the title, e.g. a count. */
  meta?: React.ReactNode
  /** Open on first render. Defaults to true. */
  defaultOpen?: boolean
  /** Controlled open state — the owner keeps the fold (e.g. the preview panel). */
  open?: boolean
  /** Fires when the header toggles. Required while `open` is controlled. */
  onOpenChange?: (open: boolean) => void
  /** Extra classes for the body container (overrides the default spacing). */
  bodyClassName?: string
  /**
   * Visual treatment.
   * - "card" (default): standalone bordered card, as used on the record rail.
   * - "plain": borderless block that sits directly on the surrounding surface,
   *   used by the record preview's information section for a lighter look.
   */
  variant?: "card" | "plain"
  children: React.ReactNode
}

/**
 * A single collapsible panel used to build the record rail.
 *
 * Replaces the "chevron that does nothing" cards: the header now actually
 * folds the body so a long property list can be tucked away.
 */
export function CollapsibleSection({
  title,
  actions,
  meta,
  defaultOpen = true,
  open: controlledOpen,
  onOpenChange,
  bodyClassName,
  variant = "card",
  children,
}: CollapsibleSectionProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = controlledOpen ?? uncontrolledOpen
  const plain = variant === "plain"

  const toggle = () => {
    if (controlledOpen === undefined) setUncontrolledOpen((o) => !o)
    onOpenChange?.(!(controlledOpen ?? uncontrolledOpen))
  }

  return (
    <div
      className={cn(
        !plain && "bg-background border border-border rounded-lg shadow-sm overflow-hidden"
      )}
    >
      <div className={cn("flex items-center justify-between gap-2", plain ? "px-1 pt-1 pb-2" : "px-4 py-3")}>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="flex items-center gap-2 min-w-0 flex-1 text-start outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
        >
          <ChevronDown
            className={cn(
              "shrink-0 transition-transform duration-200",
              plain ? "w-3.5 h-3.5 text-muted-foreground" : "w-4 h-4 text-foreground/70",
              !open && "-rotate-90 rtl:rotate-90"
            )}
            strokeWidth={2.5}
          />
          <span
            className={cn(
              "text-foreground truncate",
              plain ? "font-bold text-[13.5px] tracking-tight" : "font-bold text-[15px]"
            )}
          >
            {title}
          </span>
          {meta ? (
            <span className="text-[13px] font-normal text-muted-foreground truncate">{meta}</span>
          ) : null}
        </button>

        {actions ? (
          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        ) : null}
      </div>

      {open ? (
        <div
          className={cn(
            plain ? "px-1 pb-1" : "border-t border-border px-4 py-4",
            bodyClassName ?? "space-y-5"
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}
