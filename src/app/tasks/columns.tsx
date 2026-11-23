"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar } from "@/components/crm/Avatar"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { Phone, Mail, CheckCircle2, MessageSquare, Clock } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import type { Activity } from "@/lib/types/crm"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import {
  TASK_PRIORITY_OPTIONS,
  TASK_QUEUE_OPTIONS,
  TASK_TYPE_OPTIONS,
} from "@/lib/field-configs/tasks"

export interface GetTaskColumnsOptions extends CrmDisplayProps {
  onToggleComplete?: (task: Activity) => void
  onRowClick?: (task: Activity) => void
  workspaceToday?: string
}

function normalizeTaskType(task: Activity): string {
  return (task.task_type || task.task_subtype || "to_do").toLowerCase()
}

function normalizePriority(task: Activity): string {
  return (task.priority || task.task_priority || "none").toLowerCase()
}

function normalizeQueue(task: Activity): string {
  return (task.queue || task.task_queue || "general").toLowerCase()
}

function formatDueDate(dateValue: string | null | undefined, dueTime: string | null | undefined, language: string): string {
  if (!dateValue) return "—"
  const parsed = new Date(dateValue)
  if (Number.isNaN(parsed.getTime())) return dateValue
  const locale = language === "ar" ? "ar-EG-u-nu-latn" : "en-US"
  const formatted = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed)
  return dueTime ? `${formatted} · ${dueTime}` : formatted
}

function isTaskOverdue(task: Activity, workspaceToday?: string): boolean {
  if (task.completed) return false
  if (task.due_at) {
    const dueAtMs = new Date(task.due_at).getTime()
    if (!Number.isNaN(dueAtMs)) return dueAtMs < Date.now()
  }
  if (!task.due_date) return false
  const datePart = task.due_date.slice(0, 10)
  if (workspaceToday) {
    return datePart < workspaceToday
  }
  const parsed = new Date(task.due_date)
  return !Number.isNaN(parsed.getTime()) && parsed.getTime() < Date.now()
}

export function getTaskColumns(options: GetTaskColumnsOptions = {}): ColumnDef<Activity>[] {
  const language = options.language || "en"
  const text = (value: string) => displayText({ language }, value)

  const localizeOpts = <T extends readonly { value: string; label: string; labelAr: string }[]>(opts: T) =>
    opts.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label }))

  const priorityTone: Record<string, string> = {
    high: "bg-destructive/10 text-destructive border-destructive/30",
    medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    low: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    none: "bg-muted text-muted-foreground border-border",
  }

  return [
    {
      id: "select",
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label={text("Select all")}
            className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue data-indeterminate:bg-stage-blue data-indeterminate:border-stage-blue data-indeterminate:text-white"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={text("Select row")}
            className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue"
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
      size: 28,
    },
    {
      id: "complete",
      header: () => <span className="sr-only">{text("Status")}</span>,
      cell: ({ row }) => {
        const task = row.original
        return (
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                options.onToggleComplete?.(task)
              }}
              aria-label={task.completed ? text("Mark as incomplete") : text("Mark completed")}
              title={task.completed ? text("Mark as incomplete") : text("Mark completed")}
              className="p-0.5 rounded-full hover:bg-muted transition-colors"
            >
              <CheckCircle2
                className={cn(
                  "h-4 w-4 transition-colors",
                  task.completed
                    ? "text-primary fill-primary/15"
                    : "text-muted-foreground/50 hover:text-primary"
                )}
              />
            </button>
          </div>
        )
      },
      enableSorting: false,
      enableHiding: false,
      size: 32,
    },
    {
      accessorKey: "title",
      header: text("Title"),
      cell: ({ row }) => {
        const task = row.original
        const linked = (task as unknown as {
          contact?: { name: string } | null
          company?: { name: string } | null
          deal?: { name: string } | null
        })
        const linkedName = linked.contact?.name || linked.company?.name || linked.deal?.name
        return (
          <div className="flex flex-col min-w-0">
            <Link
              href={`/tasks/${task.id}`}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "text-[13px] font-semibold hover:underline truncate text-start",
                task.completed ? "text-muted-foreground line-through" : "text-[var(--color-hs-blue)]"
              )}
            >
              {task.title || text("Untitled task")}
            </Link>
            {linkedName && (
              <span className="text-[11px] text-muted-foreground truncate">
                {linkedName}
              </span>
            )}
          </div>
        )
      },
      meta: { editable: true },
    },
    {
      accessorKey: "task_type",
      header: text("Task type"),
      cell: ({ row }) => {
        const type = normalizeTaskType(row.original)
        return (
          <div className="flex items-center gap-2">
            {type === "call" && <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
            {type === "email" && <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
            {type === "message" && <MessageSquare className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
            {(type === "follow_up" || type === "follow_up_after_meeting") && (
              <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            )}
            {(type === "to_do" ||
              !["call", "email", "message", "follow_up", "follow_up_after_meeting"].includes(type)) && (
              <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            )}
            <span className="text-[13px] text-muted-foreground">{text(type)}</span>
          </div>
        )
      },
      meta: {
        editable: true,
        options: localizeOpts(TASK_TYPE_OPTIONS),
      },
    },
    {
      accessorKey: "priority",
      header: text("Priority"),
      cell: ({ row }) => {
        const p = normalizePriority(row.original)
        return (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border",
              priorityTone[p] ?? priorityTone.none
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                p === "high"
                  ? "bg-destructive"
                  : p === "medium"
                    ? "bg-amber-500"
                    : p === "low"
                      ? "bg-emerald-500"
                      : "bg-muted-foreground/50"
              )}
            />
            {text(p)}
          </span>
        )
      },
      meta: {
        editable: true,
        options: localizeOpts(TASK_PRIORITY_OPTIONS),
      },
    },
    {
      accessorKey: "due_date",
      header: text("Due date"),
      cell: ({ row }) => {
        const task = row.original
        const overdue = isTaskOverdue(task, options.workspaceToday)
        return (
          <div
            className={cn(
              "text-[13px]",
              overdue ? "text-destructive font-medium" : "text-muted-foreground"
            )}
          >
            {formatDueDate(task.due_date, task.due_time, language)}
          </div>
        )
      },
      meta: { editable: true },
    },
    {
      id: "owner",
      accessorKey: "owner_id",
      header: text("Assigned to"),
      cell: ({ row }) => {
        const owner = row.original.owner
        if (!owner) {
          return <span className="text-[13px] text-muted-foreground">{text("Unassigned")}</span>
        }
        const name = `${owner.first_name || ""} ${owner.last_name || ""}`.trim()
        return (
          <div className="flex items-center gap-2 min-w-0">
            <Avatar firstName={owner.first_name} lastName={owner.last_name} avatarUrl={owner.avatar_url} size="sm" />
            <span className="text-[13px] text-muted-foreground truncate">{name || text("Unassigned")}</span>
          </div>
        )
      },
    },
    {
      accessorKey: "queue",
      header: text("Queue"),
      cell: ({ row }) => {
        const q = normalizeQueue(row.original)
        return <div className="text-[13px] text-muted-foreground">{text(q)}</div>
      },
      meta: {
        editable: true,
        options: localizeOpts(TASK_QUEUE_OPTIONS),
      },
    },
    {
      accessorKey: "created_at",
      header: text("Created"),
      cell: ({ row }) => <CrmDateCell date={row.original.created_at} language={language} />,
    },
  ]
}

export const columns = (
  onComplete: (id: string) => void,
  language?: string
): ColumnDef<Activity>[] =>
  getTaskColumns({
    language,
    onToggleComplete: (task) => onComplete(task.id),
  })
