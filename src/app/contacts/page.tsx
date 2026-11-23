"use client"

import * as React from "react"
import { getCoreColumns, createDynamicColumn, type OwnerOption } from "./columns"
import { CONTACT_FIELD_MAPPING, STANDARD_CONTACT_FIELDS } from "./contact-field-mapping"
import { ContactsPageHeader } from "./ContactsPageHeader"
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
import dynamic from "next/dynamic"
const RecordPreviewPanel = dynamic(
  () => import("@/components/crm/RecordPreviewPanel").then(mod => ({ default: mod.RecordPreviewPanel })),
  { ssr: false }
)
import { UserPlus, UserRound, Download, Upload, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { exportToCSV } from "@/lib/utils"
import type { ColumnDef, SortingState } from "@tanstack/react-table"

// Generic CRM Components
import { CrmPageLayout, CrmPageHeader, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { CrmFilterBar, GenericActiveFilter } from "@/components/crm/CrmFilterBar"
const CrmFilterSidebar = dynamic(
  () => import("./ContactFilterSidebar").then(mod => ({ default: mod.ContactFilterSidebar })),
  { ssr: false }
)
import type { ColumnItem } from "@/components/crm/CrmColumnEditor"
const CrmColumnEditor = dynamic(
  () => import("@/components/crm/CrmColumnEditor").then(mod => ({ default: mod.CrmColumnEditor })),
  { ssr: false }
)


import { useCrmFilters, DateRangeFilter } from "@/hooks/use-crm-filters"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import type { BulkEditField } from "@/components/crm/BulkEditSheet"
const BulkEditSheet = dynamic(
  () => import("@/components/crm/BulkEditSheet").then(mod => ({ default: mod.BulkEditSheet })),
  { ssr: false }
)
import type { ExportColumn, ExportFormat, ExportScope } from "@/components/crm/ExportSlideOver"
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
import { usePanelCards } from "@/hooks/use-panel-cards"

import { contactsService, getColumn, leadStatusParam } from "@/services/contacts"
import type { ContactFilterMetadata, ContactFilterNode, ContactListMeta, ContactOwnerScope } from "@/services/contacts"
import { buildContactWhere, contactFilterField, contactFilterReasonKey, countContactRules } from "@/lib/contact-query-filters"
import { Contact, Profile } from "@/lib/types/crm"
import { useAuth } from "@/hooks/use-auth"
import { useRouter } from "next/navigation"
import { logAudit } from "@/lib/audit"
import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"
import { EmptyState } from "@/components/shared/EmptyState"
import { toast } from "sonner"
import { useDebounce } from "@/hooks/use-debounce"
import { usePermissions } from "@/hooks/use-permissions"
import { propertiesToGroups } from "@/lib/crm-properties"
import { useProperties } from "@/hooks/use-properties"
import { authService } from "@/services/auth"
import { LEAD_STATUS_OPTIONS } from "@/lib/crm-constants"
import { useLifecycleStages } from "@/hooks/use-lifecycle-stages"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { applicationText, displayText, formatCount } from "@/lib/application-i18n"
import { filterUnavailableReason, filterFieldLabel, filterGroupLabel } from "@/lib/crm-filter-labels"
import { fromThrown, serviceErrorText, toServiceError } from "@/lib/service-error"
import type { ServiceError } from "@/lib/types/crm"

const DEFAULT_PAGE_SIZE = 25
/** The board still renders one wide page until its per-column paging exists (P5). */
const BOARD_LIMIT = 500
/** Column ids the list endpoint can actually sort by; anything else must not offer a sort. */
const SORTABLE_COLUMNS: Record<string, string> = {
  first_name: "first_name",
  last_name: "last_name",
  email: "email",
  phone: "phone",
  createDate: "created_at",
  created_at: "created_at",
  updated_at: "updated_at",
}
/** Stable identity for "no selection", so an empty filter never re-triggers the request. */
/** Shown where a counter would need a server aggregate the list endpoint does not expose yet. */
const UNCOUNTED = "—"
/** The tab names the page seeds itself; stored renames and user-created views are left alone. */
const BUILT_IN_TAB_LABELS: Record<string, string> = {
  all: 'All contacts', my: 'My contacts', unassigned: 'Unassigned',
}

/**
 * Picker values are display labels ("In progress") while the API stores codes, and an empty
 * owner means "unassign", which the API expects as null instead of an empty id.
 */
function toApiValue(column: string, value: string | number | boolean | null) {
  if (column === "owner_id" && (value === "" || value === null)) return null
  if (column === "lead_status" && typeof value === "string" && value.trim()) return leadStatusParam(value)
  return value
}

export default function ContactsPage() {
  // The shell keeps `<main dir="ltr">`, so this page declares its own root and passes the same
  // language/direction to every component whose portals render outside it.
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => applicationText(language, value, params),
    [language]
  )
  const number = React.useCallback((value: number) => formatCount(language, value), [language])
  const [data, setData] = React.useState<Contact[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [listMeta, setListMeta] = React.useState<ContactListMeta>({ page: 1, limit: DEFAULT_PAGE_SIZE, total: 0 })
  const [loadError, setLoadError] = React.useState<ServiceError | null>(null)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [viewMode, setViewMode] = React.useState<"table" | "board">("table")
  const [summaryFilter, setSummaryFilter] = React.useState<string | null>(null)
  // A page belongs to the query that produced it: when any part of the query changes the stored
  // key stops matching, so the list falls back to page 1 in the same render and never requests
  // a page that no longer exists.
  const [pageState, setPageState] = React.useState({ key: "", page: 1 })
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "createDate", desc: true }])
  /** Only the newest request may write the list; an older response is dropped. */
  const requestRef = React.useRef(0)
  /** A realtime re-read updates the rows in place instead of replacing the table with a skeleton. */
  const quietRefresh = React.useRef(false)

  const contactStats: SummaryStat<Contact>[] = React.useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of data) {
      const key = item.email?.toLowerCase().trim() || ""
      if (key) counts.set(key, (counts.get(key) || 0) + 1)
    }
    const duplicateKeys = new Set<string>()
    for (const [key, count] of counts) {
      if (count > 1) duplicateKeys.add(key)
    }

    // The bar sits above a server-paged list, so a count taken from `data` would describe one
    // page. The duplicates and missing-stage totals are server aggregates over the filtered
    // set; only the fixture, which computes neither, falls back to the uncounted marker.
    const shown = (count: number | undefined) => (count === undefined ? UNCOUNTED : number(count))
    return [
      { key: "all", label: text('contacts'), filterFn: () => true, displayValue: () => number(listMeta.total) },
      { key: "unassigned", label: text('unassigned'), color: "text-badge-warning-text", filterFn: (c) => !c.owner,
        displayValue: (rows) => number(listMeta.counts?.unassigned ?? rows.filter(c => !c.owner).length) },
      { key: "no_lifecycle", label: text('no lifecycle stage'), filterFn: (c) => !c.lifecycle_stage,
        displayValue: () => shown(listMeta.summary?.without_lifecycle_stage) },
      { key: "duplicates", label: text('duplicates'), color: "text-destructive", filterFn: (c) => {
        const email = c.email?.toLowerCase().trim()
        if (!email) return false
        return duplicateKeys.has(email)
      }, displayValue: () => shown(listMeta.summary?.duplicate_emails) },
    ]
  }, [data, listMeta, text, number])

  const summaryFilteredData = React.useMemo(() => {
    if (!summaryFilter) return data
    const stat = contactStats.find(s => s.key === summaryFilter)
    if (!stat) return data
    return data.filter(stat.filterFn)
  }, [data, summaryFilter, contactStats])

  const [previewContact, setPreviewContact] = React.useState<Contact | null>(null)
  const [createContactOpen, setCreateContactOpen] = React.useState(false)
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [createTaskOpen, setCreateTaskOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [historyContact, setHistoryContact] = React.useState<Contact | null>(null)
  const [historyPanelOpen, setHistoryPanelOpen] = React.useState(false)
  const [owners, setOwners] = React.useState<Profile[]>([])

  const router = useRouter()
  const { workspaceId, user, loading: authLoading } = useAuth()
  const [filterMetadataState, setFilterMetadataState] = React.useState<{ workspace: string; data: ContactFilterMetadata | null; error: ServiceError | null }>({ workspace: '', data: null, error: null })
  const [metadataAttempt, setMetadataAttempt] = React.useState(0)
  const [advancedQueries, setAdvancedQueries] = React.useState<Record<string, ContactFilterNode | null>>({})
  const metadataKey = `${workspaceId}/${metadataAttempt}`
  const metadata = filterMetadataState.workspace === metadataKey ? filterMetadataState.data : null
  const metadataError = filterMetadataState.workspace === metadataKey ? filterMetadataState.error : null
  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    contactsService.filterMetadata().then(data => {
      if (active) setFilterMetadataState({ workspace: metadataKey, data, error: null })
    }).catch(error => {
      if (active) setFilterMetadataState({ workspace: metadataKey, data: null, error: fromThrown(error, 'Filter metadata could not be loaded.') })
    })
    return () => { active = false }
  }, [workspaceId, metadataKey])
  const { tableSettings, saveTableSettings } = usePanelCards("contacts")
  const { properties } = useProperties("contact")
  const { canCreate, canEdit } = usePermissions()
  // The CRM lookup needs contacts:view only, unlike the governed settings endpoint, so the board,
  // the filters, and the inline stage picker keep working without settings.objects:view.
  const { stages: lifecycleStages } = useLifecycleStages("contact")

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])
  const boardColumns = React.useMemo(() => {
    return [
      ...lifecycleStages.map(s => ({
        id: s.id,
        label: s.name,
        color: s.color,
      })),
      { id: "null", label: displayText({ language }, 'Unassigned'), color: "var(--stage-slate-light)" }
    ]
  }, [lifecycleStages, language])

  /** Members offered by the "Contact Owner" column dropdown. */
  const ownerOptions: OwnerOption[] = React.useMemo(() => owners.map(o => ({
    value: o.clerk_user_id || o.id,
    label: `${o.first_name} ${o.last_name}`.trim(),
    first_name: o.first_name,
    last_name: o.last_name,
    avatar_url: o.avatar_url,
  })), [owners])

  // Default visible columns (IDs from CORE_COLUMNS)
  const DEFAULT_CONTACT_COLUMNS = [
    "select", "first_name", "last_name", "email", "phone", "company", "lifecycle_stage", "lead_status", "owner", "createDate", "updated_at"
  ]

  const [visibleColumnIds, setVisibleColumnIds] = React.useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('crm_contact_visible_columns')
      if (saved) {
        try {
          let cols: string[] = JSON.parse(saved)
          // Migration: replace "name" with "first_name" and "last_name"
          if (cols.includes("name")) {
            cols = cols.filter((id: string) => id !== "name")
            const nameIndex = cols.indexOf("email")
            if (nameIndex !== -1) {
              cols.splice(nameIndex, 0, "first_name", "last_name")
            } else {
              cols.unshift("first_name", "last_name")
            }
          }
          // Migration: replace "created_at" with "createDate"
          if (cols.includes("created_at")) {
            cols = cols.map((id: string) => id === "created_at" ? "createDate" : id)
          }
          return [...new Set(cols)]
        } catch { return DEFAULT_CONTACT_COLUMNS }
      }
    }
    return DEFAULT_CONTACT_COLUMNS
  })

  const [frozenCount, setFrozenCount] = React.useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('crm_contact_frozen_columns')
      return saved ? parseInt(saved) : 0
    }
    return 0
  })
  const [columnVersion, setColumnVersion] = React.useState(0)
  const [activeTab, setActiveTab] = React.useState("all")
  const [tabColors, setTabColors] = React.useState<Record<string, string>>({})
  const [tabLabels, setTabLabels] = React.useState<Record<string, string>>({})

  const [tabsConfig, setTabsConfig] = React.useState<{ id: string; label: string; closable?: boolean }[]>(() => {
    if (typeof window === 'undefined') {
      return [
        { id: "all", label: "All contacts", closable: false },
        { id: "my", label: "My contacts", closable: true },
        { id: "unassigned", label: "Unassigned", closable: true },
      ]
    }
    try {
      const saved = localStorage.getItem("crm_contact_tabs")
      return saved ? JSON.parse(saved) : [
        { id: "all", label: "All contacts", closable: false },
        { id: "my", label: "My contacts", closable: true },
        { id: "unassigned", label: "Unassigned", closable: true },
      ]
    } catch {
      return [
        { id: "all", label: "All contacts", closable: false },
        { id: "my", label: "My contacts", closable: true },
        { id: "unassigned", label: "Unassigned", closable: true },
      ]
    }
  })

  // Load dynamic columns config
  const propertyGroups = React.useMemo(
    () => propertiesToGroups(properties),
    [properties]
  )

  const baseTableColumns = React.useMemo(() => {
    const coreIds = new Set(['full_name', 'first_name', 'last_name', 'email', 'phone', 'company', 'company_name', 'lifecycle_stage', 'lead_status', 'owner', 'created_at', 'updated_at', 'select'])

    const dynamicCols = properties
      .filter(prop => !coreIds.has(prop.name))
      .map(prop => createDynamicColumn({
        id: prop.name,
        label: prop.label,
        type: prop.field_type
      }, language))

    return [...getCoreColumns(lifecycleStages, properties, ownerOptions, { language, dir }), ...dynamicCols]
  }, [properties, lifecycleStages, ownerOptions, language, dir])

  const {
    filters,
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
    async function loadUserAndOwners() {
      if (!workspaceId) return
      try {
        const { data: profileList } = await authService.listProfiles(workspaceId)
        if (!controller.signal.aborted) {
          if (profileList) setOwners(profileList)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          // Expected in standalone mode
          toast.error(text("Failed to load user data"))
        }
      }
    }
    loadUserAndOwners()
    return () => controller.abort()
  }, [workspaceId, text])

  // One server query per list render: tab scope, simple filters, search, sort and page.
  const ownerScope: ContactOwnerScope =
    activeTab === "my" ? "me" : activeTab === "unassigned" ? "unassigned" : "all"
  const advancedKey = `${workspaceId}/${activeTab}`
  const advancedWhere = advancedQueries[advancedKey] ?? null
  const clearQueryFilters = () => { clearAll(); setAdvancedQueries(previous => ({ ...previous, [advancedKey]: null })) }
  const queryFilter = React.useMemo(() => {
    if (!metadata) return { where: null, error: null }
    try { return { where: buildContactWhere(filters, metadata, advancedWhere), error: null } }
    catch (error) { return { where: null, error: error instanceof Error ? error.message : 'Invalid filters.' } }
  }, [filters, metadata, advancedWhere])
  const where = queryFilter.where
  const totalFilterCount = activeFilterCount + countContactRules(advancedWhere)

  const sortKey = SORTABLE_COLUMNS[sorting[0]?.id ?? ""]
  const sortBy = sortKey ?? "created_at"
  const sortDir: "asc" | "desc" = sortKey && sorting[0] && !sorting[0].desc ? "asc" : "desc"

  // Omitting time_zone makes the backend use the workspace calendar, independently of browser locale.

  // Rows per page is a table preference, so the footer and the settings dialog share one value.
  const pageSize = typeof tableSettings?.pagination === "number" ? tableSettings.pagination : DEFAULT_PAGE_SIZE
  const isBoard = viewMode === "board"
  const requestLimit = isBoard ? BOARD_LIMIT : pageSize

  const queryKey = [
    workspaceId, activeTab, debouncedSearch, JSON.stringify(where), queryFilter.error, sortBy, sortDir, requestLimit,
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
  const selectionScope = `${queryKey}#${page}`
  const {
    selectedIds, selectedItems, toggleOne, clearSelection, retain: retainSelection, count
  } = useBulkSelection(data, selectionScope)

  // Fetch logic
  React.useEffect(() => {
    if (!workspaceId) {
      setIsLoading(false)
      return
    }

    const request = ++requestRef.current
    const quiet = quietRefresh.current
    async function loadContacts() {
      if (!metadata || queryFilter.error) {
        setData([])
        setLoadError(metadataError ?? toServiceError(queryFilter.error))
        setIsLoading(!metadata && !metadataError)
        return
      }
      if (!quiet) setIsLoading(true)
      try {
        const { data: rows, error, meta } = await contactsService.query({
          view: { kind: "system", key: ownerScope === "me" ? "my" : ownerScope },
          search: debouncedSearch || undefined,
          where,
          sort: [{ field: sortBy, direction: sortDir }],
          page: { number: isBoard ? 1 : page, size: requestLimit },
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
          setLoadError(fromThrown(err, "The contacts could not be loaded."))
      } finally {
        quietRefresh.current = false
        if (request === requestRef.current) setIsLoading(false)
      }
    }
    loadContacts()
  }, [workspaceId, debouncedSearch, ownerScope, where, page, requestLimit, sortBy, sortDir,
      metadata, metadataError, queryFilter.error, refreshKey, isBoard, setPage])

  // A committed change asks for one quiet re-read through this same authorized query, so the
  // filters, the sort and the current page stay exactly as the user left them.
  useRealtimeRecords({
    workspaceId,
    resources: ["contacts"],
    onChange: ({ resources, resync }) => {
      if (!resync && !resources.includes("contacts")) return
      quietRefresh.current = true
      setRefreshKey(k => k + 1)
    },
  })

  // A row that another user deleted leaves the page on the next read; its id must not keep
  // counting as selected while it is no longer on screen.
  React.useEffect(() => { retainSelection(data.map(row => row.id)) }, [data, retainSelection])


  // Every tab shows its own SQL total instead of repeating the active one.
  const scopeCounts: Record<string, number> = listMeta.counts
    ? { all: listMeta.counts.all, my: listMeta.counts.mine, unassigned: listMeta.counts.unassigned }
    : {}
  const tabItems = tabsConfig.map(tab => ({
    ...tab,
    // A rename or a user-created tab keeps its own name; only the three built-in views translate.
    label: tabLabels[tab.id] || (BUILT_IN_TAB_LABELS[tab.id] ? text(BUILT_IN_TAB_LABELS[tab.id]) : tab.label),
    color: tabColors[tab.id],
    count: scopeCounts[tab.id] ?? (activeTab === tab.id ? listMeta.total : undefined),
  }))

  const serverPagination = React.useMemo(() => ({
    page: isBoard ? 1 : page,
    pageSize: requestLimit,
    total: listMeta.total,
    onPageChange: setPage,
    onPageSizeChange: handlePageSizeChange,
  }), [isBoard, page, requestLimit, listMeta.total, setPage, handlePageSizeChange])

  const handleTabClose = (id: string) => {
    const newTabs = tabsConfig.filter(t => t.id !== id)
    setTabsConfig(newTabs)
    localStorage.setItem("crm_contact_tabs", JSON.stringify(newTabs))
    if (activeTab === id) {
      setActiveTab("all")
    }
  }

  const handleTabReorder = (newTabs: { id: string; label: string; icon?: React.ReactNode; count?: number; closable?: boolean; color?: string }[]) => {
    setTabsConfig(newTabs)
    localStorage.setItem("crm_contact_tabs", JSON.stringify(newTabs))
  }

  const handleAddTab = () => {
    const name = prompt(text("Enter view name"))
    if (!name) return
    const id = name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now()
    const newTabs = [...tabsConfig, { id, label: name, closable: true }]
    setTabsConfig(newTabs)
    localStorage.setItem("crm_contact_tabs", JSON.stringify(newTabs))
    setActiveTab(id)
  }

  const handleSetProperty = React.useCallback((propertyId: string, values: string[]) => {
    setProperty(propertyId, values)
  }, [setProperty])

  const activeFilters: GenericActiveFilter[] = pinnedFilterIds.map(id => {
    const field = metadata ? contactFilterField(id, metadata) : undefined
    const options = field?.key === 'owner_id' ? ownerOptions
      : field?.key === 'lifecycle_stage' ? lifecycleStages.map(stage => ({ value: stage.id, label: stage.name }))
      : field?.key === 'lead_status' ? LEAD_STATUS_OPTIONS
      : field?.type === 'boolean' ? ['true', 'false', 'unknown'] : field?.options ?? undefined
    const type = field?.type === 'date' ? 'date' : field?.type === 'number' ? 'number'
      : options?.length ? 'simple-property' : 'text'
    // The row names its own reason: the catalog's sentence for English, the group's stable key for
    // Arabic. A pinned filter the server does not answer for has no field entry, only its group.
    const reason = filterUnavailableReason(language, contactFilterReasonKey(id, metadata),
      field?.reason ?? text('This filter is unavailable.'))
    return { id, label: filterFieldLabel(language, field?.key ?? id, field?.label ?? id), type, options,
      disabled: !field?.available, reason,
      value: type === 'date' ? filters.dateRanges[id] ?? 'all' : type === 'number' ? filters.numbers[id] ?? { min: '', max: '' }
        : type === 'simple-property' ? filters.properties[id] ?? [] : filters.properties[id]?.[0] ?? '',
      onChange: (value: unknown) => {
        if (type === 'date') {
          if (value === 'custom') { setSidebarOpen(true); return }
          updateDateRange(id, value as DateRangeFilter)
        }
        else if (type === 'number') {
          const bounds = (value ?? {}) as { min?: string | number; max?: string | number }
          updateNumber(id, 'min', String(bounds.min ?? '')); updateNumber(id, 'max', String(bounds.max ?? ''))
        } else handleSetProperty(id, Array.isArray(value) ? value as string[] : value ? [String(value)] : [])
      } }
  })

  const tableColumns = React.useMemo(() => {
    // Create a map for quick lookup
    const colMap = new Map(baseTableColumns.map(col => {
      const id = col.id || (col as { accessorKey?: string }).accessorKey
      return [id, col]
    }))

    // Map over visibleColumnIds to maintain the user's defined order
    return visibleColumnIds
      .map(id => colMap.get(id))
      .filter((col): col is typeof baseTableColumns[0] => !!col)
  }, [baseTableColumns, visibleColumnIds])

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
  }, [visibleColumnIds, propertyGroups, baseTableColumns])

  const handleColumnSave = (updatedColumns: ColumnItem[], newFrozenCount: number) => {
    const newVisibleIds = [
      "select",
      ...updatedColumns.filter(c => c.visible).map(c => c.id)
    ]
    const uniqueIds = [...new Set(newVisibleIds)]

    setVisibleColumnIds(uniqueIds)
    setFrozenCount(newFrozenCount)
    setColumnVersion(v => v + 1)
    localStorage.setItem('crm_contact_visible_columns', JSON.stringify(uniqueIds))
    localStorage.setItem('crm_contact_frozen_columns', newFrozenCount.toString())

    toast.success(text("Columns updated successfully"))
    setColumnEditorOpen(false)
  }

  const exportColumns = React.useMemo<ExportColumn[]>(() => {
    // The slide-over list and the exported header row share these labels.
    const labels: Record<string, string> = {
      select: "Select", first_name: "First Name", last_name: "Last Name",
      email: "Email", phone: "Phone", company: "Company",
      lifecycle_stage: "Lifecycle Stage", lead_status: "Lead Status",
      owner: "Owner", createDate: "Created", updated_at: "Updated"
    }
    return DEFAULT_CONTACT_COLUMNS.filter(id => id !== "select").map(id => ({
      id,
      label: text(labels[id] || id),
      visible: visibleColumnIds.includes(id),
    }))
  }, [visibleColumnIds, text])

  const handleExportSlideOver = (format: ExportFormat, columnIds: string[], scope: ExportScope) => {
    if (format !== "csv") {
      toast.info(text("Only CSV export is supported in this client-side build"))
    }
    // A "selected" export must never widen quietly to the page on screen: the selection is
    // retired whenever the query changes, so an empty one means those rows are gone.
    const source = scope === "selected" ? selectedItems : data
    if (source.length === 0) {
      toast.error(text(scope === "selected"
        ? "The selected contacts are no longer on this page. Select them again to export."
        : "Nothing to export"))
      return
    }
    if (scope !== "selected" && listMeta.total > source.length) {
      // The file is assembled in the browser from the rows on screen, so say which rows it holds.
      toast.info(text('Exporting the {count} rows loaded on this page of {total}. A full server export is not available yet.', {
        count: number(source.length), total: number(listMeta.total),
      }))
    }
    const labelOf = (id: string) => exportColumns.find(c => c.id === id)?.label || id
    const fieldMap: Record<string, (c: Contact) => unknown> = {
      first_name: (c) => c.first_name,
      last_name: (c) => c.last_name,
      email: (c) => c.email,
      phone: (c) => c.phone,
      company: (c) => c.company?.name,
      lifecycle_stage: (c) => c.lifecycle_stage,
      lead_status: (c) => c.lead_status,
      owner: (c) => c.owner ? `${c.owner.first_name ?? ""} ${c.owner.last_name ?? ""}`.trim() : "",
      createDate: (c) => c.created_at,
      updated_at: (c) => c.updated_at,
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
    exportToCSV(exportData, `contacts_${date}.csv`)
    if (workspaceId) {
      logAudit({
        workspace_id: workspaceId,
        action: 'Export',
        category: 'Contact',
        subcategory: 'Contacts Exported',
        source: 'web',
        modifiedBy: user,
      })
    }
    toast.success(text(exportData.length > 1 ? 'Exported {count} contacts' : 'Exported {count} contact', {
      count: number(exportData.length),
    }))
  }

  const moreFilters = React.useMemo(() => metadata ? [...new Set(metadata.fields.map(field => field.group))].map(group => ({
    category: filterGroupLabel(language, group), items: metadata.fields.filter(field => field.group === group && field.available)
      .map(field => ({ id: field.key, name: filterFieldLabel(language, field.key, field.label), type: field.type }))
  })) : [], [metadata, language])

  const handleUpdateCell = async (contact: Contact, columnId: string, value: string | number | boolean | null) => {
    if (!canEdit) {
      toast.error(text("You don't have permission to edit contacts"))
      return
    }
    
    try {
      // Map UI column IDs / display names → actual DB column names
      const dbColumn = CONTACT_FIELD_MAPPING[columnId] ?? getColumn(columnId)
      
      const updates: Record<string, unknown> = {}
      if (STANDARD_CONTACT_FIELDS.has(dbColumn)) {
        updates[dbColumn] = toApiValue(dbColumn, value)
      } else {
        updates.custom_fields = {
          ...(contact.custom_fields as Record<string, unknown> || {}),
          [dbColumn]: value
        }
      }

      const { data, error } = await contactsService.update(contact.id, updates as Partial<Contact>, workspaceId!)

      if (error) {
        // The toast is the only report of a refused edit, so it speaks the reader's language and keeps
        // the conflict's meaning instead of the transport's English sentence.
        toast.error(serviceErrorText(language, error) ?? text("Failed to update contact"))
        return
      }

      toast.success(text("Contact updated"))
      setRefreshKey(k => k + 1)
    } catch (err: unknown) {
      // A thrown failure is a transport break or a guard; it has no code, so the sentence is neutral.
      toast.error(serviceErrorText(language, fromThrown(err)) ?? text("Failed to update contact"))
    }
  }

  const handleContactDragEnd = async (result: { active: string; over: string | null; overColumn?: string }) => {
    const { active, over, overColumn } = result
    if (!over) return
    if (active === over) return

    const contact = data.find(c => c.id === active)
    if (!contact) return

    const targetStage = overColumn || over
    if (contact.lifecycle_stage === targetStage) return

    const previousStage = contact.lifecycle_stage

    // Optimistic update
    setRefreshKey(k => k + 1)

    try {
      const { error } = await contactsService.update(active, {
        lifecycle_stage: targetStage
      }, workspaceId!)
      if (error) throw error

      toast.success(text('Moved {name} to {stage}', { name: contact.first_name, stage: targetStage }))
    } catch (err) {
      setRefreshKey(k => k + 1)
      toast.error(text("Failed to move contact"))
    }
  }

  const handleBulkDelete = async () => {
    try {
      const results = await Promise.all(selectedItems.map(c => contactsService.delete(c.id, workspaceId!)))
      // A failed request comes back as `{ error }`; it never rejects, so counting rejections
      // alone would report every refused deletion as a success.
      const failed = results.filter(result => result.error).length
      if (failed > 0) {
        toast.error(text(failed > 1 ? 'Failed to delete {count} contacts' : 'Failed to delete {count} contact', {
          count: number(failed),
        }))
      }
      const succeeded = results.length - failed
      if (succeeded > 0) toast.success(text(succeeded > 1 ? 'Deleted {count} contacts' : 'Deleted {count} contact', {
        count: number(succeeded),
      }))
      clearSelection()
      setRefreshKey(k => k + 1)
    } catch (err) {
      console.error("[contacts] Bulk delete failed:", err)
      toast.error(text("Failed to delete contacts"))
    }
  }

  const handleBulkExport = () => {
    const exportData = selectedItems.map(c => ({
      "First Name": c.first_name,
      "Last Name": c.last_name,
      "Email": c.email,
      "Phone": c.phone,
      "Lifecycle Stage": c.lifecycle_stage,
    }))
    exportToCSV(exportData, `contacts-export-${Date.now()}.csv`)
    if (workspaceId) {
      logAudit({
        workspace_id: workspaceId,
        action: 'Export',
        category: 'Contact',
        subcategory: 'Contacts Exported',
        source: 'web',
        modifiedBy: user,
      })
    }
    toast.success(text(count > 1 ? 'Exported {count} contacts' : 'Exported {count} contact', {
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
      id: "lead_status",
      label: text("Lead Status"),
      type: "select",
      options: LEAD_STATUS_OPTIONS,
    },
    {
      id: "owner_id",
      label: text("Contact Owner"),
      type: "select",
      options: owners.map(o => ({ value: o.clerk_user_id || o.id, label: `${o.first_name} ${o.last_name}`.trim() })),
    },
  ], [lifecycleStages, owners, text])

  const handleBulkEditUpdate = async (updates: Record<string, any>) => {
    try {
      const fields = { ...updates }
      if (typeof fields.lead_status === "string" && fields.lead_status)
        fields.lead_status = leadStatusParam(fields.lead_status)
      const results = await Promise.all(
        selectedItems.map(c => contactsService.update(c.id, fields as any, workspaceId!))
      )
      // Same rule as delete: the service returns `{ error }` instead of rejecting.
      const failed = results.filter(result => result.error).length
      const succeeded = results.length - failed
      if (failed > 0) {
        toast.error(text(failed > 1 ? 'Failed to update {count} contacts' : 'Failed to update {count} contact', {
          count: number(failed),
        }))
      }
      if (succeeded > 0) {
        toast.success(text(succeeded > 1 ? 'Updated {count} contacts' : 'Updated {count} contact', {
          count: number(succeeded),
        }))
      }
      return { success: succeeded, failed }
    } catch (err) {
      toast.error(text('Failed to update contacts'))
      console.error('[handleBulkEditUpdate]', err)
      return { success: 0, failed: selectedItems.length }
    }
  }

  const handleBulkAssign = async (ownerId: string, ownerName: string) => {
    try {
      const results = await Promise.all(
        selectedItems.map(c => contactsService.update(c.id, { owner_id: ownerId } as any, workspaceId!))
      )
      const failed = results.filter(result => result.error).length
      if (failed > 0) {
        toast.error(text(failed > 1 ? 'Failed to assign {count} contacts' : 'Failed to assign {count} contact', {
          count: number(failed),
        }))
      }
      const succeeded = results.length - failed
      if (succeeded > 0) {
        toast.success(text(succeeded > 1 ? 'Assigned {count} contacts to {name}' : 'Assigned {count} contact to {name}', {
          count: number(succeeded), name: ownerName,
        }))
      }
      clearSelection()
      setRefreshKey(k => k + 1)
    } catch (err) {
      toast.error(text('Failed to assign contacts'))
      console.error('[handleBulkAssign]', err)
      clearSelection()
    }
  }


  return (
    <CrmPageLayout lang={language} dir={dir}>
      <ContactsPageHeader
        canCreate={canCreate}
        setCreateContactOpen={setCreateContactOpen}
        tabItems={tabItems}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        handleTabClose={handleTabClose}
        handleTabReorder={handleTabReorder}
        handleAddTab={handleAddTab}
        language={language}
        dir={dir}
        onRenameTab={(id, newName) => {
          setTabLabels(prev => ({ ...prev, [id]: newName }))
          toast.success(text('View renamed to "{name}"', { name: newName }))
        }}
        onColorChangeTab={(id, color) => {
          setTabColors(prev => ({ ...prev, [id]: color }))
          toast.success(text("Color updated"))
        }}
      />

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
            <>{previewContact && <RecordPreviewPanel
              recordType="contact"
              recordId={previewContact?.id || null}
              open={!!previewContact}
              onOpenChange={(open) => !open && setPreviewContact(null)}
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
                title={text("Couldn't load contacts")}
                description={serviceErrorText(language, loadError) ?? undefined}
                icon={AlertTriangle}
                actionLabel={text("Retry")}
                onAction={() => { if (metadataError) setMetadataAttempt(attempt => attempt + 1); else if (queryFilter.error) clearQueryFilters(); else setRefreshKey(k => k + 1) }}
              />
            </div>
          ) : data.length === 0 && (listMeta.workspaceVisibleTotal === 0 ||
            listMeta.workspaceVisibleTotal === undefined && listMeta.total === 0 && totalFilterCount === 0 && activeTab === 'all') ? (
            <div className="p-6">
              <EmptyState
                variant="fancy"
                title={text("No contacts yet")}
                description={text("Add your first contact to start building your pipeline.")}
                icon={UserRound}
                actionLabel={text("Create contact")}
                onAction={() => setCreateContactOpen(true)}
              />
            </div>
          ) : data.length === 0 ? (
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
          ) : (
            <div key={viewMode} className="flex-1 flex flex-col min-h-0 animate-in fade-in slide-in-from-bottom-2 duration-200">
              {viewMode === "table" ? (
                <>
                  <SummaryStatsBar
                    data={data}
                    stats={contactStats}
                    activeFilter={summaryFilter}
                    onFilterChange={setSummaryFilter}
                  />
                  {summaryFilter && (
                    // These shortcuts narrow the rows already loaded; the pager below still
                    // describes the whole server result, so the difference is stated.
                    <div className="px-4 py-1.5 text-[11px] font-medium text-muted-foreground bg-muted/40 border-b border-border">
                      {text('Showing only the rows loaded on this page that match “{label}”.', {
                        label: contactStats.find(s => s.key === summaryFilter)?.label ?? summaryFilter,
                      })}
                    </div>
                  )}
                  <ContactsTableView
                    data={summaryFilteredData}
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
                        members={owners.map(o => ({ id: o.clerk_user_id || o.id, name: `${o.first_name} ${o.last_name}`.trim() }))}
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
                  onDragEnd={handleContactDragEnd}
                  language={language}
                  dir={dir}
                />
              )}
            </div>
          )}
        </div>
        </CrmPageContent>
      </div>

      {sidebarOpen && <CrmFilterSidebar
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        metadata={metadata}
        error={metadataError}
        onRetry={() => setMetadataAttempt(attempt => attempt + 1)}
        value={advancedWhere}
        onApply={value => setAdvancedQueries(previous => ({ ...previous, [advancedKey]: value }))}
        onClearAll={clearQueryFilters}
        quickFilterCount={activeFilterCount}
        language={language}
        dir={dir}
      />}

      {createContactOpen && <CreateContactSheet
        open={createContactOpen}
        onOpenChange={setCreateContactOpen}
        onSuccess={() => setRefreshKey(k => k + 1)}
      />}

      {columnEditorOpen && <CrmColumnEditor
        open={columnEditorOpen}
        onOpenChange={setColumnEditorOpen}
        columns={allColumnOptions}
        propertyGroups={propertyGroups}
        onSave={handleColumnSave}
        language={language}
        dir={dir}
      />}

      {bulkEditOpen && <BulkEditSheet
        open={bulkEditOpen}
        onClose={() => setBulkEditOpen(false)}
        onSaved={() => { clearSelection(); setRefreshKey(k => k + 1) }}
        entityName="contact"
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
          entityType="contact"
          entityId={selectedItems[0]?.id || ""}
          workspaceId={workspaceId}
        />
      )}

      {exportOpen && <ExportSlideOver
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel="Contacts"
        columns={exportColumns}
        totalCount={listMeta.total}
        filteredCount={data.length}
        selectedCount={count}
        hasActiveFilter={activeFilterCount > 0}
        onExport={handleExportSlideOver}
        language={language}
        dir={dir}
      />}

      {historyPanelOpen && <PropertyHistoryPanel
        entityType="contact"
        entityId={historyContact?.id || null}
        entityTitle={historyContact ? `${historyContact.first_name} ${historyContact.last_name || ''}`.trim() : undefined}
        open={historyPanelOpen}
        onOpenChange={setHistoryPanelOpen}
      />}
    </CrmPageLayout>
  )
}
