import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export type TaskBaseView = 'all' | 'my' | 'overdue' | 'upcoming' | 'completed'

export interface SavedTaskDefinition {
  schema_version: 1
  base_view: TaskBaseView
  filters: {
    q: string
    task_type: string[]
    priority: string[]
    queue: string[]
    owner_ids: string[]
    completed: boolean | null
    due_date: DateRangeFilter
    create_date: DateRangeFilter
    summary: string | null
  }
  sort: { field: string; direction: 'asc' | 'desc' }
  columns: string[]
}

export const defaultTaskColumns = [
  'select',
  'complete',
  'title',
  'task_type',
  'priority',
  'due_date',
  'owner',
  'queue',
  'created_at',
]

export function defaultTaskDefinition(base: TaskBaseView = 'all'): SavedTaskDefinition {
  return {
    schema_version: 1,
    base_view: base,
    filters: {
      q: '',
      task_type: [],
      priority: [],
      queue: [],
      owner_ids: [],
      completed: null,
      due_date: 'all',
      create_date: 'all',
      summary: null,
    },
    sort: { field: 'created_at', direction: 'desc' },
    columns: [...defaultTaskColumns],
  }
}

export function encodeTaskDefinition(input: {
  filters: GenericCrmFilters
  baseView: TaskBaseView
  summary: string | null
  sortBy: string
  sortDir: 'asc' | 'desc'
  columns: string[]
}): SavedTaskDefinition {
  const completedVals = input.filters.properties.completed ?? []
  const completed =
    completedVals.length === 1
      ? completedVals[0] === 'true'
        ? true
        : completedVals[0] === 'false'
          ? false
          : null
      : null
  return {
    schema_version: 1,
    base_view: input.baseView,
    filters: {
      q: input.filters.search,
      task_type: input.filters.properties.task_type ?? [],
      priority: input.filters.properties.priority ?? [],
      queue: input.filters.properties.queue ?? [],
      owner_ids: input.filters.properties.owner ?? [],
      completed,
      due_date: input.filters.dateRanges.dueDate ?? 'all',
      create_date: input.filters.dateRanges.createDate ?? 'all',
      summary: input.summary,
    },
    sort: { field: input.sortBy, direction: input.sortDir },
    columns: input.columns,
  }
}

export function decodeTaskDefinition(definition: SavedTaskDefinition): {
  filters: GenericCrmFilters
  sorting: SortingState
} {
  if (definition.schema_version !== 1 || !definition.filters || !definition.sort || !Array.isArray(definition.columns)) {
    throw thrownServiceError('This saved-view definition is not supported.', 400, 'invalid_saved_view')
  }
  const f = definition.filters
  return {
    filters: {
      search: f.q,
      properties: {
        task_type: [...f.task_type],
        priority: [...f.priority],
        queue: [...f.queue],
        owner: [...f.owner_ids],
        ...(f.completed === null ? {} : { completed: [String(f.completed)] }),
      },
      numbers: {},
      dateRanges: {
        dueDate: f.due_date,
        createDate: f.create_date,
      },
      advancedFilters: [],
    },
    sorting: [
      {
        id:
          ({
            created_at: 'createdAt',
            updated_at: 'updatedAt',
            due_date: 'dueDate',
            due_at: 'dueDate',
            task_type: 'taskType',
          } as Record<string, string>)[definition.sort.field] ?? definition.sort.field,
        desc: definition.sort.direction === 'desc',
      },
    ],
  }
}

export function taskDefinitionKey(definition: SavedTaskDefinition): string {
  const decoded = decodeTaskDefinition(definition)
  return JSON.stringify(
    encodeTaskDefinition({
      filters: decoded.filters,
      baseView: definition.base_view,
      summary: definition.filters.summary,
      sortBy: definition.sort.field,
      sortDir: definition.sort.direction,
      columns: definition.columns,
    })
  )
}
