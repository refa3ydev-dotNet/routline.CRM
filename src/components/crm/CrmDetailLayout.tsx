import * as React from "react"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { cn } from "@/lib/utils"

interface CrmDetailLayoutProps {
  children: React.ReactNode
  /** Breadcrumb link above the header. Omit it to hide the back button. */
  backLine?: string
  backHref?: string
  /**
   * Optional full-width record header band rendered above the content columns.
   * When provided, `backLine` / `backHref` render as a breadcrumb above it.
   */
  header?: React.ReactNode
  /** Page language. The shell keeps `<main dir="ltr">`, so a localized detail page declares its own root. */
  lang?: string
  dir?: 'ltr' | 'rtl'
}

export function CrmDetailLayout({ children, backLine, backHref, header, lang, dir }: CrmDetailLayoutProps) {
  return (
    <div lang={lang} dir={dir} className="flex flex-col h-full min-h-0 bg-muted/50">
      {header ? (
        <div className="shrink-0 bg-background border-b border-border">
          {backLine && backHref ? (
            <div className="px-4 pt-2.5">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                {backLine}
              </Link>
            </div>
          ) : null}
          <div className={backLine && backHref ? "px-4 pb-3 pt-1.5" : "px-4 py-3"}>{header}</div>
        </div>
      ) : null}

      {/* Content columns */}
      <div className="flex-1 flex min-h-0 w-full overflow-hidden">
        <div className="flex w-full gap-4 items-stretch p-4 min-h-0 h-full">
          {children}
        </div>
      </div>
    </div>
  )
}

export function CrmDetailLeftPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-[320px] shrink-0 flex flex-col gap-4 overflow-y-auto h-full min-h-0 pe-2">
      {children}
    </div>
  )
}

export function CrmDetailCenterPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 min-w-0 flex flex-col bg-background border border-border rounded shadow-sm overflow-hidden min-h-0">
      <div className="flex-1 overflow-y-auto bg-background">
        {children}
      </div>
    </div>
  )
}

export function CrmDetailRightPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-[320px] shrink-0 flex flex-col gap-4 overflow-y-auto h-full min-h-0 pe-2">
      {children}
    </div>
  )
}

export interface CrmDetailRailTab {
  id: string
  label: string
  count?: number
}

/**
 * Tabbed detail rail. Replaces the stacked association cards with a single
 * bordered panel whose sections are switched through a compact tab bar.
 *
 * Rendered *after* the center panel in every detail page, but `order-first`
 * pulls it to the left edge so the record context reads before the activity
 * feed. Only this rail is reordered — `CrmDetailLeftPanel` / `RightPanel`
 * (three-column skeleton layout) keep their DOM order.
 */
export function CrmDetailRightRail({
  tabs,
  active,
  onActiveChange,
  children,
}: {
  tabs: CrmDetailRailTab[]
  active: string
  onActiveChange: (id: string) => void
  children: React.ReactNode
}) {
  return (
    <div className="order-first w-[340px] shrink-0 flex flex-col min-h-0 h-full">
      <div className="flex items-center gap-0.5 border-b border-border shrink-0 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onActiveChange(tab.id)}
            className={cn(
              "relative px-3 py-2.5 text-[13px] font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              active === tab.id ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
            {typeof tab.count === "number" ? (
              <span className="ms-1 text-[11px] font-medium text-muted-foreground">({tab.count})</span>
            ) : null}
            <span
              className={cn(
                "absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-primary transition-opacity",
                active === tab.id ? "opacity-100" : "opacity-0"
              )}
            />
          </button>
        ))}
      </div>
      {/* [&>*]:shrink-0 keeps cards at their natural height — without it the
          column squeezes them and `overflow-hidden` eats the last rows. */}
      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-4 pt-4 [&>*]:shrink-0">{children}</div>
    </div>
  )
}
