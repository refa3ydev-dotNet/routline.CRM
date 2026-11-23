"use client"

import * as React from "react"
import { ColumnDef, SortingState } from "@tanstack/react-table"
import { CrmDataTable } from "@/components/crm/CrmDataTable"
import { getCompanyColumns } from "./columns"
import { ChevronDown, RotateCcw, Copy, Building2, History, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { exportToCSV } from "@/lib/utils"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { logAudit } from "@/lib/audit"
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
const BOARD_LIMIT = 500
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
import { DateRangeFilter } from "@/hooks/use-crm-filters"
import { propertiesToGroups, propertiesToColumnDefs } from "@/lib/crm-properties"
import { useProperties } from "@/hooks/use-properties"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { usePanelCards } from "@/hooks/use-panel-cards"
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

import { companiesService } from "@/services/companies"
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
import { useDebounce } from "@/hooks/use-debounce"
import { usePermissions } from "@/hooks/use-permissions"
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
  const { workspaceId, userRole, user, loading: authLoading } = useAuth()
  const { canCreate, canEdit } = usePermissions()
  const { properties } = useProperties("company")
  const { tableSettings, saveTableSettings } = usePanelCards("companies")

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])
  // The CRM lookup needs companies:view only, unlike the governed settings endpoint, so the board,
  // the filters, and the inline stage picker keep working without settings.objects:view.
  const { stages: lifecycleStages, error: lifecycleError, loading: lifecycleLoading } = useLifecycleStages("company")

  const boardColumns = React.useMemo(() => {
    return [
      ...lifecycleStages.map(s => ({
        id: s.id,
        label: s.name,
        color: s.color,
      })),
      { id: "null", label: text("Unassigned"), color: "var(--stage-slate-light)" }
    ]
  }, [lifecycleStages, text])

  const [activeTab, setActiveTab] = React.useState("all")
  const [tabColors, setTabColors] = React.useState<Record<string, string>>({})
  const [tabLabels, setTabLabels] = React.useState<Record<string, string>>({})
  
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
  } = useCrmFilters(
    ["owner", "createDate", "lastActivityDate", "lifecycle_stage"], 
    "companies-pinned-filters",
    activeTab
  )
  const debouncedSearch = useDebounce(filters.search, 300)

  const [openTabIds, setOpenTabIds] = React.useState(["all", "my", "new-today"])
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
  const baseView: CompanyBaseView =
    activeTab === "my" ? "mine" : activeTab === "new-today" ? "new_today" : "all"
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
  const requestLimit = isBoard ? BOARD_LIMIT : pageSize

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

  const [visibleColumnIds, setVisibleColumnIds] = React.useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('crm_company_visible_columns')
      if (saved) {
        try {
          const parsed: string[] = JSON.parse(saved)
          return [...new Set(parsed)]
        } catch { return DEFAULT_COMPANY_COLUMNS }
      }
    }
    return DEFAULT_COMPANY_COLUMNS
  })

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

  const [frozenCount, setFrozenCount] = React.useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('crm_company_frozen_columns')
      return saved ? parseInt(saved) : 0
    }
    return 0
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
    setVisibleColumnIds(uniqueIds)
    setFrozenCount(newFrozenCount)
    setColumnVersion(v => v + 1)
    localStorage.setItem('crm_company_visible_columns', JSON.stringify(uniqueIds))
    localStorage.setItem('crm_company_frozen_columns', newFrozenCount.toString())
    toast.success(text("Columns updated successfully"))
  }

  const loadCompanies = React.useCallback(async () => {
    setRefreshKey(k => k + 1)
  }, [])

  // One request per query change; only the newest may write the list.
  React.useEffect(() => {
    // Without a workspace there is no authorized query to run; the auth effect above sends the
    // user to the login page instead of this list showing an empty result.
    if (!workspaceId) return

    const request = ++requestRef.current
    async function fetchCompanies() {
      setIsLoading(true)
      try {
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
      sortBy, sortDir, refreshKey, isBoard, setPage, filterBuild.document, summaryFilter])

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
  const tabItems = openTabIds.map(id => {
    const standardTab = [
      { id: "all", label: text("All companies"), closable: false },
      { id: "my", label: text("My companies"), closable: true },
      { id: "new-today", label: text("New today"), closable: true },
    ].find(t => t.id === id);

    if (standardTab) {
      return { 
        ...standardTab, 
        label: tabLabels[id] || standardTab.label,
        color: tabColors[id],
        count: scopeCounts[id] ?? (activeTab === id ? listMeta.total : undefined)
      };
    }

    // Custom views
    return {
      id,
      label: tabLabels[id] || id,
      color: tabColors[id],
      count: undefined,
      closable: true
    };
  })

  // The pager describes the whole server result, so it is wired to the query rather than to
  // the rows currently rendered.
  const serverPagination = React.useMemo(() => ({
    page: isBoard ? 1 : page,
    pageSize: requestLimit,
    total: listMeta.total,
    onPageChange: setPage,
    onPageSizeChange: handlePageSizeChange,
  }), [isBoard, page, requestLimit, listMeta.total, setPage, handlePageSizeChange])

  const handleAddTab = () => {
    const name = prompt(text("Enter view name:"))
    if (!name) return
    const id = name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now()
    setOpenTabIds([...openTabIds, id])
    setTabLabels(prev => ({ ...prev, [id]: name }))
    setActiveTab(id)
  }

  const handleCloseTab = (id: string) => {
    const newOpenTabs = openTabIds.filter(tid => tid !== id);
    setOpenTabIds(newOpenTabs);
    if (activeTab === id) {
      setActiveTab(newOpenTabs[0] || "all");
    }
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

  const handleUpdateCell = async (company: Company, columnId: string, value: string | number | boolean | null) => {
    if (!canEdit) {
      toast.error(text("You don't have permission to edit companies"))
      return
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

      const { error } = await companiesService.update(company.id, updates, workspaceId)
      if (error) {
        // The toast is the only report of a refused edit: keep the conflict's meaning and its language
        // instead of throwing the transport's English sentence away for a generic one.
        toast.error(serviceErrorText(language, error) ?? text("Failed to update company"))
        return
      }

      toast.success(text("Company updated"))
      setRefreshKey(k => k + 1)
    } catch (err: unknown) {
      // A thrown failure has no code, so the reader gets the neutral sentence for their language.
      console.error("Failed to update company:", { message: (err as Error)?.message })
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to update company"))
    }
  }

  const handleCompanyDragEnd = async (result: { active: string; over: string | null; overColumn?: string }) => {
    if (!canEdit) {
      toast.error(text("You don't have permission to edit companies"))
      return
    }
    if (!workspaceId) return

    const { active, over, overColumn } = result
    if (!over) return
    if (active === over) return

    const company = data.find(c => c.id === active)
    if (!company) return

    const targetStage = (overColumn || over) === "null" ? null : (overColumn || over)
    if (company.lifecycle_stage === targetStage) return

    const previousStage = company.lifecycle_stage

    // Optimistic update
    setRefreshKey(k => k + 1)

    try {
      const { error } = await companiesService.update(active, {
        lifecycle_stage: targetStage
      }, workspaceId)
      if (error) throw error
      
      toast.success(text("Moved {name} to {stage}", {
        name: company.name,
        stage: targetStage === null ? text("Unassigned") : targetStage,
      }))
    } catch (err) {
      setRefreshKey(k => k + 1)
      toast.error(text("Failed to move company"))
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

  const handleBulkExport = () => {
    const exportData = selectedItems.map(c => ({
      "Name": c.name,
      "Domain": c.domain,
      "Industry": c.industry,
      "Lifecycle Stage": c.lifecycle_stage,
    }))
    exportToCSV(exportData, `companies-export-${Date.now()}.csv`)
    if (workspaceId) {
      logAudit({
        workspace_id: workspaceId,
        action: 'Export',
        category: 'Company',
        subcategory: 'Companies Exported',
        source: 'web',
        modifiedBy: user,
      })
    }
    toast.success(text(count > 1 ? "Exported {count} companies" : "Exported {count} company", {
      count: number(count),
    }))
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

  const handleExportSlideOver = (format: ExportFormat, columnIds: string[], scope: ExportScope) => {
    if (format !== "csv") {
      toast.info(text("Only CSV export is supported in this client-side build"))
    }
    // A "selected" export must never widen quietly to the page on screen: the selection is
    // retired whenever the query changes, so an empty one means those rows are gone.
    const source = scope === "selected" ? selectedItems : data
    if (source.length === 0) {
      toast.error(scope === "selected"
        ? text("The selected companies are no longer on this page. Select them again to export.")
        : text("Nothing to export"))
      return
    }
    if (scope !== "selected" && listMeta.total > source.length) {
      // The file is assembled in the browser from the rows on screen, so say which rows it holds.
      toast.info(text("Exporting the {count} rows loaded on this page of {total}. A full server export is not available yet.", {
        count: number(source.length), total: number(listMeta.total),
      }))
    }
    const labelOf = (id: string) => exportColumns.find(c => c.id === id)?.label || id
    const fieldMap: Record<string, (c: Company) => unknown> = {
      name: (c) => c.name,
      industry: (c) => c.industry,
      size: (c) => c.size,
      owner: (c) => c.owner ? `${c.owner.first_name ?? ""} ${c.owner.last_name ?? ""}`.trim() : "",
      phone: (c) => c.phone,
      lifecycle_stage: (c) => c.lifecycle_stage,
      createDate: (c) => c.created_at,
    }
    const exportData = source.map((c) => {
      const row: Record<string, unknown> = {}
      for (const id of columnIds) {
        const accessor = fieldMap[id]
        row[labelOf(id)] = accessor ? accessor(c) : ""
      }
      return row
    })
    const date = new Date().toISOString().slice(0, 10)
    exportToCSV(exportData, `companies_${date}.csv`)
    if (workspaceId) {
      logAudit({
        workspace_id: workspaceId,
        action: 'Export',
        category: 'Company',
        subcategory: 'Companies Exported',
        source: 'web',
        modifiedBy: user,
      })
    }
    toast.success(text(exportData.length > 1 ? "Exported {count} companies" : "Exported {count} company", {
      count: number(exportData.length),
    }))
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
          onTabChange={setActiveTab}
          onTabClose={handleCloseTab}
          onAddTab={handleAddTab}
          onReorder={(items) => setOpenTabIds(items.map(i => i.id))}
          onRenameTab={(id, newName) => {
            setTabLabels(prev => ({ ...prev, [id]: newName }))
            toast.success(text('View renamed to "{name}"', { name: newName }))
          }}
          onColorChangeTab={(id, color) => {
            setTabColors(prev => ({ ...prev, [id]: color }))
            toast.success(text("Color updated"))
          }}
          className="ml-0"
          language={language}
          dir={dir}
        />
      </CrmPageHeader>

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
        onExportClick={() => setExportOpen(true)}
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
          />}</>
        }
      >
      <div className="flex-1 min-h-0 flex flex-col">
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
                      key={`companies-table-${columnVersion}`}
                      columns={tableColumns} 
                      data={data}
                      onRowClick={handleRowClick}
                      onUpdateCell={handleUpdateCell}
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
            onExport={() => setExportOpen(true)}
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
        totalCount={listMeta.total}
        filteredCount={data.length}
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
    </CrmPageLayout>
  )
}
