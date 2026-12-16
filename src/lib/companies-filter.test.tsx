import { describe, expect, it } from 'vitest'
import {
  buildCompanyFilter, companyFilterCapability, companyFilterState,
  type CompanyFilterMetadata, type CompanyFilterRule,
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

  it('maps domain, phone, size and linkedin company page into contains rules', () => {
    const filters: GenericCrmFilters = {
      ...empty(),
      properties: {
        'company-domain-name': ['acme.example'],
        'phone-number': ['+201000'],
        'employee-range': ['51-200'],
        'linkedin-company-page': ['linkedin.com/company/acme'],
      },
    }
    const build = buildCompanyFilter(filters)

    expect(build.document).toEqual({
      op: 'and',
      rules: [
        { field: 'domain', operator: 'contains', value: 'acme.example' },
        { field: 'phone', operator: 'contains', value: '+201000' },
        { field: 'size', operator: 'contains', value: '51-200' },
        { field: 'linkedin_url', operator: 'contains', value: 'linkedin.com/company/acme' },
      ],
    })
    expect(build.applied).toEqual([
      'company-domain-name',
      'phone-number',
      'employee-range',
      'linkedin-company-page',
    ])
  })

  it('compiles custom date ranges into between, after and before using half-open workspace calendar days', () => {
    const both = buildCompanyFilter({
      ...empty(),
      dateRanges: { createDate: 'custom' },
      customDateRanges: { createDate: { from: '2026-05-01', to: '2026-05-10' } },
    })
    expect(both.document).toEqual({
      op: 'and',
      rules: [{ field: 'created_at', operator: 'between', values: ['2026-05-01', '2026-05-11'] }],
    })
    expect(both.applied).toEqual(['createDate'])

    const singleDay = buildCompanyFilter({
      ...empty(),
      dateRanges: { createDate: 'custom' },
      customDateRanges: { createDate: { from: '2024-02-29', to: '2024-02-29' } },
    })
    expect(singleDay.document).toEqual({
      op: 'and',
      rules: [{ field: 'created_at', operator: 'between', values: ['2024-02-29', '2024-03-01'] }],
    })

    const fromOnly = buildCompanyFilter({
      ...empty(),
      dateRanges: { 'last-modified-date': 'custom' },
      customDateRanges: { 'last-modified-date': { from: '2026-05-01' } },
    })
    expect(fromOnly.document).toEqual({
      op: 'and',
      rules: [{ field: 'updated_at', operator: 'after', value: '2026-05-01' }],
    })
    expect(fromOnly.applied).toEqual(['last-modified-date'])

    const toOnly = buildCompanyFilter({
      ...empty(),
      dateRanges: { createDate: 'custom' },
      customDateRanges: { createDate: { to: '2026-12-31' } },
    })
    expect(toOnly.document).toEqual({
      op: 'and',
      rules: [{ field: 'created_at', operator: 'before', value: '2027-01-01' }],
    })
    expect(toOnly.applied).toEqual(['createDate'])
  })

  it('rejects inverted or malformed custom date bounds instead of sending an invalid rule', () => {
    const inverted = buildCompanyFilter({
      ...empty(),
      dateRanges: { createDate: 'custom' },
      customDateRanges: { createDate: { from: '2026-05-10', to: '2026-05-01' } },
    })
    expect(inverted.document).toBeNull()
    expect(inverted.applied).toEqual([])

    const invalidCalendarDay = buildCompanyFilter({
      ...empty(),
      dateRanges: { createDate: 'custom' },
      customDateRanges: { createDate: { from: '2026-02-30' } },
    })
    expect(invalidCalendarDay.document).toBeNull()
    expect(invalidCalendarDay.applied).toEqual([])
  })

  it('round-trips custom date ranges (between, after, before) through companyFilterState', () => {
    const cases: GenericCrmFilters[] = [
      {
        ...empty(),
        dateRanges: { createDate: 'custom' },
        customDateRanges: { createDate: { from: '2026-05-01', to: '2026-05-10' } },
      },
      {
        ...empty(),
        dateRanges: { createDate: 'custom' },
        customDateRanges: { createDate: { from: '2026-05-01', to: '' } },
      },
      {
        ...empty(),
        dateRanges: { 'last-modified-date': 'custom' },
        customDateRanges: { 'last-modified-date': { from: '', to: '2026-12-31' } },
      },
    ]

    for (const input of cases) {
      const built = buildCompanyFilter(input)
      expect(built.document).not.toBeNull()
      const restored = companyFilterState(built.document)
      expect(restored).not.toBeNull()
      expect(restored!.dateRanges).toEqual(input.dateRanges)
      expect(restored!.customDateRanges).toEqual(input.customDateRanges)

      const rebuilt = buildCompanyFilter({ search: '', ...restored! })
      expect(rebuilt.document).toEqual(built.document)
    }

    // Timestamps with time-of-day or inverted bounds are reported unsupported instead of half-restored.
    expect(companyFilterState({
      op: 'and',
      rules: [{ field: 'created_at', operator: 'after', value: '2026-05-01T12:00:00Z' }],
    })).toBeNull()
    expect(companyFilterState({
      op: 'and',
      rules: [{ field: 'created_at', operator: 'between', values: ['2026-05-10', '2026-05-10'] }],
    })).toBeNull()
  })

  it('compiles all 11 C9 activity, deal and contact More filters to their catalog rules', () => {
    const dateMappings: [string, string][] = [
      ['last-engagement-date', 'last_activity_at'],
      ['last-contacted', 'last_call_at'],
      ['last-logged-call-date', 'last_call_at'],
      ['next-activity-date', 'next_task_due_at'],
      ['last-open-task-date', 'last_open_task_due_at'],
      ['first-deal-created-date', 'first_deal_created_at'],
      ['recent-deal-close-date', 'last_won_deal_closed_at'],
    ]

    for (const [id, field] of dateMappings) {
      const relative = buildCompanyFilter({ ...empty(), dateRanges: { [id]: 'last_30' } })
      expect(relative.document, `${id} relative`).toEqual({
        op: 'and',
        rules: [{ field, operator: 'relative', value: 'last_30_days' }],
      })
      expect(relative.applied).toEqual([id])

      const between = buildCompanyFilter({
        ...empty(),
        dateRanges: { [id]: 'custom' },
        customDateRanges: { [id]: { from: '2026-06-01', to: '2026-06-15' } },
      })
      expect(between.document, `${id} between`).toEqual({
        op: 'and',
        rules: [{ field, operator: 'between', values: ['2026-06-01', '2026-06-16'] }],
      })

      const after = buildCompanyFilter({
        ...empty(),
        dateRanges: { [id]: 'custom' },
        customDateRanges: { [id]: { from: '2026-06-01', to: '' } },
      })
      expect(after.document, `${id} after`).toEqual({
        op: 'and',
        rules: [{ field, operator: 'after', value: '2026-06-01' }],
      })

      const before = buildCompanyFilter({
        ...empty(),
        dateRanges: { [id]: 'custom' },
        customDateRanges: { [id]: { from: '', to: '2026-06-30' } },
      })
      expect(before.document, `${id} before`).toEqual({
        op: 'and',
        rules: [{ field, operator: 'before', value: '2026-07-01' }],
      })
    }

    const numberMappings: [string, string][] = [
      ['number-of-times-contacted', 'call_count'],
      ['number-of-associated-deals', 'deal_count'],
      ['number-of-open-deals', 'open_deal_count'],
      ['number-of-associated-contacts', 'contact_count'],
    ]

    for (const [id, field] of numberMappings) {
      const between = buildCompanyFilter({ ...empty(), numbers: { [id]: { min: '1', max: '5' } } })
      expect(between.document, `${id} between`).toEqual({
        op: 'and',
        rules: [{ field, operator: 'between', values: [1, 5] }],
      })
      expect(between.applied).toEqual([id])

      const gte = buildCompanyFilter({ ...empty(), numbers: { [id]: { min: '0', max: '' } } })
      expect(gte.document, `${id} gte`).toEqual({
        op: 'and',
        rules: [{ field, operator: 'greater_or_equal', value: 0 }],
      })

      const lte = buildCompanyFilter({ ...empty(), numbers: { [id]: { min: '', max: '0' } } })
      expect(lte.document, `${id} lte`).toEqual({
        op: 'and',
        rules: [{ field, operator: 'less_or_equal', value: 0 }],
      })
    }
  })

  it('round-trips all 11 C9 activity, deal and contact filters through companyFilterState', () => {
    const cases: { input: GenericCrmFilters; expectedDateId?: string }[] = [
      { input: { ...empty(), dateRanges: { 'last-engagement-date': 'this_month' } } },
      { input: { ...empty(), dateRanges: { 'last-contacted': 'today' } } },
      // `last-logged-call-date` aliases `last_call_at`, so it restores to the canonical `last-contacted` id and rebuilds identically.
      { input: { ...empty(), dateRanges: { 'last-logged-call-date': 'last_90' } }, expectedDateId: 'last-contacted' },
      {
        input: {
          ...empty(),
          dateRanges: { 'next-activity-date': 'custom' },
          customDateRanges: { 'next-activity-date': { from: '2026-07-01', to: '2026-07-10' } },
        },
      },
      {
        input: {
          ...empty(),
          dateRanges: { 'last-open-task-date': 'custom' },
          customDateRanges: { 'last-open-task-date': { from: '2026-07-01', to: '' } },
        },
      },
      {
        input: {
          ...empty(),
          dateRanges: { 'first-deal-created-date': 'custom' },
          customDateRanges: { 'first-deal-created-date': { from: '', to: '2026-07-31' } },
        },
      },
      { input: { ...empty(), dateRanges: { 'recent-deal-close-date': 'this_week' } } },
      { input: { ...empty(), numbers: { 'number-of-times-contacted': { min: '2', max: '8' } } } },
      { input: { ...empty(), numbers: { 'number-of-associated-deals': { min: '0', max: '' } } } },
      { input: { ...empty(), numbers: { 'number-of-open-deals': { min: '', max: '3' } } } },
      { input: { ...empty(), numbers: { 'number-of-associated-contacts': { min: '1', max: '10' } } } },
    ]

    for (const { input, expectedDateId } of cases) {
      const built = buildCompanyFilter(input)
      expect(built.document).not.toBeNull()
      const restored = companyFilterState(built.document)
      expect(restored).not.toBeNull()

      if (expectedDateId) {
        expect(restored!.dateRanges).toEqual({ [expectedDateId]: Object.values(input.dateRanges)[0] })
      } else {
        expect(restored!.dateRanges).toEqual(input.dateRanges)
        if (input.customDateRanges) {
          expect(restored!.customDateRanges).toEqual(input.customDateRanges)
        }
        expect(restored!.numbers).toEqual(input.numbers)
      }

      const rebuilt = buildCompanyFilter({ search: '', ...restored! })
      expect(rebuilt.document).toEqual(built.document)
    }
  })
})

const catalog: CompanyFilterMetadata = {
  fields: [
    { key: 'name', label: 'Company name', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'domain', label: 'Company domain name', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'phone', label: 'Phone number', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'size', label: 'Size', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'linkedin_url', label: 'LinkedIn handle', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'city', label: 'City', group: 'Company information', type: 'text', operators: ['contains'], available: true, reason: null },
    { key: 'postal_code', label: 'Postal code', group: 'Company information', type: 'text', operators: ['contains'], available: false, reason: 'Postal codes are not imported.' },
    { key: 'lifecycle_stage', label: 'Lifecycle stage', group: 'Sales properties', type: 'enum', operators: ['in'], available: true, reason: null },
  ],
  unavailable_groups: [
    { key: 'activity', label: 'Company activity', reason: 'Calls, meetings, tasks and sequences are not stored yet.' },
    { key: 'social', label: 'Social media information', reason: 'Social profiles and follower counts are not imported.' },
  ],
  date_presets: ['today'],
}

describe('Company filter capability', () => {
  it('reports the mapped field and trusts the catalog when it is available', () => {
    expect(companyFilterCapability('city', catalog, 'Company information'))
      .toEqual({ id: 'city', field: 'city', available: true, reason: null, reasonKey: null })
    expect(companyFilterCapability('lifecycle_stage', catalog, 'Company information'))
      .toEqual({ id: 'lifecycle_stage', field: 'lifecycle_stage', available: true, reason: null, reasonKey: null })
    expect(companyFilterCapability('company-domain-name', catalog, 'Company information'))
      .toEqual({ id: 'company-domain-name', field: 'domain', available: true, reason: null, reasonKey: null })
    expect(companyFilterCapability('phone-number', catalog, 'Company information'))
      .toEqual({ id: 'phone-number', field: 'phone', available: true, reason: null, reasonKey: null })
    expect(companyFilterCapability('employee-range', catalog, 'Company information'))
      .toEqual({ id: 'employee-range', field: 'size', available: true, reason: null, reasonKey: null })
    expect(companyFilterCapability('linkedin-company-page', catalog, 'Social media information'))
      .toEqual({ id: 'linkedin-company-page', field: 'linkedin_url', available: true, reason: null, reasonKey: null })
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

  it('prefers the field reason over the group reason when a mapped field is unavailable for the actor', () => {
    const c9Catalog: CompanyFilterMetadata = {
      fields: [
        { key: 'last_activity_at', label: 'Last engagement date', group: 'Company activity', type: 'date', operators: ['relative', 'between', 'after', 'before'], available: false, reason: 'Requires permission to view calls, notes, or tasks.' },
        { key: 'last_call_at', label: 'Last call date', group: 'Company activity', type: 'date', operators: ['relative'], available: false, reason: 'Requires permission to view calls.' },
        { key: 'call_count', label: 'Call count', group: 'Company activity', type: 'number', operators: ['between'], available: true, reason: null },
        { key: 'next_task_due_at', label: 'Next task due', group: 'Company activity', type: 'date', operators: ['relative'], available: false, reason: 'Requires permission to view tasks.' },
        { key: 'deal_count', label: 'Associated deals', group: 'Deal information', type: 'number', operators: ['between'], available: false, reason: 'Requires permission to view deals.' },
        { key: 'contact_count', label: 'Associated contacts', group: 'Company information', type: 'number', operators: ['between'], available: false, reason: 'Requires permission to view contacts.' },
      ],
      unavailable_groups: [
        { key: 'activity', label: 'Company activity', reason: 'Meetings, emails and booking tools are not stored yet.' },
        { key: 'deals', label: 'Deal information', reason: 'Deal amounts span several currencies and no exchange-rate source exists.' },
        { key: 'sales', label: 'Sales properties', reason: 'Owner assignment history and team membership are not available for filtering.' },
      ],
      date_presets: ['today', 'last_30_days'],
    }

    // Mapped fields with available: false and their own reason show the FIELD reason, never the group reason.
    expect(companyFilterCapability('number-of-associated-deals', c9Catalog, 'Deal information')).toEqual({
      id: 'number-of-associated-deals',
      field: 'deal_count',
      available: false,
      reason: 'Requires permission to view deals.',
      reasonKey: 'permission_deals',
    })
    expect(companyFilterCapability('last-engagement-date', c9Catalog, 'Company activity')).toEqual({
      id: 'last-engagement-date',
      field: 'last_activity_at',
      available: false,
      reason: 'Requires permission to view calls, notes, or tasks.',
      reasonKey: 'permission_activities',
    })
    expect(companyFilterCapability('last-contacted', c9Catalog, 'Company activity')).toEqual({
      id: 'last-contacted',
      field: 'last_call_at',
      available: false,
      reason: 'Requires permission to view calls.',
      reasonKey: 'permission_calls',
    })
    expect(companyFilterCapability('next-activity-date', c9Catalog, 'Company activity')).toEqual({
      id: 'next-activity-date',
      field: 'next_task_due_at',
      available: false,
      reason: 'Requires permission to view tasks.',
      reasonKey: 'permission_tasks',
    })
    expect(companyFilterCapability('number-of-associated-contacts', c9Catalog, 'Company information')).toEqual({
      id: 'number-of-associated-contacts',
      field: 'contact_count',
      available: false,
      reason: 'Requires permission to view contacts.',
      reasonKey: 'permission_contacts',
    })
    expect(companyFilterCapability('number-of-times-contacted', c9Catalog, 'Company activity')).toEqual({
      id: 'number-of-times-contacted',
      field: 'call_count',
      available: true,
      reason: null,
      reasonKey: null,
    })

    // Mapped fields absent from the catalog fall back to the group reason.
    expect(companyFilterCapability('first-deal-created-date', c9Catalog, 'Deal information')).toEqual({
      id: 'first-deal-created-date',
      field: 'first_deal_created_at',
      available: false,
      reason: 'Deal amounts span several currencies and no exchange-rate source exists.',
      reasonKey: 'deals',
    })

    // Unmapped items keep showing their group reason.
    expect(companyFilterCapability('recent-deal-amount', c9Catalog, 'Deal information')).toEqual({
      id: 'recent-deal-amount',
      field: null,
      available: false,
      reason: 'Deal amounts span several currencies and no exchange-rate source exists.',
      reasonKey: 'deals',
    })
    expect(companyFilterCapability('total-open-deal-value', c9Catalog, 'Deal information')).toEqual({
      id: 'total-open-deal-value',
      field: null,
      available: false,
      reason: 'Deal amounts span several currencies and no exchange-rate source exists.',
      reasonKey: 'deals',
    })
    expect(companyFilterCapability('last-logged-outgoing-email-date', c9Catalog, 'Company activity')).toEqual({
      id: 'last-logged-outgoing-email-date',
      field: null,
      available: false,
      reason: 'Meetings, emails and booking tools are not stored yet.',
      reasonKey: 'activity',
    })
    expect(companyFilterCapability('owner-assigned-date', c9Catalog, 'Sales properties')).toEqual({
      id: 'owner-assigned-date',
      field: null,
      available: false,
      reason: 'Owner assignment history and team membership are not available for filtering.',
      reasonKey: 'sales',
    })
    expect(companyFilterCapability('Rootline-team', c9Catalog, 'Sales properties')).toEqual({
      id: 'Rootline-team',
      field: null,
      available: false,
      reason: 'Owner assignment history and team membership are not available for filtering.',
      reasonKey: 'sales',
    })
  })
})
