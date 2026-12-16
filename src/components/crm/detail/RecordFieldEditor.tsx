"use client"

import * as React from "react"
import { LifecycleDropdown } from "@/components/crm/LifecycleDropdown"
import { EditableField, type FieldOption } from "@/components/crm/EditableField"
import type { FieldConfig } from "@/lib/field-configs/contacts"
import { RELATION_PROPERTY_KEYS } from "@/lib/field-configs"
import { displayLanguage, type CrmDisplayProps } from "@/lib/application-i18n"

interface RecordFieldEditorProps<T extends object> extends CrmDisplayProps {
  field: FieldConfig
  /** The record being edited — a contact, company, deal, ticket, … */
  record: T
  ownerName: string
  ownerOptions: FieldOption[]
  onUpdate: (patch: Partial<T>) => Promise<void>
  /** Keeps a refused typed value in the editor with its reason (see `EditableField`). */
  keepDraftOnError?: boolean
}

function isRelationKey(key: string): boolean {
  return RELATION_PROPERTY_KEYS.has(key)
}

/** Reads a property straight off the record, falling back to `custom_fields`. */
function readValue<T extends object>(record: T, key: string): unknown {
  const bag = record as unknown as Record<string, unknown>
  const direct = bag[key]
  if (!isRelationKey(key) && direct !== undefined) return direct
  return (bag.custom_fields as Record<string, unknown> | undefined)?.[key]
}

/**
 * Builds the patch for one property, writing into `custom_fields` when that is
 * where the value lives — a brand-new property, or one whose name collides
 * with a relation such as `company` or `notes`.
 */
function buildUpdate<T extends object>(record: T, key: string, value: unknown): Partial<T> {
  const bag = record as unknown as Record<string, unknown>
  const customFields = (bag.custom_fields ?? {}) as Record<string, unknown>
  const livesInCustom =
    isRelationKey(key) || (bag[key] === undefined && key in customFields)

  if (!livesInCustom) return { [key]: value } as Partial<T>

  return { custom_fields: { ...customFields, [key]: value } } as unknown as Partial<T>
}

/** Normalises a raw value into what EditableField accepts. */
function toFieldValue(raw: unknown): string | number | null {
  if (raw === null || raw === undefined) return null
  if (Array.isArray(raw)) return raw.map(String).join(", ")
  if (typeof raw === "boolean") return raw ? 1 : 0
  if (typeof raw === "object") return JSON.stringify(raw)
  return raw as string | number
}

/** True for read-only stamps like `created_at` / `updated_at`. */
function isDateStamp(key: string): boolean {
  return key === "created_at" || key === "updated_at"
}

/**
 * Renders the right editor for a single record property.
 *
 * Shared by every record page so the Summary / Details sections do not
 * duplicate the branch tree (lifecycle pill, owner picker, read-only dates,
 * plain values) per object.
 */
export function RecordFieldEditor<T extends object>({
  field,
  record,
  ownerName,
  ownerOptions,
  onUpdate,
  keepDraftOnError,
  language,
  dir,
}: RecordFieldEditorProps<T>) {
  const bag = record as unknown as Record<string, unknown>

  if (field.type === "lifecycle") {
    return (
      <LifecycleDropdown
        value={(bag.lifecycle_stage as string | null) || null}
        objectType={field.lifecycleObjectType || "contact"}
        onChange={async (v) => {
          // The dropdown does not wait for the save; a refused one was already reported by onUpdate.
          try { await onUpdate({ lifecycle_stage: v } as unknown as Partial<T>) } catch { /* reported */ }
        }}
        language={language}
        dir={dir}
      />
    )
  }

  if (field.key === "owner_id") {
    return (
      <EditableField
        value={(bag.owner_id as string | null) || null}
        type="owner"
        options={ownerOptions}
        editable={field.editable}
        layout="stacked"
        language={language}
        dir={dir}
        renderReadonly={() => ownerName}
        onSave={async (v) => { await onUpdate({ owner_id: ((v as string) || null) } as unknown as Partial<T>) }}
      />
    )
  }

  if (isDateStamp(field.key)) {
    const stamp = bag[field.key]
    // The stamp is stored data; only the rendered locale follows the display language.
    const locale = displayLanguage({ language }) === "ar" ? "ar-EG-u-nu-latn" : undefined
    return (
      <div className="text-[13px] text-foreground font-medium">
        {stamp ? new Date(String(stamp)).toLocaleDateString(locale) : "--"}
      </div>
    )
  }

  const raw = readValue(record, field.key)
  const wasArray = Array.isArray(raw)
  const displayValue = toFieldValue(raw)
  const format = field.format

  return (
    <EditableField
      value={displayValue}
      type={field.type}
      options={field.options}
      editable={field.editable}
      layout="stacked"
      keepDraftOnError={keepDraftOnError}
      language={language}
      dir={dir}
      renderReadonly={format ? () => format(displayValue, displayLanguage({ language })) : undefined}
      onSave={async (v) => {
        const next = wasArray
          ? String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean)
          : v
        await onUpdate(buildUpdate(record, field.key, next))
      }}
    />
  )
}
