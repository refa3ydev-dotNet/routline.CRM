"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

export type RelatedTone =
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "purple"
  | "orange"
  | "primary"

/** Full class strings so Tailwind can see them at build time. */
export const RELATED_TONE_CLASSES: Record<RelatedTone, string> = {
  info: "bg-status-info/10 text-status-info",
  success: "bg-status-success/10 text-status-success",
  warning: "bg-status-warning/10 text-status-warning",
  danger: "bg-status-danger/10 text-status-danger",
  purple: "bg-status-purple/10 text-status-purple",
  orange: "bg-status-orange/10 text-status-orange",
  primary: "bg-primary/10 text-primary",
}

interface RelatedCardProps {
  title: string
  /** Rendered next to the title as a pill. Omit for cards without a count. */
  count?: number
  /** Icon shown in a tinted chip in the header. */
  icon?: React.ReactNode
  /** Chip colour for the header icon (and rows that don't set their own). */
  tone?: RelatedTone
  /** Shown instead of the body when `count` is 0. */
  empty?: string
  emptyIcon?: React.ReactNode
  /** Call-to-action rendered under the empty text, e.g. "+ Create a note". */
  emptyAction?: React.ReactNode
  /** Right-aligned controls — usually an "Add" button. */
  actions?: React.ReactNode
  /** Open on first render. Defaults to true. */
  defaultOpen?: boolean
  children?: React.ReactNode
}

/**
 * Shared shell for the association cards in the Related rail.
 *
 * Every record page renders its cards through this so the header, the count
 * and the empty state stay identical across objects. The header toggles the
 * body, matching `CollapsibleSection` on the Details tab.
 */
export function RelatedCard({
  title,
  count,
  icon,
  tone = "primary",
  empty,
  emptyIcon,
  emptyAction,
  actions,
  defaultOpen = true,
  children,
}: RelatedCardProps) {
  const [open, setOpen] = React.useState(defaultOpen)
  const showBody = count === undefined || count > 0 || empty === undefined

  return (
    <div className="bg-background border border-border rounded-lg shadow-sm">
      <div className="p-3.5 border-b border-border flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-start outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
        >
          <ChevronDown
            className={cn(
              "w-4 h-4 shrink-0 text-muted-foreground transition-transform duration-200",
              !open && "-rotate-90 rtl:rotate-90"
            )}
            strokeWidth={2.5}
          />
          {icon ? (
            <span
              className={cn(
                "w-7 h-7 rounded-md flex items-center justify-center shrink-0",
                RELATED_TONE_CLASSES[tone]
              )}
            >
              {icon}
            </span>
          ) : null}
          <h3 className="font-bold text-[14px] text-foreground truncate">{title}</h3>
          {count !== undefined ? (
            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0 tabular-nums">
              {count}
            </span>
          ) : null}
        </button>
        {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
      </div>
      {open ? (
        showBody ? (
          <div className="p-3 space-y-2">{children}</div>
        ) : (
          <div className="p-8 flex flex-col items-center text-center">
            {emptyIcon}
            <p className="text-[13px] text-muted-foreground">{empty}</p>
            {emptyAction ? <div className="mt-3">{emptyAction}</div> : null}
          </div>
        )
      ) : null}
    </div>
  )
}

interface RelatedListItemProps {
  /** Icon rendered in a tinted chip on the left. */
  icon?: React.ReactNode
  tone?: RelatedTone
  title: React.ReactNode
  /** Secondary line, e.g. an email or domain. */
  subtitle?: React.ReactNode
  /** Chips/status row under the subtitle. */
  meta?: React.ReactNode
  /** Right-aligned emphasis, e.g. an amount. */
  right?: React.ReactNode
  /** Makes the whole row clickable. */
  onClick?: () => void
  /** Style the title like a link (use when the row navigates somewhere). */
  link?: boolean
}

/**
 * One row inside a `RelatedCard`: icon chip + title + optional subtitle,
 * chips and right-aligned value. Used by every association list so the rows
 * look identical across the detail pages.
 */
export function RelatedListItem({
  icon,
  tone = "primary",
  title,
  subtitle,
  meta,
  right,
  onClick,
  link,
}: RelatedListItemProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "group flex items-start gap-3 p-3 bg-background border border-border rounded-md transition-shadow",
        onClick ? "cursor-pointer hover:shadow-md" : "hover:shadow"
      )}
    >
      {icon ? (
        <span
          className={cn(
            "w-8 h-8 rounded-md flex items-center justify-center shrink-0",
            RELATED_TONE_CLASSES[tone]
          )}
        >
          {icon}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <span
            className={cn(
              "text-[13.5px] font-bold leading-snug min-w-0",
              link ? "text-primary group-hover:underline" : "text-foreground"
            )}
          >
            {title}
          </span>
          {right ? (
            <span className="shrink-0 text-[13px] font-bold text-foreground">{right}</span>
          ) : null}
        </div>
        {subtitle ? (
          <p className="text-[12px] text-muted-foreground truncate mt-0.5">{subtitle}</p>
        ) : null}
        {meta ? (
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">{meta}</div>
        ) : null}
      </div>
    </div>
  )
}

/** Small chip used in `RelatedListItem` meta rows. */
export function RelatedMetaChip({
  tone = "primary",
  children,
}: {
  tone?: RelatedTone
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "text-[10.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded",
        RELATED_TONE_CLASSES[tone]
      )}
    >
      {children}
    </span>
  )
}
