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
import { Textarea } from "@/components/ui/textarea"
import { FormField } from "@/components/shared/FormField"
import { DatePicker } from "@/components/shared/date-picker"
import { DynamicFormLayoutField } from "@/components/crm/DynamicFormLayoutField"
import {
  fieldDisplayLabel,
  OwnerSelectField,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { displayDir, displayText } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"
import {
  TICKET_CATEGORY_OPTIONS,
  TICKET_PIPELINE_OPTIONS,
  TICKET_PRIORITY_OPTIONS,
  TICKET_RESOLUTION_OPTIONS,
  TICKET_SOURCE_OPTIONS,
  TICKET_STATUS_OPTIONS,
} from "@/lib/field-configs/tickets"
import type { Profile } from "@/lib/types/crm"
import type { FormLayoutField } from "@/services/form-layouts"

function localizeOpts(
  opts: readonly { value: string; label: string; labelAr: string }[],
  language?: string
) {
  return opts.map((opt) => ({
    value: opt.value,
    label: language === "ar" ? opt.labelAr : opt.label,
  }))
}

export function ConfiguredTicketFields({
  fields,
  values,
  onChange,
  errors,
  profiles,
  language = "en",
  dir,
  subjectInputId = "ticket-subject",
}: {
  fields: FormLayoutField[]
  values: Record<string, unknown>
  onChange: (fieldId: string, value: unknown) => void
  errors: Record<string, string>
  profiles: Profile[]
  language?: string
  dir?: "ltr" | "rtl"
  subjectInputId?: string
}) {
  const resolvedDir = displayDir({ language, dir })
  const text = (v: string) => displayText({ language }, v)

  const renderSelect = (
    field: FormLayoutField,
    options: { value: string; label: string }[],
    placeholder: string,
    optionalNone: boolean
  ) => {
    const required = Boolean(field.required || field.locked_required)
    const strVal = typeof values[field.id] === "string" ? (values[field.id] as string) : ""
    const effectiveVal = strVal

    return (
      <FormField
        key={field.id}
        label={fieldDisplayLabel(field, language)}
        htmlFor={field.id}
        required={required}
        error={errors[field.id]}
      >
        <Select
          dir={resolvedDir}
          value={effectiveVal}
          onValueChange={(next) => onChange(field.id, next === "__none__" ? "" : next)}
        >
          <SelectTrigger
            id={field.id}
            dir={resolvedDir}
            aria-invalid={Boolean(errors[field.id]) || undefined}
            className={cn(errors[field.id] && "border-destructive focus:ring-destructive/20")}
          >
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent dir={resolvedDir}>
            {optionalNone && !required && (
              <SelectItem value="__none__">{text("Optional")}</SelectItem>
            )}
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
    )
  }

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        if (field.supported === false) return null
        const value = values[field.id]
        const error = errors[field.id]
        const required = Boolean(field.required || field.locked_required)
        const label = fieldDisplayLabel(field, language)

        if (field.id === "ticket_name" || field.payload_key === "subject") {
          return (
            <FormField key={field.id} label={label} htmlFor={subjectInputId} required={required} error={error}>
              <Input
                id={subjectInputId}
                aria-invalid={Boolean(error) || undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                placeholder={text("Enter ticket subject...")}
              />
            </FormField>
          )
        }

        if (field.id === "pipeline") {
          return renderSelect(
            field,
            localizeOpts(TICKET_PIPELINE_OPTIONS, language),
            text("Select pipeline..."),
            false
          )
        }

        if (field.id === "ticket_status" || field.payload_key === "status") {
          return renderSelect(
            field,
            localizeOpts(TICKET_STATUS_OPTIONS, language),
            text("Select status..."),
            false
          )
        }

        if (field.id === "priority") {
          return renderSelect(
            field,
            localizeOpts(TICKET_PRIORITY_OPTIONS, language),
            text("Select priority..."),
            false
          )
        }

        if (field.id === "source") {
          return renderSelect(
            field,
            localizeOpts(TICKET_SOURCE_OPTIONS, language),
            text("Select source..."),
            true
          )
        }

        if (field.id === "category") {
          return renderSelect(
            field,
            localizeOpts(TICKET_CATEGORY_OPTIONS, language),
            text("Select category..."),
            true
          )
        }

        if (field.id === "resolution") {
          return renderSelect(
            field,
            localizeOpts(TICKET_RESOLUTION_OPTIONS, language),
            text("Select resolution..."),
            true
          )
        }

        if (field.id === "ticket_owner" || field.id === "owner_id") {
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

        if (field.id === "ticket_description" || field.payload_key === "description") {
          return (
            <FormField key={field.id} label={label} htmlFor={field.id} required={required} error={error}>
              <Textarea
                id={field.id}
                aria-invalid={Boolean(error) || undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                placeholder={text("Describe the issue or request...")}
                rows={3}
              />
            </FormField>
          )
        }

        if (field.id === "close_date") {
          return (
            <FormField key={field.id} label={label} htmlFor={field.id} required={required} error={error}>
              <DatePicker
                dir={resolvedDir}
                invalid={Boolean(error)}
                value={typeof value === "string" ? value : ""}
                onChange={(next) => onChange(field.id, next)}
              />
            </FormField>
          )
        }

        if (field.id === "customer_agent_ticket_status") {
          return renderSelect(
            field,
            [
              { value: "waiting", label: text("Waiting on us") },
              { value: "waiting_customer", label: text("Waiting on customer") },
            ],
            text("Select status..."),
            true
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
