"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FormField } from "@/components/shared/FormField"
import DateTimePicker from "@/components/shared/date-time-picker"
import { ar as arabicLocale } from "date-fns/locale"
import { TiptapEditorSkeleton } from "@/components/shared/LoadingSkeleton"
import { SMART_DATE_OPTIONS, resolveSmartDate } from "@/components/shared/smart-date"
import { DynamicFormLayoutField } from "@/components/crm/DynamicFormLayoutField"
import {
  fieldDisplayLabel,
  OwnerSelectField,
} from "@/components/crm/ConfiguredLayoutCommonFields"
import { displayDir, displayText } from "@/lib/application-i18n"
import {
  TASK_PRIORITY_OPTIONS,
  TASK_QUEUE_OPTIONS,
  TASK_REMINDER_OPTIONS,
  TASK_TYPE_OPTIONS,
} from "@/lib/field-configs/tasks"
import { cn } from "@/lib/utils"
import type { Profile } from "@/lib/types/crm"
import type { FormLayoutField } from "@/services/form-layouts"

const TiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then((m) => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton /> }
)

export interface LinkedTaskOption {
  id: string
  label: string
}

export function ConfiguredTaskFields({
  fields,
  values,
  onChange,
  errors,
  profiles,
  contacts = [],
  companies = [],
  deals = [],
  dueDateTime,
  onDueDateTimeChange,
  smartDate,
  onSmartDateChange,
  language = "en",
  dir,
  hideAssociationPickers = false,
  titlePlaceholder,
}: {
  fields: FormLayoutField[]
  values: Record<string, unknown>
  onChange: (fieldId: string, value: unknown) => void
  errors: Record<string, string>
  profiles: Profile[]
  contacts?: LinkedTaskOption[]
  companies?: LinkedTaskOption[]
  deals?: LinkedTaskOption[]
  dueDateTime: string
  onDueDateTimeChange: (next: string) => void
  smartDate: string
  onSmartDateChange: (next: string) => void
  language?: string
  dir?: "ltr" | "rtl"
  hideAssociationPickers?: boolean
  titlePlaceholder?: string
}) {
  const resolvedDir = displayDir({ language, dir })
  const text = (v: string) => displayText({ language }, v)

  const firstScheduleFieldId = React.useMemo(() => {
    const match = fields.find(
      (f) => f.supported !== false && (f.id === "due_date" || f.id === "due_time")
    )
    return match?.id ?? null
  }, [fields])

  const renderSelect = (
    field: FormLayoutField,
    options: readonly { value: string; label: string; labelAr: string }[],
    placeholder: string
  ) => {
    const required = Boolean(field.required || field.locked_required)
    const strVal = typeof values[field.id] === "string" ? (values[field.id] as string) : ""
    return (
      <FormField
        key={field.id}
        label={fieldDisplayLabel(field, language)}
        htmlFor={field.id}
        required={required}
        error={errors[field.id]}
      >
        <Select dir={resolvedDir} value={strVal || undefined} onValueChange={(v) => onChange(field.id, v)}>
          <SelectTrigger
            id={field.id}
            dir={resolvedDir}
            aria-invalid={Boolean(errors[field.id]) || undefined}
            className={cn("h-10", errors[field.id] && "border-destructive focus:ring-destructive/20")}
          >
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent dir={resolvedDir} lang={language} position="popper" sideOffset={4}>
            {options.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {language === "ar" ? opt.labelAr : opt.label}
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
        const label =
          field.id === "title" && field.label === "Title"
            ? text("Task Title")
            : fieldDisplayLabel(field, language)

        if (field.id === "title") {
          return (
            <FormField key={field.id} label={label} htmlFor="task-title" required={required} error={error}>
              <Input
                id="task-title"
                name="title"
                aria-invalid={Boolean(error) || undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                placeholder={titlePlaceholder ?? text("Enter task title")}
                className={cn("h-10", error && "border-destructive")}
              />
            </FormField>
          )
        }

        if (field.id === "task_type") {
          return renderSelect(field, TASK_TYPE_OPTIONS, text("Select type"))
        }

        if (field.id === "priority") {
          return renderSelect(field, TASK_PRIORITY_OPTIONS, text("Select priority"))
        }

        if (field.id === "owner_id") {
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

        if (field.id === "queue") {
          return renderSelect(field, TASK_QUEUE_OPTIONS, text("None"))
        }

        if (field.id === "reminder") {
          return renderSelect(field, TASK_REMINDER_OPTIONS, text("No reminder"))
        }

        if (field.id === "repeat") {
          return (
            <FormField key={field.id} label={label} required={required} error={error}>
              <label
                className={cn(
                  "flex items-center gap-2.5 h-10 px-3 rounded-md border cursor-pointer",
                  error ? "border-destructive" : "border-border"
                )}
              >
                <Checkbox
                  checked={Boolean(value)}
                  onCheckedChange={(checked) => onChange(field.id, Boolean(checked))}
                />
                <span className="text-[13px] font-medium text-foreground">{text("Repeat")}</span>
              </label>
            </FormField>
          )
        }

        if (field.id === "due_date" || field.id === "due_time") {
          if (field.id !== firstScheduleFieldId) return null
          return (
            <FormField key="task-schedule" label={text("Due date")} required={required} error={error}>
              <DateTimePicker
                dir={resolvedDir}
                locale={language === "ar" ? arabicLocale : undefined}
                dateLabel={text("Due date")}
                timeLabel={text("Time")}
                placeholder={language === "ar" ? text("Select date") : undefined}
                value={dueDateTime}
                onChange={(val) => {
                  onSmartDateChange("custom")
                  onDueDateTimeChange(val)
                }}
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {SMART_DATE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onSmartDateChange(opt.value)
                      const datePart = resolveSmartDate(opt.value)
                      const timePart = dueDateTime.split(" ").slice(1).join(" ") || "08:00 AM"
                      onDueDateTimeChange(datePart + " " + timePart)
                    }}
                    className={cn(
                      "px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors",
                      smartDate === opt.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
                    )}
                  >
                    {text(opt.label)}
                  </button>
                ))}
              </div>
            </FormField>
          )
        }

        if (field.id === "description") {
          return (
            <FormField key={field.id} label={label} required={required} error={error}>
              <TiptapEditor
                content={typeof value === "string" ? value : ""}
                onChange={(next) => onChange(field.id, next)}
                placeholder={text("Add notes about this task...")}
                toolbarVariant="task"
                minHeight="110px"
              />
            </FormField>
          )
        }

        if (field.id === "contact_id" || field.id === "company_id" || field.id === "deal_id") {
          if (hideAssociationPickers) return null
          const list =
            field.id === "contact_id" ? contacts : field.id === "company_id" ? companies : deals
          const strVal = typeof value === "string" && value ? value : "none"
          return (
            <FormField key={field.id} label={label} htmlFor={field.id} required={required} error={error}>
              <Select
                dir={resolvedDir}
                value={strVal}
                onValueChange={(v) => onChange(field.id, v === "none" ? "" : v)}
              >
                <SelectTrigger
                  id={field.id}
                  dir={resolvedDir}
                  aria-invalid={Boolean(error) || undefined}
                  className={cn("h-9", error && "border-destructive focus:ring-destructive/20")}
                >
                  <SelectValue placeholder={text("None")} />
                </SelectTrigger>
                <SelectContent dir={resolvedDir} lang={language} position="popper" sideOffset={4}>
                  {!required && <SelectItem value="none">{text("None")}</SelectItem>}
                  {list.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id}>
                      {opt.label}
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
