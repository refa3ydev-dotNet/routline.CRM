"use client"

import * as React from "react"
import Link from "next/link"
import { Plus, ListTodo, ChevronLeft, ChevronRight } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAuth } from "@/hooks/use-auth"
import { useEffectivePermissions } from "@/hooks/use-effective-permissions"
import {
  applicationPlural,
  applicationText,
  codeLabel,
  formatCount,
} from "@/lib/application-i18n"
import { getBadgeClasses } from "@/lib/badge-colors"
import { cn } from "@/lib/utils"
import dynamic from "next/dynamic"

const TaskEditorSheet = dynamic(
  () => import("@/components/activities/TaskEditorSheet").then((mod) => ({ default: mod.TaskEditorSheet })),
  { ssr: false }
)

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
  translateTaskBucket,
  translateTaskType,
  type DashboardData,
  type TaskBucket,
  type TaskRowData,
} from "./useDashboardData"

const MIN_TABLE_WIDTH = "min-w-[820px]"
const ROW_CLASS = "h-12 hover:bg-muted/60"
const CELL_CLASS = "border-b border-border/60 align-middle"
const HEAD_CLASS =
  "text-[12px] font-bold uppercase tracking-wider text-muted-foreground"

export function RecentTasksTableSkeleton() {
  return <DashboardCardSkeleton titleWidth="w-44" rows={5} />
}

type Chip = "all" | "open" | "completed"

function formatDateOnly(raw: string | null, language: string): string {
  if (!raw) return applicationText(language, "No due date")
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return raw
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return d.toLocaleDateString(language === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

export function RecentTasksTable({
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
  const { workspaceId } = useAuth()
  const { loaded: permsLoaded, scopeOf } = useEffectivePermissions()
  const [taskOpen, setTaskOpen] = React.useState(false)

  const canCreateTask = permsLoaded && scopeOf("tasks", "create") !== "none"

  const counts = {
    all: data.recentAllCount,
    open: data.recentOpenCount,
    completed: data.recentCompletedCount,
  }

  const rows = data.recentTasks
  const chip = data.recentChip

  const chips: { key: Chip; label: string }[] = [
    { key: "all", label: applicationText(language, "All") },
    { key: "open", label: applicationText(language, "Open") },
    { key: "completed", label: applicationText(language, "Completed") },
  ]

  const hasAnyTask = data.recentAllCount > 0
  const totalPages = Math.max(1, Math.ceil(data.recentTotal / Math.max(1, data.recentLimit)))

  return (
    <>
      {taskOpen && (
        <TaskEditorSheet
          open={taskOpen}
          onClose={() => setTaskOpen(false)}
          onSaved={() => {
            setTaskOpen(false)
            onTaskChange()
          }}
          entityType="company"
          entityId=""
          workspaceId={workspaceId}
        />
      )}

      <DashboardCard
        title={applicationText(language, "Recent & Upcoming Tasks")}
        count={data.recentState === "ready" ? data.recentAllCount : undefined}
        language={language}
        actions={
          data.recentState === "ready" ? (
            <ViewAllLink href="/tasks">{applicationText(language, "View All")}</ViewAllLink>
          ) : undefined
        }
        bodyClassName="pt-1"
      >
        {data.recentState === "forbidden" ? (
          <DashboardRestricted compact language={language} />
        ) : !hasAnyTask && !data.recentStatus.loading && !data.recentStatus.error ? (
          <>
            <DashboardEmpty
              compact
              title={applicationText(language, "No tasks yet")}
              description={applicationText(language, "Create a task to see it appear here.")}
              icon={<ListTodo className="h-6 w-6 text-muted-foreground" />}
            />
            {canCreateTask && (
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTaskOpen(true)}
                  className="h-8 gap-1.5 text-[12px] font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {applicationText(language, "New Task")}
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 pb-3">
              {chips.map((c) => {
                const isActive = chip === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => data.setRecentQuery(c.key, 1)}
                    aria-pressed={isActive}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {c.label}
                    <span
                      className={cn(
                        "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums",
                        isActive
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-background text-muted-foreground"
                      )}
                    >
                      {formatCount(language, counts[c.key])}
                    </span>
                  </button>
                )
              })}
            </div>

            {data.recentStatus.loading ? (
              <DashboardTableSkeleton rows={4} />
            ) : data.recentStatus.error ? (
              <DashboardSectionError
                compact
                message={applicationText(language, "Failed to load tasks.")}
                onRetry={data.recentStatus.retry}
                language={language}
              />
            ) : rows.length === 0 ? (
              <DashboardEmpty
                compact
                title={applicationText(language, "No tasks in this view")}
                description={applicationText(
                  language,
                  "Tasks will appear here as they are created."
                )}
                icon={<ListTodo className="h-6 w-6 text-muted-foreground" />}
              />
            ) : (
              <>
                <DashboardScrollArea className="rounded-md border border-border">
                  <Table className={MIN_TABLE_WIDTH}>
                    <TableHeader className="bg-muted/60">
                      <TableRow className="h-10 hover:bg-transparent">
                        <TableHead className={cn("ps-3", HEAD_CLASS)}>
                          {applicationText(language, "Task")}
                        </TableHead>
                        <TableHead className={HEAD_CLASS}>
                          {applicationText(language, "Contact")}
                        </TableHead>
                        <TableHead className={HEAD_CLASS}>
                          {applicationText(language, "Type")}
                        </TableHead>
                        <TableHead className={HEAD_CLASS}>
                          {applicationText(language, "Due Date")}
                        </TableHead>
                        <TableHead className={HEAD_CLASS}>
                          {applicationText(language, "Priority")}
                        </TableHead>
                        <TableHead className={HEAD_CLASS}>
                          {applicationText(language, "Status")}
                        </TableHead>
                        <TableHead className={cn("w-12 text-end", HEAD_CLASS)}>
                          {applicationText(language, "Actions")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((row) => (
                        <RecentTaskRow
                          key={row.task.id}
                          row={row}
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
                        page: formatCount(language, data.recentPage),
                        total: formatCount(language, totalPages),
                      })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        disabled={data.recentPage <= 1}
                        onClick={() => data.setRecentQuery(chip, data.recentPage - 1)}
                        aria-label={applicationText(language, "Go to previous page")}
                      >
                        <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        disabled={data.recentPage >= totalPages}
                        onClick={() => data.setRecentQuery(chip, data.recentPage + 1)}
                        aria-label={applicationText(language, "Go to next page")}
                      >
                        <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}

            {canCreateTask && (
              <div className="pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTaskOpen(true)}
                  className="h-8 gap-1.5 text-[12px] font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {applicationText(language, "New Task")}
                </Button>
              </div>
            )}
          </>
        )}
      </DashboardCard>
    </>
  )
}

const BUCKET_BADGE_CLASSES: Record<TaskBucket, string> = {
  overdue: "border-destructive/40 bg-destructive/10 font-semibold text-destructive",
  due_today: "border-status-warning/40 bg-status-warning/15 font-semibold text-status-warning",
  upcoming: "border-status-info/30 bg-status-info/10 text-status-info",
  completed: "border-status-success/30 bg-status-success/10 text-status-success",
}

function RecentTaskRow({
  row,
  onChanged,
  language,
  dir,
}: {
  row: TaskRowData
  onChanged: () => void
  language: string
  dir: "ltr" | "rtl"
}) {
  const { task, contact, bucket } = row

  const contactName = contact?.name?.trim() || "—"
  const taskTitle = task.title || applicationText(language, "Untitled task")
  const dueDate = formatDateOnly(task.due_date, language)
  const isPastDue = bucket === "overdue"
  const priority = (task.task_priority || "none").toLowerCase()
  const priorityLabel = codeLabel(
    language,
    `priority.${priority}`,
    priority.charAt(0).toUpperCase() + priority.slice(1)
  )
  const bucketLabel = translateTaskBucket(bucket, language)

  return (
    <TableRow className={ROW_CLASS}>
      <TableCell className={cn(CELL_CLASS, "max-w-[220px] ps-3")}>
        <Link
          href={`/tasks/${task.id}`}
          title={taskTitle}
          className="block truncate text-[13px] font-medium text-foreground transition-colors hover:text-primary"
        >
          {taskTitle}
        </Link>
      </TableCell>

      <TableCell className={cn(CELL_CLASS, "max-w-[160px]")}>
        {contact ? (
          <Link
            href={`/contacts/${contact.id}`}
            title={contactName}
            className="block truncate text-[13px] text-muted-foreground transition-colors hover:text-primary"
          >
            {contactName}
          </Link>
        ) : (
          <span className="text-[13px] text-muted-foreground">—</span>
        )}
      </TableCell>

      <TableCell className={CELL_CLASS}>
        <Badge variant="outline" className="text-[11px]">
          {translateTaskType(task.task_subtype, language)}
        </Badge>
      </TableCell>

      <TableCell className={cn(CELL_CLASS, "text-[13px]")}>
        <span
          className={cn(
            "block truncate",
            isPastDue ? "font-medium text-destructive" : "text-muted-foreground"
          )}
        >
          {dueDate}
        </span>
      </TableCell>

      <TableCell className={CELL_CLASS}>
        {priority === "none" || priority === "" ? (
          <span className="text-[13px] text-muted-foreground">—</span>
        ) : (
          <Badge
            variant="outline"
            className={cn(
              "text-[11px] capitalize",
              getBadgeClasses("task_priority", priority, "bordered")
            )}
          >
            {priorityLabel}
          </Badge>
        )}
      </TableCell>

      <TableCell className={CELL_CLASS}>
        <Badge
          variant="outline"
          title={
            bucket === "overdue"
              ? row.daysOverdue === 0
                ? applicationText(language, "Due earlier today")
                : applicationPlural(language, row.daysOverdue, {
                    one: "Overdue by {count} day",
                    other: "Overdue by {count} days",
                  })
              : bucketLabel
          }
          className={cn("border text-[11px]", BUCKET_BADGE_CLASSES[bucket])}
        >
          {bucketLabel}
        </Badge>
      </TableCell>

      <TableCell className={cn(CELL_CLASS, "text-end")}>
        <TaskRowActions task={task} onChanged={onChanged} language={language} dir={dir} />
      </TableCell>
    </TableRow>
  )
}
