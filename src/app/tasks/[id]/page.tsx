"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Loader2, Trash2, CheckCircle2, History } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FormField } from "@/components/shared/FormField"
import { tasksService } from "@/services/tasks"
import { authService } from "@/services/auth"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { LayoutRailCards } from "@/components/crm/LayoutDrivenCards"
import { useRecordPageLayout } from "@/hooks/use-record-page-layout"
import { displayText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import {
  TASK_PRIORITY_OPTIONS,
  TASK_QUEUE_OPTIONS,
  TASK_REMINDER_OPTIONS,
  TASK_TYPE_OPTIONS,
} from "@/lib/field-configs/tasks"
import { toast } from "sonner"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { cn } from "@/lib/utils"
import { sanitizeRichText } from "@/components/editor/tiptap-editor"
import DateTimePicker from "@/components/shared/date-time-picker"
import { SMART_DATE_OPTIONS, resolveSmartDate } from "@/components/shared/smart-date"
import dynamic from "next/dynamic"
import { TiptapEditorSkeleton } from "@/components/shared/LoadingSkeleton"
import { CrmPageLayout, CrmPageHeader } from "@/components/crm/CrmPageLayout"
import { DeleteConfirmDialog } from "@/components/crm/detail/DeleteConfirmDialog"
import type { Profile, TaskRecord } from "@/lib/types/crm"

const TiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then((m) => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton /> }
)

const PropertyHistoryPanel = dynamic(
  () => import("@/components/crm/PropertyHistoryPanel").then((m) => ({ default: m.PropertyHistoryPanel })),
  { ssr: false }
)

/** Adapter: the form's three card regions map to the layout's `form` region ids. */
const TASK_FORM_CARD_IDS = ['about', 'keyinfo', 'notes']

export default function EditTaskPage() {
  const params = useParams()
  const router = useRouter()
  const taskId = params.id as string
  const { workspaceId } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const layout = useRecordPageLayout('task')
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])

  const schema = React.useMemo(
    () =>
      z.object({
        title: z.string().trim().min(1, text("Task title is required")),
        task_type: z.string().optional(),
        priority: z.string().optional(),
      }),
    [text]
  )

  type TaskFormValues = z.infer<typeof schema>

  const [task, setTask] = React.useState<TaskRecord | null>(null)
  const [owners, setOwners] = React.useState<Profile[]>([])
  const [loading, setLoading] = React.useState(true)
  const [notes, setNotes] = React.useState("")
  const [smartDate, setSmartDate] = React.useState("custom")
  const [dueDateTime, setDueDateTime] = React.useState("")
  const [assignedTo, setAssignedTo] = React.useState("unassigned")
  const [queue, setQueue] = React.useState("none")
  const [repeat, setRepeat] = React.useState(false)
  const [reminder, setReminder] = React.useState("none")
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [historyOpen, setHistoryOpen] = React.useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setValue,
    watch,
  } = useForm<TaskFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      task_type: "to_do",
      priority: "none",
    },
  })

  const taskType = watch("task_type") || "to_do"
  const priority = watch("priority") || "none"

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    authService
      .listProfiles(workspaceId)
      .then(({ data }) => {
        if (active && data) setOwners(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [workspaceId])

  React.useEffect(() => {
    if (!taskId) return
    let active = true
    const controller = new AbortController()
    setLoading(true)

    tasksService.getById(taskId, controller.signal).then(({ data, error }) => {
      if (!active) return
      if (error || !data) {
        toast.error(serviceErrorText(language, error, text("Failed to load task")))
        router.push("/tasks")
        return
      }
      setTask(data)
      reset({
        title: data.title || "",
        task_type: data.task_type || data.task_subtype || "to_do",
        priority: data.priority || data.task_priority || "none",
      })
      setNotes(data.description || "")
      setAssignedTo(data.owner_id || "unassigned")
      setQueue(data.queue || data.task_queue || "none")
      setRepeat(Boolean(data.repeat ?? data.task_repeat))
      setReminder(data.reminder || data.task_reminder || "none")
      if (data.due_date) {
        const dateOnly = data.due_date.slice(0, 10)
        setDueDateTime(`${dateOnly} ${data.due_time || "08:00 AM"}`.trim())
      } else {
        setDueDateTime(resolveSmartDate("in_3_days") + " 08:00 AM")
      }
      setLoading(false)
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [taskId, reset, router, language, text])

  const formatLocaleDate = React.useCallback(
    (value?: string | null) => {
      if (!value) return "--"
      const d = new Date(value)
      if (Number.isNaN(d.getTime())) return "--"
      return new Intl.DateTimeFormat(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(d)
    },
    [language]
  )

  const handleSave = async (values: TaskFormValues) => {
    if (!task) return
    try {
      const htmlNotes = sanitizeRichText(notes)
      const trimmedDateTime = dueDateTime.trim()
      const firstSpace = trimmedDateTime.indexOf(" ")
      const dateStr = firstSpace === -1 ? trimmedDateTime : trimmedDateTime.slice(0, firstSpace)
      const timeStr = firstSpace === -1 ? "" : trimmedDateTime.slice(firstSpace + 1).trim()

      const hasNotes =
        htmlNotes && htmlNotes !== "<p></p>" && htmlNotes.replace(/<[^>]*>/g, "").trim() !== ""

      const res = await tasksService.update(
        task.id,
        {
          title: values.title,
          task_type: values.task_type || "to_do",
          priority: values.priority || "none",
          due_date: dateStr || null,
          due_time: timeStr || null,
          owner_id: assignedTo && assignedTo !== "unassigned" ? assignedTo : null,
          queue: queue || "none",
          repeat,
          reminder: reminder || "none",
          description: hasNotes ? htmlNotes : null,
        },
        task.version
      )

      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to update task")))
        return
      }

      if (res.data) setTask(res.data)
      toast.success(text("Task updated successfully"))
      router.push("/tasks")
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : text("Failed to update task"))
    }
  }

  const execDelete = async () => {
    if (!task) return
    setIsDeleting(true)
    try {
      const { error } = await tasksService.delete(task.id, task.version)
      if (error) {
        toast.error(serviceErrorText(language, error, text("Failed to delete task")))
        setIsDeleting(false)
        return
      }
      toast.success(text("Task deleted"))
      router.push("/tasks")
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : text("Failed to delete task"))
      setIsDeleting(false)
    }
  }

  const handleToggleComplete = async () => {
    if (!task) return
    try {
      const nextCompleted = !task.completed
      const res = await tasksService.update(
        task.id,
        { completed: nextCompleted },
        task.version
      )
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to update task")))
        return
      }
      if (res.data) {
        setTask(res.data)
      } else {
        setTask({ ...task, completed: nextCompleted })
      }
      toast.success(nextCompleted ? text("Task completed") : text("Task marked as pending"))
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : text("Failed to update task"))
    }
  }

  if (loading) {
    return (
      <CrmPageLayout lang={language} dir={dir}>
        <div className="flex items-center justify-center h-full">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </CrmPageLayout>
    )
  }

  if (!task) return null

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text("Edit task")}
        icon={<CheckCircle2 className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-[13px] gap-1.5"
              onClick={() => router.push("/tasks")}
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {text("Back to tasks")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-[13px] gap-1.5"
              onClick={() => setHistoryOpen(true)}
            >
              <History className="h-4 w-4" />
              {text("Recent history")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-[13px] gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => setDeleteDialogOpen(true)}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              {text("Delete")}
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto p-6">
          <form onSubmit={handleSubmit(handleSave)} className="space-y-6">
            <LayoutRailCards regions={layout.draft} regionId="form" cardIds={TASK_FORM_CARD_IDS}
              status={layout.status} onEditingChange={(dirty) => layout.setRecordDraftDirty("task-form", dirty)}>
            <React.Fragment>
            {/* Task Title */}
            <FormField label={text("Task Title")} required error={errors.title?.message}>
              <Input
                {...register("title")}
                placeholder={text("Enter task title")}
                className={cn("h-10", errors.title && "border-[var(--color-hs-red)]")}
              />
            </FormField>

            {/* Completed Toggle */}
            <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/30">
              <Checkbox
                checked={task.completed}
                onCheckedChange={handleToggleComplete}
                className="h-5 w-5"
              />
              <div className="flex flex-col text-start">
                <span className="text-[13px] font-semibold text-foreground">
                  {task.completed ? text("Completed") : text("Mark as completed")}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {task.completed
                    ? text("This task is marked as done")
                    : text("Toggle to mark this task as done")}
                </span>
              </div>
            </div>

            {/* Linked CRM records */}
            {(task.contact || task.company || task.deal) && (
              <div className="flex flex-wrap gap-2 text-[12px]">
                {task.contact && (
                  <Link
                    href={`/contacts/${task.contact.id}`}
                    className="px-2.5 py-1 rounded-full bg-muted border border-border hover:border-primary transition-colors"
                  >
                    {text("Contact")}: {task.contact.name}
                  </Link>
                )}
                {task.company && (
                  <Link
                    href={`/companies/${task.company.id}`}
                    className="px-2.5 py-1 rounded-full bg-muted border border-border hover:border-primary transition-colors"
                  >
                    {text("Company")}: {task.company.name}
                  </Link>
                )}
                {task.deal && (
                  <Link
                    href={`/deals/${task.deal.id}`}
                    className="px-2.5 py-1 rounded-full bg-muted border border-border hover:border-primary transition-colors"
                  >
                    {text("Deal")}: {task.deal.name}
                  </Link>
                )}
              </div>
            )}

            {/* Task Type & Priority */}
            <div className="grid grid-cols-2 gap-4">
              <FormField label={text("Task Type")} required>
                <Select value={taskType} onValueChange={(v) => setValue("task_type", v)}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder={text("Select type")} />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={4}>
                    {TASK_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {language === "ar" ? opt.labelAr : opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={text("Priority")} required>
                <Select value={priority} onValueChange={(v) => setValue("priority", v)}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder={text("Select priority")} />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={4}>
                    {TASK_PRIORITY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {language === "ar" ? opt.labelAr : opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            </React.Fragment>
            <React.Fragment>
            {/* Assigned to & Queue */}
            <div className="grid grid-cols-2 gap-4">
              <FormField label={text("Assigned to")}>
                <Select value={assignedTo} onValueChange={setAssignedTo}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder={text("Select assignee")} />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={4}>
                    <SelectItem value="unassigned">{text("Unassigned")}</SelectItem>
                    {owners.map((owner) => {
                      const label =
                        `${owner.first_name || ""} ${owner.last_name || ""}`.trim() ||
                        owner.id
                      return (
                        <SelectItem key={owner.id} value={owner.id}>
                          {label}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={text("Queue")}>
                <Select value={queue} onValueChange={setQueue}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder={text("None")} />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={4}>
                    {TASK_QUEUE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {language === "ar" ? opt.labelAr : opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            {/* Due date */}
            <FormField label={text("Due date")}>
              <DateTimePicker
                value={dueDateTime}
                onChange={(val) => {
                  setSmartDate("custom")
                  setDueDateTime(val)
                }}
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {SMART_DATE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSmartDate(opt.value)
                      const datePart = resolveSmartDate(opt.value)
                      const timePart = dueDateTime.split(" ").slice(1).join(" ") || "08:00 AM"
                      setDueDateTime(datePart + " " + timePart)
                    }}
                    className={cn(
                      "px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors",
                      smartDate === opt.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
                    )}
                  >
                    {text(opt.label)}
                  </button>
                ))}
              </div>
            </FormField>

            {/* Reminder & Repeat */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <FormField label={text("Reminder")}>
                <Select value={reminder} onValueChange={setReminder}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder={text("No reminder")} />
                  </SelectTrigger>
                  <SelectContent position="popper" sideOffset={4}>
                    {TASK_REMINDER_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {language === "ar" ? opt.labelAr : opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <label className="flex items-center gap-2.5 h-10 px-3 rounded-md border border-border cursor-pointer">
                <Checkbox checked={repeat} onCheckedChange={(v) => setRepeat(!!v)} />
                <span className="text-[13px] font-medium text-foreground">{text("Repeat")}</span>
              </label>
            </div>

            </React.Fragment>
            <React.Fragment>
            {/* Notes */}
            <FormField label={text("Notes")}>
              <TiptapEditor
                content={notes}
                onChange={setNotes}
                placeholder={text("Add notes about this task...")}
                toolbarVariant="task"
                minHeight="120px"
              />
            </FormField>

            {/* Metadata */}
            <div className="pt-4 border-t border-border space-y-2">
              <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                <span className="font-medium">{text("Created")}:</span>
                <span>{formatLocaleDate(task.created_at)}</span>
              </div>
              {task.updated_at && (
                <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                  <span className="font-medium">{text("Updated")}:</span>
                  <span>{formatLocaleDate(task.updated_at)}</span>
                </div>
              )}
            </div>

            </React.Fragment>
            </LayoutRailCards>
            {/* Footer Actions — persistent, outside the record page layout. */}
            <div className="sticky bottom-0 bg-background pt-4 pb-6 border-t border-border flex items-center gap-2">
              <Button
                type="submit"
                className="h-9 text-[13px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm disabled:opacity-50"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin me-1.5" />
                    {text("Saving...")}
                  </>
                ) : (
                  text("Save changes")
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
                onClick={() => router.push("/tasks")}
              >
                {text("Cancel")}
              </Button>
            </div>
          </form>
        </div>
      </div>

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityLabel="task"
        entityDisplayName={task.title || text("this task")}
        onConfirm={execDelete}
        language={language}
        dir={dir}
      />

      {historyOpen && (
        <PropertyHistoryPanel
          entityType="task"
          entityId={task.id}
          entityTitle={task.title}
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          language={language}
          dir={dir}
        />
      )}
    </CrmPageLayout>
  )
}
