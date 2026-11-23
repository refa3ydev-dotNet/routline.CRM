import { describe, expect, it } from 'vitest'
import {
  buildCompanyFilter, companyFilterCapability, type CompanyFilterMetadata, type CompanyFilterRule,
} from './companies-filter'
import type { GenericCrmFilters } from '@/hooks/use-crm-filters'

const empty = (): GenericCrmFilters =>
  ({ search: '', properties: {}, dateRanges: {}, numbers: {}, advancedFilters: [] })

describe('Company query document', () => {
  it('sends every supported control instead of dropping the visible filters', () => {
    const filters: GenericCrmFilters = {
      ...empty(),
      properties: { 'company-name': ['Acme'], city: ['Cairo'], industry: ['Yes'] },
      numbers: { 'number-of-employees': { min: '100', max: '500' } },
      dateRanges: { createDate: 'last_30' },
    }
    const build = buildCompanyFilter(filters)

    expect(build.document).toMatchObject({
      op: 'and',
      rules: expect.arrayContaining([
        { field: 'name', operator: 'contains', value: 'Acme' },
        { field: 'city', operator: 'contains', value: 'Cairo' },
        { field: 'industry', operator: 'is_not_empty' },
        { field: 'employee_count', operator: 'between', values: [100, 500] },
        { field: 'created_at', operator: 'relative', value: 'last_30_days' },
      ]),
    })
    expect(build.applied).toEqual(expect.arrayContaining([
      'company-name', 'city', 'industry', 'number-of-employees', 'createDate',
    ]))
  })

  it('reads the industry check as "is an industry set", never as the literal word Yes', () => {
    const yesNo = buildCompanyFilter({ ...empty(), properties: { industry: ['Yes', 'No'] } })
    // Both boxes mean "any row", so they are an OR of the two existence tests.
    expect(yesNo.document).toEqual({
      op: 'and',
      rules: [{ op: 'or', rules: [
        { field: 'industry', operator: 'is_not_empty' },
        { field: 'industry', operator: 'is_empty' },
      ] }],
    })
  })

  it('keeps a field the catalog marks unavailable out of the document and reports it', () => {
    const filters: GenericCrmFilters = {
      ...empty(),
      properties: { city: ['Cairo'], description: ['Retail group'] },
      dateRanges: { 'last-modified-date': 'this_week' },
    }
    const build = buildCompanyFilter(filters, field => field !== 'city')

    expect(build.applied.sort()).toEqual(['description', 'last-modified-date'])
    const rules = (build.document?.rules ?? []) as CompanyFilterRule[]
    expect(rules.some(rule => rule.field === 'city')).toBe(false)
    expect(rules).toEqual(expect.arrayContaining([
      { field: 'description', operator: 'contains', value: 'Retail group' },
      { field: 'updated_at', operator: 'relative', value: 'this_week' },
    ]))
  })

  it('does not guess a custom date range or an advanced operator it cannot prove', () => {
    const filters: GenericCrmFilters = {
      ...empty(),
      dateRanges: { createDate: 'custom' },
      advancedFilters: [
        { id: '1', property: 'city', operator: 'is_known', value: '' },
        { id: '2', property: 'city', operator: 'contains', value: 'Cairo' },
        { id: '3', property: 'number-of-sales-activities', operator: 'is_known', value: '' },
      ],
    }
    const build = buildCompanyFilter(filters)

    expect(build.document).toEqual({ op: 'and', rules: [{ field: 'city', operator: 'is_not_empty' }] })
    expect(build.applied).toEqual(['city'])
  })

  it('sends nothing when nothing is active and leaves owner and stage to their own parameters', () => {
    expect(buildCompanyFilter(empty()).document).toBeNull()
    const pinned: GenericCrmFilters = {
      ...empty(), properties: { owner: ['member-id'], lifecycle_stage: ['lead'] },
    }
    expect(buildCompanyFilter(pinned).document).toBeNull()
  })

  it('translates a custom condition on the parameter-backed stage without duplicating it', () => {
    // The quick selection travels as `lifecycle_stages`; only an explicit custom condition becomes
    // a document rule, so the same stage is never restricted twice.
    expect(buildCompanyFilter({ ...empty(), properties: { lifecycle_stage: ['lead'] } }).document).toBeNull()
    const custom = buildCompanyFilter({
      ...empty(),
      advancedFilters: [{ id: '1', property: 'lifecycle_stage', operator: 'is_known', value: '' }],
    })
    expect(custom.document).toEqual({
      op: 'and', rules: [{ field: 'lifecycle_stage', operator: 'is_not_empty' }],
    })
    expect(custom.applied).toEqual(['lifecycle_stage'])
  })
})

const catalog: CompanyFilterMetadata = {
  fields: [
    { key: 'name', label: 'Company name', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'city', label: 'City', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'postal_code', label: 'Postal code', group: 'Company information', type: 'text', operators: ['contains'], available: false, reason: 'Postal codes are not imported.' },
    { key: 'lifecycle_stage', label: 'Lifecycle stage', group: 'Sales properties', type: 'enum', operators: ['in'], available: true, reason: null },
  ],
  unavailable_groups: [{ key: 'activity', label: 'Company activity', reason: 'Calls, meetings, tasks and sequences are not stored yet.' }],
  date_presets: ['today'],
}

describe('Company filter capability', () => {
  it('reports the mapped field and trusts the catalog when it is available', () => {
    expect(companyFilterCapability('city', catalog, 'Company information'))
      .toEqual({ id: 'city', field: 'city', available: true, reason: null, reasonKey: null })
    expect(companyFilterCapability('lifecycle_stage', catalog, 'Company information'))
      .toEqual({ id: 'lifecycle_stage', field: 'lifecycle_stage', available: true, reason: null, reasonKey: null })
  })

  it('repeats the server reason when the field itself is unavailable', () => {
    // A field-level sentence has no group key, so it is named by the neutral `field` entry.
    expect(companyFilterCapability('postal-code', catalog, 'Company information'))
      .toMatchObject({ available: false, reason: 'Postal codes are not imported.', reasonKey: 'field' })
  })

  it('explains an unmapped control by its group and falls back to the honest default', () => {
    expect(companyFilterCapability('last-booked-meeting-date', catalog, 'Company activity'))
      .toMatchObject({ field: null, available: false, reason: 'Calls, meetings, tasks and sequences are not stored yet.', reasonKey: 'activity' })
    expect(companyFilterCapability('parent-company', catalog, 'Company information'))
      .toMatchObject({ available: false, reason: 'This field has no query data source yet.', reasonKey: 'no_source' })
  })

  it('keeps a mapped control usable while the catalog is still loading, but never an unmapped one', () => {
    expect(companyFilterCapability('city', null, 'Company information')).toMatchObject({ available: null, reason: null })
    expect(companyFilterCapability('parent-company', null, 'Company information')).toMatchObject({ available: false })
  })
})
