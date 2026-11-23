import { describe, expect, it } from 'vitest'
import { buildContactWhere, contactFilterCatalog, contactFilterReasonKey, countContactRules } from './contact-query-filters'
import type { ContactFilterMetadata } from '@/services/contacts'
import type { GenericCrmFilters } from '@/hooks/use-crm-filters'

const metadata: ContactFilterMetadata = {
  fields: [
    { key: 'owner_id', label: 'Contact owner', group: 'Sales', type: 'id', available: true, reason: null, operators: ['in'] },
    { key: 'created_at', label: 'Create date', group: 'Contact', type: 'date', available: true, reason: null, operators: ['relative'] },
    { key: 'annual_revenue', label: 'Annual revenue', group: 'Contact', type: 'number', available: true, reason: null, operators: ['between'] },
    { key: 'tags', label: 'Tags', group: 'Contact', type: 'array', available: true, reason: null, operators: ['contains_any'] },
    { key: 'contact_unworked', label: 'Contact unworked', group: 'Sales', type: 'boolean', available: true, reason: null, operators: ['is_true', 'is_false'] },
  ], unavailable_groups: [{ key: 'activity', label: 'Contact activity', reason: 'No Activities backend.' }],
  date_presets: ['last_30_days'], time_zone: 'Africa/Cairo',
}
const empty = (): GenericCrmFilters => ({ search: '', properties: {}, dateRanges: {}, numbers: {}, advancedFilters: [] })

describe('Contact query control mapping', () => {
  it('sends every active quick filter and advanced group instead of dropping sidebar fields', () => {
    const state = { ...empty(), properties: { contactOwner: ['member-id'], tags: ['vip'], contact_unworked: ['false'] },
      dateRanges: { createDate: 'last_30' as const }, numbers: { annual_revenue: { min: '100', max: '200' } } }
    const where = buildContactWhere(state, metadata, { op: 'or', rules: [
      { field: 'tags', operator: 'contains_all', values: ['a', 'b'] },
      { field: 'owner_id', operator: 'is_empty' },
    ] })
    expect(where).toMatchObject({ op: 'and', rules: expect.arrayContaining([
      { field: 'owner_id', operator: 'in', values: ['member-id'] },
      { field: 'tags', operator: 'contains_any', values: ['vip'] },
      { field: 'contact_unworked', operator: 'is_false' },
      { field: 'created_at', operator: 'relative', value: 'last_30_days' },
      { field: 'annual_revenue', operator: 'greater_or_equal', value: '100' },
      { field: 'annual_revenue', operator: 'less_or_equal', value: '200' },
      { op: 'or', rules: expect.any(Array) },
    ]) })
    expect(countContactRules(where)).toBe(8)
  })
  it('blocks unavailable persisted filters and incomplete custom dates', () => {
    expect(() => buildContactWhere({ ...empty(), properties: { lastActivity: ['yesterday'] } }, metadata, null)).toThrow('unavailable')
    expect(() => buildContactWhere({ ...empty(), dateRanges: { createDate: 'custom' } }, metadata, null)).toThrow('custom date range')
  })
  it('does not filter on pinning alone and keeps unavailable inventory with reasons', () => {
    expect(buildContactWhere(empty(), metadata, null)).toBeNull()
    const catalog = contactFilterCatalog(metadata)
    expect(catalog.find(field => field.key === 'lastActivity')).toMatchObject({ available: false, reason: 'No Activities backend.' })
    expect(catalog.filter(field => field.key === 'created_at')).toHaveLength(1)
  })
  it('tags each unavailable row with the catalog key its reason came from', () => {
    const catalog = contactFilterCatalog(metadata)
    // The legacy inventory row inherits its group's key, so the sidebar can translate the reason.
    expect(catalog.find(field => field.key === 'lastActivity')).toMatchObject({ reasonKey: 'activity' })
    // A catalog row with no reason is available and needs no key of its own.
    expect(catalog.find(field => field.key === 'created_at')).toMatchObject({ reasonKey: null })
  })
  it('names the catalog group of a pinned filter the API does not answer for', () => {
    // The page translates this key; it never matches the group's English sentence.
    expect(contactFilterReasonKey('lastActivity', metadata)).toBe('activity')
    expect(contactFilterReasonKey('lastActivity', null)).toBeNull()
    // A field the legacy inventory does not list has no group to name.
    expect(contactFilterReasonKey('owner_id', metadata)).toBeNull()
  })
})
