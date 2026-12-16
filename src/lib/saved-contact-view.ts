import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { ContactFilterNode, ContactSummaryFilter } from '@/services/contacts'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export type ContactBaseView = 'all' | 'my' | 'unassigned'

export interface SavedContactDefinition {
  schema_version: 1
  base_view: ContactBaseView
  view_mode: 'table' | 'board'
  filters: {
    q: string
    owner_ids: string[]
    lifecycle_stages: string[]
    lead_statuses: string[]
    create_date: DateRangeFilter
    summary: ContactSummaryFilter | null
    where: ContactFilterNode | null
  }
  sort: { field: string; direction: 'asc' | 'desc' }
  columns: string[]
}

export const defaultContactColumns = [
  'select',
  'full_name',
  'email',
  'phone',
  'company',
  'lifecycle_stage',
  'lead_status',
  'owner',
  'createDate',
]

export function defaultContactDefinition(base: ContactBaseView = 'all'): SavedContactDefinition {
  return {
    schema_version: 1,
    base_view: base,
    view_mode: 'table',
    filters: {
      q: '',
      owner_ids: [],
      lifecycle_stages: [],
      lead_statuses: [],
      create_date: 'all',
      summary: null,
      where: null,
    },
    sort: { field: 'created_at', direction: 'desc' },
    columns: [...defaultContactColumns],
  }
}

function normalizeColumns(columns: string[]): string[] {
  const unique = [...new Set(columns.filter(Boolean))]
  const withoutSelect = unique.filter((col) => col !== 'select')
  const result = ['select', ...withoutSelect]
  if (!result.includes('full_name') && !result.includes('first_name') && !result.includes('email')) {
    result.splice(1, 0, 'full_name')
  }
  return result
}

export function encodeContactDefinition(input: {
  filters: GenericCrmFilters
  baseView: ContactBaseView
  viewMode: 'table' | 'board'
  summary: ContactSummaryFilter | null
  where: ContactFilterNode | null
  sortBy: string
  sortDir: 'asc' | 'desc'
  columns: string[]
}): SavedContactDefinition {
  const ownerIds = [...new Set(input.filters.properties.contactOwner ?? input.filters.properties.owner ?? input.filters.properties.owner_id ?? [])]
  const lifecycleStages = [...new Set(input.filters.properties.lifecycle_stage ?? input.filters.properties.lifecycleStage ?? [])]
  const leadStatuses = [...new Set(input.filters.properties.leadStatus ?? input.filters.properties.lead_status ?? [])]
  const createDate = (input.filters.dateRanges.created_at ?? input.filters.dateRanges.createDate ?? 'all') as DateRangeFilter

  return {
    schema_version: 1,
    base_view: input.baseView,
    view_mode: input.viewMode,
    filters: {
      q: input.filters.search ?? '',
      owner_ids: ownerIds,
      lifecycle_stages: lifecycleStages,
      lead_statuses: leadStatuses,
      create_date: createDate,
      summary: input.summary ?? null,
      where: input.where ?? null,
    },
    sort: { field: input.sortBy || 'created_at', direction: input.sortDir === 'asc' ? 'asc' : 'desc' },
    columns: normalizeColumns(input.columns),
  }
}

export function decodeContactDefinition(definition: SavedContactDefinition): {
  filters: GenericCrmFilters
  sorting: SortingState
  where: ContactFilterNode | null
  summary: ContactSummaryFilter | null
} {
  if (
    definition.schema_version !== 1 ||
    !definition.filters ||
    !definition.sort ||
    !Array.isArray(definition.columns)
  ) {
    throw thrownServiceError('This saved-view definition is not supported.', 400, 'invalid_saved_view')
  }
  const f = definition.filters
  const sortColumnId =
    ({ created_at: 'createDate' } as Record<string, string>)[definition.sort.field] ??
    definition.sort.field

  return {
    filters: {
      search: f.q ?? '',
      properties: {
        ...(f.owner_ids?.length ? { contactOwner: [...f.owner_ids] } : {}),
        ...(f.lifecycle_stages?.length ? { lifecycle_stage: [...f.lifecycle_stages] } : {}),
        ...(f.lead_statuses?.length ? { leadStatus: [...f.lead_statuses] } : {}),
      },
      numbers: {},
      dateRanges: {
        ...(f.create_date && f.create_date !== 'all' ? { created_at: f.create_date } : {}),
      },
      advancedFilters: [],
    },
    sorting: [{ id: sortColumnId, desc: definition.sort.direction === 'desc' }],
    where: f.where ?? null,
    summary: f.summary ?? null,
  }
}

/**
 * Canonical JSON serialization for dirty-state comparisons.
 * JSONB may reorder keys on round-trip; column order remains significant.
 */
export function contactDefinitionKey(definition: SavedContactDefinition): string {
  const decoded = decodeContactDefinition(definition)
  return JSON.stringify(
    encodeContactDefinition({
      filters: decoded.filters,
      baseView: definition.base_view,
      viewMode: definition.view_mode,
      summary: decoded.summary,
      where: decoded.where,
      sortBy: definition.sort.field,
      sortDir: definition.sort.direction,
      columns: definition.columns,
    })
  )
}
