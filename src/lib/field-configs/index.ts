import type { FieldConfig } from "./contacts"
import { CONTACT_FIELD_CONFIG, CONTACT_DETAIL_GROUP_ORDER } from "./contacts"
import { COMPANY_FIELD_CONFIG, COMPANY_DETAIL_GROUP_ORDER } from "./companies"
import { DEAL_FIELD_CONFIG, DEAL_DETAIL_GROUP_ORDER } from "./deals"
import { TICKET_FIELD_CONFIG, TICKET_DETAIL_GROUP_ORDER } from "./tickets"
import { ORDER_FIELD_CONFIG, ORDER_DETAIL_GROUP_ORDER } from "./orders"
import { DOCUMENT_FIELD_CONFIG, DOCUMENT_DETAIL_GROUP_ORDER } from "./documents"

// Re-exported so consumers only need one import path for the field configs.
export type { FieldConfig } from "./contacts"
export { CONTACT_FIELD_CONFIG, CONTACT_DETAIL_GROUP_ORDER } from "./contacts"
export { COMPANY_FIELD_CONFIG, COMPANY_DETAIL_GROUP_ORDER } from "./companies"
export { DEAL_FIELD_CONFIG, DEAL_DETAIL_GROUP_ORDER } from "./deals"
export { TICKET_FIELD_CONFIG, TICKET_DETAIL_GROUP_ORDER } from "./tickets"
export { ORDER_FIELD_CONFIG, ORDER_DETAIL_GROUP_ORDER } from "./orders"
export { DOCUMENT_FIELD_CONFIG, DOCUMENT_DETAIL_GROUP_ORDER } from "./documents"

/**
 * Objects that render a record page with Summary / Details sections.
 *
 * Every entry here is wired to a `RecordFieldRegistry` below; `contact` was
 * the reference implementation the others were copied from.
 */
export type RecordObjectType = "contact" | "company" | "deal" | "ticket" | "order" | "document"

/**
 * Static half of a record's field catalogue.
 *
 * The *list* of fields always comes from Settings > Properties. This registry
 * only supplies the semantics a property cannot express on its own: which
 * editor to render (lifecycle pill, owner picker, read-only timestamps), the
 * icon shown in Summary, the default section and the Details sub-heading
 * order.
 */
export interface RecordFieldRegistry {
  /** Editor semantics per field key. */
  config: FieldConfig[]
  /** Details sub-heading order; groups not listed sort in alphabetically. */
  groupOrder: string[]
  /** Group used when neither the property nor the config supplies one. */
  defaultGroup: string
  /** Read-only fields that are never editable in Settings > Properties. */
  systemKeys: string[]
}

export const RECORD_FIELD_REGISTRIES: Partial<Record<RecordObjectType, RecordFieldRegistry>> = {
  contact: {
    config: CONTACT_FIELD_CONFIG,
    groupOrder: CONTACT_DETAIL_GROUP_ORDER,
    defaultGroup: "Contact information",
    systemKeys: ["owner_id", "created_at", "updated_at"],
  },
  company: {
    config: COMPANY_FIELD_CONFIG,
    groupOrder: COMPANY_DETAIL_GROUP_ORDER,
    defaultGroup: "Company information",
    systemKeys: ["owner_id", "created_at", "updated_at"],
  },
  deal: {
    config: DEAL_FIELD_CONFIG,
    groupOrder: DEAL_DETAIL_GROUP_ORDER,
    defaultGroup: "Deal information",
    systemKeys: ["owner_id", "created_at", "updated_at"],
  },
  ticket: {
    config: TICKET_FIELD_CONFIG,
    groupOrder: TICKET_DETAIL_GROUP_ORDER,
    defaultGroup: "Ticket information",
    systemKeys: ["owner_id", "created_at", "updated_at"],
  },
  order: {
    config: ORDER_FIELD_CONFIG,
    groupOrder: ORDER_DETAIL_GROUP_ORDER,
    defaultGroup: "Order information",
    systemKeys: ["owner_id", "created_at", "updated_at"],
  },
  document: {
    config: DOCUMENT_FIELD_CONFIG,
    groupOrder: DOCUMENT_DETAIL_GROUP_ORDER,
    defaultGroup: "File information",
    systemKeys: ["owner_id", "created_at", "updated_at"],
  },
}

/** Used for an object that has no registry yet — properties still render. */
export const EMPTY_RECORD_REGISTRY: RecordFieldRegistry = {
  config: [],
  groupOrder: [],
  defaultGroup: "Other",
  systemKeys: [],
}

export function getRecordRegistry(objectType: RecordObjectType): RecordFieldRegistry {
  return RECORD_FIELD_REGISTRIES[objectType] ?? EMPTY_RECORD_REGISTRY
}

/**
 * Record keys that are relations rather than values (the deal list, the
 * company join, …). A property that shares one of these names reads and writes
 * `custom_fields` so editing it can never overwrite the relation.
 */
export const RELATION_PROPERTY_KEYS = new Set([
  "notes",
  "deals",
  "tickets",
  "activities",
  "company",
  "owner",
])
