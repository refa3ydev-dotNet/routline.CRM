"use client"

import * as React from "react"
import Link from "next/link"
import { ExternalLink, Loader2 } from "lucide-react"
import { toast } from "sonner"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  VisuallyHidden,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { sanitizeRichText } from "@/components/editor/tiptap-editor"
import { resolveSmartDate } from "@/components/shared/smart-date"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import {
  ConfiguredTaskFields,
  type LinkedTaskOption,
} from "@/components/crm/ConfiguredTaskFields"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { useAuth } from "@/hooks/use-auth"
import { authService } from "@/services/auth"
import { companiesService } from "@/services/companies"
import { contactsService } from "@/services/contacts"
import { dealsService } from "@/services/deals"
import { tasksService } from "@/services/tasks"
import { displayText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Profile } from "@/lib/types/crm"

interface CreateTaskSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  workspaceId?: string
  ownerId?: string
}

export function CreateTaskSheet({
  open,
  onOpenChange,
  onSuccess,
  workspaceId: propWorkspaceId,
  ownerId,
}: CreateTaskSheetProps) {
  const { workspaceId: authWorkspaceId } = useAuth()
  const workspaceId = propWorkspaceId || authWorkspaceId || ""
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])

  const getInitialValues = React.useCallback(
    () => ({
      title: "",
      task_type: "to_do",
      priority: "none",
      queue: "none",
      reminder: "none",
      repeat: false,
      owner_id: ownerId || "",
      description: "",
    }),
    [ownerId]
  )

  const {
    layout,
    values,
    setFieldValue,
    fieldErrors,
    submitError,
    setSubmitError,
    resetFormState,
    validateFields,
  } = useConfiguredLayoutState("task", getInitialValues(), workspaceId || null)

  const [smartDate, setSmartDate] = React.useState("in_3_days")
  const [dueDateTime, setDueDateTime] = React.useState(resolveSmartDate("in_3_days") + " 08:00 AM")
  const [owners, setOwners] = React.useState<Profile[]>([])
  const [contacts, setContacts] = React.useState<LinkedTaskOption[]>([])
  const [companies, setCompanies] = React.useState<LinkedTaskOption[]>([])
  const [deals, setDeals] = React.useState<LinkedTaskOption[]>([])
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  React.useEffect(() => {
    if (!open || !workspaceId) return
    let active = true
    Promise.all([
      authService.listProfiles(workspaceId).catch(() => ({ data: [] })),
      contactsService.getAll({ workspace_id: workspaceId, limit: 100 }).catch(() => ({ data: [] })),
      companiesService.getAll({ workspace_id: workspaceId, limit: 100 }).catch(() => ({ data: [] })),
      dealsService.getAll({}, { limit: 100 }).catch(() => ({ data: [] })),
    ]).then(([profilesRes, contactsRes, companiesRes, dealsRes]) => {
      if (!active) return
      setOwners(profilesRes.data ?? [])
      setContacts(
        (contactsRes.data ?? []).map((c) => ({
          id: c.id,
          label: `${c.first_name || ""} ${c.last_name || ""}`.trim() || c.email || c.id,
        }))
      )
      setCompanies((companiesRes.data ?? []).map((c) => ({ id: c.id, label: c.name })))
      setDeals((dealsRes.data ?? []).map((d) => ({ id: d.id, label: d.title })))
    })
    return () => {
      active = false
    }
  }, [open, workspaceId])

  const resetLocalState = () => {
    resetFormState(getInitialValues())
    setSmartDate("in_3_days")
    setDueDateTime(resolveSmartDate("in_3_days") + " 08:00 AM")
  }

  const getFieldValueForBuild = (fieldId: string): unknown => {
    const trimmedDateTime = dueDateTime.trim()
    const firstSpace = trimmedDateTime.indexOf(" ")
    const dateStr = firstSpace === -1 ? trimmedDateTime : trimmedDateTime.slice(0, firstSpace)
    const timeStr = firstSpace === -1 ? "" : trimmedDateTime.slice(firstSpace + 1).trim()

    if (fieldId === "due_date") return dateStr || undefined
    if (fieldId === "due_time") return timeStr || undefined
    if (fieldId === "description") {
      const raw = typeof values.description === "string" ? values.description : ""
      const htmlNotes = sanitizeRichText(raw)
      const hasDescription =
        htmlNotes && htmlNotes !== "<p></p>" && htmlNotes.replace(/<[^>]*>/g, "").trim() !== ""
      return hasDescription ? htmlNotes : undefined
    }
    return values[fieldId]
  }

  const handleCreate = async (addAnother = false) => {
    if (!workspaceId || layout.loading || layout.loadError) return
    const ok = validateFields((field) => formatRequiredLayoutFieldError("task", field, language))
    if (!ok) return

    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => getFieldValueForBuild(field.id),
        {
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

      toast.success(text("Task created successfully"))
      if (addAnother) {
        resetLocalState()
        onSuccess()
      } else {
        onOpenChange(false)
        resetLocalState()
        onSuccess()
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : text("Failed to create task"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const canSubmit = Boolean(workspaceId) && !layout.loading && !layout.loadError && !isSubmitting

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={dir === "rtl" ? "left" : "right"}
        dir={dir}
        lang={language}
        className="sm:max-w-[580px] p-0 border-s border-border flex flex-col text-start"
      >
        <SheetHeader className="shrink-0 p-6 border-b border-border bg-muted/50">
          <VisuallyHidden>
            <SheetDescription>{text("Create task")}</SheetDescription>
          </VisuallyHidden>
          <SheetTitle className="text-xl font-bold text-foreground">
            {text("Create task")}
          </SheetTitle>
        </SheetHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void handleCreate(false)
          }}
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 crm-scrollbar">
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
                contacts={contacts}
                companies={companies}
                deals={deals}
                dueDateTime={dueDateTime}
                onDueDateTimeChange={setDueDateTime}
                smartDate={smartDate}
                onSmartDateChange={setSmartDate}
                language={language}
                dir={dir}
              />
            </CreateFormLayoutGate>
          </div>

          <div className="shrink-0 px-6 py-4 border-t border-border bg-background flex items-center gap-2">
            {layout.canManage && (
              <Link
                href="/tasks/settings/form"
                className="text-[12px] font-semibold text-primary hover:underline flex items-center gap-1 me-auto"
              >
                {text("Edit form")} <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            <Button
              type="submit"
              className="h-9 text-[13px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-sm disabled:opacity-50"
              disabled={!canSubmit}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin me-1.5" />
                  {text("Creating...")}
                </>
              ) : (
                text("Create")
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
              disabled={!canSubmit}
              onClick={() => void handleCreate(true)}
            >
              {text("Create and add another")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 text-[13px] font-semibold border-border text-foreground hover:bg-muted/50"
              onClick={() => onOpenChange(false)}
            >
              {text("Cancel")}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
