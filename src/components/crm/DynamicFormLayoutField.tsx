"use client"

import * as React from "react"
import { Checkbox } from "@/components/ui/checkbox"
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
import type { FormLayoutField } from "@/services/form-layouts"
import { applicationText, displayDir } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"

interface SelectOption {
  value: string
  label: string
}

function parseFieldOptions(config: unknown): SelectOption[] {
  if (!config || typeof config !== "object") return []
  const raw = (config as { options?: unknown }).options
  if (!Array.isArray(raw)) return []
  const result: SelectOption[] = []
  for (const entry of raw) {
    if (typeof entry === "string" && entry.trim()) {
      result.push({ value: entry, label: entry })
    } else if (entry && typeof entry === "object") {
      const obj = entry as { value?: unknown; label?: unknown }
      const val = typeof obj.value === "string" ? obj.value : typeof obj.label === "string" ? obj.label : ""
      const lbl = typeof obj.label === "string" ? obj.label : val
      if (val) result.push({ value: val, label: lbl })
    }
  }
  return result
}

export function DynamicFormLayoutField({
  field,
  value,
  onChange,
  error,
  language = "en",
  dir,
  placeholder,
}: {
  field: FormLayoutField
  value: unknown
  onChange: (next: unknown) => void
  error?: string
  language?: string
  dir?: "ltr" | "rtl"
  placeholder?: string
}) {
  const type = field.field_type || field.type || "text"
  const resolvedDir = displayDir({ language, dir })
  const labelText =
    field.storage_kind === "custom_field"
      ? field.label
      : applicationText(language, field.label)
  const required = Boolean(field.required || field.locked_required)
  const options = parseFieldOptions(field.configuration)

  const invalid = Boolean(error)

  if (type === "textarea" || type === "multi_line_text" || type === "richtext" || type === "rich_text") {
    return (
      <FormField label={labelText} htmlFor={field.id} required={required} error={error}>
        <Textarea
          id={field.id}
          aria-invalid={invalid || undefined}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
        />
      </FormField>
    )
  }

  if (type === "checkbox" || type === "single_checkbox") {
    return (
      <FormField label={labelText} required={required} error={error}>
        <label className="flex h-10 items-center gap-2 text-sm text-foreground cursor-pointer select-none">
          <Checkbox
            aria-invalid={invalid || undefined}
            checked={Boolean(value)}
            onCheckedChange={(checked) => onChange(Boolean(checked))}
          />
          <span>{labelText}</span>
        </label>
      </FormField>
    )
  }

  if (type === "dropdown_select" || type === "radio_select" || (options.length > 0 && type === "select")) {
    const strVal = typeof value === "string" ? value : ""
    return (
      <FormField label={labelText} htmlFor={field.id} required={required} error={error}>
        <Select
          value={strVal || "__none__"}
          onValueChange={(val) => onChange(val === "__none__" ? "" : val)}
        >
          <SelectTrigger
            id={field.id}
            dir={resolvedDir}
            aria-invalid={invalid || undefined}
            className={cn(invalid && "border-destructive focus:ring-destructive/20")}
          >
            <SelectValue placeholder={applicationText(language, "Select option")} />
          </SelectTrigger>
          <SelectContent dir={resolvedDir}>
            {!required && (
              <SelectItem value="__none__">{applicationText(language, "None")}</SelectItem>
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

  if (type === "multiple_checkboxes" && options.length > 0) {
    const selected = Array.isArray(value) ? value.map(String) : []
    return (
      <FormField label={labelText} required={required} error={error}>
        <div
          aria-invalid={invalid || undefined}
          className={cn(
            "space-y-2 rounded-md border p-3",
            invalid ? "border-destructive" : "border-border"
          )}
        >
          {options.map((opt) => {
            const isChecked = selected.includes(opt.value)
            return (
              <label key={opt.value} className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={isChecked}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      onChange([...selected, opt.value])
                    } else {
                      onChange(selected.filter((v) => v !== opt.value))
                    }
                  }}
                />
                <span>{opt.label}</span>
              </label>
            )
          })}
        </div>
      </FormField>
    )
  }

  if (type === "date" || type === "date_picker") {
    const dateVal = typeof value === "string" ? value.slice(0, 10) : ""
    return (
      <FormField label={labelText} required={required} error={error}>
        <DatePicker
          dir={resolvedDir}
          invalid={invalid}
          value={dateVal}
          onChange={(next) => onChange(next)}
        />
      </FormField>
    )
  }

  const inputType =
    type === "number" || type === "currency" || type === "percent" || type === "score"
      ? "number"
      : type === "email"
        ? "email"
        : type === "tel" || type === "phone_number"
          ? "tel"
          : type === "url"
            ? "url"
            : type === "date_time_picker"
              ? "datetime-local"
              : type === "time"
                ? "time"
                : "text"

  const displayValue =
    Array.isArray(value)
      ? value.join(", ")
      : value === undefined || value === null
        ? ""
        : String(value)

  return (
    <FormField label={labelText} htmlFor={field.id} required={required} error={error}>
      <Input
        id={field.id}
        type={inputType}
        aria-invalid={invalid || undefined}
        step={type === "number" || type === "currency" || type === "percent" ? "any" : undefined}
        value={displayValue}
        placeholder={
          placeholder ??
          (type === "text_list" ? applicationText(language, "Comma-separated values") : undefined)
        }
        onChange={(e) => onChange(e.target.value)}
      />
    </FormField>
  )
}
