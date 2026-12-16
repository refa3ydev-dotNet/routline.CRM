"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/shared/FormField"
import { DynamicFormLayoutField } from "@/components/crm/DynamicFormLayoutField"
import {
  fieldDisplayLabel,
  LifecycleFormField,
  OwnerSelectField,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { displayDir, displayText } from "@/lib/application-i18n"
import type { Profile } from "@/lib/types/crm"
import type { FormLayoutField } from "@/services/form-layouts"

export function ConfiguredCompanyFields({
  fields,
  values,
  onChange,
  errors,
  profiles,
  language = "en",
  dir,
  nameInputRef,
  namePlaceholder = "e.g. Rootline CRM",
}: {
  fields: FormLayoutField[]
  values: Record<string, unknown>
  onChange: (fieldId: string, value: unknown) => void
  errors: Record<string, string>
  profiles: Profile[]
  language?: string
  dir?: "ltr" | "rtl"
  nameInputRef?: React.RefObject<HTMLInputElement | null>
  namePlaceholder?: string
}) {
  const resolvedDir = displayDir({ language, dir })
  const text = (v: string) => displayText({ language }, v)

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        if (field.supported === false) return null
        const value = values[field.id]
        const error = errors[field.id]
        const required = Boolean(field.required || field.locked_required)
        const label = fieldDisplayLabel(field, language)

        if (field.id === "name") {
          return (
            <FormField key={field.id} label={label} htmlFor="name" required={required} error={error}>
              <Input
                id="name"
                ref={nameInputRef}
                aria-invalid={Boolean(error) || undefined}
                value={typeof value === "string" ? value : ""}
                placeholder={text(namePlaceholder)}
                onChange={(e) => onChange(field.id, e.target.value)}
              />
            </FormField>
          )
        }

        if (field.id === "domain") {
          return (
            <FormField
              key={field.id}
              label={label}
              htmlFor="domain"
              required={required}
              error={error}
              description={text("We'll use this to search for information about the company.")}
            >
              <Input
                id="domain"
                aria-invalid={Boolean(error) || undefined}
                value={typeof value === "string" ? value : ""}
                placeholder={text("e.g. Rootline CRM.com")}
                onChange={(e) => onChange(field.id, e.target.value)}
              />
            </FormField>
          )
        }

        if (field.id === "owner_id" || field.id === "company_owner") {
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
              objectType="company"
              value={value}
              onChange={(next) => onChange(field.id, next)}
              error={error}
              language={language}
              dir={resolvedDir}
            />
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
