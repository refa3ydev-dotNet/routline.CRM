"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useAuth } from "@/hooks/use-auth"
import { authService } from "@/services/auth"
import { companiesService } from "@/services/companies"
import { contactsService } from "@/services/contacts"
import { ConfiguredCompanyFields } from "@/components/crm/ConfiguredCompanyFields"
import { ConfiguredContactFields } from "@/components/crm/ConfiguredContactFields"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { displayText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Profile, ServiceError } from "@/lib/types/crm"

export function ConfiguredAssociationCreateForm({
  objectType,
  workspaceId: propWorkspaceId,
  language,
  dir,
  onAssociate,
  onSuccess,
  onCancel,
  createButtonLabel,
  createFailureMessage,
  associateFailureMessage,
  successMessage,
  companyNamePlaceholder,
}: {
  objectType: "contact" | "company"
  workspaceId?: string
  language?: string
  dir?: "ltr" | "rtl"
  onAssociate: (createdId: string) => Promise<{ error: unknown }>
  onSuccess: () => void
  onCancel: () => void
  createButtonLabel: string
  createFailureMessage: string
  associateFailureMessage: string
  successMessage: string
  companyNamePlaceholder?: string
}) {
  const { workspaceId: authWorkspaceId } = useAuth()
  const resolvedWorkspaceId = propWorkspaceId || authWorkspaceId || ""
  const resolvedLanguage = language ?? "en"
  const text = React.useCallback(
    (value: string) => displayText({ language }, value),
    [language]
  )

  const {
    layout,
    values,
    setFieldValue,
    fieldErrors,
    submitError,
    setSubmitError,
    validateFields,
  } = useConfiguredLayoutState(objectType, undefined, resolvedWorkspaceId || null)

  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    if (!resolvedWorkspaceId) return
    let active = true
    authService
      .listProfiles(resolvedWorkspaceId)
      .then(({ data }) => {
        if (active && data) setProfiles(data)
      })
      .catch(() => {
        if (active) setProfiles([])
      })
    return () => {
      active = false
    }
  }, [resolvedWorkspaceId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resolvedWorkspaceId || layout.loading || layout.loadError) return
    const ok = validateFields((field) =>
      formatRequiredLayoutFieldError(objectType, field, resolvedLanguage)
    )
    if (!ok) return

    setSaving(true)
    setSubmitError(null)
    try {
      const extraSystem =
        objectType === "company"
          ? {
              workspace_id: resolvedWorkspaceId,
              lifecycle_stage:
                typeof values.lifecycle_stage === "string" && values.lifecycle_stage
                  ? values.lifecycle_stage
                  : null,
              form_layout_version: layout.version ?? undefined,
            }
          : {
              form_layout_version: layout.version ?? undefined,
            }

      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => values[field.id],
        extraSystem
      )

      const res =
        objectType === "contact"
          ? await contactsService.create(payload as Parameters<typeof contactsService.create>[0])
          : await companiesService.create(payload as Parameters<typeof companiesService.create>[0])

      const err = res.error as ServiceError | null
      if (err) {
        if (err.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(err)
          return
        }
        setSubmitError(err)
        toast.error(serviceErrorText(resolvedLanguage, err, createFailureMessage))
        return
      }

      if (!res.data?.id) {
        toast.error(createFailureMessage)
        return
      }

      const { error: assocError } = await onAssociate(res.data.id)
      if (assocError) {
        toast.error(associateFailureMessage)
      } else {
        toast.success(successMessage)
      }
      onSuccess()
      onCancel()
    } finally {
      setSaving(false)
    }
  }

  const canSubmit = Boolean(resolvedWorkspaceId) && !layout.loading && !layout.loadError && !saving

  return (
    <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <CreateFormLayoutGate
          loading={layout.loading}
          loadError={layout.loadError}
          onRetry={layout.retry}
          language={resolvedLanguage}
        >
          <CreateFormLayoutAlerts
            layoutChanged={layout.layoutChanged}
            submitError={submitError}
            onReviewChanges={() => {
              layout.applyLatestLayout()
              setSubmitError(null)
            }}
            language={resolvedLanguage}
          />
          {objectType === "contact" ? (
            <ConfiguredContactFields
              fields={layout.formFields}
              values={values}
              onChange={setFieldValue}
              errors={fieldErrors}
              profiles={profiles}
              language={resolvedLanguage}
              dir={dir}
            />
          ) : (
            <ConfiguredCompanyFields
              fields={layout.formFields}
              values={values}
              onChange={setFieldValue}
              errors={fieldErrors}
              profiles={profiles}
              language={resolvedLanguage}
              dir={dir}
              namePlaceholder={companyNamePlaceholder}
            />
          )}
        </CreateFormLayoutGate>
      </div>

      <div className="px-5 py-4 border-t border-border flex items-center gap-3 shrink-0">
        <button
          type="submit"
          disabled={!canSubmit}
          className={cn(
            "px-5 py-2 rounded text-[13px] font-semibold transition-colors flex items-center gap-1.5",
            canSubmit
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-muted text-muted-foreground cursor-not-allowed"
          )}
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {saving ? text("Creating...") : createButtonLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2 rounded text-[13px] font-semibold border border-border text-foreground hover:bg-accent transition-colors"
        >
          {text("Cancel")}
        </button>
      </div>
    </form>
  )
}
