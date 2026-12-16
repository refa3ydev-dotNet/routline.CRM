import type { SortingState } from "@tanstack/react-table"
import type { GenericCrmFilters } from "@/hooks/use-crm-filters"
import {
  companyFilterState,
  type CompanyFilterGroup,
  type CompanySummaryKey,
} from "@/lib/companies-filter"
import { thrownServiceError } from "@/lib/service-error"

/** The list tab a view starts from, in the list endpoint's own words. */
export type CompanyViewBase = "all" | "mine" | "new_today"

/**
 * A company saved view (C5): the query the list runs, not the sidebar's raw state. The filter
 * document is the one `buildCompanyFilter` sends, so the server checks it with the list's own query
 * engine when the view is saved; reopening rebuilds the sidebar from it (`companyFilterState`).
 */
export interface SavedCompanyDefinition {
  schema_version: 1
  base_view: CompanyViewBase
  view_mode: "table" | "board"
  filters: {
    q: string
    owner_ids: string[]
    owner_unassigned: boolean
    lifecycle_stages: string[]
    stage_unassigned: boolean
    filter: CompanyFilterGroup | null
    summary: CompanySummaryKey | null
  }
  sort: { field: string; direction: "asc" | "desc" }
  columns: string[]
  frozen_columns: number
  color: string | null
}

export const defaultCompanyColumns = ["select", "name", "industry", "size", "owner", "phone", "lifecycle_stage", "createDate"]

/** The page's tab ids for the three system tabs. */
export const COMPANY_SYSTEM_TABS: Record<string, CompanyViewBase> = { all: "all", my: "mine", "new-today": "new_today" }
export const isSystemCompanyView = (id: string) => id in COMPANY_SYSTEM_TABS

export function defaultCompanyDefinition(base: CompanyViewBase = "all"): SavedCompanyDefinition {
  return {
    schema_version: 1,
    base_view: base,
    view_mode: "table",
    filters: {
      q: "", owner_ids: [], owner_unassigned: false, lifecycle_stages: [], stage_unassigned: false,
      filter: null, summary: null,
    },
    sort: { field: "created_at", direction: "desc" },
    columns: [...defaultCompanyColumns],
    frozen_columns: 0,
    color: null,
  }
}

function normalizeColumns(columns: string[]): string[] {
  const rest = [...new Set(columns.filter(Boolean))].filter(column => column !== "select")
  if (!rest.includes("name")) rest.unshift("name")
  return ["select", ...rest]
}

const sorted = (values: string[]) => [...new Set(values)].sort()

export function encodeCompanyDefinition(input: {
  filters: GenericCrmFilters
  baseView: CompanyViewBase
  viewMode: "table" | "board"
  document: CompanyFilterGroup | null
  summary: CompanySummaryKey | null
  sortBy: string
  sortDir: "asc" | "desc"
  columns: string[]
  frozen: number
  color: string | null
}): SavedCompanyDefinition {
  return {
    schema_version: 1,
    base_view: input.baseView,
    view_mode: input.viewMode,
    filters: {
      q: input.filters.search ?? "",
      owner_ids: sorted(input.filters.properties.owner ?? []),
      owner_unassigned: false,
      lifecycle_stages: sorted(input.filters.properties.lifecycle_stage ?? []),
      stage_unassigned: false,
      filter: input.document,
      summary: input.summary && input.summary !== "all" ? input.summary : null,
    },
    sort: { field: input.sortBy || "created_at", direction: input.sortDir === "asc" ? "asc" : "desc" },
    columns: normalizeColumns(input.columns),
    frozen_columns: Math.max(0, Math.min(10, Math.trunc(input.frozen) || 0)),
    color: input.color && /^#[0-9a-fA-F]{6}$/.test(input.color) ? input.color.toLowerCase() : null,
  }
}

/** The sort column id the table uses for a stored sort field. */
const SORT_COLUMN: Record<string, string> = { created_at: "createDate" }

/**
 * The page state a stored view restores. `unsupported` is true when the stored filter holds a
 * condition the sidebar cannot show; the page then says so instead of dropping it silently.
 */
export function decodeCompanyDefinition(definition: SavedCompanyDefinition): {
  filters: GenericCrmFilters
  sorting: SortingState
  summary: CompanySummaryKey | null
  unsupported: boolean
} {
  if (definition?.schema_version !== 1 || !definition.filters || !definition.sort || !Array.isArray(definition.columns)) {
    throw thrownServiceError("This saved-view definition is not supported.", 400, "invalid_saved_view")
  }
  const f = definition.filters
  const restored = companyFilterState(f.filter ?? null)
  return {
    filters: {
      search: f.q ?? "",
      properties: {
        ...(restored?.properties ?? {}),
        ...(f.owner_ids?.length ? { owner: [...f.owner_ids] } : {}),
        ...(f.lifecycle_stages?.length ? { lifecycle_stage: [...f.lifecycle_stages] } : {}),
      },
      numbers: restored?.numbers ?? {},
      dateRanges: restored?.dateRanges ?? {},
      customDateRanges: restored?.customDateRanges ?? {},
      advancedFilters: restored?.advancedFilters ?? [],
    },
    sorting: [{ id: SORT_COLUMN[definition.sort.field] ?? definition.sort.field, desc: definition.sort.direction === "desc" }],
    summary: f.summary ?? null,
    unsupported: restored === null,
  }
}

/** Canonical text for dirty-state comparison; JSONB may reorder object keys on the way back. */
export function companyDefinitionKey(definition: SavedCompanyDefinition): string {
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : value && typeof value === "object"
        ? Object.fromEntries(Object.keys(value as object).sort().map(key => [key, canonical((value as Record<string, unknown>)[key])]))
        : value
  return JSON.stringify(canonical({
    ...definition,
    filters: { ...definition.filters, owner_ids: sorted(definition.filters.owner_ids), lifecycle_stages: sorted(definition.filters.lifecycle_stages) },
  }))
}
