"use client"

import * as React from "react"
import { X, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { EditableField } from "@/components/crm/EditableField"
import { getTaskFieldConfig } from "@/lib/field-configs/tasks"
import { tasksService } from "@/services/tasks"
import { authService } from "@/services/auth"
import { useAuth } from "@/hooks/use-auth"
import { toast } from "sonner"
import { sanitizeRichText } from "@/components/editor/tiptap-editor"
import dynamic from "next/dynamic"
import { TiptapEditorSkeleton } from "@/components/shared/LoadingSkeleton"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Activity } from "@/lib/types/crm"
import type { FieldOption } from "@/components/crm/EditableField"

const TiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then((m) => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton className="min-h-[100px]" /> }
)

interface TaskEditSidebarProps {
  task: Activity | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
}

export function TaskEditSidebar({ task, open, onOpenChange, onSaved }: TaskEditSidebarProps) {
  const { workspaceId } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])

  const taskKey = task ? `${task.id}:${task.version ?? ""}` : "none"
  const [ownerOptions, setOwnerOptions] = React.useState<FieldOption[]>([])
  const [saving, setSaving] = React.useState<string | null>(null)
  const [noteState, setNoteState] = React.useState<{
    key: string
    content: string
    expanded: boolean
  } | null>(null)
  const [noteSaving, setNoteSaving] = React.useState(false)
  const [versionState, setVersionState] = React.useState<{ key: string; version: string } | null>(
    null
  )
  const currentVersion = versionState?.key === taskKey ? versionState.version : task?.version
  const noteContent = noteState?.key === taskKey ? noteState.content : task?.description || ""
  const noteExpanded = noteState?.key === taskKey ? noteState.expanded : false

  React.useEffect(() => {
    if (open && workspaceId) {
      authService
        .listProfiles(workspaceId)
        .then(({ data }) => {
          if (data) {
            setOwnerOptions([
              { label: text("Unassigned"), value: "" },
              ...data.map((p) => ({
                label: `${p.first_name || ""} ${p.last_name || ""}`.trim() || p.id,
                value: p.id,
              })),
            ])
          }
        })
        .catch(() => {})
    }
  }, [open, workspaceId, text])

  const fieldConfigs = React.useMemo(() => getTaskFieldConfig(language), [language])

  const handleSave = React.useCallback(
    async (fieldKey: string, newValue: string | number | null) => {
      if (!task || !workspaceId) return
      setSaving(fieldKey)
      try {
        const val = newValue === "" ? null : newValue
        const apiVal =
          fieldKey === "completed" || fieldKey === "repeat"
            ? val === 1 || val === "true"
            : val
        const res = await tasksService.update(
          task.id,
          { [fieldKey]: apiVal } as Record<string, unknown>,
          currentVersion
        )
        if (res.error) {
          const message = serviceErrorText(language, res.error, text("Failed to update task"))
          toast.error(message)
          throw new Error(message ?? "Failed to update task")
        }
        if (res.data?.version) {
          setVersionState({ key: taskKey, version: res.data.version })
        }
        toast.success(text("Field updated"))
        onSaved?.()
      } catch (err: unknown) {
        if (!(err instanceof Error)) {
          toast.error(text("Failed to update task"))
        }
        throw err
      } finally {
        setSaving(null)
      }
    },
    [task, workspaceId, currentVersion, taskKey, language, text, onSaved]
  )

  const handleNoteSave = React.useCallback(async () => {
    if (!task || !workspaceId) return
    setNoteSaving(true)
    try {
      const html = sanitizeRichText(noteContent)
      const res = await tasksService.update(task.id, { description: html }, currentVersion)
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to update notes")))
        return
      }
      if (res.data?.version) {
        setVersionState({ key: taskKey, version: res.data.version })
      }
      toast.success(text("Notes updated"))
      setNoteState({ key: taskKey, content: html, expanded: false })
      onSaved?.()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to update notes"))
    } finally {
      setNoteSaving(false)
    }
  }, [task, workspaceId, noteContent, currentVersion, taskKey, language, text, onSaved])

  const getFieldOptions = (fieldKey: string): FieldOption[] | undefined => {
    if (fieldKey === "owner_id") return ownerOptions
    const config = fieldConfigs.find((f) => f.key === fieldKey)
    return config?.options
  }

  const getFieldValue = (fieldKey: string): string | number | null => {
    if (!task) return null
    if (fieldKey === "completed") return task.completed ? 1 : 0
    if (fieldKey === "owner_id") return task.owner_id || null
    if (fieldKey === "task_type") return task.task_type || task.task_subtype || "to_do"
    if (fieldKey === "priority") return task.priority || task.task_priority || "none"
    if (fieldKey === "queue") return task.queue || task.task_queue || "none"
    if (fieldKey === "repeat") return (task.repeat ?? task.task_repeat) ? 1 : 0
    if (fieldKey === "reminder") return task.reminder || task.task_reminder || "none"
    if (fieldKey === "description") return null
    return ((task as unknown as Record<string, unknown>)[fieldKey] as string | number | null) ?? null
  }

  if (!open) return null

  const fieldsToShow = fieldConfigs.filter(
    (f) => f.key !== "description" && f.key !== "created_at" && f.key !== "completed"
  )

  return (
    <div
      dir={dir}
      lang={language}
      className={cn(
        "h-full border-s border-border bg-background flex flex-col overflow-hidden shrink-0 text-start",
        "transition-all duration-300 ease-in-out"
      )}
      style={{ width: open ? 380 : 0 }}
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b border-border shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground">{text("Edit task")}</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground"
            onClick={() => onOpenChange(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        {task && (
          <div className="mt-2 text-[13px] text-muted-foreground truncate">{task.title}</div>
        )}
      </div>

      {/* Fields */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {task ? (
          <div className="flex flex-col gap-4">
            {fieldsToShow.map((field) => {
              const value = getFieldValue(field.key)
              const options = getFieldOptions(field.key)
              return (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <label className="text-[12px] text-muted-foreground uppercase tracking-wider font-semibold">
                    {field.label}
                  </label>
                  {saving === field.key && (
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {text("Saving...")}
                    </div>
                  )}
                  <EditableField
                    value={value}
                    type={field.type === "lifecycle" ? "select" : field.type}
                    options={options}
                    editable={field.editable}
                    layout="stacked"
                    language={language}
                    onSave={(v) => handleSave(field.key, v)}
                  />
                </div>
              )
            })}

            {/* Notes / Description (richtext) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] text-muted-foreground uppercase tracking-wider font-semibold">
                {text("Notes")}
              </label>
              {noteExpanded ? (
                <div className="flex flex-col gap-2">
                  <TiptapEditor
                    content={noteContent}
                    onChange={(content) =>
                      setNoteState({ key: taskKey, content, expanded: true })
                    }
                    placeholder={text("Add notes about this task...")}
                    toolbarVariant="task"
                    minHeight="100px"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      className="h-7 text-[12px]"
                      onClick={handleNoteSave}
                      disabled={noteSaving}
                    >
                      {noteSaving ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin me-1" />
                          {text("Saving...")}
                        </>
                      ) : (
                        text("Save")
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[12px]"
                      onClick={() => {
                        setNoteState({
                          key: taskKey,
                          content: task.description || "",
                          expanded: false,
                        })
                      }}
                    >
                      {text("Cancel")}
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() =>
                    setNoteState({
                      key: taskKey,
                      content: task.description || "",
                      expanded: true,
                    })
                  }
                  className="min-h-[60px] p-2.5 rounded-md border border-dashed border-border hover:border-primary/50 cursor-pointer text-[13px] text-muted-foreground transition-colors"
                >
                  {task.description ? (
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none line-clamp-4"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichText(task.description) }}
                    />
                  ) : (
                    <span>{text("Add notes about this task...")}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">{text("Loading...")}</div>
        )}
      </div>
    </div>
  )
}
