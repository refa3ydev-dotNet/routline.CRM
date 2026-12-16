"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FormField } from "@/components/shared/FormField"
import { DynamicFormLayoutField } from "@/components/crm/DynamicFormLayoutField"
import {
  fieldDisplayLabel,
  LifecycleFormField,
  OwnerSelectField,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { applicationText, codeLabel, displayDir, displayText } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"
import { LEAD_STATUS_OPTIONS } from "@/lib/crm-constants"
import type { Profile } from "@/lib/types/crm"
import type { FormLayoutField } from "@/services/form-layouts"

const MARKETING_STATUS_OPTIONS = [
  { value: "marketing", label: "Marketing contact" },
  { value: "non_marketing", label: "Non-marketing contact" },
]

const LEGAL_BASIS_OPTIONS = [
  { value: "legitimate_interest", label: "Legitimate interest" },
  { value: "consent", label: "Consent" },
  { value: "contract", label: "Contract" },
]

export function ConfiguredContactFields({
  fields,
  values,
  onChange,
  errors,
  profiles,
  language = "en",
  dir,
  firstNameInputRef,
}: {
  fields: FormLayoutField[]
  values: Record<string, unknown>
  onChange: (fieldId: string, value: unknown) => void
  errors: Record<string, string>
  profiles: Profile[]
  language?: string
  dir?: "ltr" | "rtl"
  firstNameInputRef?: React.RefObject<HTMLInputElement | null>
}) {
  const resolvedDir = displayDir({ language, dir })

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        if (field.supported === false) return null
        const value = values[field.id]
        const error = errors[field.id]
        const required = Boolean(field.required || field.locked_required)
        const label = fieldDisplayLabel(field, language)

        if (field.id === "first_name") {
          return (
            <FormField key={field.id} label={label} htmlFor="first_name" required={required} error={error}>
              <Input
                id="first_name"
                ref={firstNameInputRef}
                aria-invalid={Boolean(error) || undefined}
                value={typeof value === "string" ? value : ""}
                placeholder={displayText({ language }, "e.g. John")}
                onChange={(e) => onChange(field.id, e.target.value)}
              />
            </FormField>
          )
        }

        if (field.id === "owner_id" || field.id === "contact_owner") {
          return (
            <OwnerSelectField
              key={field.id}
              field={field}
              value={value}
              onChange={(next) => onChange(field.id, next)}
              profiles={profiles}
              error={error}
              language={language}
              dir={resolvedDir}
            />
          )
        }

        if (field.id === "lifecycle_stage") {
          return (
            <LifecycleFormField
              key={field.id}
              field={field}
              objectType="contact"
              value={value}
              onChange={(next) => onChange(field.id, next)}
              error={error}
              language={language}
              dir={resolvedDir}
            />
          )
        }

        if (field.id === "lead_status") {
          const strVal = typeof value === "string" ? value : ""
          return (
            <FormField key={field.id} label={label} htmlFor="lead_status" required={required} error={error}>
              <Select
                value={strVal}
                onValueChange={(next) => onChange(field.id, next)}
              >
                <SelectTrigger
                  id="lead_status"
                  dir={resolvedDir}
                  aria-invalid={Boolean(error) || undefined}
                  className={cn(error && "border-destructive focus:ring-destructive/20")}
                >
                  <SelectValue placeholder={applicationText(language, "Select status")} />
                </SelectTrigger>
                <SelectContent dir={resolvedDir}>
                  {LEAD_STATUS_OPTIONS.map((opt) => {
                    const slug = opt.value.toLowerCase().replace(/ /g, "_")
                    return (
                      <SelectItem key={slug} value={slug}>
                        {codeLabel(language, `lead status.${opt.label}`, opt.label)}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </FormField>
          )
        }

        if (field.id === "marketing_status") {
          const strVal = typeof value === "string" ? value : ""
          return (
            <FormField key={field.id} label={label} htmlFor="marketing_status" required={required} error={error}>
              <Select
                value={strVal || "__none__"}
                onValueChange={(next) => onChange(field.id, next === "__none__" ? "" : next)}
              >
                <SelectTrigger
                  id="marketing_status"
                  dir={resolvedDir}
                  aria-invalid={Boolean(error) || undefined}
                  className={cn(error && "border-destructive focus:ring-destructive/20")}
                >
                  <SelectValue placeholder={applicationText(language, "Select marketing status")} />
                </SelectTrigger>
                <SelectContent dir={resolvedDir}>
                  {!required && (
                    <SelectItem value="__none__">{applicationText(language, "None")}</SelectItem>
                  )}
                  {MARKETING_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {displayText({ language }, opt.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )
        }

        if (field.id === "email_legal_basis") {
          const strVal = typeof value === "string" ? value : ""
          return (
            <FormField key={field.id} label={label} htmlFor="legal_basis" required={required} error={error}>
              <Select
                value={strVal}
                onValueChange={(next) => onChange(field.id, next)}
              >
                <SelectTrigger
                  id="legal_basis"
                  dir={resolvedDir}
                  aria-invalid={Boolean(error) || undefined}
                  className={cn(error && "border-destructive focus:ring-destructive/20")}
                >
                  <SelectValue placeholder={applicationText(language, "Select legal basis")} />
                </SelectTrigger>
                <SelectContent dir={resolvedDir}>
                  {LEGAL_BASIS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {codeLabel(language, `legal basis.${opt.label}`, opt.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )
        }

        return (
          <DynamicFormLayoutField
            key={field.id}
            field={field}
            value={value}
            onChange={(next) => onChange(field.id, next)}
            error={error}
            language={language}
            dir={resolvedDir}
          />
        )
      })}
    </div>
  )
}
