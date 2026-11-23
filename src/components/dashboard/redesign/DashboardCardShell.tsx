"use client"

import * as React from "react"
import Link from "next/link"
import { AlertCircle, ArrowRight, Lock, RotateCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { applicationText, formatCount } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"

interface DashboardCardProps {
  title?: React.ReactNode
  count?: number
  language?: string
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
  bodyFlex?: boolean
}

export function DashboardCard({
  title,
  count,
  language = "en",
  actions,
  children,
  className,
  bodyClassName,
  bodyFlex = true,
}: DashboardCardProps) {
  return (
    <Card className={cn("flex flex-col border border-border shadow-sm", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            {title && (
              <h2 className="truncate text-[15px] font-bold text-foreground">{title}</h2>
            )}
            {typeof count === "number" && (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
                {formatCount(language, count)}
              </span>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <CardContent className={cn(bodyFlex ? "flex flex-1 flex-col" : "flex flex-col", "pt-2", bodyClassName)}>
        {children}
      </CardContent>
    </Card>
  )
}

export function DashboardScrollArea({
  children,
  className,
  maxHeight,
}: {
  children: React.ReactNode
  className?: string
  maxHeight?: number | string
}) {
  return (
    <div
      className={cn("-mx-1 overflow-x-auto overscroll-x-contain px-1", className)}
      style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}
    >
      {children}
    </div>
  )
}

export function ViewAllLink({
  href,
  children,
  className,
}: {
  href: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-1 text-[13px] font-semibold text-primary transition-colors hover:text-primary/80",
        className
      )}
    >
      {children}
      <ArrowRight
        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
    </Link>
  )
}

export function DashboardCardSkeleton({
  titleWidth = "w-32",
  rows = 4,
  className,
}: {
  titleWidth?: string
  rows?: number
  className?: string
}) {
  return (
    <Card className={cn("border border-border shadow-sm", className)}>
      <CardContent className="p-4 sm:p-5">
        <Skeleton className={cn("mb-4 h-4", titleWidth)} />
        <div className="space-y-3">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-10" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export function DashboardTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 pt-1">
      <Skeleton className="h-8 w-full rounded-md" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11 w-full rounded-md" />
      ))}
    </div>
  )
}

export function DashboardChartSkeleton() {
  return (
    <div className="flex items-center gap-5 pt-2">
      <Skeleton className="h-[150px] w-[150px] shrink-0 rounded-full" />
      <div className="flex-1 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-12" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function DashboardEmpty({
  title,
  description,
  icon,
  compact,
}: {
  title: string
  description?: string
  icon?: React.ReactNode
  compact?: boolean
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "py-4" : "py-8")}>
      {icon && (
        <div className={cn("mb-3 bg-muted p-3 rounded-full", compact && "p-2")}>
          {icon}
        </div>
      )}
      <h3 className={cn("font-bold text-foreground mb-1", compact ? "text-[14px]" : "text-[16px]")}>
        {title}
      </h3>
      {description && (
        <p className={cn("text-muted-foreground max-w-sm mb-4", compact ? "text-[13px]" : "text-[14px]")}>
          {description}
        </p>
      )}
    </div>
  )
}

export function DashboardRestricted({
  language = "en",
  compact,
}: {
  language?: string
  compact?: boolean
}) {
  return (
    <DashboardEmpty
      compact={compact}
      title={applicationText(language, "Restricted access")}
      description={applicationText(language, "You do not have permission to view this section.")}
      icon={<Lock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
    />
  )
}

export function DashboardSectionError({
  message,
  onRetry,
  language = "en",
  compact,
}: {
  message: string
  onRetry: () => void
  language?: string
  compact?: boolean
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "py-4" : "py-8")}>
      <div className="mb-2.5 rounded-full bg-destructive/10 p-2.5 text-destructive">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="mb-3 max-w-sm text-[13px] font-medium text-destructive">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry} className="h-8 gap-1.5 text-[12px]">
        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
        {applicationText(language, "Retry")}
      </Button>
    </div>
  )
}
