import type { GenericCrmFilters } from '@/hooks/use-crm-filters'
import type { ContactFilterField, ContactFilterMetadata, ContactFilterNode, ContactFilterRule } from '@/services/contacts'
import { leadStatusParam } from '@/services/contacts'
import { MORE_FILTERS } from '@/lib/filter-data'

const aliases: Record<string, string> = {
  contactOwner: 'owner_id', owner: 'owner_id', leadStatus: 'lead_status',
  lifecycleStage: 'lifecycle_stage', createDate: 'created_at', 'create-date': 'created_at',
  'last-modified-date': 'updated_at', 'company-name': 'company.name',
  'record-id': 'id', 'Rootline-score': 'Rootline_score',
  'job-title': 'job_title', 'state-region': 'state', 'state-region-code': 'state_code',
  'country-region': 'country', 'country-region-code': 'country_code',
  'phone-number': 'phone', 'mobile-phone-number': 'mobile_phone',
  'whatsapp-phone-number': 'whatsapp_phone',
  lastActivity: 'last_activity_at', 'last-activity-date': 'last_activity_at',
  'next-activity-date': 'next_activity_date', 'last-contacted': 'last_contacted_at',
  'number-of-sales-activities': 'sales_activities_count',
  'number-of-times-contacted': 'times_contacted',
  'number-of-associated-deals': 'associated_deals_count',
  'first-deal-created-date': 'first_deal_created_date',
  'recent-deal-close-date': 'recent_deal_close_date',
  'recent-deal-amount': 'recent_deal_amount',
  'total-revenue': 'total_deal_revenue',
  'first-order-closed-date': 'first_order_closed_date',
  'recent-closed-order-date': 'recent_closed_order_date',
}
const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

export function contactFilterField(id: string, metadata: ContactFilterMetadata): ContactFilterField | undefined {
  const name = aliases[id] ?? id
  const label = MORE_FILTERS.flatMap(group => group.items).find(item => item.id === id)?.name
  return metadata.fields.find(field => field.key === name) ?? metadata.fields.find(field =>
    normalized(field.key) === normalized(name) || (label && normalized(field.label) === normalized(label)))
}

/**
 * A catalog row plus the stable key of the group its reason came from. The key is what a screen
 * translates; `reason` stays the sentence the catalog wrote, which English prints as it is.
 */
export type ContactFilterCatalogEntry = ContactFilterField & { reasonKey: string | null }

/** Keep the legacy inventory visible, but availability and operators come from the API. */
export function contactFilterCatalog(metadata: ContactFilterMetadata): ContactFilterCatalogEntry[] {
  // A field the server reports as unavailable carries its own sentence, with no group key of its own.
  const fields: ContactFilterCatalogEntry[] = metadata.fields.map(field =>
    ({ ...field, reasonKey: field.reason ? 'field' : null }))
  for (const group of MORE_FILTERS) {
    const unavailable = metadata.unavailable_groups.find(entry => entry.label === group.category)
    for (const item of group.items) {
      if (contactFilterField(item.id, metadata)) continue
      fields.push({ key: item.id, label: item.name, group: group.category, type: 'text', operators: [], available: false,
        reason: unavailable?.reason ?? 'This field has no query data source yet.',
        reasonKey: unavailable?.key ?? 'no_source' })
    }
  }
  return fields
}

/**
 * The catalog group a legacy filter id belongs to, as its stable key. A pinned filter the server does
 * not answer for has no field entry to read a reason from, so the group is what says why — and a key
 * is translatable where the group's English sentence is not.
 */
export function contactFilterReasonKey(id: string, metadata: ContactFilterMetadata | null): string | null {
  if (!metadata) return null
  const group = MORE_FILTERS.find(candidate => candidate.items.some(item => item.id === id))
  if (!group) return null
  return metadata.unavailable_groups.find(entry => entry.label === group.category)?.key ?? null
}

export function joinContactFilters(rules: ContactFilterNode[]): ContactFilterNode | null {
  rules = rules.flatMap(rule => 'rules' in rule && rule.op === 'and' ? rule.rules : [rule])
  return rules.length === 0 ? null : rules.length === 1 ? rules[0] : { op: 'and', rules }
}

export function countContactRules(node: ContactFilterNode | null): number {
  return !node ? 0 : 'rules' in node ? node.rules.reduce((sum, rule) => sum + countContactRules(rule), 0) : 1
}

/** Every active legacy control becomes a predicate, or blocks the query with a visible error. */
export function buildContactWhere(filters: GenericCrmFilters, metadata: ContactFilterMetadata,
  advanced: ContactFilterNode | null): ContactFilterNode | null {
  const rules: ContactFilterNode[] = []
  const fieldFor = (id: string) => {
    const field = contactFilterField(id, metadata)
    if (!field?.available) throw new Error(`${field?.label ?? id}: ${field?.reason ?? 'filter is unavailable'}. Clear it to continue.`)
    return field
  }
  for (const [id, values] of Object.entries(filters.properties)) {
    if (!values.length) continue
    const field = fieldFor(id)
    if (field.type === 'boolean') {
      const booleans = values.map(value => value.toLowerCase())
      if (booleans.some(value => !['true', 'false', 'unknown'].includes(value))) throw new Error(`${field.label}: choose true, false or unknown.`)
      const options = booleans.map(value => ({ field: field.key, operator: value === 'unknown' ? 'is_unknown' : `is_${value}` }))
      rules.push(options.length === 1 ? options[0] : { op: 'or', rules: options })
    } else {
      rules.push({ field: field.key, operator: field.type === 'array' ? 'contains_any' : 'in',
        values: field.key === 'lead_status' ? values.map(leadStatusParam) : values })
    }
  }
  for (const [id, bounds] of Object.entries(filters.numbers)) {
    const min = bounds.min?.trim(), max = bounds.max?.trim()
    if (!min && !max) continue
    const field = fieldFor(id)
    if (field.type !== 'number') throw new Error(`${field.label} is not numeric.`)
    if (min) rules.push({ field: field.key, operator: 'greater_or_equal', value: min })
    if (max) rules.push({ field: field.key, operator: 'less_or_equal', value: max })
  }
  for (const [id, range] of Object.entries(filters.dateRanges)) {
    if (!range || range === 'all') continue
    const field = fieldFor(id)
    const token = String(range).trim().toLowerCase().replaceAll(' ', '_')
    const preset = token === 'last_30' ? 'last_30_days' : token === 'last_90' ? 'last_90_days' : token
    if (!metadata.date_presets.includes(preset)) throw new Error(`${field.label}: use Advanced filters to select a custom date range.`)
    rules.push({ field: field.key, operator: 'relative', value: preset })
  }
  for (const filter of filters.advancedFilters) {
    const field = fieldFor(filter.property)
    const operator = filter.operator === 'is_known' ? 'is_not_empty' : filter.operator === 'is_unknown' ? 'is_empty' : filter.operator
    if (!field.operators.includes(operator)) throw new Error(`${field.label}: unsupported operator ${operator}.`)
    const rule: ContactFilterRule = { field: field.key, operator }
    if (filter.value) rule.value = filter.value
    rules.push(rule)
  }
  if (advanced) rules.push(advanced)
  return joinContactFilters(rules)
}
