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
import { contactsService } from "@/services/contacts"
import {
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { ConfiguredContactFields } from "@/components/crm/ConfiguredContactFields"
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from "@/components/crm/CreateFormLayoutBanner"
import { buildLayoutCreatePayload } from "@/components/crm/form-layout-utils"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Profile } from "@/lib/types/crm"

interface CreateContactSheetProps extends CrmDisplayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

const INITIAL_CONTACT_VALUES: Record<string, unknown> = {
  lead_status: "",
  marketing_status: "marketing",
  lifecycle_stage: "lead",
}

export function CreateContactSheet({
  open,
  onOpenChange,
  onSuccess,
  language: propLanguage,
  dir: propDir,
}: CreateContactSheetProps) {
  const { workspaceId, user } = useAuth()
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
  } = useConfiguredLayoutState("contact", INITIAL_CONTACT_VALUES)

  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [submitMode, setSubmitMode] = React.useState<"create" | "another" | null>(null)
  const firstNameRef = React.useRef<HTMLInputElement | null>(null)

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
      resetFormState({
        ...INITIAL_CONTACT_VALUES,
        owner_id: user?.profileId ?? "",
      })
      setSubmitMode(null)
    })
    return () => {
      active = false
    }
  }, [open, user?.profileId, resetFormState])

  React.useEffect(() => {
    if (!open || layout.loading || layout.loadError) return
    const timer = setTimeout(() => firstNameRef.current?.focus(), 60)
    return () => clearTimeout(timer)
  }, [open, layout.loading, layout.loadError])

  const submitForm = async (createAnother: boolean) => {
    if (!workspaceId || layout.loading || layout.loadError) return
    const ok = validateFields((field) => formatRequiredLayoutFieldError("contact", field, language))
    if (!ok) return

    setSubmitMode(createAnother ? "another" : "create")
    setSubmitError(null)
    try {
      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => values[field.id],
        {
          form_layout_version: layout.version ?? undefined,
        }
      )
      const { error } = await contactsService.create(payload as Parameters<typeof contactsService.create>[0])
      if (error) {
        if (error.code === "form_layout_changed") {
          layout.applyLatestLayout()
          setSubmitError(error)
          return
        }
        setSubmitError(error)
        toast.error(serviceErrorText(language, error, text("Failed to create contact")))
        return
      }

      toast.success(text("Contact created successfully"))
      onSuccess?.()
      if (createAnother) {
        resetFormState({
          ...INITIAL_CONTACT_VALUES,
          owner_id: user?.profileId ?? "",
        })
        setTimeout(() => firstNameRef.current?.focus(), 60)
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
        className="w-full sm:max-w-[540px] p-0 flex flex-col gap-0 border-border shadow-2xl"
      >
        <SheetHeader className="px-6 py-4 border-b border-border bg-primary text-primary-foreground flex-row items-center justify-between space-y-0">
          <SheetTitle className="text-[18px] font-semibold text-primary-foreground tracking-tight">
            {text("Create contact")}
          </SheetTitle>
          {layout.canManage && (
            <Link
              href="/contacts/settings/form"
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
              <ConfiguredContactFields
                fields={layout.formFields}
                values={values}
                onChange={setFieldValue}
                errors={fieldErrors}
                profiles={profiles}
                language={language}
                dir={resolvedDir}
                firstNameInputRef={firstNameRef}
              />
            </CreateFormLayoutGate>
          </div>

          <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <Button type="submit" disabled={!canSubmit} className="h-9 text-[13px] font-semibold">
                {submitMode === "create" && <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" />}
                {text("Create")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!canSubmit}
                onClick={() => void submitForm(true)}
                className="h-9 text-[13px] font-semibold"
              >
                {submitMode === "another" && <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" />}
                {text("Create and add another")}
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
