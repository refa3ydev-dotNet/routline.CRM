import { mockDb } from '@/mock/database'
import { mockAuth } from '@/mock/auth'
import { mockUsers } from '@/mock/data'
import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { thrownServiceError } from '@/lib/service-error'
import { TASK_FIELD_CONFIG } from '@/lib/field-configs/tasks'
import { CONTACT_FIELD_CONFIG } from '@/lib/field-configs/contacts'
import { NOTES_FIELD_CONFIG } from '@/lib/field-configs/notes'
import { COMPANY_FIELD_CONFIG } from '@/lib/field-configs/companies'
import { DEAL_FIELD_CONFIG } from '@/lib/field-configs/deals'
import { PRODUCT_FIELD_CONFIG } from '@/lib/field-configs/products'
import { ORDER_FIELD_CONFIG } from '@/lib/field-configs/orders'
import { TICKET_FIELD_CONFIG } from '@/lib/field-configs/tickets'
import { CALL_FIELD_CONFIG } from '@/lib/field-configs/calls'
import type { FieldConfig } from '@/lib/field-configs/contacts'

export type EntityType = 'task' | 'contact' | 'note' | 'company' | 'deal' | 'product' | 'order' | 'ticket' | 'call'

export interface PropertyHistoryEntry {
  id: string
  entity_type: EntityType
  entity_id: string
  property_key: string
  property_label: string
  changed_to: string
  changed_to_display: string
  changed_at: string
  source: string
  changed_by: string
  changed_by_avatar: string | null
  created_at: string
  updated_at: string
}

const ENTITY_FIELD_CONFIGS: Record<EntityType, FieldConfig[]> = {
  task: TASK_FIELD_CONFIG,
  contact: CONTACT_FIELD_CONFIG,
  note: NOTES_FIELD_CONFIG,
  company: COMPANY_FIELD_CONFIG,
  deal: DEAL_FIELD_CONFIG,
  product: PRODUCT_FIELD_CONFIG,
  order: ORDER_FIELD_CONFIG,
  ticket: TICKET_FIELD_CONFIG,
  call: CALL_FIELD_CONFIG,
}

function getFieldConfigForEntity(entityType: EntityType): FieldConfig[] {
  return ENTITY_FIELD_CONFIGS[entityType] ?? []
}

function getFieldConfig(entityType: EntityType, key: string): FieldConfig | undefined {
  return getFieldConfigForEntity(entityType).find(f => f.key === key)
}

export function getTrackedKeys(entityType: EntityType): Set<string> {
  return new Set(
    getFieldConfigForEntity(entityType)
      .filter(f => f.editable && f.key !== 'created_at')
      .map(f => f.key)
  )
}

function formatSelectValue(rawValue: string | null | undefined, options?: { value: string; label: string }[]): string {
  if (!rawValue) return '--'
  if (options) {
    const match = options.find(o => o.value === rawValue)
    if (match) return match.label
  }
  return rawValue
}

function formatToggleValue(rawValue: unknown): string {
  if (rawValue === true || rawValue === 1 || rawValue === '1') return 'Completed'
  if (rawValue === false || rawValue === 0 || rawValue === '0') return 'Pending'
  return '--'
}

function formatOwnerValue(rawValue: string | null | undefined): string {
  if (!rawValue) return 'Unassigned'
  const user = mockUsers.find(u => u.profile_id === rawValue)
  if (user) {
    return `${user.firstName || ''} ${user.lastName || ''}`.trim() || rawValue
  }
  return rawValue
}

function formatDateValue(rawValue: string | null | undefined): string {
  if (!rawValue) return '--'
  try {
    const date = new Date(rawValue)
    if (isNaN(date.getTime())) return rawValue
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return rawValue
  }
}

function formatDisplayValue(entityType: EntityType, key: string, rawValue: unknown): string {
  const config = getFieldConfig(entityType, key)
  if (!config) return String(rawValue ?? '--')

  switch (config.type) {
    case 'select':
      return formatSelectValue(rawValue as string, config.options)
    case 'toggle':
      if (key === 'completed') return formatToggleValue(rawValue)
      return rawValue ? 'Yes' : 'No'
    case 'owner':
      return formatOwnerValue(rawValue as string)
    case 'date':
      return formatDateValue(rawValue as string)
    case 'richtext':
      if (!rawValue) return '--'
      return String(rawValue).replace(/<[^>]*>/g, '').trim().slice(0, 80) || '--'
    case 'text':
    default:
      return String(rawValue ?? '--')
  }
}

function resolveCurrentUser() {
  const user = mockAuth.getUser()
  if (!user) {
    return { name: 'Unknown User', avatar: null }
  }
  return {
    name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
    avatar: user.avatarUrl || null,
  }
}

export const propertyHistoryService = {
  async log(
    entityType: EntityType,
    entityId: string,
    propertyKey: string,
    newValue: unknown,
    _workspaceId: string
  ): Promise<void> {
    if (!isMockMode) return
    const config = getFieldConfig(entityType, propertyKey)
    if (!config) return

    const user = resolveCurrentUser()

    const entry = {
      entity_type: entityType,
      entity_id: entityId,
      property_key: propertyKey,
      property_label: config.label,
      changed_to: String(newValue ?? ''),
      changed_to_display: formatDisplayValue(entityType, propertyKey, newValue),
      changed_at: new Date().toISOString(),
      source: 'CRM UI',
      changed_by: user.name,
      changed_by_avatar: user.avatar,
    }

    mockDb.create<PropertyHistoryEntry>('property-history', entry as unknown as PropertyHistoryEntry)
  },

  getByEntity(entityType: EntityType, entityId: string): PropertyHistoryEntry[] {
    const all = mockDb.getAll<PropertyHistoryEntry>('property-history')
    return all
      .filter(e => e.entity_type === entityType && e.entity_id === entityId)
      .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime())
  },

  async loadByEntity(entityType: EntityType, entityId: string): Promise<PropertyHistoryEntry[]> {
    if (isMockMode) return this.getByEntity(entityType, entityId)
    const collection = { contact: 'contacts', company: 'companies', deal: 'deals', product: 'products', task: 'tasks', note: 'notes', ticket: 'tickets', call: 'calls', order: 'orders' }[entityType as 'contact' | 'company' | 'deal' | 'product' | 'task' | 'note' | 'ticket' | 'call' | 'order']
    if (!collection) return []
    const { data, error, status, code } = await api.get<{ data: PropertyHistoryEntry[] }>(`/${collection}/${entityId}/property-history`)
    if (error) throw thrownServiceError(error, status, code)
    return data?.data || []
  },

  getFieldConfigForEntity,
  getTrackedKeys,
}
