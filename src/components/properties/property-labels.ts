import type { SettingsKey } from '@/lib/settings-i18n'

type Translate = (key: SettingsKey) => string

const fields: Partial<Record<string, SettingsKey>> = {
  "single_line_text": "props.field.singleLine",
  "multi_line_text": "props.field.multiLine",
  "rich_text": "props.field.richText",
  "phone_number": "profile.phonePlaceholder",
  "phone": "profile.phonePlaceholder",
  "email": "notifications.channel.email",
  "number": "props.field.number",
  "currency": "defaults.tab.currency",
  "percent": "props.field.percent",
  "score": "props.score",
  "color_picker": "props.field.color",
  "dropdown_select": "props.field.dropdown",
  "dropdown": "props.field.dropdown",
  "radio_select": "props.field.radio",
  "radio": "props.field.radio",
  "multiple_checkboxes": "props.field.multiCheckbox",
  "checkbox": "props.field.multiCheckbox",
  "multi_select": "props.field.multiCheckbox",
  "single_checkbox": "props.field.checkbox",
  "boolean": "props.field.boolean",
  "date_picker": "props.field.date",
  "date": "props.field.date",
  "date_time_picker": "props.field.datetime",
  "date_time": "props.field.datetime",
  "calculation": "props.field.calculation",
  "rollup": "props.field.rollup",
  "property_sync": "props.field.sync",
}

const objects: Partial<Record<string, SettingsKey>> = {
  "contact": "audit.category.contact",
  "company": "audit.category.company",
  "deal": "audit.category.deal",
  "ticket": "props.object.ticket",
  "product": "props.object.product",
  "order": "props.object.order",
  "task": "audit.category.task",
  "call": "props.object.call",
  "campaign": "props.object.campaign",
  "cart": "props.object.cart",
  "credit_memo": "props.object.creditMemo",
  "invoice": "props.object.invoice",
  "meeting": "props.object.meeting",
  "payment": "props.object.payment",
  "quote": "props.object.quote",
  "subscription": "props.object.subscription",
  "calls": "objs.object.call",
  "companies": "pset.resource.companies",
  "contacts": "appearance.stat.contacts",
  "deals": "appearance.kpi.deals",
  "lead": "backup.lead",
  "marketing_events": "backup.marketingEvents",
  "orders": "objs.object.order",
  "products": "objs.object.product",
  "tasks": "pset.resource.tasks",
  "tickets": "objs.object.ticket",
}

const categories: Partial<Record<string, SettingsKey>> = {
  "Text input": "props.category.text",
  "Values": "props.category.values",
  "Choosing options": "props.category.options",
  "Other": "defaultsGeneral.industryOption.other",
}

// Translate known catalog labels for display; stored identifiers and unknown entries stay intact.
export function propertyFieldLabel(t: Translate, code: string, fallback = code): string {
  const key = fields[code]
  return key ? t(key) : fallback
}

export function propertyObjectLabel(t: Translate, code: string, fallback = code): string {
  const key = objects[code.toLowerCase().replace(/ /g, '_')]
  return key ? t(key) : fallback
}

export function propertyCategoryLabel(t: Translate, category: string): string {
  const key = categories[category]
  return key ? t(key) : category
}

const messages: Partial<Record<string, SettingsKey>> = {
  "Could not load properties.": "props.loadFailed",
  "Could not load property groups.": "props.groupsLoadFailed",
  "Could not load property groups": "props.groupsLoadFailedShort",
  "Could not load groups.": "props.groupsLoadFailedOther",
  "Could not load field types.": "props.fieldTypesLoadFailed",
  "Could not load the field type catalog.": "props.fieldCatalogLoadFailed",
  "Could not load archived properties.": "props.archivedLoadFailed",
  "Failed to load property.": "props.loadOneFailed",
  "Property not found.": "props.notFound",
  "Failed to load rules": "props.rulesLoadFailed",
  "Formula is empty.": "props.formulaEmpty",
  "Formula contains unsupported characters.": "props.formulaUnsupported",
  "Formula did not evaluate to a value.": "props.formulaNoValue",
  "Invalid formula.": "props.invalidFormula",
}

export function propertyMessage(t: Translate, message: string | null | undefined): string {
  if (!message) return ""
  const key = messages[message]
  return key ? t(key) : message
}
