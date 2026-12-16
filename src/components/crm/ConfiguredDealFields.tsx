"use client"

import * as React from "react"
import { arSA } from "date-fns/locale"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { FormField } from "@/components/shared/FormField"
import { DatePicker } from "@/components/shared/date-picker"
import { DynamicFormLayoutField } from "@/components/crm/DynamicFormLayoutField"
import { fieldDisplayLabel } from "@/components/crm/ConfiguredLayoutCommonFields"
import { codeLabel, dealStageLabel, displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"
import type { FormLayoutField } from "@/services/form-layouts"

const DEAL_TYPES = [
  { value: "New Business", label: "New Business" },
  { value: "Existing Business", label: "Existing Business" },
  { value: "Renewal", label: "Renewal" },
  { value: "Upsell", label: "Upsell" },
]

const PRIORITY_OPTIONS = [
  { value: "High", label: "🔴 High" },
  { value: "Medium", label: "🟡 Medium" },
  { value: "Low", label: "🟢 Low" },
]

export interface DealPipelineOption {
  id: string
  name: string
  is_default?: boolean
}

export interface DealStageOption {
  id: string
  code?: string
  name: string
  stage_order?: number
  probability?: number
}

export interface DealOwnerOption {
  id: string
  label: string
}

export function DealSearchableSelect({
  id,
  value,
  onChange,
  onSearch,
  options,
  placeholder = "Search",
  labelKey = "label",
  valueKey = "value",
  invalid,
  language = "en",
  dir = displayDir({ language }),
}: {
  id?: string
  value: string
  onChange: (val: string, extra?: Record<string, unknown>) => void
  onSearch?: (term: string) => void
  options: { value: string; label: string; [key: string]: unknown }[]
  placeholder?: string
  labelKey?: string
  valueKey?: string
  invalid?: boolean
} & CrmDisplayProps) {
  const [open, setOpen] = React.useState(false)
  const selected = options.find((o) => o[valueKey] === value)
  const text = (v: string) => displayText({ language }, v)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id ?? "deal-select"}-listbox`}
          aria-invalid={invalid || undefined}
          className={cn(
            "relative w-full h-10 ps-3 pe-8 bg-background border border-border rounded-xs text-start text-[13px] text-foreground flex items-center focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer",
            invalid && "border-destructive focus:ring-destructive focus:border-destructive"
          )}
        >
          {selected ? (
            <span className="truncate">{String(selected[labelKey])}</span>
          ) : (
            <span className="text-muted-foreground">{text(placeholder)}</span>
          )}
          <svg
            className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2"
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2.5 4.5L6 8L9.5 4.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </PopoverTrigger>
      <PopoverContent dir={dir} className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command dir={dir} shouldFilter={!onSearch}>
          <CommandInput placeholder={text(placeholder)} onValueChange={(val) => onSearch?.(val)} />
          <CommandList>
            <CommandEmpty>{text("No results")}</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={String(opt[valueKey])}
                  value={String(opt[labelKey])}
                  onSelect={() => {
                    onChange(String(opt[valueKey]), opt)
                    setOpen(false)
                  }}
                >
                  {String(opt[labelKey])}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export function ConfiguredDealFields({
  fields,
  values,
  onChange,
  errors,
  pipelines,
  stages,
  owners,
  language = "en",
  dir,
}: {
  fields: FormLayoutField[]
  values: Record<string, unknown>
  onChange: (fieldId: string, value: unknown) => void
  errors: Record<string, string>
  pipelines: DealPipelineOption[]
  stages: DealStageOption[]
  owners: DealOwnerOption[]
  language?: string
  dir?: "ltr" | "rtl"
}) {
  const resolvedDir = displayDir({ language, dir })
  const text = (v: string) => displayText({ language }, v)

  return (
    <div className="space-y-5">
      {fields.map((field) => {
        if (field.supported === false) return null
        const value = values[field.id]
        const error = errors[field.id]
        const required = Boolean(field.required || field.locked_required)
        const label = fieldDisplayLabel(field, language)

        if (field.id === "deal_name" || field.payload_key === "title") {
          return (
            <FormField key={field.id} label={label} htmlFor="title" required={required} error={error}>
              <Input
                id="title"
                aria-invalid={Boolean(error) || undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={cn(
                  "h-10 bg-background border-border focus:ring-1 focus:ring-primary focus:border-primary transition-all rounded-xs",
                  error && "border-destructive focus:ring-destructive focus:border-destructive"
                )}
              />
            </FormField>
          )
        }

        if (field.id === "pipeline" || field.id === "pipeline_id" || field.payload_key === "pipeline_id") {
          return (
            <FormField key={field.id} label={label} htmlFor="pipeline_id" required={required} error={error}>
              <DealSearchableSelect
                language={language}
                dir={resolvedDir}
                id="pipeline_id"
                invalid={Boolean(error)}
                value={typeof value === "string" ? value : ""}
                onChange={(val) => onChange(field.id, val)}
                options={pipelines.map((p) => ({ value: p.id, label: p.name }))}
                placeholder={text("Select pipeline")}
              />
            </FormField>
          )
        }

        if (field.id === "deal_stage" || field.id === "stage_id" || field.payload_key === "stage_id") {
          return (
            <FormField key={field.id} label={label} htmlFor="stage_id" required={required} error={error}>
              <DealSearchableSelect
                language={language}
                dir={resolvedDir}
                id="stage_id"
                invalid={Boolean(error)}
                value={typeof value === "string" ? value : ""}
                onChange={(val) => onChange(field.id, val)}
                options={stages.map((s) => ({
                  value: s.id,
                  label: dealStageLabel(language, s.code || "", s.name),
                }))}
                placeholder={text("Select stage")}
              />
            </FormField>
          )
        }

        if (field.id === "amount") {
          const numVal = value === undefined || value === null ? "" : String(value)
          return (
            <FormField key={field.id} label={label} htmlFor="amount" required={required} error={error}>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                aria-invalid={Boolean(error) || undefined}
                value={numVal}
                onChange={(e) => {
                  const raw = e.target.value
                  onChange(field.id, raw === "" ? undefined : Number(raw))
                }}
                className={cn(
                  "h-10 bg-background border-border focus:ring-1 focus:ring-primary focus:border-primary transition-all rounded-xs",
                  error && "border-destructive focus:ring-destructive focus:border-destructive"
                )}
              />
            </FormField>
          )
        }

        if (field.id === "close_date") {
          return (
            <FormField key={field.id} label={label} htmlFor="close_date" required={required} error={error}>
              <DatePicker
                aria-label={label}
                dir={resolvedDir}
                invalid={Boolean(error)}
                locale={language === "ar" ? arSA : undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(next) => onChange(field.id, next)}
              />
            </FormField>
          )
        }

        if (field.id === "owner_id" || field.id === "deal_owner" || field.payload_key === "owner_id") {
          return (
            <FormField key={field.id} label={label} htmlFor="owner_id" required={required} error={error}>
              <DealSearchableSelect
                language={language}
                dir={resolvedDir}
                id="owner_id"
                invalid={Boolean(error)}
                value={typeof value === "string" ? value : ""}
                onChange={(val) => onChange(field.id, val)}
                options={owners.map((m) => ({ value: m.id, label: m.label }))}
                placeholder={text("Select owner")}
              />
            </FormField>
          )
        }

        if (field.id === "deal_type") {
          return (
            <FormField key={field.id} label={label} htmlFor="deal_type" required={required} error={error}>
              <Select
                dir={resolvedDir}
                value={typeof value === "string" ? value : ""}
                onValueChange={(val) => onChange(field.id, val)}
              >
                <SelectTrigger
                  id="deal_type"
                  aria-invalid={Boolean(error) || undefined}
                  className={cn(
                    "w-full h-10 ps-3 pe-8 bg-background border border-border rounded-xs text-[13px] text-foreground appearance-none focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer",
                    error && "border-destructive focus:ring-destructive focus:border-destructive"
                  )}
                >
                  <SelectValue placeholder=" " />
                </SelectTrigger>
                <SelectContent dir={resolvedDir}>
                  {DEAL_TYPES.map((dt) => (
                    <SelectItem key={dt.value} value={dt.value}>
                      {text(dt.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )
        }

        if (field.id === "priority") {
          return (
            <FormField key={field.id} label={label} htmlFor="priority" required={required} error={error}>
              <Select
                dir={resolvedDir}
                value={typeof value === "string" ? value : ""}
                onValueChange={(val) => onChange(field.id, val)}
              >
                <SelectTrigger
                  id="priority"
                  aria-invalid={Boolean(error) || undefined}
                  className={cn(
                    "w-full h-10 ps-3 pe-8 bg-background border border-border rounded-xs text-[13px] text-foreground appearance-none focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer",
                    error && "border-destructive focus:ring-destructive focus:border-destructive"
                  )}
                >
                  <SelectValue placeholder=" " />
                </SelectTrigger>
                <SelectContent dir={resolvedDir}>
                  {PRIORITY_OPTIONS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label.split(" ")[0]} {codeLabel(language, `priority.${p.value.toLowerCase()}`, p.value)}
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
