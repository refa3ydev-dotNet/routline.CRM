import type { GenericCrmFilters, DateRangeFilter } from '@/hooks/use-crm-filters'
import type { DealBaseView } from '@/services/deals'
import type { SortingState } from '@tanstack/react-table'
import { thrownServiceError } from '@/lib/service-error'

export interface SavedDealDefinition {
  schema_version: 1
  base_view: DealBaseView
  view_mode: 'table' | 'board'
  pipeline_id: string | null
  filters: {
    q: string
    owner_ids: string[]
    stage_ids: string[]
    amount_min: number | null
    amount_max: number | null
    close_date: DateRangeFilter
    create_date: DateRangeFilter
    summary: string | null
  }
  sort: { field: string; direction: 'asc' | 'desc' }
  columns: string[]
}
export const defaultDealColumns = ['select', 'title', 'stage', 'amount', 'closeDate', 'owner', 'createDate']
export function defaultDealDefinition(base: DealBaseView = 'all'): SavedDealDefinition {
  return {
    schema_version: 1, base_view: base, view_mode: 'board', pipeline_id: null,
    filters: { q: '', owner_ids: [], stage_ids: [], amount_min: null, amount_max: null,
      close_date: 'all', create_date: 'all', summary: null },
    sort: { field: 'created_at', direction: 'desc' }, columns: [...defaultDealColumns],
  }
}
export function encodeDealDefinition(input: {
  filters: GenericCrmFilters; baseView: DealBaseView; viewMode: 'table' | 'board'
  pipelineId?: string; summary: string | null; sortBy: string; sortDir: 'asc' | 'desc'; columns: string[]
}): SavedDealDefinition {
  const amount = (value?: string) => value?.trim() ? Number(value.replace(/,/g, '')) : null
  return {
    schema_version: 1, base_view: input.baseView, view_mode: input.viewMode, pipeline_id: input.pipelineId || null,
    filters: { q: input.filters.search, owner_ids: input.filters.properties.owner ?? [],
      stage_ids: input.filters.properties.stage ?? [], amount_min: amount(input.filters.numbers.amount?.min),
      amount_max: amount(input.filters.numbers.amount?.max), close_date: input.filters.dateRanges.closeDate ?? 'all',
      create_date: input.filters.dateRanges.createDate ?? 'all', summary: input.summary },
    sort: { field: input.sortBy, direction: input.sortDir }, columns: input.columns,
  }
}
export function decodeDealDefinition(definition: SavedDealDefinition): {
  filters: GenericCrmFilters; sorting: SortingState
} {
  if (definition.schema_version !== 1 || !definition.filters || !definition.sort || !Array.isArray(definition.columns))
    throw thrownServiceError('This saved-view definition is not supported.', 400, 'invalid_saved_view')
  const f = definition.filters
  return {
    filters: { search: f.q, properties: { owner: [...f.owner_ids], stage: [...f.stage_ids] },
      numbers: { amount: { min: f.amount_min === null ? '' : String(f.amount_min), max: f.amount_max === null ? '' : String(f.amount_max) } },
      dateRanges: { closeDate: f.close_date, createDate: f.create_date }, advancedFilters: [] },
    sorting: [{ id: ({ close_date: 'closeDate', created_at: 'createDate' } as Record<string, string>)[definition.sort.field]
      ?? definition.sort.field, desc: definition.sort.direction === 'desc' }],
  }
}
// JSONB may reorder object keys. Identity is semantic; column order remains significant.
export function definitionKey(definition: SavedDealDefinition): string {
  const decoded = decodeDealDefinition(definition)
  return JSON.stringify(encodeDealDefinition({ filters: decoded.filters, baseView: definition.base_view,
    viewMode: definition.view_mode, pipelineId: definition.pipeline_id ?? undefined, summary: definition.filters.summary,
    sortBy: definition.sort.field, sortDir: definition.sort.direction, columns: definition.columns }))
}
