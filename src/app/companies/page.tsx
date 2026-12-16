"use client"

import * as React from "react"
import { ColumnDef, SortingState } from "@tanstack/react-table"
import { CrmDataTable } from "@/components/crm/CrmDataTable"
import { getCompanyColumns } from "./columns"
import { ChevronDown, RotateCcw, Copy, Building2, History, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { CrmPageHeader, CrmPageLayout, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { CrmFilterBar, GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import { CrmFilterSidebar, SidebarFilterConfig, SidebarFilterCategory } from "@/components/crm/CrmFilterSidebar"
import { CrmColumnEditor, ColumnItem } from "@/components/crm/CrmColumnEditor"
const CrmBoardView = dynamic(
  () => import("@/components/crm/CrmBoardView").then(mod => ({ default: mod.CrmBoardView })),
  { ssr: false }
) as any

const DEFAULT_PAGE_SIZE = 25
/** The board still renders one wide page until its per-column paging exists (C6). */
// Cards per board column; each column loads more on request, its count is always the whole stage (C6).
const BOARD_ITEMS_PER_STAGE = 20
/** Column ids the list endpoint can actually sort by; anything else must not offer a sort. */
const SORTABLE_COLUMNS: Record<string, string> = {
  name: "name",
  industry: "industry",
  phone: "phone",
  createDate: "created_at",
  created_at: "created_at",
  updated_at: "updated_at",
}
/** Stable identity for "no filter", so an empty filter never re-triggers the request. */
const NO_IDS: string[] = []
/** Shown where a counter would need a server aggregate the list endpoint does not expose yet. */
const UNCOUNTED = "—"
/** Property filters the list endpoint applies; any other active filter is reported as not applied. */
const APPLIED_PROPERTIES = new Set(["owner", "lifecycle_stage"])

import { useCrmFilters } from "@/hooks/use-crm-filters"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { COMPANY_MORE_FILTERS } from "@/lib/filter-data"
import { buildCompanyFilter, companyFilterCapability, type CompanyFilterMetadata, type CompanySummaryKey } from "@/lib/companies-filter"
import { DateRangeFilter, type GenericCrmFilters } from "@/hooks/use-crm-filters"
import { propertiesToGroups, propertiesToColumnDefs } from "@/lib/crm-properties"
import { useProperties } from "@/hooks/use-properties"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import type { TableSettings } from "@/components/crm/TableSettingsDialog"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { useEffectivePermissions } from "@/hooks/use-effective-permissions"
import type { RealtimeStatus } from "@/lib/realtime-client"
import { isMockMode } from "@/lib/api-mode"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import type { BulkEditField } from "@/components/crm/BulkEditSheet"
const BulkEditSheet = dynamic(
  () => import("@/components/crm/BulkEditSheet").then(mod => ({ default: mod.BulkEditSheet })),
  { ssr: false }
)
import { ExportSlideOver, ExportColumn, ExportFormat, ExportScope } from "@/components/crm/ExportSlideOver"
const TaskEditorSheet = dynamic(
  () => import("@/components/activities/TaskEditorSheet").then(mod => ({ default: mod.TaskEditorSheet })),
  { ssr: false }
)

import { companiesService, companyVersion, type CompanyBoardColumn, type CompanyBoardQuery } from "@/services/companies"
import type { BoardColumn } from "@/components/crm/CrmBoardView"
import { RefusedWrite, reportCompanyWriteError } from "./company-write-error"
import { CompanyConflictCompareHost, canCompareCompany, companyFieldCaption, openCompanyCompare } from "./company-conflict-compare"
import type { CompanyBaseView, CompanyListMeta } from "@/services/companies"
import { authService } from "@/services/auth"

import { useLifecycleStages } from "@/hooks/use-lifecycle-stages"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { applicationText, formatCount } from "@/lib/application-i18n"
import { filterUnavailableReason, filterFieldLabel, filterGroupLabel } from "@/lib/crm-filter-labels"
import { fromThrown, serviceErrorText, toServiceError } from "@/lib/service-error"
import { Company, Profile, ServiceError } from "@/lib/types/crm"
import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"
import { EmptyState } from "@/components/shared/EmptyState"
// import { SlideOver } from "@/components/crm/SlideOver"
import { toast } from "sonner"
import { SavedViewDialog } from "../contacts/SavedViewDialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { SavedView } from "@/services/saved-views"
import { isSystemCompanyView, useSavedCompanyViews } from "@/hooks/use-saved-company-views"
import {
  COMPANY_SYSTEM_TABS,
  decodeCompanyDefinition,
  encodeCompanyDefinition,
  type CompanyViewBase,
  type SavedCompanyDefinition,
} from "@/lib/saved-company-view"
import { useDebounce } from "@/hooks/use-debounce"
import { useCompanyPermissions } from "@/hooks/use-company-permissions"
const CreateCompanySheet = dynamic(
  () => import("./create-company-sheet").then(mod => ({ default: mod.CreateCompanySheet })),
  { ssr: false }
)
import dynamic from "next/dynamic"
const RecordPreviewPanel = dynamic(
  () => import("@/components/crm/RecordPreviewPanel").then(mod => ({ default: mod.RecordPreviewPanel })),
  { ssr: false }
)
const PropertyHistoryPanel = dynamic(
  () => import("@/components/crm/PropertyHistoryPanel").then(mod => ({ default: mod.PropertyHistoryPanel })),
  { ssr: false }
)

type BoardPagesResult =
  | { status: "stale" }
  | { status: "error"; error: ServiceError }
  | { status: "ok"; columns: CompanyBoardColumn[]; meta: CompanyListMeta; loadedPages: Map<string, number> }

/** Appends newly fetched cards without repeating any company already in the column. */
function appendUniqueCompanies(existing: Company[], incoming: Company[]): Company[] {
  if (incoming.length === 0) return existing
  const seen = new Set(existing.map(item => item.id))
  const next = [...existing]
  for (const item of incoming) {
    if (seen.has(item.id)) continue
    seen.add(item.id)
    next.push(item)
  }
  return next
}

/**
 * Reads page 1 of the requested board columns, then fetches pages 2..N for any column that had
 * loaded more than one page before. Every request uses `query.itemsLimit` (<= 100), so columns
 * with > 100 loaded cards re-read across even pages and keep the server's `next_page`.
 */
async function fetchBoardPages(
  query: CompanyBoardQuery,
  options: {
    stages?: string[]
    pagesByStage?: ReadonlyMap<string, number>
    isStale: () => boolean
  }
): Promise<BoardPagesResult> {
  const { stages, pagesByStage, isStale } = options
  const allowed = stages ? new Set(stages) : null
  const firstQuery: CompanyBoardQuery = stages ? { ...query, page: 1, stages } : query
  const first = await companiesService.board(firstQuery)
  if (isStale()) return { status: "stale" }
  if (first.error) return { status: "error", error: first.error }

  const initialColumns = allowed
    ? first.columns.filter(column => allowed.has(column.stage_id))
    : first.columns
  const order = initialColumns.map(column => column.stage_id)
  const byStage = new Map<string, CompanyBoardColumn>(
    initialColumns.map(column => [column.stage_id, column])
  )
  const loadedPages = new Map<string, number>(order.map(stageId => [stageId, 1]))

  let maxTargetPages = 1
  if (pagesByStage) {
    for (const stageId of order) {
      const target = pagesByStage.get(stageId) ?? 1
      if (target > maxTargetPages) maxTargetPages = target
    }
  }

  for (let nextPage = 2; nextPage <= maxTargetPages; nextPage++) {
    const pending = order.filter(stageId => {
      const target = pagesByStage?.get(stageId) ?? 1
      const current = byStage.get(stageId)
      return target >= nextPage && current?.next_page === nextPage
    })
    if (pending.length === 0) break

    const pageResult = await companiesService.board({ ...query, page: nextPage, stages: pending })
    if (isStale()) return { status: "stale" }
    if (pageResult.error) return { status: "error", error: pageResult.error }

    const pendingSet = new Set(pending)
    for (const incoming of pageResult.columns) {
      if (!pendingSet.has(incoming.stage_id)) continue
      const current = byStage.get(incoming.stage_id)
      if (!current) continue
      byStage.set(incoming.stage_id, {
        ...current,
        count: incoming.count,
        next_page: incoming.next_page,
        items: appendUniqueCompanies(current.items, incoming.items),
      })
      loadedPages.set(incoming.stage_id, nextPage)
    }
  }

  return {
    status: "ok",
    columns: order.flatMap(stageId => {
      const column = byStage.get(stageId)
      return column ? [column] : []
    }),
    meta: first.meta,
    loadedPages,
  }
}

export default function CompaniesPage() {
  // The shell keeps `<main dir="ltr">`, so this page declares its own root and passes the same
  // language/direction to every component whose portals render outside it.
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => applicationText(language, value, params),
    [language]
  )
  const number = React.useCallback((value: number) => formatCount(language, value), [language])
  const [data, setData] = React.useState<Company[]>([])
  const [owners, setOwners] = React.useState<Profile[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [listMeta, setListMeta] = React.useState<CompanyListMeta>({ page: 1, limit: DEFAULT_PAGE_SIZE, total: 0 })
  const [loadError, setLoadError] = React.useState<ServiceError | null>(null)
  const [summaryFilter, setSummaryFilter] = React.useState<CompanySummaryKey | null>(null)
  // The bar reports its selection as a plain key; only the four summary keys exist on the server.
  const handleSummaryChange = React.useCallback(
    (key: string | null) => setSummaryFilter(key as CompanySummaryKey | null), [])
  // A page belongs to the query that produced it: when any part of the query changes the stored
  // key stops matching, so the list falls back to page 1 in the same render.
  const [pageState, setPageState] = React.useState({ key: "", page: 1 })
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "createDate", desc: true }])
  /** Only the newest request may write the list; an older response is dropped. */
  const requestRef = React.useRef(0)
  /** A re-read asked for by a realtime notice keeps the rows on screen instead of a skeleton. */
  const quietRefresh = React.useRef(false)
  const [realtimeStatus, setRealtimeStatus] = React.useState<RealtimeStatus>("connecting")
  /** A notice arrived while the list could not be replaced; it is applied once that ends. */
  const [realtimePending, setRealtimePending] = React.useState(false)
  const [inlineEditing, setInlineEditing] = React.useState(false)

  // The bar describes the whole server result, not one page: the aggregates arrive with the list as
  // SQL counts over the same view and filters, and a chip narrows the query instead of the rows that
  // happen to be loaded. A transport without aggregates shows the placeholder, never a page count.
  const summaryCounts = listMeta.summary
  const companyStats: SummaryStat<Company>[] = React.useMemo(() => {
    const count = (value: number | undefined) => value === undefined ? UNCOUNTED : number(value)
    return [
      { key: "all", label: text("companies"), filterFn: () => true,
        displayValue: () => number(listMeta.viewTotal ?? listMeta.total) },
      { key: "no_industry", label: text("no industry"), filterFn: () => true,
        displayValue: () => count(summaryCounts?.no_industry) },
      { key: "unassigned", label: text("unassigned"), color: "text-badge-warning-text", filterFn: () => true,
        displayValue: () => count(summaryCounts?.unassigned) },
      { key: "duplicates", label: text("duplicates"), color: "text-destructive", filterFn: () => true,
        displayValue: () => count(summaryCounts?.duplicates) },
    ]
  }, [listMeta.total, listMeta.viewTotal, summaryCounts, text, number])

  const handleRowClick = React.useCallback((company: any) => setSelectedCompany(company), [])

  const router = useRouter()
  const { workspaceId, userRole, loading: authLoading } = useAuth()
  // Exporting is its own grant on top of reading; the server decides, this only hides the entry points.
  const permissions = useEffectivePermissions()
  const canExport = !isMockMode && permissions.loaded &&
    permissions.scopeOf("companies", "view") !== "none" && permissions.scopeOf("exports", "use") !== "none"
  // From the server's evaluated matrix (scope per action), not the role; the server still decides each write.
  const { canCreate, canEditRow } = useCompanyPermissions()
  const { properties } = useProperties("company")
  // C5: the member's own table settings for this list, on the server (not a browser-wide key).
  const tablePrefs = useTablePreferences("companies", workspaceId)
  const tableSettings = React.useMemo<TableSettings>(() => ({
    pagination: tablePrefs.settings.pagination ?? 25,
    rowHeight: tablePrefs.settings.row_height ?? "default",
    zebraStriping: tablePrefs.settings.zebra_striping ?? true,
  }), [tablePrefs.settings])
  const saveTablePreference = tablePrefs.save
  const saveTableSettings = React.useCallback(async (next: TableSettings) => {
    await saveTablePreference({ pagination: next.pagination, row_height: next.rowHeight, zebra_striping: next.zebraStriping })
  }, [saveTablePreference])

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])
  // The CRM lookup needs companies:view only, unlike the governed settings endpoint, so the board,
  // the filters, and the inline stage picker keep working without settings.objects:view.
  const { stages: lifecycleStages, error: lifecycleError, loading: lifecycleLoading } = useLifecycleStages("company")

  // The server board (C6): columns, whole counts and the loaded cards of the current query.
  const [boardData, setBoardData] = React.useState<CompanyBoardColumn[] | null>(null)
  const boardQueryRef = React.useRef<CompanyBoardQuery | null>(null)
  /** Identifies the board query currently loaded; any query change resets columns to page 1. */
  const boardQueryKeyRef = React.useRef<string | null>(null)
  /** Loaded pages per stage (of size BOARD_ITEMS_PER_STAGE) so moves and quiet refreshes keep them. */
  const boardPagesRef = React.useRef(new Map<string, number>())
  /** Per-stage sequence so overlapping column re-reads or load-more responses never overwrite a newer one. */
  const stageSeqRef = React.useRef(0)
  const stageRevisionRef = React.useRef(new Map<string, number>())
  const loadingMoreStages = React.useRef(new Set<string>())
  const boardColumns = React.useMemo<BoardColumn[]>(() => {
    if (boardData) return boardData.map(column => ({
      id: column.stage_id,
      label: column.stage_id === "null" ? text("Unassigned")
        : column.available ? column.label : text("{stage} (no longer available)", { stage: column.label }),
      color: column.color,
      count: column.count,
      nextPage: column.next_page,
    }))
    return [
      ...lifecycleStages.map(s => ({
        id: s.id,
        label: s.name,
        color: s.color,
      })),
      { id: "null", label: text("Unassigned"), color: "var(--stage-slate-light)" }
    ]
  }, [boardData, lifecycleStages, text])

  const [activeTab, setActiveTab] = React.useState("all")
  const [tabColors, setTabColors] = React.useState<Record<string, string>>({})
  const [tabLabels, setTabLabels] = React.useState<Record<string, string>>({})
  // C5: a saved view carries its own starting tab, color and frozen columns; a system tab's id
  // decides the base view by itself.
  const [viewBase, setViewBase] = React.useState<CompanyViewBase>("all")
  const [viewColor, setViewColor] = React.useState<string | null>(null)
  /** The opened view holds conditions the sidebar cannot show; it is never saved back as-is. */
  const [viewRestoreGap, setViewRestoreGap] = React.useState(false)
  const [viewDialog, setViewDialog] = React.useState<{ view?: SavedView<SavedCompanyDefinition> } | null>(null)
  const [deleteView, setDeleteView] = React.useState<SavedView<SavedCompanyDefinition> | null>(null)
  
  // Use generic CRM filters
  const {
    filters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    pinnedFilterIds,
    addPinnedFilter,
    removePinnedFilter,
    updateSearch,
    toggleProperty,
    setProperty,
    updateDateRange,
    updateNumber,
    clearAll,
    removeAdvancedFilter,
    addAdvancedFilter,
    replaceFilters,
  } = useCrmFilters(
    ["owner", "createDate", "lastActivityDate", "lifecycle_stage"], 
    "companies-pinned-filters",
    activeTab
  )
  const debouncedSearch = useDebounce(filters.search, 300)

  const [isCreateSheetOpen, setIsCreateSheetOpen] = React.useState(false)
  const [selectedCompany, setSelectedCompany] = React.useState<Company | null>(null)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [viewMode, setViewMode] = React.useState<"table" | "board">("table")
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [createTaskOpen, setCreateTaskOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [historyCompany, setHistoryCompany] = React.useState<Company | null>(null)
  const [historyPanelOpen, setHistoryPanelOpen] = React.useState(false)
  const [columnVersion, setColumnVersion] = React.useState(0)

  // One server query per list render: base view, simple filters, search, sort and page.
  const baseView: CompanyBaseView = isSystemCompanyView(activeTab) ? COMPANY_SYSTEM_TABS[activeTab] : viewBase
  const ownerFilterIds = filters.properties["owner"] ?? NO_IDS
  const stageFilterIds = filters.properties["lifecycle_stage"] ?? NO_IDS

  // The catalog is the server's own statement of what can be filtered. A field it marks unavailable
  // is never sent, and the notice beside the table keeps naming it instead of dropping it silently.
  const [filterCatalog, setFilterCatalog] = React.useState<CompanyFilterMetadata | null>(null)
  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    companiesService.getFilterFields().then(result => {
      if (active && result.data) setFilterCatalog(result.data)
    })
    return () => { active = false }
  }, [workspaceId])

  const filterBuild = React.useMemo(() => {
    const fields = new Map((filterCatalog?.fields ?? []).map(field => [field.key, field]))
    // Before the catalog answers, the server still validates the document; the catalog only narrows
    // what this page is willing to send.
    return buildCompanyFilter(filters, field => !filterCatalog || fields.get(field)?.available === true)
  }, [filters, filterCatalog])

  const sortKey = SORTABLE_COLUMNS[sorting[0]?.id ?? ""]
  const sortBy = sortKey ?? "created_at"
  const sortDir: "asc" | "desc" = sortKey && sorting[0] && !sorting[0].desc ? "asc" : "desc"

  // Rows per page is a table preference, so the footer and the settings dialog share one value.
  const pageSize = typeof tableSettings?.pagination === "number" ? tableSettings.pagination : DEFAULT_PAGE_SIZE
  const isBoard = viewMode === "board"
  const requestLimit = isBoard ? BOARD_ITEMS_PER_STAGE : pageSize

  const queryKey = [
    activeTab, debouncedSearch, ownerFilterIds.join(","), stageFilterIds.join(","),
    sortBy, sortDir, requestLimit, summaryFilter ?? "", JSON.stringify(filterBuild.document),
  ].join("|")
  const page = pageState.key === queryKey ? pageState.page : 1
  const setPage = React.useCallback(
    (next: number) => setPageState({ key: queryKey, page: next }),
    [queryKey]
  )
  const handlePageSizeChange = React.useCallback(
    (size: number) => { void saveTableSettings({ ...tableSettings, pagination: size }) },
    [saveTableSettings, tableSettings]
  )

  // A selection belongs to the page that produced it: paging, filtering, searching or re-sorting
  // retires it, so `count` and `selectedItems` cannot drift apart across pages.
  const selectionScope = `${workspaceId}#${queryKey}#${page}#${summaryFilter ?? ""}`
  const {
    selectedIds, selectedItems, toggleOne, clearSelection, retain: retainSelection, count
  } = useBulkSelection(data, selectionScope)

  const DEFAULT_COMPANY_COLUMNS = [
    "select", "name", "industry", "size", "owner", "phone", "lifecycle_stage", "createDate"
  ]

  // A saved view carries its own columns and frozen count; the system tabs use the member's table
  // preference, and the defaults until one is saved. Old browser keys are not read or migrated.
  const [viewColumns, setViewColumns] = React.useState<string[] | null>(null)
  const [viewFrozen, setViewFrozen] = React.useState<number | null>(null)
  const visibleColumnIds = viewColumns ?? tablePrefs.settings.columns ?? DEFAULT_COMPANY_COLUMNS
  const frozenCount = viewFrozen ?? tablePrefs.settings.frozen_columns ?? 0
  const hiddenTabs = tablePrefs.settings.hidden_tabs ?? []

  const exportColumns = React.useMemo<ExportColumn[]>(() => {
    const labels: Record<string, string> = {
      select: text("Select"), name: text("Company Name"), industry: text("Industry"),
      size: text("Size"), owner: text("Owner"), phone: text("Phone"),
      lifecycle_stage: text("Lifecycle Stage"), createDate: text("Created")
    }
    return DEFAULT_COMPANY_COLUMNS.filter(id => id !== "select").map(id => ({
      id,
      label: labels[id] || id,
      visible: visibleColumnIds.includes(id),
    }))
  }, [visibleColumnIds, text])


  // C5: the query on screen as a saved-view definition (the filter document the list sends, so the
  // server checks it with the list's own engine), and the way back from a stored one.
  const viewDefinition = React.useMemo<SavedCompanyDefinition>(() => encodeCompanyDefinition({
    filters, baseView, viewMode, document: filterBuild.document, summary: summaryFilter,
    sortBy, sortDir, columns: visibleColumnIds, frozen: frozenCount, color: viewColor,
  }), [filters, baseView, viewMode, filterBuild.document, summaryFilter, sortBy, sortDir, visibleColumnIds, frozenCount, viewColor])

  const applySavedView = React.useCallback(
    (id: string, next: SavedCompanyDefinition, cachedFilters?: GenericCrmFilters) => {
      const decoded = decodeCompanyDefinition(next)
      setViewBase(next.base_view)
      setViewMode(next.view_mode)
      replaceFilters(cachedFilters ?? decoded.filters, id)
      setSummaryFilter(decoded.summary)
      setSorting(decoded.sorting)
      // A system tab shows the member's own columns again; a saved view shows its own.
      setViewColumns(isSystemCompanyView(id) ? null : next.columns)
      setViewFrozen(isSystemCompanyView(id) ? null : next.frozen_columns)
      setViewColor(next.color)
      setViewRestoreGap(!cachedFilters && decoded.unsupported)
      setColumnVersion(v => v + 1)
    },
    [replaceFilters]
  )

  const savedViews = useSavedCompanyViews({
    workspaceId,
    activeId: activeTab,
    definition: viewDefinition,
    apply: applySavedView,
    select: setActiveTab,
    draftFilters: filters,
    unsupported: viewRestoreGap,
  })

  const loadOwners = React.useCallback(async () => {
    if (!workspaceId) return
    const { data: profileList } = await authService.listProfiles(workspaceId)
    if (profileList) setOwners(profileList)
  }, [workspaceId])

  React.useEffect(() => {
    loadOwners()
  }, [loadOwners])

  // Memoized column logic
  const handleHistoryClick = React.useCallback((company: Company) => {
    setHistoryCompany(company)
    setHistoryPanelOpen(true)
  }, [])

  const baseTableColumns = React.useMemo(() => {
    return getCompanyColumns(lifecycleStages, { language, dir })
  }, [lifecycleStages, language, dir])

  const propertyGroups = React.useMemo(
    () => propertiesToGroups(properties),
    [properties]
  )

  const allPossibleColumns = React.useMemo(() => {
    const map = new Map<string, ColumnDef<Company>>()

    baseTableColumns.forEach(col => {
      const id = col.id || (col as { accessorKey?: string }).accessorKey
      if (id) map.set(id, col)
    })

    propertiesToColumnDefs<Company>(properties).forEach(col => {
      if (col.id && !map.has(col.id)) map.set(col.id, col as ColumnDef<Company>)
    })

    return map
  }, [baseTableColumns, properties])

  const tableColumns = React.useMemo(() => {
    return visibleColumnIds
      .map(id => allPossibleColumns.get(id))
      .filter((col): col is ColumnDef<Company> => !!col)
      .map(col => {
        const id = col.id || (col as { accessorKey?: string }).accessorKey
        return { ...col, enableSorting: col.enableSorting !== false && !!id && Object.hasOwn(SORTABLE_COLUMNS, id) }
      })
  }, [allPossibleColumns, visibleColumnIds])

  const allColumnOptions = React.useMemo(() => {
    const seen = new Set<string>()
    const allPotential: ColumnItem[] = []

    baseTableColumns.forEach(col => {
      if (col.id === 'select') return
      const colId = col.id || (col as { accessorKey?: string }).accessorKey
      if (!colId || seen.has(colId)) return
      seen.add(colId)
      allPotential.push({
        id: colId,
        label: (col.header as string) || colId,
        visible: visibleColumnIds.includes(colId)
      })
    })

    propertyGroups.forEach(group => {
      group.items.forEach(prop => {
        if (!seen.has(prop.id)) {
          seen.add(prop.id)
          allPotential.push({
            id: prop.id,
            label: prop.label,
            visible: visibleColumnIds.includes(prop.id)
          })
        }
      })
    })

    const visibleColumns = visibleColumnIds
      .filter(id => id !== 'select')
      .map(id => allPotential.find(c => c.id === id))
      .filter((c): c is ColumnItem => !!c)

    const hiddenColumns = allPotential.filter(c => !visibleColumnIds.includes(c.id))

    return [...visibleColumns, ...hiddenColumns]
  }, [visibleColumnIds, baseTableColumns, propertyGroups])

  const handleColumnSave = (updatedColumns: ColumnItem[], newFrozenCount: number) => {
    const newVisibleIds = [
      "select",
      ...updatedColumns.filter(c => c.visible).map(c => c.id)
    ]
    const uniqueIds = [...new Set(newVisibleIds)]
    setColumnVersion(v => v + 1)
    if (!isSystemCompanyView(activeTab)) {
      // Part of the open view's draft: Save changes stores it with the view.
      setViewColumns(uniqueIds)
      setViewFrozen(newFrozenCount)
      return
    }
    void tablePrefs.save({ columns: uniqueIds, frozen_columns: newFrozenCount }).then(saved => {
      if (saved) toast.success(text("Columns updated successfully"))
    })
  }

  const loadCompanies = React.useCallback(async () => {
    setRefreshKey(k => k + 1)
  }, [])

  // One request per query change; only the newest may write the list.
  React.useEffect(() => {
    // Without a workspace there is no authorized query to run; the auth effect above sends the
    // user to the login page instead of this list showing an empty result.
    if (!workspaceId) return
    // A saved view's query is applied first, so the list never answers the previous tab's query.
    if (!savedViews.ready) return
    // The page size is part of the member's table preference: one request with the right size.
    if (!tablePrefs.ready) return

    const request = ++requestRef.current
    // Consumed by this request only: a later query change shows its own loading state again.
    const quiet = quietRefresh.current
    quietRefresh.current = false
    async function fetchCompanies() {
      if (!quiet) setIsLoading(true)
      try {
        if (isBoard) {
          const query: CompanyBoardQuery = {
            workspace_id: workspaceId!, search: debouncedSearch, baseView, ownerIds: ownerFilterIds,
            lifecycleStages: stageFilterIds, sortBy, sortDir, filter: filterBuild.document,
            summary: summaryFilter ?? undefined, itemsLimit: BOARD_ITEMS_PER_STAGE,
          }
          const boardQueryKey = [
            workspaceId, debouncedSearch, baseView, ownerFilterIds.join(","), stageFilterIds.join(","),
            sortBy, sortDir, summaryFilter ?? "", JSON.stringify(filterBuild.document),
          ].join("|")
          // A quiet refresh of the same query keeps each column's loaded pages; any query change starts at page 1.
          const pagesByStage = quiet && boardQueryKeyRef.current === boardQueryKey
            ? new Map(boardPagesRef.current)
            : undefined
          const result = await fetchBoardPages(query, {
            pagesByStage,
            isStale: () => request !== requestRef.current,
          })
          if (result.status === "stale") return
          if (result.status === "error") { setLoadError(result.error); return }
          boardQueryRef.current = query
          boardQueryKeyRef.current = boardQueryKey
          boardPagesRef.current = result.loadedPages
          stageRevisionRef.current.clear()
          setLoadError(null)
          setBoardData(result.columns)
          setData(result.columns.flatMap(column => column.items))
          setListMeta(result.meta)
          return
        }
        setBoardData(null)
        boardQueryRef.current = null
        boardQueryKeyRef.current = null
        boardPagesRef.current.clear()
        stageRevisionRef.current.clear()
        const { data: rows, error, meta } = await companiesService.getAll({
          workspace_id: workspaceId!,
          search: debouncedSearch,
          baseView,
          ownerIds: ownerFilterIds,
          lifecycleStages: stageFilterIds,
          page: isBoard ? 1 : page,
          limit: requestLimit,
          sortBy,
          sortDir,
          filter: filterBuild.document,
          summary: summaryFilter ?? undefined,
        })
        // A newer query already answers the screen, so this response must not be applied.
        if (request !== requestRef.current) return
        if (error) {
          setLoadError(error)
          return
        }
        // The last page can empty out after a delete while rows remain. Step back to the last
        // page the query can still serve, keeping the previous rows on screen meanwhile.
        if (rows.length === 0 && page > 1) {
          const lastPage = Math.max(1, Math.ceil(meta.total / requestLimit))
          if (lastPage < page) {
            // Stepping back after another user's delete stays as quiet as the read that found it.
            quietRefresh.current = quiet
            setPage(lastPage)
            return
          }
        }
        setLoadError(null)
        setData(rows)
        setListMeta(meta)
      } catch (err) {
        if (request === requestRef.current)
          setLoadError(toServiceError(err instanceof Error ? err.message : "The companies could not be loaded."))
      } finally {
        if (request === requestRef.current) setIsLoading(false)
      }
    }
    fetchCompanies()
  }, [workspaceId, debouncedSearch, baseView, ownerFilterIds, stageFilterIds, page, requestLimit,
      sortBy, sortDir, refreshKey, isBoard, setPage, filterBuild.document, summaryFilter, savedViews.ready, tablePrefs.ready])

  // A committed change by anyone re-reads the same authorized query: the notice only says the list
  // is stale, so rows, counts and Summary all come from HTTP. A (re)subscription or a revoke also
  // re-reads, which covers changes missed while disconnected and removes rows after lost access.
  // An open inline edit or bulk edit keeps the rows it was opened on: the cell editor follows its
  // company by id, but a re-read underneath it would swap in a newer stored value and version the
  // user has not seen. Reload (after a refused save) re-reads on request, and the editor then shows
  // the value stored now beside the draft.
  const refreshBlocked = inlineEditing || bulkEditOpen
  useRealtimeRecords({
    workspaceId,
    resources: ["companies"],
    enabled: !isMockMode,
    onStatus: status => {
      setRealtimeStatus(status)
      if (status === "revoked") {
        // Rows read under the old access must not stay on screen while the re-read runs.
        setData([]); setSelectedCompany(null); setHistoryPanelOpen(false); clearSelection()
      }
    },
    onChange: ({ resources, resync }) => {
      if (!resync && !resources.includes("companies")) return
      setRealtimePending(true)
    },
  })
  React.useEffect(() => {
    if (!realtimePending || (refreshBlocked && realtimeStatus !== "revoked")) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      quietRefresh.current = true
      setRealtimePending(false)
      setRefreshKey(k => k + 1)
    })
    return () => { cancelled = true }
  }, [realtimePending, refreshBlocked, realtimeStatus])

  // A row that another user deleted leaves the page on the next read; its id must not keep
  // counting as selected while it is no longer on screen.
  React.useEffect(() => { retainSelection(data.map(row => row.id)) }, [data, retainSelection])

  const ownerOptions = React.useMemo(() => {
    const nameOf = (owner: Profile) => `${owner.first_name ?? ""} ${owner.last_name ?? ""}`.trim() || owner.id
    const counts = new Map<string, number>()
    for (const owner of owners) {
      const name = nameOf(owner)
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return owners.map(owner => {
      const name = nameOf(owner)
      return { value: owner.id, label: (counts.get(name) ?? 0) > 1 ? `${name} (${owner.id})` : name }
    })
  }, [owners])

  // Every tab shows its own SQL total instead of repeating the active one. A custom view has no
  // saved query behind it yet (C5), so it carries no number instead of borrowing one.
  const scopeCounts: Record<string, number> = listMeta.counts
    ? { all: listMeta.counts.all, my: listMeta.counts.mine, "new-today": listMeta.counts.new_today }
    : {}
  const displayedView = (id: string) =>
    savedViews.active?.id === id ? savedViews.active : savedViews.views.find(view => view.id === id)

  const systemTabs = [
    { id: "all", label: text("All companies"), closable: false },
    { id: "my", label: text("My companies"), closable: true },
    { id: "new-today", label: text("New today"), closable: true },
  ]
  const tabItems = [
    // A closed system tab is hidden in the member's table preference; it holds no stored query.
    ...systemTabs.filter(tab => !hiddenTabs.includes(tab.id)).map(tab => ({
      ...tab,
      label: tabLabels[tab.id] || tab.label,
      color: tabColors[tab.id],
      canReorder: false,
      count: scopeCounts[tab.id] ?? (activeTab === tab.id ? listMeta.total : undefined),
    })),
    // Saved views come from the server: closing one is deleting it (after a confirmation), so a
    // view the member cannot delete (someone else's shared view) offers no close button.
    ...savedViews.views.map(view => ({
      id: view.id,
      label: view.name,
      closable: view.can_delete,
      canRename: view.can_edit,
      canReorder: view.can_edit,
      showCount: activeTab === view.id,
      color: tabColors[view.id] ?? (savedViews.active?.id === view.id ? savedViews.active.definition?.color ?? undefined : undefined),
      count: activeTab === view.id ? listMeta.total : undefined,
    })),
  ]

  // The pager describes the whole server result, so it is wired to the query rather than to
  // the rows currently rendered.
  const serverPagination = React.useMemo(() => ({
    page: isBoard ? 1 : page,
    pageSize: requestLimit,
    total: listMeta.total,
    onPageChange: setPage,
    onPageSizeChange: handlePageSizeChange,
  }), [isBoard, page, requestLimit, listMeta.total, setPage, handlePageSizeChange])

  // New view saves the query on screen as a server view (C5), named in a dialog.
  const handleAddTab = () => setViewDialog({})

  const handleCloseTab = (id: string) => {
    if (!isSystemCompanyView(id)) {
      const view = displayedView(id)
      if (view?.can_delete) setDeleteView(view)
      return
    }
    void tablePrefs.save({ hidden_tabs: [...new Set([...hiddenTabs, id])] })
    if (activeTab === id) savedViews.select("all")
  }

  const getFilterConfig = (id: string) => {
    for (const category of COMPANY_MORE_FILTERS) {
      const item = category.items.find(i => i.id === id);
      if (item) return item;
    }
    return null;
  }

  /**
   * Conditions that are active on screen but not part of the query document. Naming them beside the
   * table is the honest alternative to letting the list and its counts ignore a visible filter.
   */
  const unappliedFilters = React.useMemo(() => {
    const labels: Record<string, string> = {
      lastActivity: filterFieldLabel(language, "lastActivityDate", "Last activity date"),
      lastActivityDate: filterFieldLabel(language, "lastActivityDate", "Last activity date"),
      lifecycle_stage: filterFieldLabel(language, "lifecycle_stage", "Lifecycle stage"),
      owner: filterFieldLabel(language, "owner", "Company owner"),
    }
    // The inventory names come from the static list; a known system field is translated by its id and
    // an unmapped id keeps the name the inventory already prints.
    for (const category of COMPANY_MORE_FILTERS)
      for (const item of category.items) labels[item.id] = filterFieldLabel(language, item.id, item.name)
    const sent = new Set(filterBuild.applied)
    const active = new Set<string>()
    const advanced = new Set<string>()
    for (const [key, range] of Object.entries(filters.dateRanges))
      if (range && range !== "all") active.add(key)
    for (const [key, values] of Object.entries(filters.properties))
      if (values?.length) active.add(key)
    for (const [key, bounds] of Object.entries(filters.numbers))
      if (bounds && (bounds.min || bounds.max)) active.add(key)
    for (const filter of filters.advancedFilters) {
      active.add(filter.property)
      advanced.add(filter.property)
    }
    // Owner and lifecycle stage travel as dedicated list parameters, so a quick filter on them is
    // applied even though it is not in the document. A custom condition on the same id has no
    // translation, so it is still reported instead of being silently dropped.
    return [...active]
      .filter(id => !sent.has(id) && (advanced.has(id) || !APPLIED_PROPERTIES.has(id)))
      .map(id => labels[id] ?? id)
  }, [filters, filterBuild, language])

  const activeFilters: GenericActiveFilter[] = pinnedFilterIds.map(id => {
    if (id === "owner" || id === "company-owner") {
      return { 
        id: "owner", 
        label: filterFieldLabel(language, "owner", "Company owner"), 
        type: "searchable-property", 
        options: ownerOptions,
        value: filters.properties["owner"] || [],
        onChange: (val: string[]) => setProperty("owner", val),
      }
    }
    if (id === "createDate" || id === "create-date") {
      return { id: "createDate", label: filterFieldLabel(language, "createDate", "Create date"), type: "date", value: filters.dateRanges["createDate"] || "all", onChange: (val: string) => updateDateRange("createDate", val as DateRangeFilter) }
    }
    if (id === "lastActivityDate" || id === "last-activity-date") {
      return { id: "lastActivityDate", label: filterFieldLabel(language, "lastActivityDate", "Last activity date"), type: "date", value: filters.dateRanges["lastActivityDate"] || "all", onChange: (val: string) => updateDateRange("lastActivityDate", val as DateRangeFilter) }
    }
    if (id === "lifecycle_stage" || id === "lifecycle-stage") {
      return {
        id: "lifecycle_stage",
        label: filterFieldLabel(language, "lifecycle_stage", "Lifecycle stage"),
        type: "simple-property",
        options: lifecycleStages.map(s => ({
          value: s.id,
          label: s.name,
          color: s.color,
        })),
        value: filters.properties["lifecycle_stage"] || [],
        onChange: (val: string[]) => setProperty("lifecycle_stage", val),
      }
    }

    const config = getFilterConfig(id);
    if (!config) return null;
    
    let type: GenericActiveFilter["type"] = "generic";
    if (config.type === "text" || config.type === "link") type = "text";
    else if (config.type === "date") type = "date";
    else if (config.type === "number") type = "number";
    else if (config.type === "check" || config.type === "property") type = "simple-property";
    
    return {
      id,
      label: filterFieldLabel(language, id, config.name),
      type,
      options: (config as { options?: string[] }).options || (config.type === "check"
        ? [{ value: "Yes", label: text("Yes") }, { value: "No", label: text("No") }]
        : []),
      value: type === "date" ? filters.dateRanges[id] || "all" 
           : type === "number" ? (filters.properties[id] ? JSON.parse(filters.properties[id][0] || "null") : null)
           : type === "text" ? (filters.properties[id]?.[0] || "")
           : filters.properties[id] || [],
      onChange: (val: string | string[]) => {
          if (type === "date") updateDateRange(id, val as DateRangeFilter);
          else if (type === "number") setProperty(id, [JSON.stringify(val)]);
          else if (type === "text") setProperty(id, val ? [val as string] : []);
          else toggleProperty(id, Array.isArray(val) ? val[0] || '' : val);
      }
    }
  }).filter(Boolean) as GenericActiveFilter[];

  // The sidebar offers only filters the server can answer for; the rest of the inventory is listed
  // with its reason instead of rendered as a control that changes nothing.
  const { sidebarConfig, unavailableFilters } = React.useMemo(() => {
    const available: SidebarFilterConfig[] = []
    const unavailable: SidebarFilterCategory[] = []
    // Stage options must be ids: the stored value is a stage id, while the static inventory only
    // carries names. A lookup that answers with nothing is reported; one still in flight is not,
    // because claiming the data is missing before it arrives would be a false failure.
    const stageOptions = lifecycleStages.map(stage => ({ value: stage.id, label: stage.name }))
    const stageReason = lifecycleError ?? text("This workspace has no lifecycle stages yet.")
    for (const category of COMPANY_MORE_FILTERS) {
      const missing: SidebarFilterConfig[] = []
      for (const item of category.items) {
        const stageList = item.id === "lifecycle-stage"
        // One state key for the stage: the quick filter reads `lifecycle_stage`, so the sidebar row
        // writes it too. Two keys would let one control send `lead` while the other sends `customer`,
        // and the server would AND them into an empty list.
        const filterId = stageList ? "lifecycle_stage" : item.id
        const capability = companyFilterCapability(filterId, filterCatalog, category.category)
        const stagesMissing = stageList && !lifecycleLoading && stageOptions.length === 0
        const config: SidebarFilterConfig = {
          id: filterId,
          label: filterFieldLabel(language, filterId, item.name),
          type: (item.type === 'check' || item.type === 'property') ? 'property' as const
               : (item.type === 'text' || item.type === 'link') ? 'text' as const
               : item.type as 'text' | 'property' | 'number' | 'date',
          options: stageList ? stageOptions
            : (item as { options?: string[] }).options
              || (item.type === 'check' ? [{ value: 'Yes', label: text('Yes') }, { value: 'No', label: text('No') }] : []),
          available: stagesMissing
            ? false
            : stageList && lifecycleLoading ? undefined : capability.available ?? undefined,
          // The catalog sends its reason twice: a sentence to print in English, and the group key it
          // was written for. Only the key is translated, so Arabic never depends on matching text.
          reason: stagesMissing
            ? stageReason
            : capability.reason && capability.reasonKey
              ? filterUnavailableReason(language, capability.reasonKey, capability.reason)
              : null,
        }
        if (config.available === false) missing.push(config)
        else available.push(config)
      }
      if (missing.length > 0) unavailable.push({ category: filterGroupLabel(language, category.category), items: missing })
    }

    // The three quick filters are pinned ahead of the inventory. Owner travels as a dedicated list
    // parameter, so it is answerable, but a custom condition on it has no translation yet and must
    // not be offered in the add list.
    const pinned: SidebarFilterConfig[] = [
      { id: "company-name", label: filterFieldLabel(language, "company-name", "Company name"), type: "text", available: true, reason: null },
      {
        id: "owner", label: filterFieldLabel(language, "owner", "Company owner"), type: "property", options: ownerOptions,
        available: true, reason: null, addable: false,
      },
      { id: "createDate", label: filterFieldLabel(language, "createDate", "Create date"), type: "date", available: true, reason: null },
    ]

    return {
      // `create-date` is the inventory's duplicate of the pinned row; one control per field.
      sidebarConfig: [...pinned, ...available.filter(item => !["company-name", "create-date"].includes(item.id))],
      unavailableFilters: unavailable,
    }
  }, [ownerOptions, filterCatalog, lifecycleStages, lifecycleError, lifecycleLoading, language, text])

  const handleToggleProperty = React.useCallback((propId: string, value: string) => {
    toggleProperty(propId === "company-owner" ? "owner" : propId, value);
  }, [toggleProperty]);

  // A refused save throws RefusedWrite after reporting it: the table keeps the typed value in the cell.
  const handleUpdateCell = async (company: Company, columnId: string, value: string | number | boolean | null) => {
    if (!canEditRow(company)) {
      const denied = text("You don't have permission to edit companies")
      toast.error(denied)
      throw new RefusedWrite(denied)
    }
    if (!workspaceId) return

    try {
      const standardFields = ['name', 'industry', 'size', 'phone', 'lifecycle_stage']
      
      const updates: Partial<Company> = {}
      if (standardFields.includes(columnId)) {
        (updates as Record<string, unknown>)[columnId] = value
      } else {
        updates.custom_fields = {
          ...(company.custom_fields as Record<string, unknown> || {}),
          [columnId]: value
        }
      }

      // The row's own version: a newer change by someone else is refused (412), never overwritten.
      const { error } = await companiesService.update(company.id, updates, workspaceId, companyVersion(company))
      if (error) {
        // The toast is the only report of a refused edit: keep the conflict's meaning and its language
        // instead of throwing the transport's English sentence away for a generic one. A conflict keeps
        // the unsaved value on screen and offers Reload; nothing is retried automatically.
        // Reload is quiet: the table stays mounted, so the cell editor keeps the draft on its company.
        const reload = () => { quietRefresh.current = true; setRefreshKey(k => k + 1) }
        const label = allColumnOptions.find(option => option.id === columnId)?.label
        throw new RefusedWrite(reportCompanyWriteError({ error, language, text, fallback: text("Failed to update company"),
          draft: value, onReload: reload,
          // Compare shows the unsaved value beside the newer save (C3); the cell keeps the draft meanwhile.
          onCompare: canCompareCompany() ? () => openCompanyCompare({
            companyId: company.id, workspaceId, field: columnId, draft: value, onReload: reload,
            label: typeof label === "string" && label ? label : companyFieldCaption(text, columnId),
          }) : undefined }))
      }

      toast.success(text("Company updated"))
      setRefreshKey(k => k + 1)
    } catch (err: unknown) {
      if (err instanceof RefusedWrite) throw err
      // A thrown failure has no code, so the reader gets the neutral sentence for their language.
      console.error("Failed to update company:", { message: (err as Error)?.message })
      const message = serviceErrorText(language, fromThrown(err)) ?? text("Failed to update company")
      toast.error(message)
      throw new RefusedWrite(message)
    }
  }

  const handleCompanyDragEnd = async (result: { active: string; over: string | null; overColumn?: string }) => {
    if (!workspaceId) return

    const { active, over, overColumn } = result
    if (!over) return
    if (active === over) return

    const company = data.find(c => c.id === active)
    if (!company) return
    if (!canEditRow(company)) {
      toast.error(text("You don't have permission to edit companies"))
      return
    }

    // A drop lands on a column or on a card inside one; only a column id names the stage.
    const targetId = overColumn || boardData?.find(column => column.stage_id === over)?.stage_id
      || data.find(item => item.id === over)?.lifecycle_stage || over
    const target = boardData?.find(column => column.stage_id === (targetId ?? "null"))
    const targetStage = !targetId || targetId === "null" ? null : targetId
    if ((company.lifecycle_stage || null) === targetStage) return
    // A stage that is no longer offered keeps its companies visible, but the server would refuse a move into it.
    if (target && !target.available) {
      toast.error(text("This stage is no longer available. Choose an active stage."))
      return
    }
    const from = company.lifecycle_stage || "null"
    const to = targetStage ?? "null"
    const previous = boardData
    const fromWasUnavailable = boardData?.find(column => column.stage_id === from)?.available === false
    const moveQueryKey = boardQueryKeyRef.current
    const moveRequest = requestRef.current
    // Snapshot each affected column's loaded pages before the optimistic edit so both keep their depth.
    const targetPages = new Map<string, number>([
      [from, boardPagesRef.current.get(from) ?? 1],
      [to, boardPagesRef.current.get(to) ?? 1],
    ])
    // The card moves at once; the counts follow the move until the server's answer replaces them.
    const moved = { ...company, lifecycle_stage: targetStage } as Company
    setBoardData(columns => columns && columns.map(column =>
      column.stage_id === from ? { ...column, count: Math.max(0, column.count - 1), items: column.items.filter(item => item.id !== company.id) }
      : column.stage_id === to ? { ...column, count: column.count + 1, items: [moved, ...column.items] }
      : column))
    setData(rows => rows.map(row => row.id === company.id ? moved : row))

    try {
      // The card's own version: a newer change by someone else is refused (412), never overwritten.
      const { error } = await companiesService.update(active, {
        lifecycle_stage: targetStage
      }, workspaceId, companyVersion(company))
      if (error) {
        if (requestRef.current === moveRequest) {
          setBoardData(previous)
          setData(rows => rows.map(row => row.id === company.id ? company : row))
        }
        reportCompanyWriteError({ error, language, text, fallback: text("Failed to move company"),
          onReload: () => { quietRefresh.current = true; setRefreshKey(k => k + 1) } })
        return
      }
      toast.success(text("Moved {name} to {stage}", {
        name: company.name,
        stage: target ? (target.stage_id === "null" ? text("Unassigned") : target.label) : targetStage ?? text("Unassigned"),
      }))
    } catch (err) {
      if (requestRef.current === moveRequest) {
        setBoardData(previous)
        setData(rows => rows.map(row => row.id === company.id ? company : row))
      }
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to move company"))
      return
    }

    // Re-read only the two affected columns so untouched columns keep their cards and no full refresh runs.
    const query = boardQueryRef.current
    if (!query || boardQueryKeyRef.current !== moveQueryKey) return
    const request = requestRef.current
    const revision = ++stageSeqRef.current
    stageRevisionRef.current.set(from, revision)
    stageRevisionRef.current.set(to, revision)

    try {
      const result = await fetchBoardPages(query, {
        stages: [from, to],
        pagesByStage: targetPages,
        isStale: () => request !== requestRef.current
          || (stageRevisionRef.current.get(from) !== revision && stageRevisionRef.current.get(to) !== revision),
      })
      if (result.status === "stale") return
      if (result.status === "error") {
        toast.error(serviceErrorText(language, result.error) ?? text("The companies could not be loaded."))
        return
      }

      const returnedByStage = new Map(result.columns.map(column => [column.stage_id, column]))
      const appliedStages = new Set<string>()
      const updatedByStage = new Map<string, CompanyBoardColumn>()
      for (const stageId of [from, to]) {
        if (stageRevisionRef.current.get(stageId) !== revision) continue
        appliedStages.add(stageId)
        const refreshed = returnedByStage.get(stageId)
        if (refreshed) {
          updatedByStage.set(stageId, refreshed)
          boardPagesRef.current.set(stageId, result.loadedPages.get(stageId) ?? 1)
        } else if (stageId === from && fromWasUnavailable) {
          boardPagesRef.current.delete(stageId)
        }
      }
      if (appliedStages.size === 0) return

      setBoardData(current => {
        if (!current) return current
        const next: CompanyBoardColumn[] = []
        for (const column of current) {
          if (!appliedStages.has(column.stage_id)) {
            next.push(column)
            continue
          }
          const refreshed = updatedByStage.get(column.stage_id)
          if (refreshed) next.push(refreshed)
          else if (column.available) next.push(column)
          // A retired stage omitted by the server now has no matching companies and leaves the board.
        }
        return next
      })
      const refreshedItems = [...updatedByStage.values()].flatMap(column => column.items)
      const refreshedIds = new Set(refreshedItems.map(item => item.id))
      setData(rows => [
        ...rows.filter(row => {
          const stageId = row.lifecycle_stage || "null"
          if (refreshedIds.has(row.id)) return false
          if (updatedByStage.has(stageId)) return false
          if (appliedStages.has(stageId) && !returnedByStage.has(stageId) && stageId === from && fromWasUnavailable) return false
          return true
        }),
        ...refreshedItems,
      ])
    } catch (err) {
      if (request === requestRef.current) {
        toast.error(serviceErrorText(language, fromThrown(err)) ?? text("The companies could not be loaded."))
      }
    }
  }

  // More cards of one column, from the same query and order; the count stays the server's.
  const handleBoardLoadMore = async (stageId: string) => {
    const query = boardQueryRef.current
    const column = boardData?.find(item => item.stage_id === stageId)
    if (!query || !column?.next_page || loadingMoreStages.current.has(stageId)) return
    const nextPage = column.next_page
    const request = requestRef.current
    const revision = ++stageSeqRef.current
    stageRevisionRef.current.set(stageId, revision)
    loadingMoreStages.current.add(stageId)
    try {
      const { columns, error } = await companiesService.board({ ...query, page: nextPage, stages: [stageId] })
      if (request !== requestRef.current || stageRevisionRef.current.get(stageId) !== revision) return
      if (error) { toast.error(serviceErrorText(language, error) ?? text("The companies could not be loaded.")); return }
      const more = columns.find(item => item.stage_id === stageId)
      if (!more) return
      boardPagesRef.current.set(stageId, Math.max(boardPagesRef.current.get(stageId) ?? 1, nextPage))
      setBoardData(current => current && current.map(item => item.stage_id !== stageId ? item : {
        ...item, count: more.count, next_page: more.next_page,
        items: appendUniqueCompanies(item.items, more.items),
      }))
      setData(rows => appendUniqueCompanies(rows, more.items))
    } finally {
      loadingMoreStages.current.delete(stageId)
    }
  }

  const handleBulkDelete = async () => {
    if (!workspaceId) return
    try {
      const results = await Promise.all(selectedItems.map(c => companiesService.delete(c.id, workspaceId)))
      // A failed request comes back as `{ error }`; it never rejects, so counting rejections
      // alone would report every refused deletion as a success.
      const failed = results.filter(result => result.error).length
      if (failed > 0) {
        toast.error(text(failed > 1 ? "Failed to delete {count} companies" : "Failed to delete {count} company", {
          count: number(failed),
        }))
      }
      const succeeded = results.length - failed
      if (succeeded > 0) toast.success(text(succeeded > 1 ? "Deleted {count} companies" : "Deleted {count} company", {
        count: number(succeeded),
      }))
      clearSelection()
      setRefreshKey(k => k + 1)
    } catch (err) {
      console.error("[companies] Bulk delete failed:", err)
      toast.error(text("Failed to delete companies"))
    }
  }

  const bulkEditFields: BulkEditField[] = React.useMemo(() => [
    {
      id: "lifecycle_stage",
      label: text("Lifecycle Stage"),
      type: "select",
      options: lifecycleStages.map(s => ({ value: s.id, label: s.name })),
    },
    {
      id: "owner_id",
      label: text("Company Owner"),
      type: "select",
      options: owners.map(o => ({ value: o.clerk_user_id || o.id, label: `${o.first_name} ${o.last_name}`.trim() })),
    },
  ], [lifecycleStages, owners, text])

  const handleExportSlideOver = async (format: ExportFormat, columnIds: string[], scope: ExportScope) => {
    if (format !== "csv" && format !== "xlsx") {
      toast.info(text("Only CSV and Excel exports are supported"))
      return false
    }
    // A "selected" export must never widen quietly to the page on screen: the selection is
    // retired whenever the query changes, so an empty one means those rows are gone.
    if (scope === "selected" && selectedItems.length === 0) {
      toast.error(text("The selected companies are no longer on this page. Select them again to export."))
      return false
    }
    try {
      // The file is built on the server from the list's own query, so it holds every matching
      // row the reader may see, not only the page on screen.
      const { data: file, error } = await companiesService.export({
        search: debouncedSearch, baseView, ownerIds: ownerFilterIds, lifecycleStages: stageFilterIds,
        sortBy, sortDir, filter: filterBuild.document, summary: summaryFilter ?? undefined,
      }, {
        scope, format, columns: columnIds, ids: scope === "selected" ? selectedItems.map(c => c.id) : undefined,
        headerLanguage: language === "ar" ? "ar" : "en",
      })
      if (error) { toast.error(serviceErrorText(language, error)); return false }
      if (!file) return false
      const bytes = Uint8Array.from(atob(file.content_base64), c => c.charCodeAt(0))
      const url = URL.createObjectURL(new Blob([bytes], { type: file.content_type }))
      const link = document.createElement("a")
      link.href = url
      link.download = file.file_name
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(text(file.count === 1 ? "Exported {count} company" : "Exported {count} companies", {
        count: number(file.count),
      }))
      return true
    } catch (failure) {
      toast.error(serviceErrorText(language, fromThrown(failure)))
      return false
    }
  }

  const handleBulkEditUpdate = async (updates: Record<string, any>) => {
    if (!workspaceId) return { success: 0, failed: selectedItems.length }
    try {
      const results = await Promise.all(
        selectedItems.map(c => companiesService.update(c.id, updates as any, workspaceId))
      )
      // Same rule as delete: the service returns `{ error }` instead of rejecting.
      const failed = results.filter(result => result.error).length
      const succeeded = results.length - failed
      if (failed > 0) {
        toast.error(text(failed > 1 ? "Failed to update {count} companies" : "Failed to update {count} company", {
          count: number(failed),
        }))
      }
      if (succeeded > 0) {
        toast.success(text(succeeded > 1 ? "Updated {count} companies" : "Updated {count} company", {
          count: number(succeeded),
        }))
      }
      return { success: succeeded, failed }
    } catch (err) {
      toast.error(text("Failed to update companies"))
      console.error('[handleBulkEditUpdate]', err)
      return { success: 0, failed: selectedItems.length }
    }
  }

  const handleBulkAssign = async (ownerId: string, ownerName: string) => {
    if (!workspaceId) return
    try {
      const results = await Promise.all(
        selectedItems.map(c => companiesService.update(c.id, { owner_id: ownerId } as any, workspaceId))
      )
      const failed = results.filter(result => result.error).length
      if (failed > 0) {
        toast.error(text(failed > 1 ? "Failed to assign {count} companies" : "Failed to assign {count} company", {
          count: number(failed),
        }))
      }
      const succeeded = results.length - failed
      if (succeeded > 0) {
        toast.success(text(succeeded > 1 ? "Assigned {count} companies to {name}" : "Assigned {count} company to {name}", {
          count: number(succeeded), name: ownerName,
        }))
      }
      clearSelection()
      setRefreshKey(k => k + 1)
    } catch (err) {
      toast.error(text("Failed to assign companies"))
      console.error('[handleBulkAssign]', err)
      clearSelection()
    }
  }


  // An empty workspace is a different message from a query that matched nothing; the server's
  // unfiltered total is what tells them apart.
  const workspaceEmpty = listMeta.workspaceTotal === 0
    || (listMeta.workspaceTotal === undefined && listMeta.total === 0
      && activeFilterCount === 0 && activeTab === "all")


  const canSaveView = !savedViews.busy && unappliedFilters.length === 0

  return (
    <CrmPageLayout lang={language} dir={dir} className="h-full pb-0">
      <CrmPageHeader 
        title={text("Companies")} 
        icon={<Building2 className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {canCreate && (
              <Button
                onClick={() => setIsCreateSheetOpen(true)}
                className="h-9 bg-primary text-primary-foreground hover:bg-primary/90 font-bold px-4 gap-2 border-0 shadow-sm transition-all active:scale-95"
              >
                <span className="hidden sm:inline">{text("Add companies")}</span>
              </Button>
            )}
          </div>
        }
      >
        <CrmTabs 
          items={tabItems} 
          activeTab={activeTab} 
          onTabChange={(id) => { if (!savedViews.busy) { clearSelection(); savedViews.select(id) } }}
          onTabClose={handleCloseTab}
          onAddTab={handleAddTab}
          addDisabled={!canSaveView || !savedViews.sharing?.can_create_private}
          onReorder={(items) => {
            void savedViews.reorder(items.map(i => i.id).filter(id => !isSystemCompanyView(id)))
          }}
          onRenameTab={(id, newName) => {
            if (isSystemCompanyView(id)) {
              setTabLabels(prev => ({ ...prev, [id]: newName }))
              toast.success(text('View renamed to "{name}"', { name: newName }))
              return
            }
            const view = displayedView(id)
            if (view?.can_edit) void savedViews.update(view, { name: newName })
          }}
          onColorChangeTab={(id, color) => {
            // The open saved view keeps its color in its definition; Save changes stores it.
            if (savedViews.active?.id === id && activeTab === id) setViewColor(color)
            else setTabColors(prev => ({ ...prev, [id]: color }))
            toast.success(text("Color updated"))
          }}
          className="ml-0"
          language={language}
          dir={dir}
        />
      </CrmPageHeader>

      {(hiddenTabs.length > 0 || tablePrefs.loadError || tablePrefs.saveError) && (
        <div className="px-4 pt-2 flex flex-wrap items-center gap-2 text-xs" aria-label={text("Table settings")}>
          {(tablePrefs.loadError || tablePrefs.saveError) && (
            <div role="alert" className="text-destructive flex items-center gap-2">
              <span>
                {tablePrefs.loadError
                  ? text("Your table settings could not be loaded. Changes are not saved until they load.")
                  : text("Your table settings could not be saved.")}
              </span>
              {tablePrefs.loadError && (
                <button type="button" className="underline font-medium" onClick={tablePrefs.retry}>{text("Retry")}</button>
              )}
            </div>
          )}
          {hiddenTabs.map(id => {
            const tab = systemTabs.find(item => item.id === id)
            return tab ? (
              <Button key={id} size="sm" variant="ghost" disabled={tablePrefs.saving}
                onClick={() => { void tablePrefs.save({ hidden_tabs: hiddenTabs.filter(item => item !== id) }) }}>
                {text("Show {name}", { name: tabLabels[id] || tab.label })}
              </Button>
            ) : null
          })}
        </div>
      )}

      {(savedViews.active || savedViews.error) && (
        <div className="px-4 pt-2 flex flex-wrap items-center gap-2 text-xs" aria-label={text("Saved views")}>
          {savedViews.error && (
            <div role="alert" className="text-destructive flex items-center gap-2">
              <span>{serviceErrorText(language, savedViews.error)}</span>
              <button type="button" className="underline font-medium" onClick={() => { void savedViews.reload() }}>
                {text("Retry")}
              </button>
            </div>
          )}
          {savedViews.active && (
            <div className="flex flex-wrap items-center gap-2">
              {viewRestoreGap && (
                <span role="alert" className="text-destructive font-medium">
                  {text("This view has conditions the filter panel cannot show. Reload it or save your filters as a new view.")}
                </span>
              )}
              {savedViews.dirty && !viewRestoreGap && (
                <span role="status" className="rounded-full bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                  {text("Unsaved view changes")}
                </span>
              )}
              {savedViews.conflict && (
                <span role="alert" className="text-destructive font-medium">
                  {text("This view changed. Reload it or save your draft as a new view.")}
                </span>
              )}
              {savedViews.dirty && savedViews.active.can_edit && (
                <Button
                  size="sm"
                  disabled={!canSaveView || savedViews.conflict || viewRestoreGap}
                  onClick={() => { if (savedViews.active) void savedViews.update(savedViews.active, { definition: viewDefinition }) }}
                >
                  {text("Save changes")}
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={!canSaveView || !savedViews.sharing?.can_create_private} onClick={handleAddTab}>
                {text("Save as new")}
              </Button>
              {(savedViews.dirty || savedViews.conflict) && (
                <Button size="sm" variant="outline" disabled={savedViews.busy} onClick={savedViews.discard}>
                  {text(savedViews.conflict || viewRestoreGap ? "Reload view" : "Discard")}
                </Button>
              )}
              {savedViews.active.can_edit && (
                <Button size="sm" variant="outline" disabled={savedViews.busy} onClick={() => setViewDialog({ view: savedViews.active! })}>
                  {text("Manage saved view")}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Table surface: search/filter toolbar + scrolling table body + pagination.
          Mirrors the Contacts page layout so the pagination footer stays inside the
          viewport instead of being pushed below the fold. */}
      <div className="flex flex-col flex-1 min-h-0 border border-border rounded-xl overflow-hidden mx-2 mt-2 mb-2 bg-background shadow-sm">
      <CrmFilterBar 
        placeholder="Search companies..." 
        searchValue={filters.search}
        onSearchChange={updateSearch}
        activeFilters={activeFilters}
        onClearAll={clearAll}
        activeFilterCount={activeFilterCount}
        onAdvancedFilterClick={() => setSidebarOpen(true)}
        pinnedFilterIds={pinnedFilterIds}
        onAddPinnedFilter={addPinnedFilter}
        onRemovePinnedFilter={removePinnedFilter}
        moreFilters={COMPANY_MORE_FILTERS}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onEditColumnsClick={() => setColumnEditorOpen(true)}
        onExportClick={canExport ? () => setExportOpen(true) : undefined}
        tableSettings={tableSettings}
        onTableSettingsChange={saveTableSettings}
        language={language}
        dir={dir}
      />

      {unappliedFilters.length > 0 && (
        // The server only receives conditions with a catalog field, so these are named here instead.
        <div className="flex items-center gap-2 px-4 py-1.5 text-[11px] font-medium text-muted-foreground bg-muted/40 border-b border-border">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-badge-warning-text" />
          <span>
            {text("Not applied by the server: {filters}. These conditions are not sent, so the list and its counts ignore them until their data source exists.", { filters: unappliedFilters.join(", ") })}
          </span>
        </div>
      )}

      <CrmPageContent
        inlinePanel={
          <>{selectedCompany && <RecordPreviewPanel
            recordType="company"
            recordId={selectedCompany?.id || null}
            open={!!selectedCompany}
            onOpenChange={(open) => !open && setSelectedCompany(null)}
            onSuccess={() => setRefreshKey(k => k + 1)}
            language={language}
            dir={dir}
            canEditRecord={canEditRow}
          />}</>
        }
      >
      <div className="flex-1 min-h-0 flex flex-col">
          {!isMockMode && realtimeStatus !== "connected" && (
            <p role="status" className="px-5 py-2 text-xs text-muted-foreground">{text(realtimeStatus === "revoked" ? "Live access changed. Reloading authorized data." : "Live updates are reconnecting.")}</p>
          )}
          {realtimePending && refreshBlocked && <p role="status" className="px-5 py-2 text-xs text-primary">{text("Updates available. Close the editor or preview to refresh.")}</p>}
          {isLoading ? (
              <CrmTableSkeleton columnCount={visibleColumnIds.length - 1} rowCount={10} />
            ) : loadError ? (
              <div className="p-6">
                <EmptyState 
                  variant="fancy"
                  title={text("Couldn't load companies")} 
                  description={serviceErrorText(language, loadError) ?? undefined} 
                  icon={AlertTriangle} 
                  actionLabel={text("Retry")}
                  onAction={() => setRefreshKey(k => k + 1)}
                />
              </div>
            ) : workspaceEmpty ? (
               <div className="p-6">
                  <EmptyState 
                    variant="fancy"
                    title={text("No companies yet")} 
                    description={text("Add your first company to start organizing your accounts.")} 
                    icon={Building2} 
                    actionLabel={text("Create company")}
                    onAction={() => setIsCreateSheetOpen(true)}
                  />
               </div>
            ) : data.length === 0 ? (
               <div className="p-6">
                  <EmptyState 
                    variant="fancy"
                    title={text("No companies found")} 
                    description={text("We couldn't find any companies matching your criteria. Try adjusting your filters or search query.")} 
                    icon={Building2} 
                    actionLabel={text("Clear Filters")}
                    onAction={clearAll}
                  />
               </div>
            ) : (
              <div key={viewMode} className="flex-1 flex flex-col min-h-0 animate-in fade-in slide-in-from-bottom-2 duration-200">
                {viewMode === "table" ? (
                  <div className="flex flex-col flex-1 min-h-0">
                    <SummaryStatsBar
                      data={data}
                      stats={companyStats}
                      activeFilter={summaryFilter}
                      onFilterChange={handleSummaryChange}
                    />
                    <CrmDataTable 
                      key={`companies-table-${columnVersion}-${tablePrefs.ready ? "prefs" : "defaults"}`}
                      columns={tableColumns} 
                      data={data}
                      onRowClick={handleRowClick}
                      onUpdateCell={handleUpdateCell}
                      canEditRow={canEditRow}
                      onEditingChange={setInlineEditing}
                      entityName="company"
                      selectedIds={selectedIds}
                      onToggleOne={toggleOne}
                      tableSettings={tableSettings}
                      onHistoryClick={(company) => {
                        setHistoryCompany(company)
                        setHistoryPanelOpen(true)
                      }}
                      sorting={sorting}
                      onSortingChange={setSorting}
                      serverPagination={serverPagination}
                      language={language}
                      dir={dir}
                    />
                  </div>
                ) : (
                  <CrmBoardView
                    data={data}
                    columns={boardColumns}
                    groupField="lifecycle_stage"
                    onItemClick={(company: Company) => setSelectedCompany(company)}
                    renderCard={(company: Company) => (
                      <>
                        <div className="flex justify-between items-start mb-2 mr-6">
                          <h4 className="text-[14px] font-bold text-primary hover:underline leading-tight truncate">
                            {company.name}
                          </h4>
                        </div>

                        <div className="space-y-1.5 text-[12px] text-muted-foreground font-medium">
                          <div className="flex items-center gap-1.5">
                            {text("Domain:")} {company.domain || text("No domain")}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {text("Industry:")} {company.industry || text("No industry")}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-muted-foreground">{text("Owner:")}</span>
                            <span className="truncate">{company.owner ? `${company.owner.first_name} ${company.owner.last_name || ''}`.trim() : text("Unassigned")}</span>
                          </div>
                          <div className="flex items-center gap-1.5 border-t border-border pt-1.5 mt-1.5">
                            <span className="text-muted-foreground">{text("Created:")}</span>
                            <CrmDateCell date={company.created_at} className="inline-block" language={language} />
                          </div>
                        </div>
                      </>
                    )}
                    onDragEnd={handleCompanyDragEnd}
                    renderFooter={(items: Company[], column: BoardColumn) => {
                      const total = column.count ?? items.length
                      const remaining = total - items.length
                      return (
                        <>
                          <div className="flex items-center justify-between px-1 py-1 text-[12px]">
                            <span className="font-medium text-muted-foreground">{text("companies")}</span>
                            <span className="font-bold text-foreground tabular-nums">{number(total)}</span>
                          </div>
                          {column.nextPage != null && remaining > 0 && (
                            <button type="button" onClick={() => { void handleBoardLoadMore(column.id) }}
                              className="mt-1 w-full rounded-md border border-border/60 py-1 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground">
                              {text("Show {count} more", { count: number(remaining) })}
                            </button>
                          )}
                        </>
                      )
                    }}
                    language={language}
                    dir={dir}
                  />
                )}
              </div>
            )}
          </div>
        </CrmPageContent>
      </div>

      <CrmFilterSidebar
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        filters={filters}
        config={sidebarConfig}
        onToggleProperty={handleToggleProperty}
        onUpdateNumber={updateNumber}
        onUpdateText={(id, value) => setProperty(id, value ? [value] : [])}
        onUpdateDate={updateDateRange}
        onClearAll={clearAll}
        onAddAdvancedFilter={addAdvancedFilter}
        onRemoveAdvancedFilter={removeAdvancedFilter}
        activeFilterCount={activeFilterCount}
        unavailableConfig={unavailableFilters}
        language={language}
        dir={dir}
      />

      <CrmColumnEditor 
        open={columnEditorOpen}
        onOpenChange={setColumnEditorOpen}
        columns={allColumnOptions}
        propertyGroups={propertyGroups}
        onSave={handleColumnSave}
        title="Edit columns"
        description="Choose which columns to show in your table and their order."
        language={language}
        dir={dir}
      />

      {isCreateSheetOpen && <CreateCompanySheet
        open={isCreateSheetOpen} 
        onOpenChange={setIsCreateSheetOpen} 
        onCompanyCreated={loadCompanies}
      />}

      {count > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
          <BulkActionToolbar
            count={count}
            entityName="company"
            onDelete={handleBulkDelete}
            onAssignOwner={handleBulkAssign}
            onExport={canExport ? () => setExportOpen(true) : undefined}
            onEdit={() => setBulkEditOpen(true)}
            onCreateTask={() => setCreateTaskOpen(true)}
            onClear={clearSelection}
            members={owners.map(o => ({ id: o.clerk_user_id || o.id, name: `${o.first_name} ${o.last_name}`.trim() }))}
            language={language}
            dir={dir}
          />
        </div>
      )}

      {bulkEditOpen && <BulkEditSheet
        open={bulkEditOpen}
        onClose={() => setBulkEditOpen(false)}
        onSaved={() => { clearSelection(); setRefreshKey(k => k + 1) }}
        entityName="company"
        count={count}
        fields={bulkEditFields}
        onBulkUpdate={handleBulkEditUpdate}
        language={language}
        dir={dir}
      />}

      {selectedItems.length > 0 && workspaceId && (
        <TaskEditorSheet
          open={createTaskOpen}
          onClose={() => setCreateTaskOpen(false)}
          onSaved={() => { clearSelection(); setRefreshKey(k => k + 1) }}
          entityType="company"
          entityId={selectedItems[0]?.id || ""}
          workspaceId={workspaceId}
        />
      )}

      <ExportSlideOver
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel="Companies"
        columns={exportColumns}
        formats={["csv", "xlsx"]}
        totalCount={listMeta.workspaceTotal ?? listMeta.total}
        filteredCount={listMeta.total}
        selectedCount={count}
        hasActiveFilter={activeFilterCount > 0}
        onExport={handleExportSlideOver}
        language={language}
        dir={dir}
      />

      {historyPanelOpen && <PropertyHistoryPanel
        entityType="company"
        entityId={historyCompany?.id || null}
        entityTitle={historyCompany?.name}
        open={historyPanelOpen}
        onOpenChange={setHistoryPanelOpen}
      />}
      {viewDialog && (
        <SavedViewDialog
          view={viewDialog.view}
          options={savedViews.sharing}
          language={language}
          dir={dir}
          busy={savedViews.busy}
          onClose={() => setViewDialog(null)}
          onSave={(meta) => (
            viewDialog.view
              ? savedViews.update(viewDialog.view, meta)
              : savedViews.create({ ...meta, resource: "companies", definition: viewDefinition })
          )}
        />
      )}

      {deleteView && (
        <Dialog open onOpenChange={(open) => { if (!open && !savedViews.busy) setDeleteView(null) }}>
          <DialogContent dir={dir} className="sm:max-w-md text-start">
            <DialogHeader>
              <DialogTitle>{text("Delete saved view")}</DialogTitle>
              <DialogDescription>
                {text('Are you sure you want to delete "{name}"?', { name: deleteView.name })}
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" disabled={savedViews.busy} onClick={() => setDeleteView(null)}>
                {text("Cancel")}
              </Button>
              <Button
                variant="destructive"
                disabled={savedViews.busy}
                onClick={async () => { if (await savedViews.remove(deleteView)) setDeleteView(null) }}
              >
                {text("Delete")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <CompanyConflictCompareHost language={language} dir={dir} />
    </CrmPageLayout>
  )
}
