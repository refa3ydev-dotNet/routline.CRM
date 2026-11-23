"use client"

import * as React from "react"
import { CheckSquare, ChevronDown } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { sanitizeRichText } from "@/components/editor/tiptap-editor"
import { resolveSmartDate } from "@/components/shared/smart-date"
import { FloatingPanel } from "./FloatingPanel"
import type { ActivityEditorProps } from "./types"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { ConfiguredTaskFields } from "@/components/crm/ConfiguredTaskFields"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { authService } from "@/services/auth"
import { tasksService } from "@/services/tasks"
import { displayText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Profile } from "@/lib/types/crm"

function RecordChip({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-muted text-xs font-medium text-foreground border border-border">
      {label}
    </span>
  )
}

function entityLabelKey(entityType: ActivityEditorProps["entityType"]): string {
  switch (entityType) {
    case "contact":
      return "Contact"
    case "company":
      return "Company"
    case "deal":
      return "Deal"
    case "ticket":
      return "Ticket"
    case "document":
      return "Document"
    case "order":
      return "Order"
  }
}

export function TaskEditorSheet({
  open,
  onClose,
  onSaved,
  entityType,
  entityId,
  workspaceId,
}: ActivityEditorProps) {
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])

  const {
    layout,
    values,
    setFieldValue,
    fieldErrors,
    submitError,
    setSubmitError,
    resetFormState,
    validateFields,
  } = useConfiguredLayoutState(
    "task",
    {
      title: "",
      task_type: "to_do",
      priority: "none",
      queue: "general",
      reminder: "none",
      repeat: false,
      description: "",
    },
    workspaceId || null
  )

  const [dueDateTime, setDueDateTime] = React.useState(resolveSmartDate("in_3_days") + " 08:00 AM")
  const [smartDate, setSmartDate] = React.useState("in_3_days")
  const [saving, setSaving] = React.useState(false)
  const [owners, setOwners] = React.useState<Profile[]>([])

  React.useEffect(() => {
    if (!open || !workspaceId) return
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
  }, [open, workspaceId])

  const getFieldValueForBuild = (fieldId: string): unknown => {
    const trimmed = dueDateTime.trim()
    const firstSpace = trimmed.indexOf(" ")
    const dateStr = firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)
    const timeStr = firstSpace === -1 ? "" : trimmed.slice(firstSpace + 1).trim()

    if (fieldId === "due_date") return dateStr || undefined
    if (fieldId === "due_time") return timeStr || undefined
    if (fieldId === "description") {
      const raw = typeof values.description === "string" ? values.description : ""
      const htmlNotes = sanitizeRichText(raw)
      const hasNotes =
        htmlNotes !== "<p></p>" && htmlNotes.replace(/<[^>]*>/g, "").trim() !== ""
      return hasNotes ? htmlNotes : undefined
    }
    return values[fieldId]
  }

  const handleSave = async () => {
    if (!workspaceId || layout.loading || layout.loadError) return
    const ok = validateFields((field) => formatRequiredLayoutFieldError("task", field, language))
    if (!ok) return

    setSaving(true)
    setSubmitError(null)
    try {
      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => getFieldValueForBuild(field.id),
        {
          contact_id: entityType === "contact" ? entityId : undefined,
          company_id: entityType === "company" ? entityId : undefined,
          deal_id: entityType === "deal" ? entityId : undefined,
          form_layout_version: layout.version ?? undefined,
        }
      )

      const res = await tasksService.create(
        payload as Parameters<typeof tasksService.create>[0]
      )
      if (res.error) {
        if (res.error.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(res.error)
          return
        }
        setSubmitError(res.error)
        toast.error(serviceErrorText(language, res.error, text("Failed to create task")))
        return
      }

      toast.success(text("Task created"))
      resetFormState()
      onSaved()
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to create task"))
    } finally {
      setSaving(false)
    }
  }

  const titleVal = String(values.title ?? "").trim()
  const now = new Date()
  const locale = language === "ar" ? "ar-EG-u-nu-latn" : "en-GB"
  const dateStr = now.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
  const timeStr = now.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })

  return (
    <FloatingPanel
      open={open}
      onClose={onClose}
      icon={<CheckSquare className="w-4 h-4" />}
      title={text("Task")}
      associatedSection={
        <div dir={dir} className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{text("Associated with 1 record")}</span>
          <span className="text-border">—</span>
          <RecordChip label={text(entityLabelKey(entityType))} />
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
      }
      footer={
        <div dir={dir} className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {dateStr} · {timeStr}
          </span>
          <Button
            type="button"
            onClick={() => void handleSave()}
            disabled={!titleVal || layout.loading || Boolean(layout.loadError) || saving}
            className="bg-teal-600 hover:bg-teal-700 text-white rounded-lg px-5"
          >
            {saving ? text("Saving...") : text("Create")}
          </Button>
        </div>
      }
    >
      <div dir={dir} lang={language} className="flex flex-col gap-4 text-start">
        <CreateFormLayoutGate
          loading={layout.loading}
          loadError={layout.loadError}
          onRetry={layout.retry}
          language={language}
        >
          <CreateFormLayoutAlerts
            layoutChanged={layout.layoutChanged}
            submitError={submitError}
            onReviewChanges={() => {
              layout.applyLatestLayout()
              setSubmitError(null)
            }}
            language={language}
          />
          <ConfiguredTaskFields
            fields={layout.formFields}
            values={values}
            onChange={setFieldValue}
            errors={fieldErrors}
            profiles={owners}
            dueDateTime={dueDateTime}
            onDueDateTimeChange={setDueDateTime}
            smartDate={smartDate}
            onSmartDateChange={setSmartDate}
            language={language}
            dir={dir}
            hideAssociationPickers
            titlePlaceholder={text("Enter your task")}
          />
        </CreateFormLayoutGate>
      </div>
    </FloatingPanel>
  )
}
