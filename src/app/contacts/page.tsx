"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import type { SortingState } from "@tanstack/react-table"
import { AlertTriangle, UserRound } from "lucide-react"
import { toast } from "sonner"

import { getCoreColumns, createDynamicColumn, type OwnerOption } from "./columns"
import { CONTACT_FIELD_MAPPING, STANDARD_CONTACT_FIELDS } from "./contact-field-mapping"
import { ContactsPageHeader, type ContactTabItem } from "./ContactsPageHeader"
import { SavedViewDialog } from "./SavedViewDialog"

const ContactsTableView = dynamic(
  () => import("./ContactsTableView").then(mod => ({ default: mod.ContactsTableView })),
  { ssr: false, loading: () => <CrmTableSkeleton /> }
)
const ContactsBoardView = dynamic(
  () => import("./ContactsBoardView").then(mod => ({ default: mod.ContactsBoardView })),
  { ssr: false }
)
const CreateContactSheet = dynamic(
  () => import("./create-contact-sheet").then(mod => ({ default: mod.CreateContactSheet })),
  { ssr: false }
)
const RecordPreviewPanel = dynamic(
  () => import("@/components/crm/RecordPreviewPanel").then(mod => ({ default: mod.RecordPreviewPanel })),
  { ssr: false }
)
const CrmFilterSidebar = dynamic(
  () => import("./ContactFilterSidebar").then(mod => ({ default: mod.ContactFilterSidebar })),
  { ssr: false }
)
const CrmColumnEditor = dynamic(
  () => import("@/components/crm/CrmColumnEditor").then(mod => ({ default: mod.CrmColumnEditor })),
  { ssr: false }
)
const BulkEditSheet = dynamic(
  () => import("@/components/crm/BulkEditSheet").then(mod => ({ default: mod.BulkEditSheet })),
  { ssr: false }
)
const ExportSlideOver = dynamic(
  () => import("@/components/crm/ExportSlideOver").then(mod => ({ default: mod.ExportSlideOver })),
  { ssr: false }
)
const TaskEditorSheet = dynamic(
  () => import("@/components/activities/TaskEditorSheet").then(mod => ({ default: mod.TaskEditorSheet })),
  { ssr: false }
)
const PropertyHistoryPanel = dynamic(
  () => import("@/components/crm/PropertyHistoryPanel").then(mod => ({ default: mod.PropertyHistoryPanel })),
  { ssr: false }
)

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CrmPageLayout, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { CrmFilterBar, GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import type { BoardColumn, CardAction } from "@/components/crm/CrmBoardView"
import type { ColumnItem } from "@/components/crm/CrmColumnEditor"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import type { BulkEditField } from "@/components/crm/BulkEditSheet"
import type { ExportColumn, ExportFormat, ExportScope } from "@/components/crm/ExportSlideOver"
import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"
import { EmptyState } from "@/components/shared/EmptyState"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

import { useAuth } from "@/hooks/use-auth"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { useCrmFilters, type DateRangeFilter, type GenericCrmFilters } from "@/hooks/use-crm-filters"
import { useDebounce } from "@/hooks/use-debounce"
import { useLifecycleStages } from "@/hooks/use-lifecycle-stages"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { usePermissions } from "@/hooks/use-permissions"
import { useProperties } from "@/hooks/use-properties"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { isSystemContactView, useSavedContactViews } from "@/hooks/use-saved-contact-views"

import { authService } from "@/services/auth"
import { contactsService, getColumn, leadStatusParam } from "@/services/contacts"
import type {
  ContactBoardColumn,
  ContactBulkResult,
  ContactFilterMetadata,
  ContactFilterNode,
  ContactListMeta,
  ContactOwnerScope,
  ContactQueryRequest,
  ContactSummaryFilter,
} from "@/services/contacts"
import type { SavedView } from "@/services/saved-views"
import {
  decodeContactDefinition,
  encodeContactDefinition,
  type ContactBaseView,
  type SavedContactDefinition,
} from "@/lib/saved-contact-view"
import {
  buildContactWhere,
  contactFilterField,
  contactFilterReasonKey,
  countContactRules,
  joinContactFilters,
} from "@/lib/contact-query-filters"
import { LEAD_STATUS_OPTIONS } from "@/lib/crm-constants"
import { propertiesToGroups } from "@/lib/crm-properties"
import { applicationText, displayText, formatCount } from "@/lib/application-i18n"
import { filterUnavailableReason, filterFieldLabel, filterGroupLabel } from "@/lib/crm-filter-labels"
import { fromThrown, serviceErrorText, toServiceError } from "@/lib/service-error"
import type { Contact, Profile, ServiceError } from "@/lib/types/crm"

const DEFAULT_PAGE_SIZE = 25
const BOARD_ITEMS_PER_STAGE = 20

/** Column ids the list endpoint can sort by; anything else must not offer a sort. */
const SORTABLE_COLUMNS: Record<string, string> = {
  first_name: "first_name",
  last_name: "last_name",
  email: "email",
  phone: "phone",
  createDate: "created_at",
  created_at: "created_at",
  updated_at: "updated_at",
}

const UNCOUNTED = "—"

const SYSTEM_TABS: ReadonlyArray<{ id: ContactBaseView; label: string }> = [
  { id: "all", label: "All contacts" },
  { id: "my", label: "My contacts" },
  { id: "unassigned", label: "Unassigned" },
]

const DEFAULT_CONTACT_COLUMNS = [
  "select",
  "first_name",
  "last_name",
  "email",
  "phone",
  "company",
  "lifecycle_stage",
  "lead_status",
  "owner",
  "createDate",
  "updated_at",
]

/**
 * Picker values are display labels ("In progress") while the API stores codes, and an empty
 * owner means "unassign", which the API expects as null instead of an empty id.
 */
function toApiValue(column: string, value: string | number | boolean | null) {
  if (column === "owner_id" && (value === "" || value === null)) return null
  if (column === "lead_status" && typeof value === "string" && value.trim()) return leadStatusParam(value)
  return value
}

function dedupeContacts(rows: Contact[]): Contact[] {
  const seen = new Map<string, Contact>()
  for (const row of rows) seen.set(row.id, row)
  return [...seen.values()]
}

function stageRule(stageId: string): ContactFilterNode {
  if (stageId === "null") return { field: "lifecycle_stage", operator: "is_empty" }
  return { field: "lifecycle_stage", operator: "in", values: [stageId] }
}

export default function ContactsPage() {
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => applicationText(language, value, params),
    [language]
  )
  const number = React.useCallback((value: number) => formatCount(language, value), [language])

  const [data, setData] = React.useState<Contact[]>([])
  const [boardColumnsData, setBoardColumnsData] = React.useState<ContactBoardColumn[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [listMeta, setListMeta] = React.useState<ContactListMeta>({ page: 1, limit: DEFAULT_PAGE_SIZE, total: 0 })
  const [loadError, setLoadError] = React.useState<ServiceError | null>(null)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [viewMode, setViewMode] = React.useState<"table" | "board">("table")
  const [summaryFilter, setSummaryFilter] = React.useState<ContactSummaryFilter | null>(null)
  const [pageState, setPageState] = React.useState({ key: "", page: 1 })
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "createDate", desc: true }])
  const [activeMoves, setActiveMoves] = React.useState(0)

  const requestRef = React.useRef(0)
  const queryControllerRef = React.useRef<AbortController | null>(null)
  const quietRefresh = React.useRef(false)
  const movingContacts = React.useRef(new Set<string>())
  const loadingMoreStages = React.useRef(new Set<string>())
  const boardLoadedPages = React.useRef(new Map<string, number>())
  const boardRefreshQueue = React.useRef<Promise<void>>(Promise.resolve())
  const mutationScopeRef = React.useRef("")

  const [previewContact, setPreviewContact] = React.useState<Contact | null>(null)
  const [createContactOpen, setCreateContactOpen] = React.useState(false)
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [createTaskOpen, setCreateTaskOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [historyContact, setHistoryContact] = React.useState<Contact | null>(null)
  const [historyPanelOpen, setHistoryPanelOpen] = React.useState(false)
  const [owners, setOwners] = React.useState<Profile[]>([])
  const [viewDialog, setViewDialog] = React.useState<{ view?: SavedView<SavedContactDefinition> } | null>(null)
  const [deleteView, setDeleteView] = React.useState<SavedView<SavedContactDefinition> | null>(null)
  const [deleteContactTarget, setDeleteContactTarget] = React.useState<Contact | null>(null)

  const router = useRouter()
  const { workspaceId, loading: authLoading } = useAuth()
  const [filterMetadataState, setFilterMetadataState] = React.useState<{
    workspace: string
    data: ContactFilterMetadata | null
    error: ServiceError | null
  }>({ workspace: "", data: null, error: null })
  const [metadataAttempt, setMetadataAttempt] = React.useState(0)
  const [advancedQueries, setAdvancedQueries] = React.useState<Record<string, ContactFilterNode | null>>({})

  const metadataKey = `${workspaceId}/${metadataAttempt}`
  const metadata = filterMetadataState.workspace === metadataKey ? filterMetadataState.data : null
  const metadataError = filterMetadataState.workspace === metadataKey ? filterMetadataState.error : null

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    contactsService.filterMetadata().then((metaData) => {
      if (active) setFilterMetadataState({ workspace: metadataKey, data: metaData, error: null })
    }).catch((error) => {
      if (active) {
        setFilterMetadataState({
          workspace: metadataKey,
          data: null,
          error: fromThrown(error, "Filter metadata could not be loaded."),
        })
      }
    })
    return () => { active = false }
  }, [workspaceId, metadataKey])

  const { tableSettings, saveTableSettings } = usePanelCards("contacts")
  const { properties } = useProperties("contact")
  const { canCreate, canEdit } = usePermissions()
  const { stages: lifecycleStages } = useLifecycleStages("contact")

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  const ownerOptions: OwnerOption[] = React.useMemo(() => owners.map((o) => ({
    value: o.clerk_user_id || o.id,
    label: `${o.first_name} ${o.last_name}`.trim(),
    first_name: o.first_name,
    last_name: o.last_name,
    avatar_url: o.avatar_url,
  })), [owners])

  const [visibleColumnIds, setVisibleColumnIds] = React.useState<string[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("crm_contact_visible_columns")
      if (saved) {
        try {
          let cols: string[] = JSON.parse(saved)
          if (cols.includes("name")) {
            cols = cols.filter((id: string) => id !== "name")
            const nameIndex = cols.indexOf("email")
            if (nameIndex !== -1) cols.splice(nameIndex, 0, "first_name", "last_name")
            else cols.unshift("first_name", "last_name")
          }
          if (cols.includes("created_at")) {
            cols = cols.map((id: string) => (id === "created_at" ? "createDate" : id))
          }
          return [...new Set(cols)]
        } catch {
          return DEFAULT_CONTACT_COLUMNS
        }
      }
    }
    return DEFAULT_CONTACT_COLUMNS
  })

  const [columnVersion, setColumnVersion] = React.useState(0)
  const [activeTab, setActiveTab] = React.useState("all")
  const [baseView, setBaseView] = React.useState<ContactBaseView>("all")
  const [tabColors, setTabColors] = React.useState<Record<string, string>>({})

  const propertyGroups = React.useMemo(() => propertiesToGroups(properties), [properties])

  const baseTableColumns = React.useMemo(() => {
    const coreIds = new Set([
      "full_name", "first_name", "last_name", "email", "phone", "company", "company_name",
      "lifecycle_stage", "lead_status", "owner", "created_at", "updated_at", "select",
    ])
    const dynamicCols = properties
      .filter((prop) => !coreIds.has(prop.name))
      .map((prop) => createDynamicColumn({ id: prop.name, label: prop.label, type: prop.field_type }, language))

    return [...getCoreColumns(lifecycleStages, properties, ownerOptions, { language, dir }), ...dynamicCols]
  }, [properties, lifecycleStages, ownerOptions, language, dir])

  const {
    filters,
    replaceFilters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    pinnedFilterIds,
    updateSearch,
    setProperty,
    updateDateRange,
    updateNumber,
    clearAll,
    addPinnedFilter,
    removePinnedFilter,
  } = useCrmFilters(
    ["contactOwner", "created_at", "lastActivity", "leadStatus", "lifecycle_stage"],
    "crm_contacts_pinned_filters",
    activeTab
  )

  const debouncedSearch = useDebounce(filters.search, 300)

  React.useEffect(() => {
    if (!workspaceId) return
    const controller = new AbortController()
    async function loadOwners() {
      if (!workspaceId) return
      try {
        const { data: profileList } = await authService.listProfiles(workspaceId)
        if (!controller.signal.aborted && profileList) setOwners(profileList)
      } catch {
        if (!controller.signal.aborted) toast.error(text("Failed to load user data"))
      }
    }
    void loadOwners()
    return () => controller.abort()
  }, [workspaceId, text])

  const effectiveBaseView: ContactBaseView = isSystemContactView(activeTab)
    ? (activeTab as ContactBaseView)
    : baseView
  const ownerScope: ContactOwnerScope =
    effectiveBaseView === "my" ? "me" : effectiveBaseView === "unassigned" ? "unassigned" : "all"

  const advancedKey = `${workspaceId}/${activeTab}`
  const advancedWhere = advancedQueries[advancedKey] ?? null

  const clearQueryFilters = React.useCallback(() => {
    clearAll()
    setSummaryFilter(null)
    setAdvancedQueries((previous) => ({ ...previous, [advancedKey]: null }))
  }, [clearAll, advancedKey])

  const queryFilter = React.useMemo(() => {
    if (!metadata) return { where: null, error: null }
    try {
      return { where: buildContactWhere(filters, metadata, advancedWhere), error: null }
    } catch (error) {
      return { where: null, error: error instanceof Error ? error.message : "Invalid filters." }
    }
  }, [filters, metadata, advancedWhere])
  const where = queryFilter.where
  const totalFilterCount = activeFilterCount + countContactRules(advancedWhere)

  const sortKey = SORTABLE_COLUMNS[sorting[0]?.id ?? ""]
  const sortBy = sortKey ?? "created_at"
  const sortDir: "asc" | "desc" = sortKey && sorting[0] && !sorting[0].desc ? "asc" : "desc"

  const definition = React.useMemo<SavedContactDefinition>(() => encodeContactDefinition({
    filters,
    baseView: effectiveBaseView,
    viewMode,
    summary: summaryFilter,
    where: advancedWhere,
    sortBy,
    sortDir,
    columns: visibleColumnIds,
  }), [filters, effectiveBaseView, viewMode, summaryFilter, advancedWhere, sortBy, sortDir, visibleColumnIds])

  const applySavedView = React.useCallback(
    (id: string, nextDefinition: SavedContactDefinition, cachedFilters?: GenericCrmFilters) => {
      const decoded = decodeContactDefinition(nextDefinition)
      setBaseView(nextDefinition.base_view)
      setViewMode(nextDefinition.view_mode)
      replaceFilters(cachedFilters ?? decoded.filters, id)
      setSummaryFilter(decoded.summary)
      setSorting(decoded.sorting)
      setVisibleColumnIds(nextDefinition.columns)
      setColumnVersion((v) => v + 1)
      setAdvancedQueries((previous) => ({ ...previous, [`${workspaceId}/${id}`]: decoded.where }))
    },
    [replaceFilters, workspaceId]
  )

  const savedViews = useSavedContactViews({
    workspaceId,
    activeId: activeTab,
    definition,
    apply: applySavedView,
    select: setActiveTab,
    draftFilters: filters,
    unsupported: !!queryFilter.error,
    deferApply: activeMoves > 0,
  })

  const pageSize = typeof tableSettings?.pagination === "number" ? tableSettings.pagination : DEFAULT_PAGE_SIZE
  const isBoard = viewMode === "board"
  const requestLimit = isBoard ? BOARD_ITEMS_PER_STAGE : pageSize

  const baseQueryRequest = React.useMemo<ContactQueryRequest>(() => ({
    view: { kind: "system", key: ownerScope === "me" ? "my" : ownerScope },
    search: debouncedSearch || undefined,
    where,
    sort: [{ field: sortBy, direction: sortDir }],
  }), [ownerScope, debouncedSearch, where, sortBy, sortDir])

  const queryKey = [
    workspaceId,
    activeTab,
    effectiveBaseView,
    debouncedSearch,
    JSON.stringify(where),
    queryFilter.error,
    sortBy,
    sortDir,
    requestLimit,
    isBoard ? "board" : "table",
    isBoard ? "" : (summaryFilter ?? ""),
  ].join("|")

  React.useLayoutEffect(() => {
    mutationScopeRef.current = queryKey
  }, [queryKey])

  const page = pageState.key === queryKey ? pageState.page : 1
  const setPage = React.useCallback(
    (next: number) => setPageState({ key: queryKey, page: next }),
    [queryKey]
  )
  const handlePageSizeChange = React.useCallback(
    (size: number) => { void saveTableSettings({ ...tableSettings, pagination: size }) },
    [saveTableSettings, tableSettings]
  )

  const selectionScope = `${queryKey}#${page}`
  const {
    selectedIds, selectedItems, toggleOne, clearSelection, retain: retainSelection, count,
  } = useBulkSelection(data, selectionScope)

  // Server summary stats (all counts come from SQL over the whole filtered query, never just the current page).
  const contactStats: SummaryStat<Contact>[] = React.useMemo(() => {
    const shown = (value: number | undefined) => (value === undefined ? UNCOUNTED : number(value))
    return [
      {
        key: "all",
        label: text("contacts"),
        filterFn: () => true,
        displayValue: () => number(listMeta.summary?.total ?? listMeta.total),
      },
      {
        key: "unassigned",
        label: text("unassigned"),
        color: "text-badge-warning-text",
        filterFn: (c: Contact) => !c.owner,
        displayValue: () => number(listMeta.summary?.unassigned ?? listMeta.counts?.unassigned ?? 0),
      },
      {
        key: "no_lifecycle",
        label: text("no lifecycle stage"),
        filterFn: (c: Contact) => !c.lifecycle_stage,
        displayValue: () => shown(listMeta.summary?.without_lifecycle_stage),
      },
      {
        key: "duplicates",
        label: text("duplicates"),
        color: "text-destructive",
        filterFn: () => true,
        displayValue: () => shown(listMeta.summary?.duplicate_emails),
      },
    ]
  }, [listMeta, text, number])

  // Fetch list or server board
  React.useEffect(() => {
    if (!workspaceId || !savedViews.ready) return

    queryControllerRef.current?.abort()
    const controller = new AbortController()
    queryControllerRef.current = controller
    const request = ++requestRef.current
    const quiet = quietRefresh.current

    async function loadContacts() {
      if (!metadata || queryFilter.error) {
        setData([])
        setBoardColumnsData([])
        setLoadError(metadataError ?? toServiceError(queryFilter.error))
        setIsLoading(!metadata && !metadataError)
        return
      }
      if (!quiet) setIsLoading(true)
      try {
        if (isBoard) {
          const { columns, meta, error } = await contactsService.board(
            { query: baseQueryRequest, items_limit: BOARD_ITEMS_PER_STAGE },
            { signal: controller.signal }
          )
          if (controller.signal.aborted || request !== requestRef.current) return
          if (error) {
            setLoadError(error)
            return
          }
          const nextPages = new Map<string, number>()
          for (const col of columns) nextPages.set(col.stage_id, 1)
          boardLoadedPages.current = nextPages
          setLoadError(null)
          setBoardColumnsData(columns)
          setData(dedupeContacts(columns.flatMap((col) => col.items)))
          setListMeta(meta)
        } else {
          const queryPayload: ContactQueryRequest = {
            ...baseQueryRequest,
            page: { number: page, size: requestLimit },
            ...(summaryFilter ? { summary: summaryFilter } : {}),
          }
          const { data: rows, error, meta } = await contactsService.query(queryPayload, { signal: controller.signal })
          if (controller.signal.aborted || request !== requestRef.current) return
          if (error) {
            setLoadError(error)
            return
          }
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
        }
      } catch (err) {
        if (!controller.signal.aborted && request === requestRef.current) {
          setLoadError(fromThrown(err, "The contacts could not be loaded."))
        }
      } finally {
        quietRefresh.current = false
        if (!controller.signal.aborted && request === requestRef.current) setIsLoading(false)
      }
    }

    void loadContacts()
    return () => { controller.abort() }
  }, [
    workspaceId,
    savedViews.ready,
    baseQueryRequest,
    page,
    requestLimit,
    summaryFilter,
    metadata,
    metadataError,
    queryFilter.error,
    refreshKey,
    isBoard,
    setPage,
  ])

  useRealtimeRecords({
    workspaceId,
    resources: ["contacts"],
    onChange: ({ resources, resync }) => {
      if (!resync && !resources.includes("contacts")) return
      quietRefresh.current = true
      setRefreshKey((k) => k + 1)
    },
  })

  React.useEffect(() => {
    retainSelection(data.map((row) => row.id))
  }, [data, retainSelection])

  // Board columns derive directly from server board response (preserving true counts, legacy stages & Unassigned).
  const boardColumns: BoardColumn[] = React.useMemo(() => {
    if (boardColumnsData.length > 0) {
      return boardColumnsData.map((col) => ({
        id: col.stage_id,
        label: col.stage_id === "null" ? displayText({ language }, "Unassigned") : col.label,
        color: col.stage_id === "null" ? "var(--stage-slate-light)" : col.color,
        count: col.count,
        nextPage: col.next_page,
      }))
    }
    return [
      ...lifecycleStages.map((s) => ({ id: s.id, label: s.name, color: s.color })),
      { id: "null", label: displayText({ language }, "Unassigned"), color: "var(--stage-slate-light)" },
    ]
  }, [boardColumnsData, lifecycleStages, language])

  const handleBoardLoadMore = React.useCallback(async (stageId: string) => {
    if (!isBoard || loadingMoreStages.current.has(stageId)) return
    const col = boardColumnsData.find((c) => c.stage_id === stageId)
    const nextPage = col?.next_page
    if (nextPage == null) return
    const scopeAtStart = mutationScopeRef.current
    const signal = queryControllerRef.current?.signal
    loadingMoreStages.current.add(stageId)
    try {
      const narrowedWhere = joinContactFilters([
        ...(baseQueryRequest.where ? [baseQueryRequest.where] : []),
        stageRule(stageId),
      ])
      const { data: moreRows, meta, error } = await contactsService.query(
        {
          ...baseQueryRequest,
          where: narrowedWhere,
          page: { number: nextPage, size: BOARD_ITEMS_PER_STAGE },
        },
        { signal }
      )
      if (signal?.aborted || mutationScopeRef.current !== scopeAtStart) return
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Couldn't load contacts"))
        return
      }
      boardLoadedPages.current.set(stageId, nextPage)
      setBoardColumnsData((prev) => prev.map((existing) => {
        if (existing.stage_id !== stageId) return existing
        const merged = dedupeContacts([...existing.items, ...moreRows])
        const total = meta.total
        const hasMore = moreRows.length > 0 && merged.length < total && nextPage * BOARD_ITEMS_PER_STAGE < total
        return {
          ...existing,
          count: total,
          items: merged,
          next_page: hasMore ? nextPage + 1 : null,
        }
      }))
      setData((prev) => dedupeContacts([...prev, ...moreRows]))
    } catch (err) {
      if (!signal?.aborted && mutationScopeRef.current === scopeAtStart) {
        toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Couldn't load contacts"))
      }
    } finally {
      loadingMoreStages.current.delete(stageId)
    }
  }, [isBoard, boardColumnsData, baseQueryRequest, language, text])

  const scopeCounts: Record<string, number> = listMeta.counts
    ? { all: listMeta.counts.all, my: listMeta.counts.mine, unassigned: listMeta.counts.unassigned }
    : {}

  const displayedView = (id: string) =>
    savedViews.active?.id === id ? savedViews.active : savedViews.views.find((view) => view.id === id)

  const tabItems: ContactTabItem[] = [
    ...SYSTEM_TABS.map((tab) => ({
      id: tab.id,
      label: text(tab.label),
      closable: false,
      canRename: false,
      canReorder: false,
      color: tabColors[tab.id],
      count: scopeCounts[tab.id] ?? (activeTab === tab.id ? listMeta.total : undefined),
    })),
    ...savedViews.views.map((view) => ({
      id: view.id,
      label: view.name,
      closable: view.can_delete,
      canRename: view.can_edit,
      canReorder: view.can_edit,
      showCount: activeTab === view.id,
      color: tabColors[view.id],
      count: activeTab === view.id ? listMeta.total : undefined,
    })),
  ]

  const serverPagination = React.useMemo(() => ({
    page: isBoard ? 1 : page,
    pageSize: requestLimit,
    total: listMeta.total,
    onPageChange: setPage,
    onPageSizeChange: handlePageSizeChange,
  }), [isBoard, page, requestLimit, listMeta.total, setPage, handlePageSizeChange])

  const handleTabClose = (id: string) => {
    const view = displayedView(id)
    if (view?.can_delete) setDeleteView(view)
  }

  const handleTabReorder = (tabs: { id: string }[]) => {
    void savedViews.reorder(tabs.map((tab) => tab.id).filter((id) => !isSystemContactView(id)))
  }

  const handleAddTab = () => setViewDialog({})
  const canSaveView = !savedViews.busy && !queryFilter.error

  const handleSetProperty = React.useCallback((propertyId: string, values: string[]) => {
    setProperty(propertyId, values)
  }, [setProperty])

  const activeFilters: GenericActiveFilter[] = pinnedFilterIds.map((id) => {
    const field = metadata ? contactFilterField(id, metadata) : undefined
    const options = field?.key === "owner_id" ? ownerOptions
      : field?.key === "lifecycle_stage" ? lifecycleStages.map((stage) => ({ value: stage.id, label: stage.name }))
      : field?.key === "lead_status" ? LEAD_STATUS_OPTIONS
      : field?.type === "boolean" ? ["true", "false", "unknown"] : field?.options ?? undefined
    const type = field?.type === "date" ? "date" : field?.type === "number" ? "number"
      : options?.length ? "simple-property" : "text"
    const reason = filterUnavailableReason(
      language,
      contactFilterReasonKey(id, metadata),
      field?.reason ?? text("This filter is unavailable.")
    )
    return {
      id,
      label: filterFieldLabel(language, field?.key ?? id, field?.label ?? id),
      type,
      options,
      disabled: !field?.available,
      reason,
      value: type === "date" ? filters.dateRanges[id] ?? "all"
        : type === "number" ? filters.numbers[id] ?? { min: "", max: "" }
        : type === "simple-property" ? filters.properties[id] ?? [] : filters.properties[id]?.[0] ?? "",
      onChange: (value: unknown) => {
        if (type === "date") {
          if (value === "custom") { setSidebarOpen(true); return }
          updateDateRange(id, value as DateRangeFilter)
        } else if (type === "number") {
          const bounds = (value ?? {}) as { min?: string | number; max?: string | number }
          updateNumber(id, "min", String(bounds.min ?? ""))
          updateNumber(id, "max", String(bounds.max ?? ""))
        } else {
          handleSetProperty(id, Array.isArray(value) ? (value as string[]) : value ? [String(value)] : [])
        }
      },
    }
  })

  const tableColumns = React.useMemo(() => {
    const colMap = new Map(baseTableColumns.map((col) => {
      const id = col.id || (col as { accessorKey?: string }).accessorKey
      return [id, col]
    }))
    return visibleColumnIds
      .map((id) => colMap.get(id))
      .filter((col): col is typeof baseTableColumns[0] => !!col)
  }, [baseTableColumns, visibleColumnIds])

  const allColumnOptions = React.useMemo(() => {
    const seen = new Set<string>()
    const allPotential: ColumnItem[] = []

    baseTableColumns.forEach((col) => {
      if (col.id === "select") return
      const colId = col.id || (col as { accessorKey?: string }).accessorKey
      if (!colId || seen.has(colId)) return
      seen.add(colId)
      allPotential.push({
        id: colId,
        label: (col.header as string) || colId,
        visible: visibleColumnIds.includes(colId),
      })
    })

    propertyGroups.forEach((group) => {
      group.items.forEach((prop) => {
        if (!seen.has(prop.id)) {
          seen.add(prop.id)
          allPotential.push({
            id: prop.id,
            label: prop.label,
            visible: visibleColumnIds.includes(prop.id),
          })
        }
      })
    })

    const visibleColumns = visibleColumnIds
      .filter((id) => id !== "select")
      .map((id) => allPotential.find((c) => c.id === id))
      .filter((c): c is ColumnItem => !!c)

    const hiddenColumns = allPotential.filter((c) => !visibleColumnIds.includes(c.id))
    return [...visibleColumns, ...hiddenColumns]
  }, [visibleColumnIds, propertyGroups, baseTableColumns])

  const handleColumnSave = (updatedColumns: ColumnItem[], newFrozenCount: number) => {
    const newVisibleIds = ["select", ...updatedColumns.filter((c) => c.visible).map((c) => c.id)]
    const uniqueIds = [...new Set(newVisibleIds)]
    setVisibleColumnIds(uniqueIds)
    setColumnVersion((v) => v + 1)
    localStorage.setItem("crm_contact_visible_columns", JSON.stringify(uniqueIds))
    localStorage.setItem("crm_contact_frozen_columns", newFrozenCount.toString())
    toast.success(text("Columns updated successfully"))
    setColumnEditorOpen(false)
  }

  const exportColumns = React.useMemo<ExportColumn[]>(() => {
    const builtInLabels: Record<string, string> = {
      first_name: "First Name",
      last_name: "Last Name",
      email: "Email",
      phone: "Phone",
      mobile_phone: "Mobile Phone",
      company: "Company",
      lifecycle_stage: "Lifecycle Stage",
      lead_status: "Lead Status",
      owner: "Owner",
      job_title: "Job Title",
      source: "Source",
      city: "City",
      state: "State/Region",
      country: "Country/Region",
      industry: "Industry",
      website_url: "Website URL",
      linkedin_url: "LinkedIn URL",
      createDate: "Created",
      updated_at: "Updated",
    }
    const builtInIds = Object.keys(builtInLabels)
    const builtIns: ExportColumn[] = builtInIds.map((id) => ({
      id,
      label: text(builtInLabels[id]),
      visible: visibleColumnIds.includes(id),
    }))
    const seen = new Set(builtInIds)
    const custom: ExportColumn[] = properties
      .filter((p) => !seen.has(p.name) && !p.is_archived)
      .map((p) => ({
        id: p.name,
        label: p.label,
        visible: visibleColumnIds.includes(p.name),
      }))
    return [...builtIns, ...custom]
  }, [visibleColumnIds, properties, text])

  const handleExportSlideOver = async (format: ExportFormat, columnIds: string[], scope: ExportScope) => {
    if (format !== "csv") {
      toast.info(text("Only CSV export is supported"))
      return false
    }
    if (scope === "selected" && selectedItems.length === 0) {
      toast.error(text("The selected contacts are no longer on this page. Select them again to export."))
      return false
    }
    const scopeAtStart = mutationScopeRef.current
    try {
      const exportQuery: ContactQueryRequest = {
        ...baseQueryRequest,
        ...(summaryFilter && !isBoard ? { summary: summaryFilter } : {}),
      }
      const { data: result, error } = await contactsService.export({
        scope,
        columns: columnIds.filter((col) => col !== "select"),
        ids: scope === "selected" ? selectedItems.map((c) => c.id) : undefined,
        query: exportQuery,
      })
      if (mutationScopeRef.current !== scopeAtStart) return false
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to export contacts"))
        return false
      }
      if (!result) return false
      const url = URL.createObjectURL(new Blob([result.content], { type: "text/csv;charset=utf-8" }))
      const link = document.createElement("a")
      link.href = url
      link.download = result.file_name
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(
        text(result.row_count === 1 ? "Exported {count} contact" : "Exported {count} contacts", {
          count: number(result.row_count),
        })
      )
      return true
    } catch (err) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to export contacts"))
      return false
    }
  }

  const moreFilters = React.useMemo(() => metadata
    ? [...new Set(metadata.fields.map((field) => field.group))].map((group) => ({
        category: filterGroupLabel(language, group),
        items: metadata.fields
          .filter((field) => field.group === group && field.available)
          .map((field) => ({
            id: field.key,
            name: filterFieldLabel(language, field.key, field.label),
            type: field.type,
          })),
      }))
    : [], [metadata, language])

  const handleUpdateCell = async (contact: Contact, columnId: string, value: string | number | boolean | null) => {
    if (!canEdit) {
      toast.error(text("You don't have permission to edit contacts"))
      return
    }
    try {
      const dbColumn = CONTACT_FIELD_MAPPING[columnId] ?? getColumn(columnId)
      const updates: Record<string, unknown> = {}
      if (STANDARD_CONTACT_FIELDS.has(dbColumn)) {
        updates[dbColumn] = toApiValue(dbColumn, value)
      } else {
        updates.custom_fields = {
          ...(contact.custom_fields as Record<string, unknown> || {}),
          [dbColumn]: value,
        }
      }

      const { error } = await contactsService.update(
        contact.id,
        updates as Partial<Contact>,
        workspaceId!,
        { ifMatch: contact.version ? `"${contact.version}"` : undefined }
      )
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to update contact"))
        return
      }
      toast.success(text("Contact updated"))
      setRefreshKey((k) => k + 1)
    } catch (err: unknown) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to update contact"))
    }
  }

  const handleContactDragEnd = async (result: { active: string; over: string | null; overColumn?: string }) => {
    const { active, over, overColumn } = result
    if (!over || active === over) return
    if (!canEdit) {
      toast.error(text("You don't have permission to edit contacts"))
      return
    }
    if (movingContacts.current.has(active)) return

    const contact = data.find((c) => c.id === active)
    if (!contact) return

    const sourceStage = contact.lifecycle_stage || "null"
    const targetStage = overColumn || over
    if (sourceStage === targetStage) return

    const nextLifecycleStage: string | null = targetStage === "null" ? null : targetStage
    const previousLifecycleStage = contact.lifecycle_stage
    const scopeAtStart = mutationScopeRef.current
    const affectedStages = [sourceStage, targetStage]
    const stageDisplayName = targetStage === "null"
      ? text("Unassigned")
      : (boardColumns.find((col) => col.id === targetStage)?.label ?? targetStage)

    movingContacts.current.add(active)
    setActiveMoves((n) => n + 1)

    const optimisticContact: Contact = { ...contact, lifecycle_stage: nextLifecycleStage as Contact["lifecycle_stage"] }
    setData((prev) => prev.map((c) => (c.id === active ? optimisticContact : c)))
    setBoardColumnsData((prev) => prev.map((col) => {
      if (col.stage_id === sourceStage) {
        return {
          ...col,
          count: Math.max(0, col.count - 1),
          items: col.items.filter((item) => item.id !== active),
        }
      }
      if (col.stage_id === targetStage) {
        return {
          ...col,
          count: col.count + 1,
          items: [optimisticContact, ...col.items.filter((item) => item.id !== active)],
        }
      }
      return col
    }))

    try {
      const { error } = await contactsService.update(
        active,
        { lifecycle_stage: nextLifecycleStage } as unknown as Partial<Contact>,
        workspaceId!,
        { ifMatch: contact.version ? `"${contact.version}"` : undefined }
      )
      if (error) throw error

      toast.success(text("Moved {name} to {stage}", { name: contact.first_name, stage: stageDisplayName }))

      if (isBoard) {
        const refreshAffectedColumns = async () => {
          const signal = queryControllerRef.current?.signal
          if (signal?.aborted || mutationScopeRef.current !== scopeAtStart) return
          try {
            const { columns, meta, error: refreshError } = await contactsService.board(
              {
                query: baseQueryRequest,
                items_limit: BOARD_ITEMS_PER_STAGE,
                board_stages: affectedStages,
              },
              { signal }
            )
            if (signal?.aborted || mutationScopeRef.current !== scopeAtStart) return
            if (refreshError) throw refreshError

            const refreshed = await Promise.all(columns.map(async (column) => {
              const items = [...column.items]
              let total = column.count
              let lastPage = 1
              const loaded = boardLoadedPages.current.get(column.stage_id) ?? 1
              const pages = Math.min(loaded, Math.ceil(total / BOARD_ITEMS_PER_STAGE))
              for (let p = 2; p <= pages; p++) {
                const narrowedWhere = joinContactFilters([
                  ...(baseQueryRequest.where ? [baseQueryRequest.where] : []),
                  stageRule(column.stage_id),
                ])
                const pageRes = await contactsService.query(
                  { ...baseQueryRequest, where: narrowedWhere, page: { number: p, size: BOARD_ITEMS_PER_STAGE } },
                  { signal }
                )
                if (pageRes.error) throw pageRes.error
                items.push(...pageRes.data)
                total = pageRes.meta.total
                lastPage = p
                if (pageRes.data.length === 0 || p * BOARD_ITEMS_PER_STAGE >= total) break
              }
              const deduped = dedupeContacts(items)
              return {
                ...column,
                count: total,
                items: deduped,
                next_page: lastPage * BOARD_ITEMS_PER_STAGE < total && deduped.length < total ? lastPage + 1 : null,
              }
            }))

            if (signal?.aborted || mutationScopeRef.current !== scopeAtStart) return
            setListMeta(meta)
            setBoardColumnsData((prev) => {
              const byStage = new Map(refreshed.map((col) => [col.stage_id, col]))
              const updated = prev.map((col) => byStage.get(col.stage_id) ?? col)
              for (const col of refreshed) {
                if (!prev.some((existing) => existing.stage_id === col.stage_id)) updated.push(col)
              }
              return updated
            })
            setData((prev) => {
              const incoming = refreshed.flatMap((col) => col.items)
              const incomingIds = new Set(incoming.map((c) => c.id))
              const affectedSet = new Set(affectedStages)
              const unaffected = prev.filter((c) => !affectedSet.has(c.lifecycle_stage || "null") && !incomingIds.has(c.id))
              return dedupeContacts([...unaffected, ...incoming])
            })
          } catch {
            if (!signal?.aborted && mutationScopeRef.current === scopeAtStart) {
              setRefreshKey((k) => k + 1)
            }
          }
        }
        const chained = boardRefreshQueue.current.then(refreshAffectedColumns)
        boardRefreshQueue.current = chained
        await chained
      } else {
        setRefreshKey((k) => k + 1)
      }
    } catch (err) {
      if (mutationScopeRef.current !== scopeAtStart) return
      const revertedContact: Contact = { ...contact, lifecycle_stage: previousLifecycleStage }
      setData((prev) => prev.map((c) => (c.id === active ? revertedContact : c)))
      setBoardColumnsData((prev) => prev.map((col) => {
        if (col.stage_id === targetStage) {
          return {
            ...col,
            count: Math.max(0, col.count - 1),
            items: col.items.filter((item) => item.id !== active),
          }
        }
        if (col.stage_id === sourceStage) {
          return {
            ...col,
            count: col.count + 1,
            items: [revertedContact, ...col.items.filter((item) => item.id !== active)],
          }
        }
        return col
      }))
      const failure = fromThrown(err)
      toast.error(serviceErrorText(language, failure) ?? text("Failed to move contact"))
      if (failure.status === 409 || failure.status === 412 || failure.status === 428) {
        setRefreshKey((k) => k + 1)
      }
    } finally {
      movingContacts.current.delete(active)
      setActiveMoves((n) => Math.max(0, n - 1))
    }
  }

  const handleBoardCardAction = React.useCallback((contact: Contact, action: CardAction) => {
    switch (action) {
      case "full-preview":
      case "edit":
        router.push(`/contacts/${contact.id}`)
        break
      case "sidebar-preview":
        setPreviewContact(contact)
        break
      case "delete":
        setDeleteContactTarget(contact)
        break
    }
  }, [router])

  const confirmDeleteSingleContact = async () => {
    if (!deleteContactTarget || !workspaceId) return
    const target = deleteContactTarget
    const title = `${target.first_name || ""} ${target.last_name || ""}`.trim() || text("Untitled contact")
    try {
      const { error } = await contactsService.delete(target.id, workspaceId, {
        ifMatch: target.version ? `"${target.version}"` : undefined,
      })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to delete contact"))
        if (error.status === 409 || error.status === 412 || error.status === 428) {
          setRefreshKey((k) => k + 1)
        }
        return
      }
      toast.success(text('Deleted "{title}"', { title }))
      setDeleteContactTarget(null)
      setRefreshKey((k) => k + 1)
    } catch (err) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to delete contact"))
    }
  }

  const failedIdsOf = (bulkResult: ContactBulkResult | null) =>
    (bulkResult?.results ?? []).filter((r) => !r.ok).map((r) => r.id)

  const handleBulkDelete = async () => {
    if (!workspaceId) return
    try {
      const { data: result, error } = await contactsService.bulk("delete", selectedItems, workspaceId)
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to delete contacts"))
        return
      }
      const succeeded = result?.succeeded ?? 0
      const failed = result?.failed ?? selectedItems.length
      if (failed > 0) {
        const failedIds = failedIdsOf(result)
        retainSelection(failedIds)
        toast.error(
          text(failed > 1 ? "Failed to delete {count} contacts" : "Failed to delete {count} contact", {
            count: number(failed),
          })
        )
      } else {
        clearSelection()
      }
      if (succeeded > 0) {
        toast.success(
          text(succeeded > 1 ? "Deleted {count} contacts" : "Deleted {count} contact", {
            count: number(succeeded),
          })
        )
        setRefreshKey((k) => k + 1)
      }
    } catch (err) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to delete contacts"))
    }
  }

  const bulkEditFields: BulkEditField[] = React.useMemo(() => [
    {
      id: "lifecycle_stage",
      label: text("Lifecycle Stage"),
      type: "select",
      options: lifecycleStages.map((s) => ({ value: s.id, label: s.name })),
    },
    {
      id: "lead_status",
      label: text("Lead Status"),
      type: "select",
      options: LEAD_STATUS_OPTIONS,
    },
    {
      id: "owner_id",
      label: text("Contact Owner"),
      type: "select",
      options: owners.map((o) => ({ value: o.clerk_user_id || o.id, label: `${o.first_name} ${o.last_name}`.trim() })),
    },
  ], [lifecycleStages, owners, text])

  const handleBulkEditUpdate = async (updates: Record<string, unknown>) => {
    if (!workspaceId) return { success: 0, failed: selectedItems.length }
    try {
      const fields = { ...updates }
      if (typeof fields.lead_status === "string" && fields.lead_status) {
        fields.lead_status = leadStatusParam(fields.lead_status)
      }
      const { data: result, error } = await contactsService.bulk("update", selectedItems, workspaceId, { fields })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to update contacts"))
        return { success: 0, failed: 0 }
      }
      const succeeded = result?.succeeded ?? 0
      const failed = result?.failed ?? selectedItems.length
      if (failed > 0) {
        retainSelection(failedIdsOf(result))
      } else {
        clearSelection()
      }
      return { success: succeeded, failed }
    } catch (err) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to update contacts"))
      return { success: 0, failed: 0 }
    }
  }

  const handleBulkAssign = async (ownerId: string, ownerName: string) => {
    if (!workspaceId) return
    try {
      const { data: result, error } = await contactsService.bulk("assign", selectedItems, workspaceId, {
        ownerId: ownerId || null,
      })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to assign contacts"))
        return
      }
      const succeeded = result?.succeeded ?? 0
      const failed = result?.failed ?? selectedItems.length
      if (failed > 0) {
        retainSelection(failedIdsOf(result))
        toast.error(
          text(failed > 1 ? "Failed to assign {count} contacts" : "Failed to assign {count} contact", {
            count: number(failed),
          })
        )
      } else {
        clearSelection()
      }
      if (succeeded > 0) {
        toast.success(
          text(succeeded > 1 ? "Assigned {count} contacts to {name}" : "Assigned {count} contact to {name}", {
            count: number(succeeded),
            name: ownerName,
          })
        )
        setRefreshKey((k) => k + 1)
      }
    } catch (err) {
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to assign contacts"))
    }
  }

  const showSavedViewsBar = !!(savedViews.active || savedViews.error)

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <ContactsPageHeader
        canCreate={canCreate}
        setCreateContactOpen={setCreateContactOpen}
        tabItems={tabItems}
        activeTab={activeTab}
        setActiveTab={(id) => {
          if (!savedViews.busy) {
            clearSelection()
            savedViews.select(id)
          }
        }}
        handleTabClose={handleTabClose}
        handleTabReorder={handleTabReorder}
        handleAddTab={handleAddTab}
        addViewDisabled={!canSaveView || !savedViews.sharing?.can_create_private}
        language={language}
        dir={dir}
        onRenameTab={(id, newName) => {
          const view = displayedView(id)
          if (view?.can_edit) void savedViews.update(view, { name: newName })
        }}
        onColorChangeTab={(id, color) => {
          setTabColors((prev) => ({ ...prev, [id]: color }))
          toast.success(text("Color updated"))
        }}
      />

      {showSavedViewsBar && (
        <div className="px-4 pt-2 flex flex-wrap items-center gap-2 text-xs" aria-label={text("Saved views")}>
          {savedViews.error && (
            <div role="alert" className="text-destructive flex items-center gap-2">
              <span>{serviceErrorText(language, savedViews.error)}</span>
              <button
                type="button"
                className="underline font-medium"
                onClick={() => { void savedViews.reload() }}
              >
                {text("Retry")}
              </button>
            </div>
          )}
          {savedViews.active && (
            <div className="flex flex-wrap items-center gap-2">
              {savedViews.dirty && (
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
                  disabled={!canSaveView || savedViews.conflict}
                  onClick={() => {
                    if (savedViews.active) void savedViews.update(savedViews.active, { definition })
                  }}
                >
                  {text("Save changes")}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={!canSaveView || !savedViews.sharing?.can_create_private}
                onClick={handleAddTab}
              >
                {text("Save as new")}
              </Button>
              {(savedViews.dirty || savedViews.conflict) && (
                <Button size="sm" variant="outline" disabled={savedViews.busy} onClick={savedViews.discard}>
                  {text(savedViews.conflict ? "Reload view" : "Discard")}
                </Button>
              )}
              {savedViews.active.can_edit && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={savedViews.busy}
                  onClick={() => setViewDialog({ view: savedViews.active! })}
                >
                  {text("Manage saved view")}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col flex-1 min-h-0 border border-border rounded-xl overflow-hidden mx-2 mt-2 mb-2 bg-background shadow-sm">
        <CrmFilterBar
          placeholder="Search contacts..."
          searchValue={filters.search}
          onSearchChange={updateSearch}
          activeFilters={activeFilters}
          pinnedFilterIds={pinnedFilterIds}
          onAddPinnedFilter={addPinnedFilter}
          onRemovePinnedFilter={removePinnedFilter}
          onClearAll={clearQueryFilters}
          activeFilterCount={totalFilterCount}
          moreFilters={moreFilters}
          enableMoreFilters
          onAdvancedFilterClick={() => setSidebarOpen(true)}
          onEditColumnsClick={() => setColumnEditorOpen(true)}
          onExportClick={() => setExportOpen(true)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          tableSettings={tableSettings}
          onTableSettingsChange={saveTableSettings}
          language={language}
          dir={dir}
        />

        <CrmPageContent
          inlinePanel={
            <>
              {previewContact && (
                <RecordPreviewPanel
                  recordType="contact"
                  recordId={previewContact?.id || null}
                  open={!!previewContact}
                  onOpenChange={(open) => !open && setPreviewContact(null)}
                  onSuccess={() => setRefreshKey((k) => k + 1)}
                  language={language}
                  dir={dir}
                />
              )}
            </>
          }
        >
          <div className="flex-1 min-h-0 flex flex-col">
            {savedViews.detailError ? (
              <div className="p-6" role="alert">
                <EmptyState
                  variant="fancy"
                  title={text("Couldn't load contacts")}
                  description={serviceErrorText(language, savedViews.detailError) ?? undefined}
                  icon={AlertTriangle}
                  actionLabel={text("Retry")}
                  onAction={() => { void savedViews.reload() }}
                />
              </div>
            ) : !!workspaceId && (!savedViews.ready || isLoading) ? (
              <CrmTableSkeleton columnCount={Math.max(1, visibleColumnIds.length - 1)} rowCount={10} />
            ) : loadError ? (
              <div className="p-6">
                <EmptyState
                  variant="fancy"
                  title={text("Couldn't load contacts")}
                  description={serviceErrorText(language, loadError) ?? undefined}
                  icon={AlertTriangle}
                  actionLabel={text("Retry")}
                  onAction={() => {
                    if (metadataError) setMetadataAttempt((attempt) => attempt + 1)
                    else if (queryFilter.error) clearQueryFilters()
                    else setRefreshKey((k) => k + 1)
                  }}
                />
              </div>
            ) : data.length === 0 && !isBoard && (listMeta.workspaceVisibleTotal === 0 ||
              (listMeta.workspaceVisibleTotal === undefined && listMeta.total === 0 && totalFilterCount === 0 && !summaryFilter && activeTab === "all")) ? (
              <div className="p-6">
                <EmptyState
                  variant="fancy"
                  title={text("No contacts yet")}
                  description={text("Add your first contact to start building your pipeline.")}
                  icon={UserRound}
                  actionLabel={canCreate ? text("Create contact") : undefined}
                  onAction={() => setCreateContactOpen(true)}
                />
              </div>
            ) : data.length === 0 && !isBoard ? (
              <div className="flex-1 flex flex-col min-h-0">
                <SummaryStatsBar
                  data={data}
                  stats={contactStats}
                  activeFilter={summaryFilter}
                  onFilterChange={(key) => setSummaryFilter(key === "all" || !key ? null : (key as ContactSummaryFilter))}
                  language={language}
                  dir={dir}
                />
                <div className="p-6">
                  <EmptyState
                    variant="fancy"
                    title={text("No contacts found")}
                    description={text("We couldn't find any contacts matching your criteria. Try adjusting your filters or search query.")}
                    icon={UserRound}
                    actionLabel={text("Clear Filters")}
                    onAction={clearQueryFilters}
                  />
                </div>
              </div>
            ) : (
              <div key={viewMode} className="flex-1 flex flex-col min-h-0 animate-in fade-in slide-in-from-bottom-2 duration-200">
                {viewMode === "table" ? (
                  <>
                    <SummaryStatsBar
                      data={data}
                      stats={contactStats}
                      activeFilter={summaryFilter}
                      onFilterChange={(key) => setSummaryFilter(key === "all" || !key ? null : (key as ContactSummaryFilter))}
                      language={language}
                      dir={dir}
                    />
                    <ContactsTableView
                      data={data}
                      tableColumns={tableColumns}
                      columnVersion={columnVersion}
                      selectedIds={selectedIds}
                      toggleOne={toggleOne}
                      tableSettings={tableSettings}
                      handleUpdateCell={handleUpdateCell}
                      setPreviewContact={setPreviewContact}
                      onHistoryClick={(contact) => {
                        setHistoryContact(contact)
                        setHistoryPanelOpen(true)
                      }}
                      sorting={sorting}
                      onSortingChange={setSorting}
                      serverPagination={serverPagination}
                      language={language}
                      dir={dir}
                      footerToolbar={count > 0 ? (
                        <BulkActionToolbar
                          variant="footer"
                          count={count}
                          entityName="contact"
                          onDelete={handleBulkDelete}
                          onAssignOwner={handleBulkAssign}
                          onExport={() => setExportOpen(true)}
                          onEdit={() => setBulkEditOpen(true)}
                          onCreateTask={() => setCreateTaskOpen(true)}
                          onClear={clearSelection}
                          members={owners.map((o) => ({
                            id: o.clerk_user_id || o.id,
                            name: `${o.first_name} ${o.last_name}`.trim(),
                          }))}
                          language={language}
                          dir={dir}
                        />
                      ) : undefined}
                    />
                  </>
                ) : (
                  <ContactsBoardView
                    data={data}
                    boardColumns={boardColumns}
                    setPreviewContact={setPreviewContact}
                    onCardAction={handleBoardCardAction}
                    onDragEnd={handleContactDragEnd}
                    onLoadMore={handleBoardLoadMore}
                    language={language}
                    dir={dir}
                  />
                )}
              </div>
            )}
          </div>
        </CrmPageContent>
      </div>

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
              : savedViews.create({ ...meta, resource: "contacts", definition })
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
                onClick={async () => {
                  const target = deleteView
                  if (await savedViews.remove(target)) setDeleteView(null)
                }}
              >
                {text("Delete")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {deleteContactTarget && (
        <Dialog open onOpenChange={(open) => { if (!open) setDeleteContactTarget(null) }}>
          <DialogContent dir={dir} className="sm:max-w-md text-start">
            <DialogHeader>
              <DialogTitle>{text("Delete")}</DialogTitle>
              <DialogDescription>
                {text('Are you sure you want to delete "{name}"?', {
                  name: `${deleteContactTarget.first_name || ""} ${deleteContactTarget.last_name || ""}`.trim() || text("Untitled contact"),
                })}
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDeleteContactTarget(null)}>
                {text("Cancel")}
              </Button>
              <Button variant="destructive" onClick={() => { void confirmDeleteSingleContact() }}>
                {text("Delete")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {sidebarOpen && (
        <CrmFilterSidebar
          open={sidebarOpen}
          onOpenChange={setSidebarOpen}
          metadata={metadata}
          error={metadataError}
          onRetry={() => setMetadataAttempt((attempt) => attempt + 1)}
          value={advancedWhere}
          onApply={(value) => setAdvancedQueries((previous) => ({ ...previous, [advancedKey]: value }))}
          onClearAll={clearQueryFilters}
          quickFilterCount={activeFilterCount}
          language={language}
          dir={dir}
        />
      )}

      {createContactOpen && (
        <CreateContactSheet
          open={createContactOpen}
          onOpenChange={setCreateContactOpen}
          onSuccess={() => setRefreshKey((k) => k + 1)}
        />
      )}

      {columnEditorOpen && (
        <CrmColumnEditor
          open={columnEditorOpen}
          onOpenChange={setColumnEditorOpen}
          columns={allColumnOptions}
          propertyGroups={propertyGroups}
          onSave={handleColumnSave}
          language={language}
          dir={dir}
        />
      )}

      {bulkEditOpen && (
        <BulkEditSheet
          open={bulkEditOpen}
          onClose={() => setBulkEditOpen(false)}
          onSaved={() => { setRefreshKey((k) => k + 1) }}
          entityName="contact"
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
          onSaved={() => { clearSelection(); setRefreshKey((k) => k + 1) }}
          entityType="contact"
          entityId={selectedItems[0]?.id || ""}
          workspaceId={workspaceId}
        />
      )}

      {exportOpen && (
        <ExportSlideOver
          open={exportOpen}
          onOpenChange={setExportOpen}
          entityLabel="Contacts"
          columns={exportColumns}
          formats={["csv"]}
          totalCount={listMeta.workspaceVisibleTotal ?? listMeta.total}
          filteredCount={listMeta.filteredTotal ?? listMeta.total}
          selectedCount={count}
          hasActiveFilter={totalFilterCount > 0 || !!debouncedSearch || activeTab !== "all" || !!summaryFilter}
          onExport={handleExportSlideOver}
          language={language}
          dir={dir}
        />
      )}

      {historyPanelOpen && (
        <PropertyHistoryPanel
          entityType="contact"
          entityId={historyContact?.id || null}
          entityTitle={historyContact ? `${historyContact.first_name} ${historyContact.last_name || ""}`.trim() : undefined}
          open={historyPanelOpen}
          onOpenChange={setHistoryPanelOpen}
        />
      )}
    </CrmPageLayout>
  )
}
