"use client"

import * as React from "react"
import Link from "next/link"
import { CalendarX2, ChevronLeft, ChevronRight } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  applicationPlural,
  applicationText,
  codeLabel,
  formatCount,
} from "@/lib/application-i18n"
import { getBadgeClasses } from "@/lib/badge-colors"
import { cn } from "@/lib/utils"

import {
  DashboardCard,
  DashboardCardSkeleton,
  DashboardEmpty,
  DashboardRestricted,
  DashboardScrollArea,
  DashboardSectionError,
  DashboardTableSkeleton,
  ViewAllLink,
} from "./DashboardCardShell"
import { TaskRowActions } from "./TaskRowActions"
import {
  translateTaskType,
  type DashboardData,
  type OverdueRowData,
} from "./useDashboardData"

const MIN_TABLE_WIDTH = "min-w-[860px]"
const ROW_CLASS = "h-12 hover:bg-muted/60"
const CELL_CLASS = "border-b border-border/60 align-middle"
const HEAD_CLASS =
  "text-[12px] font-bold uppercase tracking-wider text-muted-foreground"

export function OverdueTableSkeleton() {
  return <DashboardCardSkeleton titleWidth="w-24" rows={5} />
}

function formatDateOnly(raw: string | null, language: string): string {
  if (!raw) return "—"
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return raw
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return d.toLocaleDateString(language === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function OverdueTable({
  data,
  onTaskChange,
  language = "en",
  dir = "ltr",
}: {
  data: DashboardData
  onTaskChange: () => void
  language?: string
  dir?: "ltr" | "rtl"
}) {
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const rows = data.overdueRows
  const allOverdueCount =
    data.overdueChips.find((c) => c.key === "__all__")?.count ?? data.overdueTotal
  const hasAnyOverdue = allOverdueCount > 0

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.task.id))
  const someSelected = rows.some((r) => selected.has(r.task.id))

  const toggleRow = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allSelected) rows.forEach((r) => next.delete(r.task.id))
      else rows.forEach((r) => next.add(r.task.id))
      return next
    })
  }

  const totalPages = Math.max(1, Math.ceil(data.overdueTotal / Math.max(1, data.overdueLimit)))

  return (
    <DashboardCard
      title={applicationText(language, "Overdue tasks")}
      count={data.overdueState === "ready" ? allOverdueCount : undefined}
      language={language}
      actions={
        data.overdueState === "ready" ? (
          <ViewAllLink href="/tasks">{applicationText(language, "View All")}</ViewAllLink>
        ) : undefined
      }
      className={data.overdueState === "ready" && hasAnyOverdue ? "border-destructive/30" : undefined}
      bodyClassName="pt-1"
    >
      {data.overdueState === "forbidden" ? (
        <DashboardRestricted compact language={language} />
      ) : !hasAnyOverdue && !data.overdueStatus.loading && !data.overdueStatus.error ? (
        <DashboardEmpty
          compact
          title={applicationText(language, "No overdue tasks")}
          description={applicationText(
            language,
            "Everything is on schedule. Overdue tasks will show up here."
          )}
          icon={<CalendarX2 className="h-6 w-6 text-muted-foreground" />}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5 pb-3">
            {data.overdueChips.map((chip) => {
              const isActive = data.overdueChip === chip.key
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => data.setOverdueQuery(chip.key, 1)}
                  aria-pressed={isActive}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {chip.label}
                  <span
                    className={cn(
                      "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums",
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-background text-muted-foreground"
                    )}
                  >
                    {formatCount(language, chip.count)}
                  </span>
                </button>
              )
            })}
          </div>

          {data.overdueStatus.loading ? (
            <DashboardTableSkeleton rows={4} />
          ) : data.overdueStatus.error ? (
            <DashboardSectionError
              compact
              message={applicationText(language, "Failed to load tasks.")}
              onRetry={data.overdueStatus.retry}
              language={language}
            />
          ) : rows.length === 0 ? (
            <DashboardEmpty
              compact
              title={applicationText(language, "No overdue tasks in this filter")}
              description={applicationText(
                language,
                "Try another filter to see overdue tasks."
              )}
              icon={<CalendarX2 className="h-6 w-6 text-muted-foreground" />}
            />
          ) : (
            <>
              <DashboardScrollArea className="rounded-md border border-border">
                <Table className={MIN_TABLE_WIDTH}>
                  <TableHeader className="bg-muted/60">
                    <TableRow className="h-10 hover:bg-transparent">
                      <TableHead className="w-10 ps-3">
                        <Checkbox
                          checked={
                            allSelected ? true : someSelected ? "indeterminate" : false
                          }
                          onCheckedChange={toggleAll}
                          aria-label={applicationText(language, "Select all overdue tasks")}
                        />
                      </TableHead>
                      <TableHead className={HEAD_CLASS}>
                        {applicationText(language, "Lead Name")}
                      </TableHead>
                      <TableHead className={HEAD_CLASS}>
                        {applicationText(language, "Mobile")}
                      </TableHead>
                      <TableHead className={HEAD_CLASS}>
                        {applicationText(language, "Stage")}
                      </TableHead>
                      <TableHead className={HEAD_CLASS}>
                        {applicationText(language, "Task Type")}
                      </TableHead>
                      <TableHead className={HEAD_CLASS}>
                        {applicationText(language, "Due Date")}
                      </TableHead>
                      <TableHead className={HEAD_CLASS}>
                        {applicationText(language, "Days Overdue")}
                      </TableHead>
                      <TableHead className={HEAD_CLASS}>
                        {applicationText(language, "Priority")}
                      </TableHead>
                      <TableHead className={cn("w-12 text-end", HEAD_CLASS)}>
                        {applicationText(language, "Actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <OverdueRow
                        key={row.task.id}
                        row={row}
                        selected={selected.has(row.task.id)}
                        onToggle={() => toggleRow(row.task.id)}
                        onChanged={onTaskChange}
                        language={language}
                        dir={dir}
                      />
                    ))}
                  </TableBody>
                </Table>
              </DashboardScrollArea>

              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-3 text-[12px] text-muted-foreground">
                  <span>
                    {applicationText(language, "Page {page} of {total}", {
                      page: formatCount(language, data.overduePage),
                      total: formatCount(language, totalPages),
                    })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      disabled={data.overduePage <= 1}
                      onClick={() =>
                        data.setOverdueQuery(data.overdueChip, data.overduePage - 1)
                      }
                      aria-label={applicationText(language, "Go to previous page")}
                    >
                      <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      disabled={data.overduePage >= totalPages}
                      onClick={() =>
                        data.setOverdueQuery(data.overdueChip, data.overduePage + 1)
                      }
                      aria-label={applicationText(language, "Go to next page")}
                    >
                      <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </DashboardCard>
  )
}

function overdueTierClasses(days: number): string {
  if (days > 90) {
    return "border-destructive/50 bg-destructive/20 font-bold text-destructive"
  }
  if (days > 30) {
    return "border-destructive/30 bg-destructive/10 font-semibold text-destructive"
  }
  return "border-status-warning/40 bg-status-warning/15 font-semibold text-status-warning"
}

function OverdueRow({
  row,
  selected,
  onToggle,
  onChanged,
  language,
  dir,
}: {
  row: OverdueRowData
  selected: boolean
  onToggle: () => void
  onChanged: () => void
  language: string
  dir: "ltr" | "rtl"
}) {
  const { task, contact, stage, daysOverdue } = row

  const contactName = contact?.name?.trim() || "—"
  const phone = contact?.phone?.trim() || "—"
  const typeLabel = translateTaskType(task.task_subtype, language)
  const taskTitle = task.title || applicationText(language, "Untitled task")
  const dueDate = formatDateOnly(task.due_date, language)

  const overdueTitle =
    daysOverdue === 0
      ? applicationText(language, "Due earlier today")
      : applicationPlural(language, daysOverdue, {
          one: "{count} day past the due date",
          other: "{count} days past the due date",
        })

  return (
    <TableRow className={cn(ROW_CLASS, selected && "bg-primary/5 hover:bg-primary/10")}>
      <TableCell className={cn(CELL_CLASS, "ps-3")}>
        <Checkbox
          checked={selected}
          onCheckedChange={onToggle}
          aria-label={applicationText(language, "Select {title}", { title: taskTitle })}
        />
      </TableCell>

      <TableCell className={cn(CELL_CLASS, "max-w-[200px]")}>
        {contact ? (
          <Link
            href={`/contacts/${contact.id}`}
            title={contactName}
            className="block truncate text-[13px] font-medium text-foreground transition-colors hover:text-primary"
          >
            {contactName}
          </Link>
        ) : (
          <span
            className="text-[13px] text-muted-foreground"
            title={applicationText(language, "No linked lead")}
          >
            —
          </span>
        )}
      </TableCell>

      <TableCell
        className={cn(CELL_CLASS, "text-[13px] text-muted-foreground")}
        title={phone === "—" ? undefined : phone}
      >
        <span dir="ltr" className="block truncate text-start">
          {phone}
        </span>
      </TableCell>

      <TableCell className={CELL_CLASS}>
        {stage ? (
          <Badge
            variant="outline"
            title={applicationText(
              language,
              stage.source === "deal_stage"
                ? "Stage from the linked deal"
                : "Stage from the lead status"
            )}
            className={cn(
              "text-[11px]",
              getBadgeClasses(stage.source, stage.code, "bordered")
            )}
          >
            {stage.label}
          </Badge>
        ) : (
          <span className="text-[13px] text-muted-foreground">—</span>
        )}
      </TableCell>

      <TableCell className={cn(CELL_CLASS, "text-[13px] text-muted-foreground")}>
        {typeLabel}
      </TableCell>

      <TableCell className={cn(CELL_CLASS, "text-[13px] font-medium text-destructive")}>
        {dueDate}
      </TableCell>

      <TableCell className={CELL_CLASS}>
        <Badge
          variant="outline"
          title={overdueTitle}
          className={cn("border text-[11px] tabular-nums", overdueTierClasses(daysOverdue))}
        >
          {formatCount(language, daysOverdue)}
        </Badge>
      </TableCell>

      <TableCell className={CELL_CLASS}>
        <TaskPriorityBadge priority={task.task_priority} language={language} />
      </TableCell>

      <TableCell className={cn(CELL_CLASS, "text-end")}>
        <TaskRowActions task={task} onChanged={onChanged} language={language} dir={dir} />
      </TableCell>
    </TableRow>
  )
}

function TaskPriorityBadge({
  priority,
  language,
}: {
  priority?: string | null
  language: string
}) {
  const value = (priority || "none").toLowerCase()

  if (value === "none" || value === "") {
    return <span className="text-[13px] text-muted-foreground">—</span>
  }

  const label = codeLabel(
    language,
    `priority.${value}`,
    value.charAt(0).toUpperCase() + value.slice(1)
  )

  return (
    <Badge
      variant="outline"
      className={cn("text-[11px] capitalize", getBadgeClasses("task_priority", value, "bordered"))}
    >
      {label}
    </Badge>
  )
}
