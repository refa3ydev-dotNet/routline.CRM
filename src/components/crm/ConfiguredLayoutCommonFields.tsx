"use client"

import * as React from "react"
import { FormField } from "@/components/shared/FormField"
import { LifecycleDropdown } from "@/components/crm/LifecycleDropdown"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { applicationText, displayDir, displayText } from "@/lib/application-i18n"
import { useFormLayout } from "@/hooks/use-form-layout"
import { validateRequiredLayoutFields } from "@/components/crm/form-layout-utils"
import type { Profile, ServiceError } from "@/lib/types/crm"
import type { FormLayoutField, FormLayoutObjectType } from "@/services/form-layouts"

const CORE_REQUIRED_MESSAGE_BY_ID: Record<string, Record<string, string>> = {
  contact: { first_name: "First name is required" },
  company: { name: "Company name is required" },
  deal: {
    deal_name: "Deal name is required",
    pipeline: "Pipeline is required",
    pipeline_id: "Pipeline is required",
    deal_stage: "Stage is required",
    stage_id: "Stage is required",
  },
  ticket: { ticket_name: "Subject is required" },
  task: { title: "Task title is required" },
  order: { title: "Order name is required" },
  product: { name: "Product name is required" },
}

export function formatRequiredLayoutFieldError(
  objectType: FormLayoutObjectType,
  field: FormLayoutField,
  language = "en"
): string {
  const key = CORE_REQUIRED_MESSAGE_BY_ID[objectType]?.[field.id]
  if (key) return displayText({ language }, key)
  return displayText({ language }, "This field is required")
}

export function useConfiguredLayoutState(
  objectType: FormLayoutObjectType,
  initialValues?: Record<string, unknown>,
  workspaceIdOverride?: string | null
) {
  const layout = useFormLayout(objectType, undefined, {
    preserveDraftOnRealtime: true,
    workspaceId: workspaceIdOverride,
  })
  const [values, setValues] = React.useState<Record<string, unknown>>(() => initialValues ?? {})
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<ServiceError | null>(null)

  const setFieldValue = React.useCallback((fieldId: string, next: unknown) => {
    setValues((prev) => ({ ...prev, [fieldId]: next }))
    setFieldErrors((prev) => {
      if (!prev[fieldId]) return prev
      const copy = { ...prev }
      delete copy[fieldId]
      return copy
    })
    setSubmitError(null)
  }, [])

  const resetFormState = React.useCallback((nextValues?: Record<string, unknown>) => {
    setValues(nextValues ?? initialValues ?? {})
    setFieldErrors({})
    setSubmitError(null)
  }, [initialValues])

  const validateFields = React.useCallback(
    (formatRequiredError: (field: FormLayoutField) => string) => {
      const nextErrors = validateRequiredLayoutFields(
        layout.formFields,
        (field) => values[field.id],
        formatRequiredError
      )
      setFieldErrors(nextErrors)
      return Object.keys(nextErrors).length === 0
    },
    [layout.formFields, values]
  )

  return {
    layout,
    values,
    setValues,
    setFieldValue,
    fieldErrors,
    setFieldErrors,
    submitError,
    setSubmitError,
    resetFormState,
    validateFields,
  }
}

export function fieldDisplayLabel(field: FormLayoutField, language = "en"): string {
  return field.storage_kind === "custom_field"
    ? field.label
    : applicationText(language, field.label)
}

export function formatProfileName(profile: Profile): string {
  const full = `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim()
  return full || profile.id
}

export function OwnerSelectField({
  field,
  value,
  onChange,
  profiles,
  error,
  language = "en",
  dir,
  noneLabel = "Unassigned",
}: {
  field: FormLayoutField
  value: unknown
  onChange: (next: string) => void
  profiles: Profile[]
  error?: string
  language?: string
  dir?: "ltr" | "rtl"
  noneLabel?: string
}) {
  const resolvedDir = displayDir({ language, dir })
  const required = Boolean(field.required || field.locked_required)
  const strVal = typeof value === "string" ? value : ""

  return (
    <FormField label={fieldDisplayLabel(field, language)} htmlFor={field.id} required={required} error={error}>
      <Select
        value={strVal || "__none__"}
        onValueChange={(next) => onChange(next === "__none__" ? "" : next)}
      >
        <SelectTrigger id={field.id} dir={resolvedDir}>
          <SelectValue placeholder={applicationText(language, "Select owner")} />
        </SelectTrigger>
        <SelectContent dir={resolvedDir}>
          {!required && (
            <SelectItem value="__none__">{applicationText(language, noneLabel)}</SelectItem>
          )}
          {profiles.map((profile) => (
            <SelectItem key={profile.id} value={profile.id}>
              <bdi>{formatProfileName(profile)}</bdi>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  )
}

export function LifecycleFormField({
  field,
  objectType,
  value,
  onChange,
  error,
  language = "en",
  dir,
}: {
  field: FormLayoutField
  objectType: "contact" | "company" | "deal" | "ticket"
  value: unknown
  onChange: (next: string) => void
  error?: string
  language?: string
  dir?: "ltr" | "rtl"
}) {
  const required = Boolean(field.required || field.locked_required)
  const strVal = typeof value === "string" && value ? value : null

  return (
    <FormField label={fieldDisplayLabel(field, language)} required={required} error={error}>
      <LifecycleDropdown
        objectType={objectType}
        value={strVal}
        onChange={onChange}
        language={language}
        dir={dir}
      />
    </FormField>
  )
}
