"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { AlertTriangle, Handshake } from "lucide-react"
import { toast } from "sonner"
import type { SortingState } from "@tanstack/react-table"

import { getDealColumns } from "./columns"
import { DealsPageHeader } from "./DealsPageHeader"
import { DealsTableView } from "./DealsTableView"
import { DealsBoardView } from "./DealsBoardView"
import type { CardAction } from "@/components/crm/CrmBoardView"
import type { CrmServerPagination } from "@/components/crm/CrmDataTable"
import { EmptyState } from "@/components/shared/EmptyState"
import { CrmPageLayout, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { CrmFilterBar } from "@/components/crm/CrmFilterBar"
import { CrmFilterSidebar, SidebarFilterConfig } from "@/components/crm/CrmFilterSidebar"
import { CrmColumnEditor } from "@/components/crm/CrmColumnEditor"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import type { BulkEditField } from "@/components/crm/BulkEditSheet"
import { ExportSlideOver, ExportColumn, ExportFormat, ExportScope } from "@/components/crm/ExportSlideOver"

import { useCrmFilters } from "@/hooks/use-crm-filters"
import { useDealsActiveFilters } from "@/hooks/use-deals-active-filters"
import { useDealsColumnOptions } from "@/hooks/use-deals-column-options"
import { useDebounce } from "@/hooks/use-debounce"
import { useAuth } from "@/hooks/use-auth"
import { usePermissions } from "@/hooks/use-permissions"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { useProperties } from "@/hooks/use-properties"
import { usePipelines } from "@/hooks/use-pipelines"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

import { authService } from "@/services/auth"
import {
  dealsService,
  type DealBaseView,
  type DealListMeta,
  type DealSummary,
  type DealBulkResult,
  type DealFilters,
  type DealCurrencyTotals,
} from "@/services/deals"
import { Deal, Profile, ServiceError } from "@/lib/types/crm"
import { DEAL_MORE_FILTERS } from "@/lib/filter-data"
import { propertiesToGroups, propertiesToColumnDefs } from "@/lib/crm-properties"
import { applicationText, formatCount, dealStageLabel } from "@/lib/application-i18n"
import { serviceErrorText, toServiceError, fromThrown } from "@/lib/service-error"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import type { RealtimeStatus } from "@/lib/realtime-client"
import { isMockMode } from "@/lib/api-mode"
import { useSavedDealViews, isSystemDealView } from "@/hooks/use-saved-deal-views"
import { decodeDealDefinition, encodeDealDefinition, type SavedDealDefinition } from "@/lib/saved-deal-view"
import type { SavedView } from "@/services/saved-views"
import { SavedViewDialog } from "./SavedViewDialog"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { Button } from "@/components/ui/button"

const CreateDealSheet = dynamic(
  () => import("./create-deal-sheet").then(mod => ({ default: mod.CreateDealSheet })),
  { ssr: false }
)
const RecordPreviewPanel = dynamic(
  () => import("@/components/crm/RecordPreviewPanel").then(mod => ({ default: mod.RecordPreviewPanel })),
  { ssr: false }
)
const PropertyHistoryPanel = dynamic(
  () => import("@/components/crm/PropertyHistoryPanel").then(mod => ({ default: mod.PropertyHistoryPanel })),
  { ssr: false }
)
const BulkEditSheet = dynamic(
  () => import("@/components/crm/BulkEditSheet").then(mod => ({ default: mod.BulkEditSheet })),
  { ssr: false }
)
const TaskEditorSheet = dynamic(
  () => import("@/components/activities/TaskEditorSheet").then(mod => ({ default: mod.TaskEditorSheet })),
  { ssr: false }
)

const DEFAULT_PAGE_SIZE = 25
// The table's board-mode request limit stays part of the query key; the server board fetches
// its own cap of cards per column (BOARD_ITEMS_PER_STAGE) while counts and totals cover
// every row of the column.
const BOARD_LIMIT = 200
const BOARD_ITEMS_PER_STAGE = 20
const UNCOUNTED = "—"

const SORTABLE_COLUMNS: Record<string, string> = {
  title: "title",
  stage: "stage",
  amount: "amount",
  closeDate: "close_date",
  close_date: "close_date",
  owner: "owner",
  createDate: "created_at",
  created_at: "created_at",
  probability: "probability",
  updated_at: "updated_at",
}

const STAGE_CATEGORY_COLORS: Record<string, string> = {
  won: "hsl(var(--stage-emerald, 142 71% 45%))",
  lost: "hsl(var(--stage-red, 0 84% 60%))",
  open: "hsl(var(--stage-blue, 217 91% 60%))",
}

function formatLocalDate(d: Date): string {
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const DEFAULT_VISIBLE_COLUMNS = [
  "select", "title", "stage", "amount", "closeDate", "owner", "createDate"
]
const SYSTEM_TABS = [
  { id: "all", label: "All deals", closable: false },
  { id: "my", label: "My deals", closable: false },
  { id: "won", label: "Closed won", closable: false },
  { id: "lost", label: "Closed lost", closable: false },
]

export default function DealsPage() {
  const { workspaceId, user } = useAuth()
  return <DealsWorkspacePage key={`${workspaceId}:${user?.id}`} />
}

function DealsWorkspacePage() {
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => applicationText(language, value, params),
    [language]
  )
  const number = React.useCallback(
    (value: number) => formatCount(language, value),
    [language]
  )

  const router = useRouter()
  const { workspaceId, user, loading: authLoading } = useAuth()
  const { canCreate, canEdit } = usePermissions()
  const { properties, loading: propertiesLoading } = useProperties("deal")
  const { tableSettings, saveTableSettings } = usePanelCards("deals")

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  // Pipelines state
  const [pipelineSelection, setPipelineSelection] = React.useState<{ workspaceId: string | null; id: string }>({ workspaceId, id: "" })
  const selectedPipelineId = pipelineSelection.workspaceId === workspaceId ? pipelineSelection.id : ""
  const { pipelines, activePipeline, stages: pipelineStages, loading: pipelinesLoading, error: pipelinesError, reload: reloadPipelines } = usePipelines(selectedPipelineId || undefined)

  // Deals state
  const [dealData, setDealData] = React.useState<Deal[]>([])
  const [listMeta, setListMeta] = React.useState<DealListMeta>({ page: 1, limit: DEFAULT_PAGE_SIZE, total: 0 })
  const [summaryData, setSummaryData] = React.useState<DealSummary | null>(null)
  // Server board figures per stage: whole-column count and totals plus the next unloaded list
  // page, so a header number never depends on how many cards happen to be rendered.
  const [boardStats, setBoardStats] = React.useState<
    Record<string, { count: number; totals: DealCurrencyTotals[]; nextPage: number | null }>
  >({})
  const [loadError, setLoadError] = React.useState<ServiceError | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const quietRefresh = React.useRef<string | null>(null)
  const [realtimeStatus, setRealtimeStatus] = React.useState<RealtimeStatus>('connecting')
  const [realtimePending, setRealtimePending] = React.useState(false)
  const [inlineEditing, setInlineEditing] = React.useState(false)
  const [activeMoves, setActiveMoves] = React.useState(0)
  const loadedBoardPages = React.useRef(new Map<string, number>())
  const [ownerResult, setOwnerResult] = React.useState<{ workspaceId: string; data: Profile[] } | null>(null)
  const owners = React.useMemo(() => ownerResult?.workspaceId === workspaceId ? ownerResult.data : [], [ownerResult, workspaceId])

  // Views & Tabs state
  const [activeTab, setActiveTab] = React.useState("all")
  const [savedBaseView, setSavedBaseView] = React.useState<DealBaseView>('all')
  const [viewDialog, setViewDialog] = React.useState<{ view?: SavedView } | null>(null)
  const [deleteView, setDeleteView] = React.useState<SavedView | null>(null)
  const [viewMode, setViewMode] = React.useState<"table" | "board">("board")
  const [summaryFilter, setSummaryFilter] = React.useState<string | null>(null)

  // Sheet dialog states
  const [selectedDeal, setSelectedDeal] = React.useState<Deal | null>(null)
  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [createTaskOpen, setCreateTaskOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [historyDeal, setHistoryDeal] = React.useState<Deal | null>(null)
  const [historyPanelOpen, setHistoryPanelOpen] = React.useState(false)
  const [columnVersion, setColumnVersion] = React.useState(0)

  // Filters hook
  const {
    filters,
    replaceFilters,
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
    ["owner", "stage", "closeDate"],
    undefined,
    activeTab
  )

  const debouncedSearch = useDebounce(filters.search, 300)

  // Column visibility state
  const [, setFrozenCount] = React.useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('crm_deal_frozen_count')
      return saved ? parseInt(saved, 10) : 1
    }
    return 1
  })

  const [visibleColumnIds, setVisibleColumnIds] = React.useState<string[]>(DEFAULT_VISIBLE_COLUMNS)

  // Load owners (Profiles)
  React.useEffect(() => {
    if (!workspaceId) return
    const controller = new AbortController()
    async function load() {
      try {
        const { data: profileList } = await authService.listProfiles(workspaceId!)
        if (!controller.signal.aborted && profileList) setOwnerResult({ workspaceId: workspaceId!, data: profileList })
      } catch {
        // Expected in standalone mode
      }
    }
    load()
    return () => controller.abort()
  }, [workspaceId])

  // Sorting & Paging setup
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "createDate", desc: true }])
  const sortKey = SORTABLE_COLUMNS[sorting[0]?.id ?? ""]
  const sortBy = sortKey ?? "created_at"
  const sortDir: "asc" | "desc" = sortKey && sorting[0] && !sorting[0].desc ? "asc" : "desc"

  const pageSize = typeof tableSettings?.pagination === "number" ? tableSettings.pagination : DEFAULT_PAGE_SIZE
  const isBoard = viewMode === "board"
  const requestLimit = isBoard ? BOARD_LIMIT : pageSize
  const queryPipelineId = isBoard ? activePipeline?.id : selectedPipelineId || undefined

  // Base view derived from active standard tab
  const baseView: DealBaseView =
    !isSystemDealView(activeTab) ? savedBaseView :
      activeTab === "my" ? "mine" : activeTab === "won" ? "won" : activeTab === "lost" ? "lost" : "all"

  const definition = React.useMemo(() => encodeDealDefinition({
    filters, baseView, viewMode, pipelineId: queryPipelineId, summary: summaryFilter, sortBy, sortDir, columns: visibleColumnIds,
  }), [filters, baseView, viewMode, queryPipelineId, summaryFilter, sortBy, sortDir, visibleColumnIds])
  const applyDefinition = React.useCallback((id: string, value: SavedDealDefinition, draftFilters?: typeof filters) => {
    const decoded = decodeDealDefinition(value)
    replaceFilters(draftFilters ?? decoded.filters, id)
    setSavedBaseView(value.base_view)
    setPipelineSelection({ workspaceId, id: value.pipeline_id ?? '' })
    setViewMode(value.view_mode)
    setSorting(decoded.sorting)
    setSummaryFilter(value.filters.summary)
    setVisibleColumnIds([...value.columns])
    setColumnVersion(version => version + 1)
  }, [replaceFilters, workspaceId])
  const unsupportedFilters = filters.advancedFilters.length > 0 ||
    Object.entries(filters.properties).some(([key, values]) => !["owner", "stage"].includes(key) && values.length > 0) ||
    Object.entries(filters.dateRanges).some(([key, value]) => value === "custom" || (!["closeDate", "createDate"].includes(key) && value !== "all")) ||
    Object.entries(filters.numbers).some(([key, value]) => key !== "amount" && (!!value.min || !!value.max))
  const savedViews = useSavedDealViews({ workspaceId, activeId: activeTab, definition,
    draftFilters: filters, unsupported: unsupportedFilters, deferApply: inlineEditing || bulkEditOpen || activeMoves > 0,
    apply: applyDefinition, select: id => {
      setActiveTab(id)
      setSelectedDeal(null); setHistoryPanelOpen(false); setBulkEditOpen(false); setExportOpen(false)
    } })

  const ownerFilterIds = React.useMemo(() => filters.properties["owner"] ?? [], [filters.properties])
  const [calendar, setCalendar] = React.useState<{ workspaceId: string; today: string } | null>(null)
  const hasDateFilter = [filters.dateRanges.closeDate, filters.dateRanges.createDate]
    .some(value => !!value && value !== "all" && value !== "custom")
  const dateAnchor = hasDateFilter && calendar?.workspaceId === workspaceId ? calendar.today : undefined
  const selectedStageIds = React.useMemo(() => filters.properties["stage"] ?? [], [filters.properties])
  const stageFilterIds = React.useMemo(
    () => !isSystemDealView(activeTab) ? selectedStageIds : selectedStageIds.filter(id => pipelineStages.some(stage => stage.id === id)),
    [activeTab, selectedStageIds, pipelineStages]
  )

  const getDateBounds = React.useCallback((preset?: string): { from?: string; to?: string } => {
    if (!preset || preset === "all" || preset === "custom" || !dateAnchor) return {}
    const now = new Date(`${dateAnchor}T00:00:00Z`)
    const year = now.getUTCFullYear(), month = now.getUTCMonth(), day = now.getUTCDate()
    let to = formatLocalDate(now)
    let from = ""

    if (preset === "today") {
      from = to
    } else if (preset === "yesterday") {
      const d = new Date(Date.UTC(year, month, day - 1))
      from = to = formatLocalDate(d)
    } else if (preset === "this_week") {
      const d = new Date(Date.UTC(year, month, day - ((now.getUTCDay() + 6) % 7)))
      from = formatLocalDate(d)
    } else if (preset === "this_month") {
      const d = new Date(Date.UTC(year, month, 1))
      from = formatLocalDate(d)
    } else if (preset === "last_month") {
      from = formatLocalDate(new Date(Date.UTC(year, month - 1, 1)))
      to = formatLocalDate(new Date(Date.UTC(year, month, 0)))
    } else if (preset === "last_7_days") {
      from = formatLocalDate(new Date(Date.UTC(year, month, day - 6)))
    } else if (preset === "last_30" || preset === "last_30_days") {
      const d = new Date(Date.UTC(year, month, day - 29))
      from = formatLocalDate(d)
    } else if (preset === "last_90" || preset === "last_90_days") {
      const d = new Date(Date.UTC(year, month, day - 89))
      from = formatLocalDate(d)
    }

    return { from, to }
  }, [dateAnchor])

  // One filter object shared by the list fetch, the board fetch, a column's load-more page and
  // a drag's targeted refresh, so all four describe the same query.
  const dealFilters = React.useMemo<DealFilters>(() => ({
    search: debouncedSearch,
    baseView,
    pipelineId: queryPipelineId,
    ownerIds: ownerFilterIds.length > 0 ? ownerFilterIds : undefined,
    stageIds: stageFilterIds.length > 0 ? stageFilterIds : undefined,
    amountMin: filters.numbers?.['amount']?.min != null
      ? parseFloat(String(filters.numbers['amount'].min).replace(/,/g, ''))
      : undefined,
    amountMax: filters.numbers?.['amount']?.max != null
      ? parseFloat(String(filters.numbers['amount'].max).replace(/,/g, ''))
      : undefined,
    closeDateFrom: getDateBounds(filters.dateRanges?.['closeDate']).from,
    closeDateTo: getDateBounds(filters.dateRanges?.['closeDate']).to,
    createdFrom: getDateBounds(filters.dateRanges?.['createDate']).from,
    createdTo: getDateBounds(filters.dateRanges?.['createDate']).to,
    summary: isBoard ? undefined : (summaryFilter ?? 'totals'),
  }), [
    debouncedSearch,
    baseView,
    queryPipelineId,
    ownerFilterIds,
    stageFilterIds,
    filters.numbers,
    filters.dateRanges,
    getDateBounds,
    isBoard,
    summaryFilter,
  ])

  // Old stage selections cannot be applied to a different pipeline or workspace.
  React.useEffect(() => {
    if (!isSystemDealView(activeTab) || pipelinesLoading || pipelinesError || stageFilterIds.length === selectedStageIds.length) return
    setProperty("stage", stageFilterIds)
  }, [activeTab, pipelinesLoading, pipelinesError, selectedStageIds, stageFilterIds, setProperty])

  const savedViewBlocked = !savedViews.ready || savedViews.repair || !!savedViews.detailError ||
    (!isSystemDealView(activeTab) && (!!propertiesLoading || filters.search !== debouncedSearch))
  const queryKey = [
    workspaceId ?? "",
    activeTab,
    baseView,
    viewMode,
    String(savedViewBlocked),
    queryPipelineId ?? "",
    debouncedSearch,
    ownerFilterIds.join(","),
    stageFilterIds.join(","),
    sortBy,
    sortDir,
    requestLimit,
    summaryFilter ?? "",
    dateAnchor ?? "",
    JSON.stringify(filters.dateRanges),
    JSON.stringify(filters.numbers),
  ].join("|")

  const [pageState, setPageState] = React.useState({ key: "", page: 1 })
  const page = pageState.key === queryKey ? pageState.page : 1
  const resultKey = `${workspaceId}#${queryKey}#${page}`
  const mutationScopeRef = React.useRef(resultKey)
  React.useLayoutEffect(() => {
    mutationScopeRef.current = resultKey
    return () => { mutationScopeRef.current = "" }
  }, [resultKey])
  const movingDeals = React.useRef(new Set<string>())
  const loadingMoreStages = React.useRef(new Map<string, AbortController>())
  const queryControllerRef = React.useRef<AbortController | null>(null)
  const boardRefreshQueue = React.useRef<Promise<void>>(Promise.resolve())
  const [settledKey, setSettledKey] = React.useState("")
  const setPage = React.useCallback(
    (next: number) => setPageState({ key: queryKey, page: next }),
    [queryKey]
  )

  const handlePageSizeChange = React.useCallback(
    (size: number) => { void saveTableSettings({ ...tableSettings, pagination: size }) },
    [saveTableSettings, tableSettings]
  )

  const serverPagination = React.useMemo<CrmServerPagination>(() => ({
    page: isBoard ? 1 : page,
    pageSize: requestLimit,
    total: listMeta.total,
    onPageChange: setPage,
    onPageSizeChange: handlePageSizeChange,
  }), [isBoard, page, requestLimit, listMeta.total, setPage, handlePageSizeChange])

  // Request cancellation and race protection
  const requestRef = React.useRef(0)

  React.useEffect(() => {
    if (!workspaceId || savedViewBlocked || unsupportedFilters || pipelinesLoading || pipelinesError || (isBoard && !queryPipelineId)) return
    const request = ++requestRef.current
    const controller = new AbortController()
    queryControllerRef.current = controller
    for (const pending of loadingMoreStages.current.values()) pending.abort()
    loadingMoreStages.current.clear()
    let cancelled = false

    async function fetchDeals() {
      const quiet = quietRefresh.current === resultKey
      quietRefresh.current = null
      const expandedPages = new Map(loadedBoardPages.current)
      if (!quiet) setIsLoading(true)
      try {
        // The board reads its own endpoint — whole-column figures with capped cards — while the
        // table keeps the paged list. Both share the filters and everything below this branch.
        const board = isBoard
          ? await dealsService.board(dealFilters, {
              itemsLimit: BOARD_ITEMS_PER_STAGE,
              sortBy,
              sortDir,
              signal: controller.signal,
            })
          : null
        const list = board
          ? null
          : await dealsService.getAll(dealFilters, {
              workspace_id: workspaceId!,
              page,
              limit: requestLimit,
              sortBy,
              sortDir,
              signal: controller.signal,
            })

        if (cancelled || request !== requestRef.current) return
        const error = board ? board.error : list?.error ?? null
        if (error) {
          if (error.status === 401 || error.status === 403) {
            setDealData([])
            setSelectedDeal(null)
            setHistoryPanelOpen(false)
          }
          setLoadError(error)
          setSettledKey(resultKey)
          return
        }
        const meta = board ? board.meta : list!.meta
        if (meta.workspaceToday && /^\d{4}-\d{2}-\d{2}$/.test(meta.workspaceToday)) {
          const today = meta.workspaceToday
          if (hasDateFilter && dateAnchor !== today) {
            setCalendar({ workspaceId: workspaceId!, today })
            return
          }
          if (!hasDateFilter) setCalendar(previous => previous?.workspaceId === workspaceId && previous.today === today
            ? previous : { workspaceId: workspaceId!, today })
        } else if (hasDateFilter) {
          setLoadError(toServiceError("Could not determine the workspace date."))
          setSettledKey(resultKey)
          return
        }

        // Auto step-back if last page emptied (the board always reads each column's first page)
        if (!board && list && list.data.length === 0 && page > 1) {
          const lastPage = Math.max(1, Math.ceil(meta.total / requestLimit))
          if (lastPage < page) {
            setPage(lastPage)
            return
          }
        }

        setLoadError(null)
        let rows = board ? board.columns.flatMap(column => column.items) : list!.data
        if (board && quiet) {
          for (const column of board.columns) {
            const pages = expandedPages.get(column.stage.id) ?? 1
            for (let next = 2; next <= pages && (next - 1) * BOARD_ITEMS_PER_STAGE < column.count; next++) {
              const extra = await dealsService.getAll({ ...dealFilters, stageIds: [column.stage.id] }, {
                page: next, limit: BOARD_ITEMS_PER_STAGE, sortBy, sortDir, signal: controller.signal,
              })
              if (controller.signal.aborted || cancelled || request !== requestRef.current) return
              if (extra.error) throw extra.error
              rows = [...rows, ...extra.data]
            }
            column.next_page = column.count > rows.filter(row => row.stage_id === column.stage.id).length ? pages + 1 : null
          }
        }
        if (controller.signal.aborted || cancelled || request !== requestRef.current) return
        setDealData([...new Map(rows.map(row => [row.id, row])).values()])
        setListMeta(meta)
        if (board) {
          // No summary chip on the board; the column figures come from the server, not the cards.
          setSummaryData(null)
          setBoardStats(Object.fromEntries(board.columns.map(column => [
            column.stage.id,
            { count: column.count, totals: column.totals_by_currency, nextPage: column.next_page },
          ])))
        } else {
          setSummaryData(list!.summary)
        }
        setSettledKey(resultKey)
      } catch (err) {
        if (!cancelled && request === requestRef.current) {
          const servErr = fromThrown(err, "Failed to load deals")
          setLoadError(servErr)
          setSettledKey(resultKey)
        }
      } finally {
        if (!cancelled && request === requestRef.current) setIsLoading(false)
      }
    }

    fetchDeals()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [
    workspaceId,
    savedViewBlocked,
    unsupportedFilters,
    dealFilters,
    pipelinesLoading,
    pipelinesError,
    queryPipelineId,
    page,
    requestLimit,
    sortBy,
    sortDir,
    refreshKey,
    isBoard,
    setPage,
    text,
    resultKey,
    dateAnchor,
    hasDateFilter,
  ])

  // Selection scope
  const selectionScope = `${workspaceId}#${queryKey}#${page}#${summaryFilter ?? ""}`
  const {
    selectedIds, selectedItems, toggleOne,
    clearSelection, retain: retainSelection, count
  } = useBulkSelection(dealData, selectionScope)

  const refreshBlocked = inlineEditing || bulkEditOpen || activeMoves > 0
  useRealtimeRecords({
    workspaceId, resources: ['deals'], enabled: !isMockMode,
    onStatus: status => {
      setRealtimeStatus(status)
      if (status === 'revoked') {
        setDealData([]); setSummaryData(null); setBoardStats({})
        setSelectedDeal(null); setHistoryPanelOpen(false); clearSelection()
      }
    },
    onChange: () => setRealtimePending(true),
  })
  React.useEffect(() => {
    if (!realtimePending || (refreshBlocked && realtimeStatus !== 'revoked')) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      quietRefresh.current = resultKey
      setRealtimePending(false)
      setRefreshKey(key => key + 1)
    })
    return () => { cancelled = true }
  }, [realtimePending, refreshBlocked, realtimeStatus, resultKey])
  React.useEffect(() => {
    const counts = new Map<string, number>()
    if (isBoard) for (const row of dealData) if (row.stage_id) counts.set(row.stage_id, (counts.get(row.stage_id) ?? 0) + 1)
    loadedBoardPages.current = new Map([...counts].map(([id, count]) => [id, Math.max(1, Math.ceil(count / BOARD_ITEMS_PER_STAGE))]))
  }, [dealData, isBoard])

  React.useEffect(() => {
    retainSelection(dealData.map(d => d.id))
  }, [dealData, retainSelection])

  // Owner options for filter & dropdowns (Member ID Guid based)
  const ownerOptions = React.useMemo(() => {
    const nameOf = (owner: Profile) => `${owner.first_name ?? ""} ${owner.last_name ?? ""}`.trim() || owner.id
    const counts = new Map<string, number>()
    for (const owner of owners) {
      const name = nameOf(owner)
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return owners.map(owner => {
      const name = nameOf(owner)
      return {
        value: owner.id,
        label: (counts.get(name) ?? 0) > 1 ? `${name} (${owner.id})` : name,
      }
    })
  }, [owners])

  const allOwners = React.useMemo(() => ownerOptions.map(o => o.label), [ownerOptions])

  // Dynamic stage options from active pipeline
  const stageOptions = React.useMemo(() => {
    return pipelineStages.map(s => ({
      value: s.id,
      label: dealStageLabel(language, s.code, s.name),
      color: STAGE_CATEGORY_COLORS[s.category] || "hsl(var(--primary))",
    }))
  }, [pipelineStages, language])

  // Board columns from active pipeline, carrying the server's whole-column figures when they
  // exist (a client-grouped board simply falls back to the loaded items).
  const boardColumns = React.useMemo(() => {
    return pipelineStages.map(s => {
      const stats = boardStats[s.id]
      return {
        id: s.id,
        label: dealStageLabel(language, s.code, s.name),
        color: STAGE_CATEGORY_COLORS[s.category] || "hsl(var(--primary))",
        count: stats?.count,
        totalsByCurrency: stats?.totals,
        nextPage: stats?.nextPage ?? null,
      }
    })
  }, [pipelineStages, language, boardStats])

  // Load the next page of one column. The stage filter replaces any stage selection for this
  // request only: a column's rows under the original filter are exactly that stage's rows, so
  // page N never introduces rows the board did not already count.
  const handleLoadMoreColumn = async (stageId: string) => {
    const queryController = queryControllerRef.current
    if (!workspaceId || !queryController || queryController.signal.aborted || movingDeals.current.size > 0) return
    const stats = boardStats[stageId]
    if (!stats?.nextPage || loadingMoreStages.current.has(stageId)) return
    const nextPage = stats.nextPage
    const controller = new AbortController()
    const signal = AbortSignal.any([queryController.signal, controller.signal])
    loadingMoreStages.current.set(stageId, controller)
    try {
      const { data, error, meta } = await dealsService.getAll(
        { ...dealFilters, stageIds: [stageId] },
        { page: nextPage, limit: BOARD_ITEMS_PER_STAGE, sortBy, sortDir, signal }
      )
      if (signal.aborted || mutationScopeRef.current !== resultKey) return
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to load deals"))
        return
      }
      const seen = new Set(dealData.filter(d => d.stage_id === stageId).map(d => d.id))
      const fresh = data.filter(d => !seen.has(d.id))
      if (fresh.length > 0) {
        setDealData(prev => {
          const present = new Set(prev.map(d => d.id))
          return [...prev, ...fresh.filter(d => !present.has(d.id))]
        })
      }
      setBoardStats(prev => ({
        ...prev,
        [stageId]: {
          ...prev[stageId],
          count: meta.total,
          nextPage: data.length > 0 && nextPage * BOARD_ITEMS_PER_STAGE < meta.total ? nextPage + 1 : null,
        },
      }))
    } catch (err) {
      if (!signal.aborted && mutationScopeRef.current === resultKey)
        toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to load deals"))
    } finally {
      if (loadingMoreStages.current.get(stageId) === controller) loadingMoreStages.current.delete(stageId)
    }
  }

  // Summary stats bar configuration
  const dealStats: SummaryStat<Deal>[] = React.useMemo(() => {
    const formatStatCount = (val: number | undefined) => (val === undefined ? UNCOUNTED : number(val))
    return [
      {
        key: "all",
        label: text("deals"),
        filterFn: () => true,
        displayValue: () => number(listMeta.viewTotal ?? listMeta.total),
      },
      {
        key: "no_close_date",
        label: text("no close date"),
        filterFn: () => true,
        displayValue: () => formatStatCount(summaryData?.no_close_date),
      },
      {
        key: "unassigned",
        label: text("unassigned"),
        color: "text-badge-warning-text",
        filterFn: () => true,
        displayValue: () => formatStatCount(summaryData?.unassigned),
      },
      {
        key: "duplicates",
        label: text("duplicates"),
        color: "text-destructive",
        filterFn: () => true,
        displayValue: () => formatStatCount(summaryData?.duplicates),
      },
    ]
  }, [listMeta.total, listMeta.viewTotal, summaryData, text, number])

  // Tab items with server counts
  const scopeCounts = settledKey === resultKey && !loadError ? listMeta.counts : undefined
  const visibleTabs = [...SYSTEM_TABS, ...savedViews.views.map(view => ({ id: view.id, label: view.name }))]
  const tabItems = visibleTabs.map(tab => {
    let tabCount: number | undefined
    const currentTotal = settledKey === resultKey && !loadError ? listMeta.total : undefined
    if (tab.id === "all") tabCount = scopeCounts?.all ?? (activeTab === "all" ? currentTotal : undefined)
    else if (tab.id === "my") tabCount = scopeCounts?.mine ?? (activeTab === "my" ? currentTotal : undefined)
    else if (tab.id === "won") tabCount = scopeCounts?.won ?? (activeTab === "won" ? currentTotal : undefined)
    else if (tab.id === "lost") tabCount = scopeCounts?.lost ?? (activeTab === "lost" ? currentTotal : undefined)
    else tabCount = activeTab === tab.id ? currentTotal : undefined

    return {
      ...tab,
      closable: !savedViews.busy && !!savedViews.views.find(view => view.id === tab.id)?.can_delete,
      canRename: !savedViews.busy && !!savedViews.views.find(view => view.id === tab.id)?.can_edit,
      canReorder: !savedViews.busy && !!savedViews.views.find(view => view.id === tab.id)?.can_edit,
      label: isSystemDealView(tab.id) ? text(tab.label) : tab.label,
      count: tabCount,
      showCount: tabCount !== undefined && !savedViewBlocked,
    }
  })

  // Columns logic
  const dealColumns = React.useMemo(
    () => getDealColumns(pipelineStages, { language, dir }),
    [pipelineStages, language, dir]
  )

  const propertyGroups = React.useMemo(
    () => propertiesToGroups(properties),
    [properties]
  )

  const allPossibleColumns = React.useMemo(() => {
    const map = new Map<string, (typeof dealColumns)[0]>()
    dealColumns.forEach(col => {
      const id = col.id || (col as { accessorKey?: string }).accessorKey
      if (id) map.set(id, col)
    })
    propertiesToColumnDefs<Deal>(properties).forEach(col => {
      if (col.id && !map.has(col.id)) map.set(col.id, col as unknown as (typeof dealColumns)[0])
    })
    return map
  }, [dealColumns, properties])

  const allColumnOptions = useDealsColumnOptions({ visibleColumnIds, propertyGroups })

  const tableColumns = React.useMemo(() => {
    return visibleColumnIds
      .map(id => allPossibleColumns.get(id))
      .filter((col): col is (typeof dealColumns)[0] => !!col)
      .map(col => {
        const id = col.id || (col as { accessorKey?: string }).accessorKey
        return {
          ...col,
          enableSorting: col.enableSorting !== false && !!id && Object.hasOwn(SORTABLE_COLUMNS, id),
        }
      })
  }, [allPossibleColumns, visibleColumnIds])

  const handleColumnSave = (columns: { id: string; visible: boolean }[], newFrozenCount: number) => {
    const newVisibleIds = columns.filter(c => c.visible).map(c => c.id)
    const uniqueIds = [...new Set(newVisibleIds)]
    setVisibleColumnIds(uniqueIds)
    setFrozenCount(newFrozenCount)
    setColumnVersion(v => v + 1)
    localStorage.setItem("crm_deal_frozen_count", JSON.stringify(newFrozenCount))
    toast.success(text("Columns updated successfully"))
  }

  // Active filter chips
  const activeFilters = useDealsActiveFilters({
    pinnedFilterIds: pinnedFilterIds.filter(id => ["owner", "stage", "closeDate"].includes(id)),
    filters,
    owners,
    allOwners,
    ownerOptions,
    stageOptions,
    toggleProperty,
    updateDateRange,
    handleSetProperty: setProperty,
    handleToggleProperty: toggleProperty,
    language,
    dir,
  })

  // Sidebar filter config
  const sidebarConfig: SidebarFilterConfig[] = [
    { id: "owner", label: text("Deal owner"), type: "property", options: ownerOptions, addable: false },
    { id: "stage", label: text("Deal stage"), type: "property", options: stageOptions, addable: false },
    { id: "amount", label: text("Amount"), type: "number", addable: false },
    { id: "closeDate", label: text("Close date"), type: "date", addable: false },
    { id: "createDate", label: text("Create date"), type: "date", addable: false },
  ]

  // Board drag & drop handler (F5 & mutation resilience)
  const handleDealDragEnd = async (result: { active: string; over: string | null; overColumn?: string }) => {
    if (!canEdit) {
      toast.error(text("You don't have permission to edit deals"))
      return
    }
    if (!workspaceId) return
    const { active, over, overColumn } = result
    if (!over) return
    if (active === over) return

    const deal = dealData.find(d => d.id === active)
    if (!deal || movingDeals.current.has(active)) return

    const targetIdentifier = overColumn || over
    const targetStage = pipelineStages.find(s => s.id === targetIdentifier)
    if (!targetStage || deal.stage_id === targetStage.id) return

    const previousStage = deal.stage
    const previousStageId = deal.stage_id
    const previousPipelineStage = deal.pipeline_stage
    const queryController = queryControllerRef.current
    const affectedStages = [previousStageId, targetStage.id].filter((id): id is string => !!id)
    const loadedPages = new Map(affectedStages.map(id => [id,
      Math.max(1, Math.ceil(dealData.filter(row => row.stage_id === id).length / BOARD_ITEMS_PER_STAGE)),
    ]))
    for (const id of affectedStages) {
      loadingMoreStages.current.get(id)?.abort()
      loadingMoreStages.current.delete(id)
    }
    movingDeals.current.add(active)
    setActiveMoves(value => value + 1)

    // Optimistic update
    setDealData(prev =>
      prev.map(d =>
        d.id === active
          ? {
              ...d,
              stage: targetStage.code,
              stage_id: targetStage.id,
              pipeline_stage: {
                    id: targetStage.id,
                    pipeline_id: targetStage.pipeline_id,
                    code: targetStage.code,
                    name: targetStage.name,
                    stage_order: targetStage.stage_order,
                    category: targetStage.category,
                    probability: targetStage.probability,
                  },
            }
          : d
      )
    )

    try {
      const { data, error } = await dealsService.moveStage(
        active,
        { stage_id: targetStage.id },
        user?.id,
        workspaceId,
        { ifMatch: deal.version ? `"${deal.version}"` : undefined }
      )
      if (mutationScopeRef.current !== resultKey) return
      if (error) throw error
      if (data) setDealData(prev => prev.map(row => row.id === active ? data : row))
      toast.success(
        text("Moved {name} to {stage}", {
          name: deal.title,
          stage: dealStageLabel(language, targetStage.code, targetStage.name),
        })
      )
      if (isBoard) {
        // Serialize overlapping refreshes so an older snapshot cannot replace a later move.
        const refreshColumns = async () => {
          if (!queryController || queryController.signal.aborted || mutationScopeRef.current !== resultKey) return
          try {
            const { columns, meta: boardMeta, error: refreshError } = await dealsService.board(dealFilters, {
              itemsLimit: BOARD_ITEMS_PER_STAGE,
              boardStages: affectedStages,
              sortBy,
              sortDir,
              signal: queryController.signal,
            })
            if (queryController.signal.aborted || mutationScopeRef.current !== resultKey) return
            if (refreshError) throw refreshError
            // Re-read the loaded page window instead of retaining cards that may no longer match
            // the server filter. This also repositions pagination after inserts/removals from a move.
            const refreshed = await Promise.all(columns.map(async column => {
              const items = [...column.items]
              let count = column.count
              let lastPage = 1
              const pages = Math.min(loadedPages.get(column.stage.id) ?? 1, Math.ceil(count / BOARD_ITEMS_PER_STAGE))
              for (let page = 2; page <= pages; page++) {
                const result = await dealsService.getAll({ ...dealFilters, stageIds: [column.stage.id] }, {
                  page, limit: BOARD_ITEMS_PER_STAGE, sortBy, sortDir, signal: queryController.signal,
                })
                if (result.error) throw result.error
                items.push(...result.data)
                count = result.meta.total
                lastPage = page
                if (result.data.length === 0 || page * BOARD_ITEMS_PER_STAGE >= count) break
              }
              return { ...column, count, items: [...new Map(items.map(row => [row.id, row])).values()],
                next_page: lastPage * BOARD_ITEMS_PER_STAGE < count ? lastPage + 1 : null }
            }))
            if (queryController.signal.aborted || mutationScopeRef.current !== resultKey) return
            setListMeta(boardMeta)
            setBoardStats(prev => {
              const next = { ...prev }
              for (const column of refreshed) {
                next[column.stage.id] = {
                  count: column.count,
                  totals: column.totals_by_currency,
                  nextPage: column.next_page,
                }
              }
              return next
            })
            setDealData(prev => {
              const incoming = refreshed.flatMap(column => column.items)
              const incomingIds = new Set(incoming.map(d => d.id))
              const affected = new Set(affectedStages)
              const others = prev.filter(d => (!d.stage_id || !affected.has(d.stage_id)) && !incomingIds.has(d.id))
              return [...others, ...incoming]
            })
          } catch {
            if (!queryController.signal.aborted && mutationScopeRef.current === resultKey) setRefreshKey(k => k + 1)
          }
        }
        const refresh = boardRefreshQueue.current.then(refreshColumns)
        boardRefreshQueue.current = refresh
        await refresh
      } else {
        // Refresh filters, tab counts and totals as well as the moved row's revision/probability.
        setRefreshKey(k => k + 1)
      }
    } catch (err) {
      if (mutationScopeRef.current !== resultKey) return
      // Revert on failure: the board must not keep a move the server refused.
      setDealData(prev =>
        prev.map(d =>
          d.id === active
            ? { ...d, stage: previousStage, stage_id: previousStageId, pipeline_stage: previousPipelineStage }
            : d
        )
      )
      const failure = fromThrown(err)
      toast.error(serviceErrorText(language, failure) ?? text("Failed to move deal"))
      // A conflict means the row on screen is no longer the row on the server.
      if (failure.status === 409 || failure.status === 412 || failure.status === 428)
        setRefreshKey(k => k + 1)
    } finally {
      movingDeals.current.delete(active)
      setActiveMoves(value => Math.max(0, value - 1))
    }
  }

  // Inline cell update handler
  const handleUpdateCell = async (deal: Deal, field: string, value: string | number | boolean | null) => {
    if (!canEdit) {
      toast.error(text("You don't have permission to edit deals"))
      return
    }
    if (!workspaceId) return
    try {
      let finalValue = value
      if (field === 'amount') {
        const cleanValue = String(value).replace(/[^0-9.]/g, '')
        finalValue = parseFloat(cleanValue)
        if (isNaN(finalValue)) {
          toast.error(text("Invalid amount format"))
          return
        }
      }

      // The column id is `closeDate`; the API field is `close_date` — sending the column id is a 400.
      const apiField = field === 'closeDate' ? 'close_date' : field
      const { error } = await dealsService.update(deal.id, { [apiField === 'stage' ? 'stage_id' : apiField]: finalValue }, workspaceId,
        { ifMatch: deal.version ? `"${deal.version}"` : undefined })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to update deal"))
        // The row on screen no longer matches the server: reload instead of showing a stale cell.
        if (error.status === 409 || error.status === 412 || error.status === 428) setRefreshKey(k => k + 1)
        return
      }

      toast.success(text("Deal updated"))
      setRefreshKey(k => k + 1)
    } catch (err) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to update deal"))
    }
  }

  // Card action dispatcher
  const handleCardAction = React.useCallback(async (deal: Deal, action: CardAction) => {
    switch (action) {
      case 'full-preview':
        router.push(`/deals/${deal.id}`)
        break
      case 'sidebar-preview':
        setSelectedDeal(deal)
        break
      case 'edit':
        router.push(`/deals/${deal.id}`)
        break
      case 'delete':
        if (!workspaceId) return
        if (!confirm(text('Are you sure you want to delete "{title}"?', { title: deal.title }))) return
        try {
          const { error } = await dealsService.delete(deal.id, workspaceId,
            { ifMatch: deal.version ? `"${deal.version}"` : undefined })
          if (error) throw error
          toast.success(text('Deleted "{title}"', { title: deal.title }))
          setRefreshKey(k => k + 1)
        } catch (error) {
          toast.error(serviceErrorText(language, fromThrown(error)) ?? text("Failed to delete deal"))
        }
        break
    }
  }, [router, workspaceId, text, language])

  // Bulk actions: one POST /deals/bulk per batch; the server answers one ok/code result per record.
  const bulkCounts = (data: DealBulkResult | null, fallback: number) => ({
    succeeded: data?.succeeded ?? 0,
    failed: data?.failed ?? fallback,
  })

  const handleBulkDelete = async () => {
    if (!workspaceId) return
    try {
      const { data, error } = await dealsService.bulk('delete', selectedItems, workspaceId)
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to delete deals"))
        return
      }
      const { succeeded, failed } = bulkCounts(data, selectedItems.length)
      if (failed > 0) {
        toast.error(text(failed > 1 ? "Failed to delete {count} deals" : "Failed to delete {count} deal", { count: formatCount(language, failed) }))
      }
      if (succeeded > 0) {
        toast.success(text(succeeded > 1 ? "Deleted {count} deals" : "Deleted {count} deal", { count: formatCount(language, succeeded) }))
      }
      clearSelection()
      setRefreshKey(k => k + 1)
    } catch {
      toast.error(text("Failed to delete deals"))
    }
  }

  const handleBulkEditUpdate = async (updates: Record<string, unknown>) => {
    if (!workspaceId) return { success: 0, failed: selectedItems.length }
    try {
      const { data, error } = await dealsService.bulk('update', selectedItems, workspaceId, { fields: updates })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to update deals"))
        return { success: 0, failed: selectedItems.length }
      }
      const { succeeded, failed } = bulkCounts(data, selectedItems.length)
      // The sheet renders its own per-batch toast from these counts; no toast here to avoid doubling it.
      if (succeeded > 0) setRefreshKey(k => k + 1)
      return { success: succeeded, failed }
    } catch {
      toast.error(text("Failed to update deals"))
      return { success: 0, failed: selectedItems.length }
    }
  }

  const handleBulkAssign = async (ownerId: string, ownerName: string) => {
    if (!workspaceId) return
    try {
      const { data, error } = await dealsService.bulk('assign', selectedItems, workspaceId, { ownerId })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to assign deals"))
        return
      }
      const { succeeded, failed } = bulkCounts(data, selectedItems.length)
      if (failed > 0) {
        toast.error(text(failed > 1 ? "Failed to assign {count} deals" : "Failed to assign {count} deal", { count: formatCount(language, failed) }))
      }
      if (succeeded > 0) {
        toast.success(text(succeeded > 1 ? "Assigned {count} deals to {name}" : "Assigned {count} deal to {name}", { count: formatCount(language, succeeded), name: ownerName }))
      }
      clearSelection()
      setRefreshKey(k => k + 1)
    } catch {
      toast.error(text("Failed to assign deals"))
      clearSelection()
    }
  }

  const bulkEditFields: BulkEditField[] = React.useMemo(() => [
    {
      id: "stage_id",
      label: text("Stage"),
      type: "select",
      options: stageOptions,
    },
    {
      id: "owner_id",
      label: text("Deal Owner"),
      type: "select",
      options: owners.map(o => ({
        value: o.id,
        label: `${o.first_name || ""} ${o.last_name || ""}`.trim() || o.id,
      })),
    },
  ], [stageOptions, owners, text])

  // Export handlers
  const exportColumns = React.useMemo<ExportColumn[]>(() => {
    const labels: Record<string, string> = {
      select: text("Select"),
      title: text("Deal Name"),
      stage: text("Deal stage"),
      amount: text("Amount"),
      closeDate: text("Close date"),
      owner: text("Deal owner"),
      createDate: text("Create date"),
      currency: text("Currency"),
    }
    return visibleColumnIds.filter(id => id !== "select").map(id => ({
      id,
      label: labels[id] || id,
      visible: true,
    })).concat(visibleColumnIds.includes('currency') ? [] : [{ id: 'currency', label: text('Currency'), visible: false }])
  }, [visibleColumnIds, text])

  const handleExportSlideOver = async (format: ExportFormat, columnIds: string[], scope: ExportScope) => {
    if (format !== "csv") {
      toast.info(text("Only CSV export is supported"))
      return false
    }
    try {
      const result = await dealsService.export(dealFilters, {
        scope, columns: columnIds, ids: scope === 'selected' ? [...selectedIds] : undefined, sortBy, sortDir,
      })
      if (mutationScopeRef.current !== resultKey) return false
      if (result.error) { toast.error(serviceErrorText(language, result.error)); return false }
      if (!result.data) return false
      const url = URL.createObjectURL(new Blob([result.data.csv], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = result.data.file_name
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(text(result.data.count === 1 ? 'Exported {count} deal' : 'Exported {count} deals', { count: number(result.data.count) }))
      return true
    } catch (error) {
      toast.error(serviceErrorText(language, fromThrown(error)))
      return false
    }
  }

  const displayedView = (id: string) => savedViews.active?.id === id ? savedViews.active : savedViews.views.find(view => view.id === id)
  const handleTabClose = (id: string) => {
    const view = displayedView(id)
    if (view?.can_delete) setDeleteView(view)
  }
  const handleTabReorder = (tabs: { id: string }[]) => {
    void savedViews.reorder(tabs.map(tab => tab.id).filter(id => !isSystemDealView(id)))
  }
  const handleAddTab = () => setViewDialog({})
  const canSaveView = !savedViews.busy && !savedViewBlocked && !unsupportedFilters &&
    !propertiesLoading && !pipelinesLoading && !pipelinesError && (!isBoard || !!queryPipelineId)
  const missingColumns = !propertiesLoading && visibleColumnIds.some(id => !allPossibleColumns.has(id))

  return (
    <div className="flex flex-col flex-1 min-h-0" dir={dir} lang={language}>
      <CrmPageLayout lang={language} dir={dir}>
        <DealsPageHeader
          canCreate={canCreate}
          isCreateOpen={isCreateOpen}
          setIsCreateOpen={setIsCreateOpen}
          tabItems={tabItems}
          activeTab={activeTab}
          setActiveTab={id => { if (!savedViews.busy) { clearSelection(); savedViews.select(id) } }}
          handleTabClose={handleTabClose}
          handleTabReorder={handleTabReorder}
          handleAddTab={handleAddTab}
          addViewDisabled={!canSaveView || !savedViews.sharing?.can_create_private}
          onRenameTab={(id, name) => {
            const view = displayedView(id)
            if (view?.can_edit) void savedViews.update(view, { name })
          }}
          language={language}
          dir={dir}
        />

        <div className="px-4 py-2 space-y-2" aria-label={text('Saved views')}>
          {savedViews.loading && <p role="status">{text('Loading saved views...')}</p>}
          {savedViews.error && <div role="alert" className="text-sm text-destructive">
            {serviceErrorText(language, savedViews.error)}{' '}
            <button className="underline" onClick={() => { void savedViews.reload() }}>{text('Retry')}</button>
          </div>}
          {savedViews.active && <div className="flex flex-wrap items-center gap-2">
            {savedViews.dirty && <span role="status">{text('Unsaved view changes')}</span>}
            {savedViews.conflict && <span role="alert">{text('This view changed. Reload it or save your draft as a new view.')}</span>}
            {savedViews.dirty && savedViews.active.can_edit && <Button size="sm" disabled={!canSaveView || savedViews.conflict}
              onClick={() => { if (savedViews.active) void savedViews.update(savedViews.active, { definition }) }}>{text('Save changes')}</Button>}
            <Button size="sm" variant="outline" disabled={!canSaveView || !savedViews.sharing?.can_create_private}
              onClick={handleAddTab}>{text('Save as new')}</Button>
            {(savedViews.dirty || savedViews.conflict) && <Button size="sm" variant="outline" disabled={savedViews.busy}
              onClick={savedViews.discard}>{text(savedViews.conflict ? 'Reload view' : 'Discard')}</Button>}
            {savedViews.active.can_edit && <Button size="sm" variant="outline" disabled={savedViews.busy}
              onClick={() => setViewDialog({ view: savedViews.active! })}>{text('Manage saved view')}</Button>}
          </div>}
          {missingColumns && <p role="status">{text('Unavailable columns are hidden. The saved definition is unchanged.')}</p>}
        </div>

        <div className="flex flex-col flex-1 min-h-0 border border-border rounded-xl overflow-hidden mx-2 mt-2">
          <CrmFilterBar
            placeholder={text("Search deals...")}
            searchValue={filters.search}
            onSearchChange={(v) => updateSearch(v)}
            activeFilters={activeFilters}
            onClearAll={() => { clearAll(); setSummaryFilter(null) }}
            activeFilterCount={activeFilterCount}
            onAdvancedFilterClick={() => setSidebarOpen(true)}
            pinnedFilterIds={pinnedFilterIds}
            onAddPinnedFilter={addPinnedFilter}
            onRemovePinnedFilter={removePinnedFilter}
            moreFilters={DEAL_MORE_FILTERS}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onEditColumnsClick={() => setColumnEditorOpen(true)}
            showPipelineFilter
            pipelines={pipelines}
            selectedPipelineId={isBoard ? queryPipelineId : selectedPipelineId}
            onPipelineChange={(id) => {
              setProperty("stage", [])
              setPipelineSelection({ workspaceId, id: id || "" })
            }}
            onExportClick={() => { if (!savedViewBlocked && !unsupportedFilters) setExportOpen(true) }}
            tableSettings={tableSettings}
            onTableSettingsChange={saveTableSettings}
            language={language}
            dir={dir}
          />

          <CrmPageContent
            inlinePanel={
              <>{selectedDeal && (
                <RecordPreviewPanel
                  recordType="deal"
                  language={language}
                  dir={dir}
                  recordId={selectedDeal?.id || null}
                  open={!!selectedDeal}
                  onOpenChange={(open) => !open && setSelectedDeal(null)}
                  onSuccess={() => setRefreshKey(k => k + 1)}
                  refreshSignal={refreshKey}
                />
              )}</>
            }
          >
            {!isMockMode && realtimeStatus !== 'connected' && (
              <p role="status" className="px-5 py-2 text-xs text-muted-foreground">{text(realtimeStatus === 'revoked' ? 'Live access changed. Reloading authorized data.' : 'Live updates are reconnecting.')}</p>
            )}
            {realtimePending && refreshBlocked && <p role="status" className="px-5 py-2 text-xs text-primary">{text('Updates available. Close the editor or preview to refresh.')}</p>}
            <div className="p-2 flex-1 min-h-0 flex flex-col">
              <div className="bg-background rounded-xl border border-border/60 overflow-hidden flex-1 flex flex-col min-h-0">
                {savedViews.repair ? (
                  <div className="p-6" role="alert">
                    <p>{text('A saved pipeline or stage is unavailable. Repair the view before loading deals.')}</p>
                    <Button variant="outline" onClick={() => {
                      setProperty('stage', []); setPipelineSelection({ workspaceId, id: '' }); setViewMode('table'); savedViews.repaired()
                    }}>{text('Remove unavailable pipeline and stage filters')}</Button>
                  </div>
                ) : savedViews.detailError ? (
                  <div className="p-6" role="alert">
                    <p>{serviceErrorText(language, savedViews.detailError)}</p>
                    <Button onClick={() => { void savedViews.reload() }}>{text('Retry')}</Button>
                  </div>
                ) : !savedViews.ready ? (
                  <div className="p-6" role="status">{text('Loading saved view...')}</div>
                ) : unsupportedFilters ? (
                  <div className="p-6" role="alert">
                    <p>{text("Some filters are not supported. Clear filters to continue.")}</p>
                    <button type="button" className="mt-2 text-primary underline" onClick={() => { clearAll(); setSummaryFilter(null) }}>{text("Clear Filters")}</button>
                  </div>
                ) : pipelinesError ? (
                  <div className="p-6" role="alert">
                    <p>{text("Could not load pipelines.")}</p>
                    <button type="button" className="mt-2 text-primary underline" onClick={reloadPipelines}>{text("Retry")}</button>
                  </div>
                ) : !pipelinesLoading && isBoard && !activePipeline ? (
                  <div className="p-6">{text("No pipelines available.")}</div>
                ) : isLoading || savedViewBlocked || pipelinesLoading || settledKey !== resultKey ? (
                  <CrmTableSkeleton columnCount={visibleColumnIds.length - 1} rowCount={8} />
                ) : loadError ? (
                  <div className="p-6" role="alert">
                    <EmptyState variant="fancy" title={text("Failed to load deals")}
                      description={serviceErrorText(language, loadError) ?? undefined} icon={AlertTriangle}
                      actionLabel={text("Retry")} onAction={() => setRefreshKey(k => k + 1)} />
                  </div>
                ) : listMeta.workspaceTotal === 0 && !debouncedSearch && activeFilterCount === 0 && activeTab === "all" ? (
                  <div className="p-6">
                    <EmptyState
                      variant="fancy"
                      title={text("No deals yet")}
                      description={text("Create your first deal to start tracking your pipeline.")}
                      icon={Handshake}
                      actionLabel={canCreate ? text("Create deal") : undefined}
                      onAction={() => setIsCreateOpen(true)}
                    />
                  </div>
                ) : dealData.length === 0 && !isBoard ? (
                  <div className="p-6">
                    {summaryData && <SummaryStatsBar data={dealData} stats={dealStats} activeFilter={summaryFilter}
                      language={language} dir={dir}
                      onFilterChange={key => setSummaryFilter(key === "all" ? null : key)} />}
                    <EmptyState
                      variant="fancy"
                      title={text("No deals found")}
                      description={text("We couldn't find any deals matching your criteria. Try adjusting your filters or search query.")}
                      icon={Handshake}
                      actionLabel={text("Clear Filters")}
                      onAction={() => { clearAll(); setSummaryFilter(null) }}
                    />
                  </div>
                ) : (
                  <div key={viewMode} className="flex-1 flex flex-col min-h-0 animate-in fade-in slide-in-from-bottom-2 duration-200">
                    {viewMode === "table" ? (
                      <>
                        <SummaryStatsBar
                          language={language} dir={dir}
                          data={dealData}
                          stats={dealStats}
                          activeFilter={summaryFilter}
                          onFilterChange={key => setSummaryFilter(key === "all" ? null : key)}
                        />
                        <DealsTableView
                          onEditingChange={setInlineEditing}
                          filteredData={dealData}
                          tableColumns={tableColumns}
                          columnVersion={columnVersion}
                          selectedIds={selectedIds}
                          toggleOne={toggleOne}
                          handleUpdateCell={handleUpdateCell}
                          setSelectedDeal={setSelectedDeal}
                          tableSettings={tableSettings}
                          onHistoryClick={(deal) => {
                            setHistoryDeal(deal)
                            setHistoryPanelOpen(true)
                          }}
                          serverPagination={serverPagination}
                          sorting={sorting}
                          onSortingChange={setSorting}
                          isLoading={isLoading}
                          language={language}
                          dir={dir}
                        />
                      </>
                    ) : (
                      <DealsBoardView
                        filteredData={dealData}
                        boardColumns={boardColumns}
                        setSelectedDeal={setSelectedDeal}
                        onCardAction={handleCardAction}
                        onDragEnd={handleDealDragEnd}
                        onLoadMore={stageId => { void handleLoadMoreColumn(stageId) }}
                        language={language}
                        dir={dir}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          </CrmPageContent>
        </div>

        {viewDialog && <SavedViewDialog view={viewDialog.view} options={savedViews.sharing} language={language} dir={dir}
          busy={savedViews.busy} onClose={() => setViewDialog(null)}
          onSave={metadata => viewDialog.view
            ? savedViews.update(viewDialog.view, metadata)
            : savedViews.create({ ...metadata, definition })} />}
        <ConfirmDialog open={!!deleteView} onOpenChange={open => { if (!open) setDeleteView(null) }} dir={dir}
          title={text('Delete view')} description={text('Delete this saved view? Deals will not be deleted.')}
          cancelText={text('Cancel')} confirmText={text('Delete')} variant="destructive"
          onConfirm={() => { if (deleteView) void savedViews.remove(deleteView) }} />

        <CrmFilterSidebar
          open={sidebarOpen}
          onOpenChange={setSidebarOpen}
          filters={filters}
          config={sidebarConfig}
          onToggleProperty={toggleProperty}
          onUpdateNumber={updateNumber}
          onUpdateDate={updateDateRange}
          onClearAll={clearAll}
          onAddAdvancedFilter={addAdvancedFilter}
          onRemoveAdvancedFilter={removeAdvancedFilter}
          activeFilterCount={activeFilterCount}
          language={language}
          dir={dir}
        />

        <CrmColumnEditor
          open={columnEditorOpen}
          onOpenChange={setColumnEditorOpen}
          columns={allColumnOptions}
          propertyGroups={propertyGroups}
          onSave={handleColumnSave}
          title={text("Edit columns")}
          description={text("Choose which columns to show in your table and their order.")}
          language={language}
          dir={dir}
        />

        {isCreateOpen && (
          <CreateDealSheet
            language={language}
            dir={dir}
            open={isCreateOpen}
            onOpenChange={setIsCreateOpen}
            onDealCreated={() => setRefreshKey(k => k + 1)}
          />
        )}

        {count > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
            <BulkActionToolbar
              count={count}
              entityName="deal"
              onDelete={handleBulkDelete}
              onAssignOwner={handleBulkAssign}
              onExport={() => setExportOpen(true)}
              onEdit={() => setBulkEditOpen(true)}
              onCreateTask={() => setCreateTaskOpen(true)}
              onClear={clearSelection}
              members={owners.map(o => ({
                id: o.id,
                name: `${o.first_name || ""} ${o.last_name || ""}`.trim() || o.id,
              }))}
              language={language}
              dir={dir}
            />
          </div>
        )}

        {bulkEditOpen && (
          <BulkEditSheet
            open={bulkEditOpen}
            onClose={() => setBulkEditOpen(false)}
            onSaved={() => {
              clearSelection()
              setRefreshKey(k => k + 1)
            }}
            entityName="deal"
            count={count}
            fields={bulkEditFields}
            onBulkUpdate={handleBulkEditUpdate}
            language={language}
            dir={dir}
          />
        )}

        {selectedItems.length > 0 && workspaceId && (
          <TaskEditorSheet
            open={createTaskOpen}
            onClose={() => setCreateTaskOpen(false)}
            onSaved={() => {
              clearSelection()
              setRefreshKey(k => k + 1)
            }}
            entityType="deal"
            entityId={selectedItems[0]?.id || ""}
            workspaceId={workspaceId}
          />
        )}

        {exportOpen && <ExportSlideOver
          formats={['csv']}
          defaultScope="filtered"
          open={exportOpen}
          onOpenChange={setExportOpen}
          entityLabel="Deals"
          columns={exportColumns}
          totalCount={listMeta.workspaceTotal ?? 0}
          filteredCount={listMeta.total}
          selectedCount={count}
          hasActiveFilter={true}
          onExport={handleExportSlideOver}
          language={language}
          dir={dir}
        />}

        {historyPanelOpen && (
          <PropertyHistoryPanel
            language={language}
            dir={dir}
            entityType="deal"
            entityId={historyDeal?.id || null}
            entityTitle={historyDeal?.title}
            open={historyPanelOpen}
            onOpenChange={setHistoryPanelOpen}
            refreshSignal={refreshKey}
          />
        )}
      </CrmPageLayout>
    </div>
  )
}
