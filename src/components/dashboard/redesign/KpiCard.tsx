"use client"

import * as React from "react"
import type { LucideIcon } from "lucide-react"
import { ArrowUpRight, ArrowDownRight, Minus, Info } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { applicationText, formatCount } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"

import { DashboardEmpty, DashboardRestricted, ViewAllLink } from "./DashboardCardShell"
import type { CountRow, KpiRowGroup, TrendInfo } from "./useDashboardData"

export type KpiAccent = "blue" | "emerald" | "amber" | "purple" | "indigo"

const ACCENT_CLASSES: Record<KpiAccent, string> = {
  blue: "bg-stage-blue/10 text-stage-blue",
  emerald: "bg-stage-emerald/10 text-stage-emerald",
  amber: "bg-stage-amber/10 text-stage-amber",
  purple: "bg-stage-purple/10 text-stage-purple",
  indigo: "bg-stage-indigo/10 text-stage-indigo",
}

export function TrendBadge({
  trend,
  language = "en",
}: {
  trend: TrendInfo | null
  language?: string
}) {
  if (!trend) return null

  const Icon =
    trend.direction === "up" || trend.direction === "new"
      ? ArrowUpRight
      : trend.direction === "down"
        ? ArrowDownRight
        : Minus

  return (
    <div className="flex items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 text-[12px] font-bold tabular-nums",
          (trend.direction === "up" || trend.direction === "new") && "text-status-success",
          trend.direction === "down" && "text-status-danger",
          trend.direction === "flat" && "text-muted-foreground"
        )}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {trend.direction === "new"
          ? applicationText(language, "New")
          : `${trend.percent !== null && trend.percent > 0 ? "+" : ""}${formatCount(language, trend.percent ?? 0)}%`}
      </span>
      <span className="text-[11px] text-muted-foreground">
        {applicationText(language, "vs previous period")}
      </span>
    </div>
  )
}

export type { KpiRowGroup }

interface KpiCardProps {
  icon: LucideIcon
  title: string
  accent: KpiAccent
  total: number
  trend: TrendInfo | null
  rows?: CountRow[]
  rowGroups?: KpiRowGroup[]
  tooltip?: string
  viewAllHref: string
  viewAllLabel: string
  emptyTitle?: string
  emptyDescription?: string
  forbidden?: boolean
  language?: string
  dir?: "ltr" | "rtl"
}

export function KpiCardSkeleton() {
  return (
    <Card className="border border-border shadow-sm">
      <CardContent className="p-3.5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-6 w-12" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-8" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function RowList({ rows, language }: { rows: CountRow[]; language: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <div key={row.key} className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            {row.color && (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: row.color }}
                aria-hidden="true"
              />
            )}
            <span
              className="truncate text-[13px] font-medium text-muted-foreground"
              title={row.label}
            >
              {row.label}
            </span>
          </span>
          <span className="shrink-0 text-[13px] font-bold tabular-nums text-foreground">
            {formatCount(language, row.count)}
          </span>
        </div>
      ))}
    </div>
  )
}

export function KpiCard({
  icon: Icon,
  title,
  accent,
  total,
  trend,
  rows,
  rowGroups,
  tooltip,
  viewAllHref,
  viewAllLabel,
  emptyTitle,
  emptyDescription,
  forbidden = false,
  language = "en",
  dir = "ltr",
}: KpiCardProps) {
  const groups: KpiRowGroup[] = rowGroups ?? (rows ? [{ rows }] : [])
  const hasRows = groups.some((group) => group.rows.some((row) => row.count > 0))

  const titleNode = (
    <span
      className="truncate text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
      title={tooltip}
    >
      {title}
    </span>
  )

  return (
    <Card className="flex h-full flex-col border border-border shadow-sm transition-shadow hover:shadow-md">
      <CardContent className="flex flex-1 flex-col p-3.5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                ACCENT_CLASSES[accent]
              )}
              aria-hidden="true"
            >
              <Icon className="h-4 w-4" />
            </span>
            {tooltip ? (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="flex min-w-0 items-center gap-1">
                      {titleNode}
                      <Info
                        className="h-3 w-3 shrink-0 text-muted-foreground/70"
                        aria-hidden="true"
                      />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-64" dir={dir}>
                    {tooltip}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : (
              titleNode
            )}
          </div>
          {!forbidden && (
            <span className="shrink-0 text-[30px] font-black leading-none tabular-nums text-foreground">
              {formatCount(language, total)}
            </span>
          )}
        </div>

        {!forbidden && trend && (
          <div className="mb-2">
            <TrendBadge trend={trend} language={language} />
          </div>
        )}

        <div className="flex flex-1 flex-col justify-between gap-2.5">
          {forbidden ? (
            <DashboardRestricted compact language={language} />
          ) : hasRows ? (
            <div className="flex flex-col gap-2.5">
              {groups.map((group, index) => (
                <div key={group.label ?? index} className="flex flex-col gap-1.5">
                  {group.label && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
                      {group.label}
                    </span>
                  )}
                  <RowList rows={group.rows} language={language} />
                </div>
              ))}
            </div>
          ) : (
            <DashboardEmpty
              compact
              title={emptyTitle ?? applicationText(language, "Nothing here yet")}
              description={
                emptyDescription ??
                applicationText(language, "Records will appear here once they are added.")
              }
              icon={<Icon className="h-6 w-6 text-muted-foreground" />}
            />
          )}

          {!forbidden && (
            <ViewAllLink href={viewAllHref} className="pt-0.5">
              {viewAllLabel}
            </ViewAllLink>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
