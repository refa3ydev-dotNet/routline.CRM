import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export type NoteBaseView = 'all' | 'my' | 'linked' | 'unlinked' | 'duplicates'

export const NOTE_SYSTEM_VIEWS: readonly NoteBaseView[] = [
  'all',
  'my',
  'linked',
  'unlinked',
  'duplicates',
]

export function isSystemNoteView(id: string): id is NoteBaseView {
  return (NOTE_SYSTEM_VIEWS as readonly string[]).includes(id)
}

export interface SavedNoteDefinition {
  schema_version: 1
  base_view: NoteBaseView
  filters: {
    q: string
    owner_ids: string[]
    linked: boolean | null
    create_date: DateRangeFilter
    summary: 'linked' | 'unlinked' | 'duplicates' | null
  }
  sort: { field: 'created_at' | 'updated_at' | 'title' | 'owner'; direction: 'asc' | 'desc' }
  columns: string[]
}

export const defaultNoteColumns = [
  'select',
  'title',
  'plain_text',
  'contact',
  'company',
  'deal',
  'owner',
  'created_at',
]

export function defaultNoteDefinition(base: NoteBaseView = 'all'): SavedNoteDefinition {
  return {
    schema_version: 1,
    base_view: base,
    filters: {
      q: '',
      owner_ids: [],
      linked: null,
      create_date: 'all',
      summary: null,
    },
    sort: { field: 'created_at', direction: 'desc' },
    columns: [...defaultNoteColumns],
  }
}

export function encodeNoteDefinition(input: {
  filters: GenericCrmFilters
  baseView: NoteBaseView
  summary: 'linked' | 'unlinked' | 'duplicates' | null
  sortBy: 'created_at' | 'updated_at' | 'title' | 'owner'
  sortDir: 'asc' | 'desc'
  columns: string[]
}): SavedNoteDefinition {
  const linkedVals = input.filters.properties.linked ?? []
  const linked: boolean | null =
    linkedVals.length === 1
      ? linkedVals[0] === 'linked'
        ? true
        : linkedVals[0] === 'unlinked'
          ? false
          : null
      : null

  return {
    schema_version: 1,
    base_view: input.baseView,
    filters: {
      q: input.filters.search ?? '',
      owner_ids: [...(input.filters.properties.owner ?? [])],
      linked,
      create_date: input.filters.dateRanges.createDate ?? 'all',
      summary: input.summary ?? null,
    },
    sort: { field: input.sortBy, direction: input.sortDir },
    columns: input.columns.length >= 2 ? [...input.columns] : [...defaultNoteColumns],
  }
}

export function decodeNoteDefinition(definition: SavedNoteDefinition): {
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
  const linkedProps: string[] =
    f.linked === true ? ['linked'] : f.linked === false ? ['unlinked'] : []

  return {
    filters: {
      search: f.q ?? '',
      properties: {
        owner: [...(f.owner_ids ?? [])],
        linked: linkedProps,
      },
      numbers: {},
      dateRanges: {
        createDate: f.create_date ?? 'all',
      },
      advancedFilters: [],
    },
    sorting: [
      {
        id: definition.sort.field || 'created_at',
        desc: definition.sort.direction === 'desc',
      },
    ],
  }
}

export function noteDefinitionKey(definition: SavedNoteDefinition): string {
  const decoded = decodeNoteDefinition(definition)
  return JSON.stringify(
    encodeNoteDefinition({
      filters: decoded.filters,
      baseView: definition.base_view,
      summary: definition.filters.summary ?? null,
      sortBy: definition.sort.field,
      sortDir: definition.sort.direction,
      columns: definition.columns,
    })
  )
}
