"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronDown } from "lucide-react"

interface CrmPageLayoutProps {
  children: React.ReactNode;
  className?: string;
  /** Page language. The shell keeps `<main dir="ltr">`, so a localized page declares its own root. */
  lang?: string;
  dir?: 'ltr' | 'rtl';
}

interface CrmPageHeaderProps {
  title: string;
  count?: number;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  /** Optional supporting line rendered under the title. */
  subtitle?: string;
  /** Override classes for the title, e.g. "text-2xl font-bold". */
  titleClassName?: string;
  /** Hide the trailing chevron affordance on the title block. */
  hideTitleChevron?: boolean;
}

export function CrmPageLayout({ children, className, lang, dir }: CrmPageLayoutProps) {
  return (
    <div lang={lang} dir={dir} className={cn(
      "flex flex-col h-full bg-background min-h-0",
      className
    )}>
      {children}
    </div>
  )
}

export function CrmPageHeader({ title, count, icon, actions, children, className, subtitle, titleClassName, hideTitleChevron }: CrmPageHeaderProps & { children?: React.ReactNode }) {
  return (
    <div className={cn(
      "flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 bg-background shrink-0 min-h-[52px] z-40 transition-all duration-300",
      className
    )}>
      <div className="flex items-center gap-1 flex-1 min-w-[min(100%,220px)] max-w-full">
        {/* Left Side: Title Dropdown */}
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg hover:bg-muted/60 cursor-pointer group transition-colors shrink-0">
          {icon && <div className="text-primary group-hover:scale-110 transition-transform">{icon}</div>}
          <div className="flex flex-col min-w-0">
            <h1 className={cn(
              "text-[14px] font-semibold tracking-tight text-foreground whitespace-nowrap leading-tight",
              titleClassName
            )}>
              {title}
            </h1>
            {subtitle && (
              <p className="hidden md:block text-[12.5px] leading-tight text-muted-foreground whitespace-nowrap mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {!hideTitleChevron && (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
          )}
        </div>

        {/* Middle: Custom content (like Tabs) */}
        <div className="flex-1 flex items-center min-w-0">
          {children}
        </div>
      </div>
      
      {/* Right Side: Actions */}
      <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
        {actions}
      </div>
    </div>
  )
}

export function CrmPageContent({ children, className, inlinePanel }: { children: React.ReactNode, className?: string, inlinePanel?: React.ReactNode }) {
  if (inlinePanel) {
    return (
      <div className={cn("flex flex-1 overflow-hidden min-h-0", className)}>
        <div className="flex-1 flex flex-col overflow-auto min-h-0 min-w-0 transition-all duration-300 ease-in-out">
          {children}
        </div>
        {inlinePanel}
      </div>
    )
  }
  return (
    <div className={cn(
      "flex flex-col flex-1 overflow-hidden relative min-h-0",
      className
    )}>
      {children}
    </div>
  )
}
