"use client"

import * as React from "react"
import Link from "next/link"
import { ExternalLink, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { authService } from "@/services/auth"
import { companiesService } from "@/services/companies"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { ConfiguredCompanyFields } from "@/components/crm/ConfiguredCompanyFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import { normalizePhoneDigits } from "@/lib/locale-number"
import { serviceErrorText } from "@/lib/service-error"
import type { Profile } from "@/lib/types/crm"
import type { FormLayoutField } from "@/services/form-layouts"

interface CreateCompanySheetProps extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompanyCreated?: () => void
}

export function CreateCompanySheet({
  open,
  onOpenChange,
  onCompanyCreated,
  language: propLanguage,
  dir: propDir,
}: CreateCompanySheetProps) {
  const { workspaceId } = useAuth()
  const { language: settingsLanguage, dir: settingsDir } = useSettingsLanguage()
  const language = propLanguage ?? settingsLanguage
  const resolvedDir = displayDir({ language, dir: propDir ?? settingsDir })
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
  } = useConfiguredLayoutState("company")

  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [submitMode, setSubmitMode] = React.useState<"create" | "another" | null>(null)
  const nameRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    if (!open || !workspaceId) return
    let active = true
    authService
      .listProfiles(workspaceId)
      .then(({ data }) => {
        if (active && data) setProfiles(data)
      })
      .catch(() => {
        if (active) setProfiles([])
      })
    return () => {
      active = false
    }
  }, [open, workspaceId])

  React.useEffect(() => {
    if (!open) return
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      resetFormState({})
      setSubmitMode(null)
    })
    return () => {
      active = false
    }
  }, [open, resetFormState])

  React.useEffect(() => {
    if (!open || layout.loading || layout.loadError) return
    const timer = setTimeout(() => nameRef.current?.focus(), 60)
    return () => clearTimeout(timer)
  }, [open, layout.loading, layout.loadError])

  const submitForm = async (createAnother: boolean) => {
    if (!workspaceId || layout.loading || layout.loadError) return
    const ok = validateFields(
      (field) => formatRequiredLayoutFieldError("company", field, language),
      language
    )
    if (!ok) return

    setSubmitMode(createAnother ? "another" : "create")
    setSubmitError(null)
    try {
      const lifecycleVal =
        typeof values.lifecycle_stage === "string" && values.lifecycle_stage
          ? values.lifecycle_stage
          : null

      const getSubmitValue = (field: FormLayoutField): unknown => {
        const raw = values[field.id]
        const fieldType = field.field_type || field.type
        if (
          typeof raw === "string" &&
          (fieldType === "tel" ||
            fieldType === "phone_number" ||
            fieldType === "phone" ||
            field.id === "phone" ||
            field.payload_key === "phone")
        ) {
          return normalizePhoneDigits(raw)
        }
        return raw
      }

      const payload = buildLayoutCreatePayload(
        layout.formFields,
        getSubmitValue,
        {
          workspace_id: workspaceId,
          lifecycle_stage: lifecycleVal,
          form_layout_version: layout.version ?? undefined,
        }
      )

      const { error } = await companiesService.create(
        payload as Parameters<typeof companiesService.create>[0]
      )
      if (error) {
        if (error.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(error)
          return
        }
        setSubmitError(error)
        toast.error(serviceErrorText(language, error, text("Failed to create company")))
        return
      }

      toast.success(text("Company created successfully"))
      onCompanyCreated?.()
      if (createAnother) {
        resetFormState({})
        setTimeout(() => nameRef.current?.focus(), 60)
      } else {
        onOpenChange(false)
      }
    } finally {
      setSubmitMode(null)
    }
  }

  const busy = submitMode !== null
  const canSubmit = Boolean(workspaceId) && !layout.loading && !layout.loadError && !busy

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={resolvedDir === "rtl" ? "left" : "right"}
        dir={resolvedDir}
        lang={language}
        closeLabel={text("Close")}
        className="w-full sm:max-w-[480px] p-0 flex flex-col gap-0 border-border shadow-2xl"
      >
        <SheetHeader className="px-6 py-4 border-b border-border bg-primary text-primary-foreground flex-row items-center justify-between space-y-0">
          <SheetTitle className="text-[18px] font-semibold text-primary-foreground tracking-tight">
            {text("Create Company")}
          </SheetTitle>
          {layout.canManage && (
            <Link
              href="/companies/settings/form"
              onClick={() => onOpenChange(false)}
              className="text-xs font-medium text-primary-foreground/90 hover:text-primary-foreground hover:underline flex items-center gap-1"
            >
              {text("Edit form")}
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </SheetHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submitForm(false)
          }}
          className="flex flex-col flex-1 overflow-hidden bg-background"
        >
          <div className="flex-1 overflow-y-auto px-6 py-5">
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
              <ConfiguredCompanyFields
                fields={layout.formFields}
                values={values}
                onChange={setFieldValue}
                errors={fieldErrors}
                profiles={profiles}
                language={language}
                dir={resolvedDir}
                nameInputRef={nameRef}
                localeNumberInputs
              />
            </CreateFormLayoutGate>
          </div>

          <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <Button type="submit" disabled={!canSubmit} className="h-9 text-[13px] font-semibold">
                {submitMode === "create" && <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" />}
                {submitMode === "create" ? text("Creating...") : text("Create")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!canSubmit}
                onClick={() => void submitForm(true)}
                className="h-9 text-[13px] font-semibold"
              >
                {submitMode === "another" && <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" />}
                {submitMode === "another" ? text("Creating...") : text("Create and add another")}
              </Button>
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="h-9 text-[13px] font-semibold"
            >
              {text("Cancel")}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
