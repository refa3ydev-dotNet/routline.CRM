"use client"

import * as React from "react"
import { useProperties, type PropertyFromDB } from "@/hooks/use-properties"
import type { FieldConfig } from "@/lib/field-configs/contacts"
import {
  getRecordRegistry,
  type RecordFieldRegistry,
  type RecordObjectType,
} from "@/lib/field-configs"

export type RecordFieldSection = "summary" | "details" | "hidden"

/** A field after Settings > Properties and the static registry were merged. */
export interface RecordField extends FieldConfig {
  group: string
}

export interface DetailGroup {
  title: string
  fields: RecordField[]
}

export interface RecordFieldLayout {
  summary: string[]
  details: string[]
  hidden: string[]
}

/** Always rendered last — timestamps bookend the property groups. */
const DETAIL_GROUP_RECORD = "Record"

/** Per-object layout key so every record type keeps its own Summary / Details. */
function storageKeyFor(objectType: RecordObjectType): string {
  return `crm_record_fields_${objectType}`
}

/** `custom_fields` is the value container — it is never a field itself. */
const CONTAINER_KEYS = new Set(["custom_fields"])

/** Turns a Settings > Properties field type into the editor type we render. */
const FIELD_TYPE_MAP: Partial<Record<string, FieldConfig["type"]>> = {
  single_line_text: "text",
  multi_line_text: "textarea",
  rich_text: "richtext",
  phone_number: "phone",
  email: "email",
  number: "number",
  currency: "number",
  date_picker: "date",
  date_time_picker: "date",
  dropdown_select: "select",
  radio_select: "select",
  single_select: "select",
  multiple_checkboxes: "text",
  multi_select: "text",
  single_checkbox: "toggle",
  boolean: "toggle",
  url: "text",
}

/**
 * Builds the field catalogue from Settings > Properties.
 *
 * Properties own the list, the label, the grouping and the editor the user
 * picked; the static config only supplies semantics a property cannot express
 * (the lifecycle pill, the owner picker, read-only stamps) plus the icon and
 * the default section. The config stays put as the *fallback catalogue* for
 * keys that were never materialised as properties — the record must never
 * lose a field it used to show — but it only contributes what Settings has
 * not defined, so anything created (or archived) there stays in charge.
 */
function mergeFields(properties: PropertyFromDB[], registry: RecordFieldRegistry): RecordField[] {
  const regByKey = new Map(registry.config.map((f) => [f.key, f]))
  const merged = new Map<string, RecordField>()

  // 1. Every property Settings defines — the source of truth.
  for (const prop of properties) {
    if (prop.is_archived || CONTAINER_KEYS.has(prop.name)) continue

    const reg = regByKey.get(prop.name)
    const propertyType = FIELD_TYPE_MAP[prop.field_type] ?? "text"

    merged.set(prop.name, {
      key: prop.name,
      label: prop.label || reg?.label || prop.name,
      // The registry wins unless it only says "text" — then the editor chosen
      // in Settings > Properties (select, date, checkbox…) is more specific.
      type: reg && reg.type !== "text" ? reg.type : propertyType,
      editable: reg?.editable ?? true,
      options: prop.options?.length
        ? prop.options.map((o) => ({ label: o.label, value: o.value, color: o.color }))
        : reg?.options,
      showInSidebar: reg?.showInSidebar,
      showInFullPage: reg?.showInFullPage,
      lifecycleObjectType: reg?.lifecycleObjectType,
      section: reg?.section ?? "details",
      group: prop.group_name || reg?.group || registry.defaultGroup,
      icon: reg?.icon,
      format: reg?.format,
    })
  }

  // 2. Read-only record metadata (owner, timestamps): always present.
  for (const key of registry.systemKeys) {
    if (merged.has(key)) continue
    const reg = regByKey.get(key)
    if (!reg) continue
    merged.set(key, { ...reg, group: reg.group ?? registry.defaultGroup })
  }

  // 3. Static keys with no property *record* at all: kept so nothing
  //    disappears while Settings > Properties is still being populated for
  //    this object. Archived rows count as defined — archiving retires them.
  const defined = new Set(properties.map((p) => p.name))
  for (const reg of registry.config) {
    if (merged.has(reg.key) || defined.has(reg.key)) continue
    merged.set(reg.key, {
      ...reg,
      group: reg.group ?? registry.defaultGroup,
      section: reg.section ?? "details",
    })
  }

  // Catalogue order follows the static config so every record reads the same;
  // properties unknown to it are appended in Settings order.
  const configKeys = new Set(registry.config.map((f) => f.key))
  const ordered: RecordField[] = []
  for (const f of registry.config) {
    const hit = merged.get(f.key)
    if (hit) ordered.push(hit)
  }
  for (const [key, field] of merged) {
    if (!configKeys.has(key)) ordered.push(field)
  }

  return ordered
}

function defaultLayout(fields: RecordField[]): RecordFieldLayout {
  return {
    summary: fields.filter((f) => f.section === "summary").map((f) => f.key),
    details: fields.filter((f) => f.section !== "summary").map((f) => f.key),
    hidden: [],
  }
}

/**
 * Applies a saved layout onto the current field list.
 *
 * Keys that no longer exist are dropped, and fields created after the layout
 * was saved are appended to Details so they show up without a reset.
 */
function reconcile(
  fields: RecordField[],
  saved?: Partial<RecordFieldLayout> | null
): RecordFieldLayout {
  const known = new Set(fields.map((f) => f.key))
  if (!saved) return defaultLayout(fields)

  const used = new Set<string>()
  const take = (keys: string[] | undefined): string[] => {
    const out: string[] = []
    for (const key of keys ?? []) {
      if (!known.has(key) || used.has(key)) continue
      used.add(key)
      out.push(key)
    }
    return out
  }

  const summary = take(saved.summary)
  const details = take(saved.details)
  const hidden = take(saved.hidden)

  for (const field of fields) {
    if (!used.has(field.key)) details.push(field.key)
  }

  return { summary, details, hidden }
}

function readSavedLayout(storageKey: string): Partial<RecordFieldLayout> | null {
  try {
    const raw = window.localStorage.getItem(storageKey)
    return raw ? (JSON.parse(raw) as Partial<RecordFieldLayout>) : null
  } catch {
    return null
  }
}

function groupDetails(
  fields: RecordField[],
  detailKeys: string[],
  groupOrder: string[]
): DetailGroup[] {
  const byKey = new Map(fields.map((f) => [f.key, f]))
  const buckets = new Map<string, RecordField[]>()

  for (const key of detailKeys) {
    const field = byKey.get(key)
    if (!field) continue
    const title = field.group || "Other"
    if (!buckets.has(title)) buckets.set(title, [])
    buckets.get(title)!.push(field)
  }

  const ordered = [
    ...groupOrder.filter((title) => title !== DETAIL_GROUP_RECORD),
    ...Array.from(buckets.keys())
      .filter((title) => !groupOrder.includes(title))
      .sort((a, b) => a.localeCompare(b)),
    DETAIL_GROUP_RECORD,
  ]

  return ordered
    .filter((title) => buckets.has(title))
    .map((title) => ({ title, fields: buckets.get(title)! }))
}

/**
 * The Summary / Details field lists for one record type.
 *
 * The field catalogue is read from Settings > Properties (so a property added
 * there shows up immediately and archiving one removes it); placement lives in
 * localStorage — per browser, per object — so the record page and the settings
 * page share the same layout.
 */
export function useRecordFields(objectType: RecordObjectType = "contact") {
  const registry = getRecordRegistry(objectType)
  const storageKey = storageKeyFor(objectType)
  // Archived rows are included so a key that was archived is recognised as
  // "retired from Settings" rather than "never defined there".
  const { properties, loading: propertiesLoading } = useProperties(objectType, {
    includeArchived: true,
  })
  const [saved, setSaved] = React.useState<Partial<RecordFieldLayout> | null>(null)
  const [hydrated, setHydrated] = React.useState(false)

  React.useEffect(() => {
    setSaved(readSavedLayout(storageKey)) // eslint-disable-line react-hooks/set-state-in-effect -- must run once after mount, localStorage is unavailable during SSR
    setHydrated(true)
  }, [storageKey])

  const fields = React.useMemo(
    () => mergeFields(properties, registry),
    [properties, registry]
  )
  const layout = React.useMemo(() => reconcile(fields, saved), [fields, saved])

  const persist = React.useCallback((next: RecordFieldLayout) => {
    setSaved(next)
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Storage unavailable (private mode) — the in-memory state still applies.
    }
  }, [storageKey])

  const byKey = React.useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields])

  const summaryFields = React.useMemo(
    () => layout.summary.map((k) => byKey.get(k)).filter((f): f is RecordField => Boolean(f)),
    [layout.summary, byKey]
  )

  const detailGroups = React.useMemo(
    () => groupDetails(fields, layout.details, registry.groupOrder),
    [fields, layout.details, registry.groupOrder]
  )

  const setSection = React.useCallback(
    (key: string, section: RecordFieldSection) => {
      const next: RecordFieldLayout = {
        summary: layout.summary.filter((k) => k !== key),
        details: layout.details.filter((k) => k !== key),
        hidden: layout.hidden.filter((k) => k !== key),
      }
      if (section === "summary") next.summary.push(key)
      else if (section === "details") next.details.push(key)
      else next.hidden.push(key)
      persist(next)
    },
    [layout, persist]
  )

  const move = React.useCallback(
    (key: string, direction: -1 | 1) => {
      const section: RecordFieldSection | null =
        layout.summary.includes(key) ? "summary"
          : layout.details.includes(key) ? "details"
            : layout.hidden.includes(key) ? "hidden"
              : null
      if (!section) return

      const list = [...layout[section]]
      const index = list.indexOf(key)
      const target = index + direction
      if (index < 0 || target < 0 || target >= list.length) return
      list[index] = list[target]
      list[target] = key

      const next: RecordFieldLayout = {
        summary: [...layout.summary],
        details: [...layout.details],
        hidden: [...layout.hidden],
      }
      next[section] = list
      persist(next)
    },
    [layout, persist]
  )

  const reset = React.useCallback(() => {
    persist(defaultLayout(fields))
  }, [fields, persist])

  return {
    fields,
    summaryFields,
    detailGroups,
    layout,
    /** True once localStorage and Settings > Properties have both been read. */
    ready: hydrated && !propertiesLoading,
    setSection,
    move,
    reset,
  }
}
