import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export type TicketBaseView = 'all' | 'my' | 'unassigned' | 'open' | 'closed' | 'duplicates'

export interface SavedTicketDefinition {
  schema_version: 1
  base_view: TicketBaseView
  filters: {
    q: string
    status: string[]
    priority: string[]
    pipeline: string[]
    source: string[]
    category: string[]
    owner_ids: string[]
    owner_unassigned: boolean
    create_date: DateRangeFilter
    close_date: DateRangeFilter
    summary: string | null
  }
  sort: { field: string; direction: 'asc' | 'desc' }
  columns: string[]
}

export const defaultTicketColumns = [
  'select',
  'subject',
  'status',
  'priority',
  'pipeline',
  'source',
  'owner',
  'contact',
  'company',
  'deal',
  'close_date',
  'created_at',
]

export function defaultTicketDefinition(base: TicketBaseView = 'all'): SavedTicketDefinition {
  return {
    schema_version: 1,
    base_view: base,
    filters: {
      q: '',
      status: [],
      priority: [],
      pipeline: [],
      source: [],
      category: [],
      owner_ids: [],
      owner_unassigned: false,
      create_date: 'all',
      close_date: 'all',
      summary: null,
    },
    sort: { field: 'created_at', direction: 'desc' },
    columns: [...defaultTicketColumns],
  }
}

export function normalizeTicketColumns(columns: string[]): string[] {
  const unique = Array.from(new Set(columns.filter(Boolean)))
  const withoutSelect = unique.filter((col) => col !== 'select')
  if (!withoutSelect.includes('subject')) {
    withoutSelect.unshift('subject')
  }
  return ['select', ...withoutSelect]
}

export function encodeTicketDefinition(input: {
  filters: GenericCrmFilters
  baseView: TicketBaseView
  summary: string | null
  sortBy: string
  sortDir: 'asc' | 'desc'
  columns: string[]
}): SavedTicketDefinition {
  const rawOwners = input.filters.properties.owner ?? []
  const owner_ids = rawOwners.filter((id) => id && id !== 'unassigned')
  const owner_unassigned = rawOwners.includes('unassigned')
  const sortFieldMap: Record<string, string> = {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    closeDate: 'close_date',
  }
  return {
    schema_version: 1,
    base_view: input.baseView,
    filters: {
      q: input.filters.search,
      status: input.filters.properties.status ?? [],
      priority: input.filters.properties.priority ?? [],
      pipeline: input.filters.properties.pipeline ?? [],
      source: input.filters.properties.source ?? [],
      category: input.filters.properties.category ?? [],
      owner_ids,
      owner_unassigned,
      create_date: input.filters.dateRanges.createDate ?? 'all',
      close_date: input.filters.dateRanges.closeDate ?? 'all',
      summary: input.summary,
    },
    sort: {
      field: sortFieldMap[input.sortBy] ?? input.sortBy,
      direction: input.sortDir,
    },
    columns: normalizeTicketColumns(input.columns),
  }
}

export function decodeTicketDefinition(definition: SavedTicketDefinition): {
  filters: GenericCrmFilters
  sorting: SortingState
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
  const owners = [
    ...(Array.isArray(f.owner_ids) ? f.owner_ids : []),
    ...(f.owner_unassigned ? ['unassigned'] : []),
  ]
  return {
    filters: {
      search: f.q ?? '',
      properties: {
        status: [...(f.status ?? [])],
        priority: [...(f.priority ?? [])],
        pipeline: [...(f.pipeline ?? [])],
        source: [...(f.source ?? [])],
        category: [...(f.category ?? [])],
        owner: owners,
      },
      numbers: {},
      dateRanges: {
        createDate: f.create_date ?? 'all',
        closeDate: f.close_date ?? 'all',
      },
      advancedFilters: [],
    },
    sorting: [
      {
        id: definition.sort.field || 'created_at',
        desc: definition.sort.direction !== 'asc',
      },
    ],
  }
}

export function ticketDefinitionKey(definition: SavedTicketDefinition): string {
  const decoded = decodeTicketDefinition(definition)
  return JSON.stringify(
    encodeTicketDefinition({
      filters: decoded.filters,
      baseView: definition.base_view,
      summary: definition.filters.summary ?? null,
      sortBy: definition.sort.field,
      sortDir: definition.sort.direction,
      columns: definition.columns,
    })
  )
}
