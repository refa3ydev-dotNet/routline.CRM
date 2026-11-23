"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { getBadgeClasses, getBadgeCssVar, type BadgeStyle } from "@/lib/badge-colors"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border border-border text-foreground",
        ghost: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
)

type DisplayStyle = "colored_badge" | "colored_dot" | "alert" | "no_color"

interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement>,
  VariantProps<typeof badgeVariants> {
  /** Text to display inside the badge */
  label?: string
  /** Optional icon element to show before the label */
  icon?: React.ReactNode
  /** Show a small colored dot before the label */
  dot?: boolean
  /** Display style variant */
  displayStyle?: DisplayStyle
  /** Description text shown in alert mode */
  description?: string
  /** Status type key from badge-colors.ts (e.g. "ticket_priority", "deal_stage") */
  statusType?: string
  /** Status value (e.g. "High", "closed_won") — case-insensitive */
  statusValue?: string
  /** Badge style variant when using statusType/statusValue (default: "tinted") */
  badgeStyle?: BadgeStyle
  /** Direct CSS color value (e.g. "#ff0000", "var(--stage-blue)") */
  color?: string
  /**
   * Fill used by the `colored_badge` style.
   * - "solid" (default): saturated background with white text.
   * - "tinted": soft background with matching colored text and border.
   */
  pillStyle?: "solid" | "tinted"
}

function getStatusColor(statusType: string, statusValue: string): string {
  return getBadgeCssVar(statusType, statusValue)
}

export function StatusBadge({
  label,
  icon,
  dot = false,
  displayStyle = "colored_badge",
  description,
  className,
  variant = "secondary",
  statusType,
  statusValue,
  badgeStyle = "tinted",
  color,
  pillStyle = "solid",
  ...spanProps
}: StatusBadgeProps) {
  const displayLabel = label ?? (statusValue?.replace(/_/g, ' ') ?? 'Unset')

  // Resolve the color from either centralized config or direct prop
  const resolvedColor = (statusType && statusValue)
    ? getStatusColor(statusType, statusValue)
    : color

  // ── Alert display style (card with icon + label + description) ──────────
  if (displayStyle === "alert") {
    return (
      <div
        className={cn(
          "flex items-start gap-3 p-3.5 rounded-lg border",
          !resolvedColor && "bg-muted/30 border-border",
          className
        )}
        style={resolvedColor ? {
          backgroundColor: `color-mix(in srgb, ${resolvedColor} 8%, transparent)`,
          borderColor: `color-mix(in srgb, ${resolvedColor} 20%, transparent)`,
        } : undefined}
      >
        {icon && (
          <span
            className="h-5 w-5 mt-0.5 shrink-0"
            style={resolvedColor ? { color: resolvedColor } : undefined}
          >
            {icon}
          </span>
        )}
        <div className="flex flex-col gap-0.5">
          <span
            className="text-sm font-semibold"
            style={resolvedColor ? { color: resolvedColor } : undefined}
          >
            {displayLabel}
          </span>
          {description && (
            <span className="text-xs text-muted-foreground">{description}</span>
          )}
        </div>
      </div>
    )
  }

  // ── No-color display style (plain text) ─────────────────────────────────
  if (displayStyle === "no_color") {
    return (
      <span className={cn("text-sm", className)} {...spanProps}>
        {displayLabel}
      </span>
    )
  }

  // ── Colored dot display style ───────────────────────────────────────────
  if (displayStyle === "colored_dot") {
    return (
      <span className={cn("flex items-center gap-1.5 text-sm", className)} {...spanProps}>
        {resolvedColor && (
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: resolvedColor }}
          />
        )}
        {displayLabel}
      </span>
    )
  }

  // ── Colored badge (default) — solid background with text ────────────────
  if (resolvedColor) {
    if (pillStyle === "tinted") {
      return (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[11px] font-semibold whitespace-nowrap leading-tight",
            className
          )}
          style={{
            backgroundColor: `color-mix(in srgb, ${resolvedColor} 12%, transparent)`,
            borderColor: `color-mix(in srgb, ${resolvedColor} 25%, transparent)`,
            color: resolvedColor,
          }}
          {...spanProps}
        >
          {icon}
          {dot && <span className="w-1.5 h-1.5 rounded-full bg-current/40 flex-shrink-0" />}
          {displayLabel}
        </span>
      )
    }
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px] font-semibold whitespace-nowrap text-white leading-tight",
          className
        )}
        style={{ backgroundColor: resolvedColor }}
        {...spanProps}
      >
        {icon}
        {dot && <span className="w-1.5 h-1.5 rounded-full bg-white/60 flex-shrink-0" />}
        {displayLabel}
      </span>
    )
  }

  // ── Fallback: use badge variant styling ─────────────────────────────────
  const resolvedClassName = (statusType && statusValue)
    ? cn(badgeVariants({ variant }), getBadgeClasses(statusType, statusValue, badgeStyle), className)
    : cn(badgeVariants({ variant }), className)

  return (
    <span className={resolvedClassName} {...spanProps}>
      {icon}
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current/40 flex-shrink-0" />}
      {displayLabel}
    </span>
  )
}
