"use client"

import * as React from "react"
import Link from "next/link"
import {
  MoreHorizontal,
  CheckCircle2,
  CalendarClock,
  UserPlus,
  ListTodo,
  Contact,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { activitiesService } from "@/services/activities"
import { authService } from "@/services/auth"
import { useAuth } from "@/hooks/use-auth"
import { applicationText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Profile } from "@/lib/types/crm"
import { cn } from "@/lib/utils"
import type { DashboardTaskRecord } from "./useDashboardData"

function isConflictError(err: { status?: number; code?: string | null } | null): boolean {
  if (!err) return false
  return (
    err.status === 409 ||
    err.status === 412 ||
    err.status === 428 ||
    err.code === "version_conflict" ||
    err.code === "precondition_failed" ||
    err.code === "version_required" ||
    err.code === "authorization_changed"
  )
}

export function TaskRowActions({
  task,
  onChanged,
  className,
  language = "en",
  dir = "ltr",
}: {
  task: DashboardTaskRecord
  onChanged: () => void
  className?: string
  language?: string
  dir?: "ltr" | "rtl"
}) {
  const { workspaceId } = useAuth()

  const [open, setOpen] = React.useState(false)
  const [panel, setPanel] = React.useState<"none" | "reschedule" | "assign">("none")
  const [pending, setPending] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const [profiles, setProfiles] = React.useState<Profile[] | null>(null)

  const canAct = Boolean(workspaceId) && task.can_edit
  const isDone = Boolean(task.completed)

  function openPanel(next: "reschedule" | "assign") {
    if (!canAct) return
    setPanel((current) => (current === next ? "none" : next))
    if (next !== "assign" || profiles !== null) return
    authService
      .listProfiles(workspaceId ?? "")
      .then((res) => setProfiles(res.error ? [] : (res.data ?? [])))
      .catch(() => setProfiles([]))
  }

  async function run(
    action: string,
    successMessage: string,
    call: () => Promise<{ error: { message: string; status?: number; code?: string } | null }>
  ) {
    if (!workspaceId) {
      setError(applicationText(language, "You need to sign in to update tasks."))
      return
    }
    if (!task.can_edit) {
      setError(applicationText(language, "You don't have permission to edit this task."))
      return
    }
    setPending(action)
    setError(null)
    try {
      const res = await call()
      if (res.error) {
        const message =
          serviceErrorText(
            language,
            res.error,
            applicationText(language, "Could not update the task.")
          ) ?? applicationText(language, "Could not update the task.")
        setError(message)
        toast.error(message)
        if (isConflictError(res.error)) {
          onChanged()
        }
        return
      }
      toast.success(successMessage)
      onChanged()
      setOpen(false)
      setPanel("none")
    } catch (e) {
      const message =
        e instanceof Error
          ? e.message
          : applicationText(language, "Could not update the task.")
      setError(message)
      toast.error(message)
    } finally {
      setPending(null)
    }
  }

  const contactHref = task.contact_id ? `/contacts/${task.contact_id}` : null

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setPanel("none")
          setError(null)
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={applicationText(language, "Task actions")}
          className={cn("text-muted-foreground hover:text-foreground", className)}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-64 p-1.5" dir={dir}>
        <MenuItem
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          disabled={isDone || pending !== null || !canAct}
          busy={pending === "complete"}
          onClick={() =>
            run("complete", applicationText(language, "Task marked complete"), () =>
              activitiesService.complete(task.id, workspaceId ?? "", task.version)
            )
          }
        >
          {isDone
            ? applicationText(language, "Already completed")
            : applicationText(language, "Mark Complete")}
        </MenuItem>

        <MenuItem
          icon={<CalendarClock className="h-4 w-4" aria-hidden="true" />}
          disabled={isDone || pending !== null || !canAct}
          busy={pending === "reschedule"}
          onClick={() => openPanel("reschedule")}
          active={panel === "reschedule"}
        >
          {applicationText(language, "Reschedule")}
        </MenuItem>

        {panel === "reschedule" && (
          <div className="mb-1.5 rounded-md bg-muted/60 p-2">
            <label
              htmlFor={`reschedule-${task.id}`}
              className="mb-1 block text-[12px] font-medium text-muted-foreground"
            >
              {applicationText(language, "New due date")}
            </label>
            <Input
              id={`reschedule-${task.id}`}
              type="date"
              dir="ltr"
              key={task.due_date ?? "none"}
              defaultValue={task.due_date ? task.due_date.slice(0, 10) : ""}
              disabled={pending !== null}
              className="h-8 text-[13px]"
              onChange={(e) => {
                const value = e.target.value
                if (!value) return
                run(
                  "reschedule",
                  applicationText(language, "Task rescheduled"),
                  () =>
                    activitiesService.update(
                      task.id,
                      { due_date: value },
                      workspaceId ?? "",
                      task.version
                    )
                )
              }}
            />
          </div>
        )}

        <MenuItem
          icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
          disabled={pending !== null || !canAct}
          busy={pending === "assign"}
          onClick={() => openPanel("assign")}
          active={panel === "assign"}
        >
          {applicationText(language, "Assign")}
        </MenuItem>

        {panel === "assign" && (
          <div className="mb-1.5 max-h-40 overflow-y-auto rounded-md bg-muted/60 p-1.5">
            {profiles === null ? (
              <div className="flex flex-col gap-1.5 p-1">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-3/4" />
              </div>
            ) : profiles.length === 0 ? (
              <p className="px-1.5 py-1.5 text-[12px] text-muted-foreground">
                {applicationText(language, "No members available to assign.")}
              </p>
            ) : (
              profiles.map((profile) => {
                const label =
                  [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
                  applicationText(language, "Unnamed member")
                const isCurrent = profile.id === task.owner_id
                return (
                  <button
                    key={profile.id}
                    type="button"
                    disabled={pending !== null}
                    onClick={() =>
                      run(
                        "assign",
                        applicationText(language, "Assigned to {name}", { name: label }),
                        () =>
                          activitiesService.update(
                            task.id,
                            { owner_id: profile.id },
                            workspaceId ?? "",
                            task.version
                          )
                      )
                    }
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-start text-[13px] transition-colors",
                      isCurrent
                        ? "bg-background font-semibold text-foreground"
                        : "text-foreground hover:bg-background/70"
                    )}
                  >
                    <span className="truncate">{label}</span>
                    {isCurrent && (
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {applicationText(language, "Current")}
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        )}

        <div className="my-1 h-px bg-border" aria-hidden="true" />

        <MenuItem
          icon={<ListTodo className="h-4 w-4" aria-hidden="true" />}
          href={`/tasks/${task.id}`}
        >
          {applicationText(language, "View task")}
        </MenuItem>

        {contactHref && (
          <MenuItem
            icon={<Contact className="h-4 w-4" aria-hidden="true" />}
            href={contactHref}
          >
            {applicationText(language, "Open contact")}
          </MenuItem>
        )}

        {error && (
          <p
            role="alert"
            className="mt-1 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[12px] font-medium text-destructive"
          >
            {error}
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}

function MenuItem({
  icon,
  children,
  onClick,
  href,
  disabled,
  busy,
  active,
}: {
  icon: React.ReactNode
  children: React.ReactNode
  onClick?: () => void
  href?: string
  disabled?: boolean
  busy?: boolean
  active?: boolean
}) {
  const className = cn(
    "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-start text-[13px] font-medium transition-colors",
    disabled
      ? "cursor-not-allowed text-muted-foreground/50"
      : "text-foreground hover:bg-muted",
    active && !disabled && "bg-muted"
  )

  if (href && !disabled) {
    return (
      <Link href={href} className={className} onClick={onClick}>
        {icon}
        <span className="truncate">{children}</span>
      </Link>
    )
  }

  return (
    <button type="button" className={className} disabled={disabled} onClick={onClick}>
      {icon}
      <span className="truncate">{children}</span>
      {busy && (
        <span
          className="ms-auto h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
    </button>
  )
}
