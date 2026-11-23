import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export type CallBaseView = 'all' | 'my' | 'recorded' | 'inbound' | 'outbound'

export interface SavedCallDefinition {
  schema_version: 1
  base_view: CallBaseView
  filters: {
    q: string
    call_direction: string[]
    call_outcome: string[]
    owner_ids: string[]
    owner_unassigned: boolean
    has_recording: boolean | null
    call_date: DateRangeFilter
    summary: string | null
  }
  sort: { field: string; direction: 'asc' | 'desc' }
  columns: string[]
}

export const defaultCallColumns = [
  'select',
  'title',
  'call_direction',
  'call_outcome',
  'call_duration',
  'phone_number',
  'recording_url',
  'contact',
  'company',
  'owner',
  'call_at',
]

export function defaultCallDefinition(base: CallBaseView = 'all'): SavedCallDefinition {
  return {
    schema_version: 1,
    base_view: base,
    filters: {
      q: '',
      call_direction: [],
      call_outcome: [],
      owner_ids: [],
      owner_unassigned: false,
      has_recording: null,
      call_date: 'all',
      summary: null,
    },
    sort: { field: 'call_at', direction: 'desc' },
    columns: [...defaultCallColumns],
  }
}

export function normalizeCallColumns(columns: string[]): string[] {
  const unique = Array.from(new Set(columns.filter(Boolean)))
  const withoutSelect = unique.filter((col) => col !== 'select')
  if (!withoutSelect.includes('title')) {
    withoutSelect.unshift('title')
  }
  return ['select', ...withoutSelect]
}

export function encodeCallDefinition(input: {
  filters: GenericCrmFilters
  baseView: CallBaseView
  summary: string | null
  sortBy: string
  sortDir: 'asc' | 'desc'
  columns: string[]
}): SavedCallDefinition {
  const rawOwners = input.filters.properties.owner ?? []
  const owner_ids = rawOwners.filter((id) => id && id !== 'unassigned')
  const owner_unassigned = rawOwners.includes('unassigned')
  const recordingFlags = input.filters.properties.has_recording ?? []
  const has_recording =
    recordingFlags.includes('yes') || recordingFlags.includes('true')
      ? true
      : recordingFlags.includes('no') || recordingFlags.includes('false')
        ? false
        : null
  const sortFieldMap: Record<string, string> = {
    callAt: 'call_at',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    callDuration: 'call_duration',
    durationSeconds: 'duration_seconds',
    callDirection: 'call_direction',
    callOutcome: 'call_outcome',
  }
  return {
    schema_version: 1,
    base_view: input.baseView,
    filters: {
      q: input.filters.search,
      call_direction: (input.filters.properties.call_direction ?? []).map((v) => v.toLowerCase()),
      call_outcome: (input.filters.properties.call_outcome ?? []).map((v) =>
        v.toLowerCase().replace(/\s+/g, '_')
      ),
      owner_ids,
      owner_unassigned,
      has_recording,
      call_date: input.filters.dateRanges.callDate ?? input.filters.dateRanges.createDate ?? 'all',
      summary: input.summary,
    },
    sort: {
      field: sortFieldMap[input.sortBy] ?? input.sortBy,
      direction: input.sortDir,
    },
    columns: normalizeCallColumns(input.columns),
  }
}

export function decodeCallDefinition(definition: SavedCallDefinition): {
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
  const recordingFilter =
    f.has_recording === true ? ['yes'] : f.has_recording === false ? ['no'] : []
  return {
    filters: {
      search: f.q ?? '',
      properties: {
        call_direction: [...(f.call_direction ?? [])],
        call_outcome: [...(f.call_outcome ?? [])],
        owner: owners,
        has_recording: recordingFilter,
      },
      numbers: {},
      dateRanges: {
        callDate: f.call_date ?? 'all',
      },
      advancedFilters: [],
    },
    sorting: [
      {
        id: definition.sort.field || 'call_at',
        desc: definition.sort.direction !== 'asc',
      },
    ],
  }
}

export function callDefinitionKey(definition: SavedCallDefinition): string {
  const decoded = decodeCallDefinition(definition)
  return JSON.stringify(
    encodeCallDefinition({
      filters: decoded.filters,
      baseView: definition.base_view,
      summary: definition.filters.summary ?? null,
      sortBy: definition.sort.field,
      sortDir: definition.sort.direction,
      columns: definition.columns,
    })
  )
}
