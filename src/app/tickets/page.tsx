"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import type { SortingState } from "@tanstack/react-table"
import { TicketCheck, Plus } from "lucide-react"
import { toast } from "sonner"

import { EmptyState } from "@/components/shared/EmptyState"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"
import { Button } from "@/components/ui/button"
import { CrmPageLayout, CrmPageHeader, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { CrmDataTable, type CrmServerPagination } from "@/components/crm/CrmDataTable"
import { CrmFilterBar, type GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import {
  CrmFilterSidebar,
  type SidebarFilterCategory,
  type SidebarFilterConfig,
} from "@/components/crm/CrmFilterSidebar"
import { CrmColumnEditor, type ColumnItem } from "@/components/crm/CrmColumnEditor"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import type { BulkEditField } from "@/components/crm/BulkEditSheet"
import { ExportSlideOver, type ExportColumn, type ExportFormat, type ExportScope } from "@/components/crm/ExportSlideOver"
import { SavedViewDialog } from "./SavedViewDialog"
import { buildTicketColumns } from "./columns"

import { ticketsService, type TicketFilterMetadata, type TicketFilters } from "@/services/tickets"
import type { SavedView } from "@/services/saved-views"
import { authService } from "@/services/auth"
import { useAuth } from "@/hooks/use-auth"
import { usePermissions } from "@/hooks/use-permissions"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { useCrmFilters } from "@/hooks/use-crm-filters"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { isSystemTicketView, useSavedTicketViews } from "@/hooks/use-saved-ticket-views"
import {
  decodeTicketDefinition,
  defaultTicketColumns,
  encodeTicketDefinition,
  normalizeTicketColumns,
  type SavedTicketDefinition,
  type TicketBaseView,
} from "@/lib/saved-ticket-view"
import {
  TICKET_CATEGORY_OPTIONS,
  TICKET_PIPELINE_OPTIONS,
  TICKET_PRIORITY_OPTIONS,
  TICKET_RESOLUTION_OPTIONS,
  TICKET_SOURCE_OPTIONS,
  TICKET_STATUS_OPTIONS,
} from "@/lib/field-configs/tickets"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText, formatCount } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import type { Profile, Ticket, TicketListMeta } from "@/lib/types/crm"

const RecordPreviewPanel = dynamic(
  () => import("@/components/crm/RecordPreviewPanel").then((mod) => ({ default: mod.RecordPreviewPanel })),
  { ssr: false }
)
const CreateTicketSheet = dynamic(
  () => import("./create-ticket-sheet").then((mod) => ({ default: mod.CreateTicketSheet })),
  { ssr: false }
)
const BulkEditSheet = dynamic(
  () => import("@/components/crm/BulkEditSheet").then((mod) => ({ default: mod.BulkEditSheet })),
  { ssr: false }
)
const PropertyHistoryPanel = dynamic(
  () => import("@/components/crm/PropertyHistoryPanel").then((mod) => ({ default: mod.PropertyHistoryPanel })),
  { ssr: false }
)

const DEFAULT_PAGE_SIZE = 25

const SYSTEM_TABS: { id: TicketBaseView; label: string }[] = [
  { id: "all", label: "All tickets" },
  { id: "my", label: "My tickets" },
  { id: "unassigned", label: "Unassigned" },
  { id: "open", label: "Open tickets" },
  { id: "closed", label: "Closed tickets" },
  { id: "duplicates", label: "Duplicates" },
]

const ALL_COLUMN_LABELS: { id: string; label: string; required?: boolean }[] = [
  { id: "subject", label: "Ticket subject", required: true },
  { id: "status", label: "Ticket status" },
  { id: "priority", label: "Priority" },
  { id: "pipeline", label: "Pipeline" },
  { id: "source", label: "Source" },
  { id: "category", label: "Category" },
  { id: "resolution", label: "Resolution" },
  { id: "owner", label: "Ticket owner" },
  { id: "contact", label: "Contact" },
  { id: "company", label: "Company" },
  { id: "deal", label: "Deal" },
  { id: "close_date", label: "Close date" },
  { id: "last_closed_date", label: "Last Closed Date" },
  { id: "created_at", label: "Create date" },
  { id: "updated_at", label: "Last Modified Date" },
]

const EXPORTABLE_COLUMNS: { id: string; label: string; defaultVisible: boolean }[] = [
  { id: "subject", label: "Ticket subject", defaultVisible: true },
  { id: "status", label: "Ticket status", defaultVisible: true },
  { id: "priority", label: "Priority", defaultVisible: true },
  { id: "pipeline", label: "Pipeline", defaultVisible: true },
  { id: "source", label: "Source", defaultVisible: true },
  { id: "category", label: "Category", defaultVisible: true },
  { id: "resolution", label: "Resolution", defaultVisible: false },
  { id: "owner", label: "Ticket owner", defaultVisible: true },
  { id: "contact", label: "Contact", defaultVisible: true },
  { id: "company", label: "Company", defaultVisible: true },
  { id: "deal", label: "Deal", defaultVisible: true },
  { id: "close_date", label: "Close date", defaultVisible: true },
  { id: "last_closed_date", label: "Last Closed Date", defaultVisible: false },
  { id: "created_at", label: "Create date", defaultVisible: true },
  { id: "updated_at", label: "Last Modified Date", defaultVisible: false },
]

function mergeDistinctOptions(
  staticOptions: readonly { value: string; label: string; labelAr: string }[],
  dynamicValues: string[] | undefined,
  language: string
) {
  const seen = new Set<string>()
  const result: { value: string; label: string }[] = []
  for (const opt of staticOptions) {
    seen.add(opt.value.toLowerCase())
    result.push({ value: opt.value, label: language === "ar" ? opt.labelAr : opt.label })
  }
  for (const val of dynamicValues ?? []) {
    if (!val || seen.has(val.toLowerCase())) continue
    seen.add(val.toLowerCase())
    result.push({ value: val, label: val })
  }
  return result
}

export default function TicketsPage() {
  const router = useRouter()
  const { workspaceId, loading: authLoading } = useAuth()
  const { canCreate, canEdit, canDelete } = usePermissions()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params),
    [language]
  )

  const [activeTab, setActiveTab] = React.useState<string>("all")
  const [savedBaseView, setSavedBaseView] = React.useState<TicketBaseView>("all")
  const [page, setPage] = React.useState(1)
  const [tickets, setTickets] = React.useState<Ticket[]>([])
  const [listMeta, setListMeta] = React.useState<TicketListMeta | null>(null)
  const [filterMeta, setFilterMeta] = React.useState<TicketFilterMetadata | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [summaryFilter, setSummaryFilter] = React.useState<string | null>(null)
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "created_at", desc: true }])
  const [visibleColumns, setVisibleColumns] = React.useState<string[]>(defaultTicketColumns)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [owners, setOwners] = React.useState<Profile[]>([])

  const [selectedTicket, setSelectedTicket] = React.useState<Ticket | null>(null)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [historyPanelOpen, setHistoryPanelOpen] = React.useState(false)
  const [historyTicket, setHistoryTicket] = React.useState<Ticket | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<Ticket | null>(null)
  const [viewDialog, setViewDialog] = React.useState<{ view?: SavedView<SavedTicketDefinition> } | null>(null)
  const [deleteView, setDeleteView] = React.useState<SavedView<SavedTicketDefinition> | null>(null)

  const { tableSettings, saveTableSettings } = usePanelCards("tickets")
  const pageSize = typeof tableSettings?.pagination === "number" ? tableSettings.pagination : DEFAULT_PAGE_SIZE

  const {
    filters,
    replaceFilters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    pinnedFilterIds,
    updateSearch,
    toggleProperty,
    updateDateRange,
    updateNumber,
    clearAll,
    removeAdvancedFilter,
    addAdvancedFilter,
    addPinnedFilter,
    removePinnedFilter,
  } = useCrmFilters(["status", "priority", "owner", "createDate"], undefined, activeTab)

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  const triggerRefresh = React.useCallback(() => {
    setRefreshKey((k) => k + 1)
  }, [])

  useRealtimeRecords({
    workspaceId,
    resources: ["tickets", "saved_views"],
    onChange: triggerRefresh,
  })

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    const controller = new AbortController()

    authService
      .listProfiles(workspaceId)
      .then(({ data }) => {
        if (active && data) setOwners(data)
      })
      .catch(() => {})

    ticketsService
      .getFilterFields(controller.signal)
      .then((meta) => {
        if (active) setFilterMeta(meta)
      })
      .catch(() => {})

    return () => {
      active = false
      controller.abort()
    }
  }, [workspaceId])

  const sortBy = sorting[0]?.id || "created_at"
  const sortDir: "asc" | "desc" = sorting[0]?.desc === false ? "asc" : "desc"

  const baseView: TicketBaseView = !isSystemTicketView(activeTab)
    ? savedBaseView
    : (activeTab as TicketBaseView)

  const definition = React.useMemo(
    () =>
      encodeTicketDefinition({
        filters,
        baseView,
        summary: summaryFilter,
        sortBy,
        sortDir,
        columns: visibleColumns,
      }),
    [filters, baseView, summaryFilter, sortBy, sortDir, visibleColumns]
  )

  const applyDefinition = React.useCallback(
    (id: string, value: SavedTicketDefinition, draftFilters?: typeof filters) => {
      const decoded = decodeTicketDefinition(value)
      replaceFilters(draftFilters ?? decoded.filters, id)
      setSavedBaseView(value.base_view)
      setSorting(decoded.sorting)
      setSummaryFilter(value.filters.summary ?? null)
      setVisibleColumns(normalizeTicketColumns(value.columns))
      setPage(1)
    },
    [replaceFilters]
  )

  const unsupportedFilters =
    filters.advancedFilters.length > 0 ||
    Object.values(filters.dateRanges).some((v) => v === "custom")

  const savedViews = useSavedTicketViews({
    workspaceId,
    activeId: activeTab,
    definition,
    draftFilters: filters,
    unsupported: unsupportedFilters,
    deferApply: bulkEditOpen || columnEditorOpen || exportOpen,
    apply: applyDefinition,
    select: (id) => {
      setActiveTab(id)
      setPage(1)
      setSelectedTicket(null)
      setPreviewOpen(false)
      setHistoryPanelOpen(false)
    },
  })

  const buildTicketFilters = React.useCallback((): TicketFilters => {
    const selectedOwners = filters.properties.owner || []
    const ownerUnassigned = selectedOwners.includes("unassigned")
    const ownerIds = selectedOwners.filter((id) => id && id !== "unassigned")
    const reqSummary =
      summaryFilter === "open" ||
      summaryFilter === "waiting" ||
      summaryFilter === "unassigned" ||
      summaryFilter === "closed" ||
      summaryFilter === "duplicates"
        ? summaryFilter
        : undefined

    return {
      search: filters.search || undefined,
      baseView,
      statuses: filters.properties.status?.length ? filters.properties.status : undefined,
      priorities: filters.properties.priority?.length ? filters.properties.priority : undefined,
      pipelines: filters.properties.pipeline?.length ? filters.properties.pipeline : undefined,
      sources: filters.properties.source?.length ? filters.properties.source : undefined,
      categories: filters.properties.category?.length ? filters.properties.category : undefined,
      ownerIds: ownerIds.length > 0 ? ownerIds : undefined,
      ownerUnassigned: ownerUnassigned || undefined,
      dateRanges: filters.dateRanges,
      summary: reqSummary,
    }
  }, [filters, baseView, summaryFilter])

  const languageRef = React.useRef(language)
  const textRef = React.useRef(text)
  React.useLayoutEffect(() => {
    languageRef.current = language
    textRef.current = text
  }, [language, text])

  React.useEffect(() => {
    if (!workspaceId) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync loading state on query changes
    setLoading(true)

    const loadTickets = async () => {
      try {
        const queryFilters = buildTicketFilters()
        const hasAdvanced = filters.advancedFilters.length > 0

        let res
        if (hasAdvanced) {
          const rules: Record<string, unknown>[] = filters.advancedFilters.map((f) => {
            if (f.operator === "in" || f.operator === "not_in" || f.operator === "between") {
              const values = f.value
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean)
              return { field: f.property, operator: f.operator, values }
            }
            if (f.operator === "is_known" || f.operator === "is_unknown") {
              return { field: f.property, operator: f.operator }
            }
            return { field: f.property, operator: f.operator, value: f.value }
          })

          if (queryFilters.statuses?.length) {
            rules.push({ field: "status", operator: "in", values: queryFilters.statuses })
          }
          if (queryFilters.priorities?.length) {
            rules.push({ field: "priority", operator: "in", values: queryFilters.priorities })
          }
          if (queryFilters.pipelines?.length) {
            rules.push({ field: "pipeline", operator: "in", values: queryFilters.pipelines })
          }
          if (queryFilters.sources?.length) {
            rules.push({ field: "source", operator: "in", values: queryFilters.sources })
          }
          if (queryFilters.categories?.length) {
            rules.push({ field: "category", operator: "in", values: queryFilters.categories })
          }
          if (queryFilters.ownerIds?.length) {
            rules.push({ field: "owner_id", operator: "in", values: queryFilters.ownerIds })
          }
          if (queryFilters.ownerUnassigned) {
            rules.push({ field: "owner_id", operator: "is_unknown" })
          }

          res = await ticketsService.advancedSearch(
            {
              view: { kind: "system", key: baseView },
              base_view: baseView,
              search: queryFilters.search,
              summary: queryFilters.summary,
              where: rules.length > 0 ? { op: "and", rules } : undefined,
              sort: [{ field: sortBy, direction: sortDir }],
              page: { number: page, size: pageSize },
            },
            controller.signal
          )
        } else {
          res = await ticketsService.getAll(queryFilters, {
            page,
            limit: pageSize,
            sortBy,
            sortDir,
            signal: controller.signal,
          })
        }

        if (controller.signal.aborted) return

        if (res.error) {
          toast.error(serviceErrorText(languageRef.current, res.error, textRef.current("Failed to load tickets. Please try again.")))
          return
        }

        const loaded = res.data || []
        setTickets(loaded)
        setListMeta(res.meta || null)
        setSelectedTicket((prev) => (prev ? loaded.find((item) => item.id === prev.id) ?? prev : null))
      } catch {
        if (!controller.signal.aborted) {
          toast.error(textRef.current("Failed to load tickets. Please try again."))
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadTickets()
    return () => {
      controller.abort()
    }
  }, [workspaceId, buildTicketFilters, filters.advancedFilters, baseView, page, pageSize, sortBy, sortDir, refreshKey])

  const { selectedIds, selectedItems, toggleOne, clearSelection, count } = useBulkSelection(tickets)

  const handleUpdateCell = React.useCallback(
    async (ticket: Ticket, columnId: string, value: unknown) => {
      if (!canEdit) {
        toast.error(text("error.forbidden"))
        return
      }
      const res = await ticketsService.update(
        ticket.id,
        { [columnId]: value },
        undefined,
        ticket.version ?? undefined
      )
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to update ticket")))
        return
      }
      toast.success(text("Ticket updated"))
      triggerRefresh()
    },
    [canEdit, language, text, triggerRefresh]
  )

  const allColumns = React.useMemo(
    () =>
      buildTicketColumns({
        language,
        canEdit,
        canDelete,
        onPreview: (ticket) => {
          setSelectedTicket(ticket)
          setPreviewOpen(true)
        },
        onInlineUpdate: handleUpdateCell,
        onDelete: (ticket) => setDeleteTarget(ticket),
      }),
    [language, canEdit, canDelete, handleUpdateCell]
  )

  const tableColumns = React.useMemo(() => {
    const byId = new Map<string, (typeof allColumns)[number]>()
    for (const col of allColumns) {
      const id = col.id || ("accessorKey" in col && typeof col.accessorKey === "string" ? col.accessorKey : "")
      if (id) byId.set(id, col)
    }
    const ordered: (typeof allColumns)[number][] = []
    const selectCol = byId.get("select")
    if (selectCol) ordered.push(selectCol)
    for (const id of visibleColumns) {
      if (id === "select" || id === "actions") continue
      const col = byId.get(id)
      if (col) ordered.push(col)
    }
    const actionsCol = byId.get("actions")
    if (actionsCol) ordered.push(actionsCol)
    return ordered
  }, [allColumns, visibleColumns])

  const columnEditorItems = React.useMemo<ColumnItem[]>(() => {
    const visibleSet = new Set(visibleColumns)
    const active = visibleColumns
      .filter((id) => id !== "select" && id !== "actions")
      .map((id) => {
        const meta = ALL_COLUMN_LABELS.find((c) => c.id === id)
        return { id, label: text(meta?.label ?? id), visible: true }
      })
    const remaining = ALL_COLUMN_LABELS.filter((c) => !visibleSet.has(c.id)).map((c) => ({
      id: c.id,
      label: text(c.label),
      visible: false,
    }))
    return [...active, ...remaining]
  }, [visibleColumns, text])

  const handleSaveColumns = React.useCallback((items: ColumnItem[]) => {
    const chosen = items.filter((item) => item.visible).map((item) => item.id)
    setVisibleColumns(normalizeTicketColumns(chosen))
    setColumnEditorOpen(false)
  }, [])

  const handlePageSizeChange = React.useCallback(
    (size: number) => {
      void saveTableSettings({ ...tableSettings, pagination: size })
      setPage(1)
    },
    [saveTableSettings, tableSettings]
  )

  const serverPagination = React.useMemo<CrmServerPagination>(
    () => ({
      page,
      pageSize,
      total: listMeta?.total ?? tickets.length,
      onPageChange: (nextPage) => setPage(nextPage),
      onPageSizeChange: handlePageSizeChange,
    }),
    [page, pageSize, listMeta?.total, tickets.length, handlePageSizeChange]
  )

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return
    const res = await ticketsService.delete(deleteTarget.id, undefined, deleteTarget.version ?? undefined)
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to delete ticket")))
      return
    }
    toast.success(text("Ticket deleted"))
    if (selectedTicket?.id === deleteTarget.id) {
      setSelectedTicket(null)
      setPreviewOpen(false)
    }
    setDeleteTarget(null)
    triggerRefresh()
  }

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    const versions: Record<string, string> = {}
    for (const item of selectedItems) {
      if (item.version) versions[item.id] = item.version
    }
    const res = await ticketsService.bulk("delete", ids, { versions })
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to delete tickets")))
      return
    }
    const succeeded = res.data?.succeeded ?? ids.length
    const failed = res.data?.failed ?? 0
    if (succeeded > 0) {
      toast.success(
        language === "ar"
          ? `تم حذف ${formatCount("ar", succeeded)} تذكرة بنجاح`
          : `Deleted ${succeeded} ticket(s)`
      )
    }
    if (failed > 0) {
      toast.error(
        language === "ar"
          ? `تعذّر حذف ${formatCount("ar", failed)} تذكرة`
          : `Failed to delete ${failed} ticket(s)`
      )
    }
    clearSelection()
    triggerRefresh()
  }

  const handleBulkAssign = async (ownerId: string, ownerName: string) => {
    const ids = Array.from(selectedIds)
    const versions: Record<string, string> = {}
    for (const item of selectedItems) {
      if (item.version) versions[item.id] = item.version
    }
    const res = await ticketsService.bulk("assign", ids, { versions, ownerId })
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to assign tickets")))
      return
    }
    const succeeded = res.data?.succeeded ?? ids.length
    const failed = res.data?.failed ?? 0
    if (succeeded > 0) {
      toast.success(
        language === "ar"
          ? `تم إسناد ${formatCount("ar", succeeded)} تذكرة إلى ${ownerName}`
          : `Assigned ${succeeded} ticket(s) to ${ownerName}`
      )
    }
    if (failed > 0) {
      toast.error(
        language === "ar"
          ? `تعذّر إسناد ${formatCount("ar", failed)} تذكرة`
          : `Failed to assign ${failed} ticket(s)`
      )
    }
    clearSelection()
    triggerRefresh()
  }

  const memberOptions = React.useMemo(
    () =>
      owners.map((o) => ({
        id: o.id,
        name: `${o.first_name || ""} ${o.last_name || ""}`.trim() || o.id,
      })),
    [owners]
  )

  const pipelineFilterOptions = React.useMemo(
    () => mergeDistinctOptions(TICKET_PIPELINE_OPTIONS, filterMeta?.pipelines, language),
    [filterMeta?.pipelines, language]
  )

  const categoryFilterOptions = React.useMemo(
    () => mergeDistinctOptions(TICKET_CATEGORY_OPTIONS, filterMeta?.categories, language),
    [filterMeta?.categories, language]
  )

  const statusFilterOptions = React.useMemo(
    () => TICKET_STATUS_OPTIONS.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label })),
    [language]
  )

  const priorityFilterOptions = React.useMemo(
    () => TICKET_PRIORITY_OPTIONS.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label })),
    [language]
  )

  const sourceFilterOptions = React.useMemo(
    () => TICKET_SOURCE_OPTIONS.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label })),
    [language]
  )

  const resolutionFilterOptions = React.useMemo(
    () => TICKET_RESOLUTION_OPTIONS.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label })),
    [language]
  )

  const bulkEditFields: BulkEditField[] = React.useMemo(
    () => [
      { id: "status", label: text("Ticket status"), type: "select", options: statusFilterOptions },
      { id: "priority", label: text("Priority"), type: "select", options: priorityFilterOptions },
      { id: "pipeline", label: text("Pipeline"), type: "select", options: pipelineFilterOptions },
      { id: "source", label: text("Source"), type: "select", options: sourceFilterOptions },
      { id: "category", label: text("Category"), type: "select", options: categoryFilterOptions },
      { id: "resolution", label: text("Resolution"), type: "select", options: resolutionFilterOptions },
      {
        id: "owner_id",
        label: text("Ticket owner"),
        type: "select",
        options: memberOptions.map((m) => ({ value: m.id, label: m.name })),
      },
    ],
    [
      text,
      statusFilterOptions,
      priorityFilterOptions,
      pipelineFilterOptions,
      sourceFilterOptions,
      categoryFilterOptions,
      resolutionFilterOptions,
      memberOptions,
    ]
  )

  const handleBulkEditUpdate = async (updates: Record<string, unknown>) => {
    const ids = Array.from(selectedIds)
    const versions: Record<string, string> = {}
    for (const item of selectedItems) {
      if (item.version) versions[item.id] = item.version
    }

    const patch: Record<string, unknown> = {}
    for (const key of ["status", "priority", "pipeline", "source", "category", "resolution", "owner_id"]) {
      if (updates[key]) patch[key] = updates[key]
    }

    const res = await ticketsService.bulk("update", ids, { versions, fields: patch })
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to update tickets")))
      return { success: 0, failed: ids.length }
    }

    const succeeded = res.data?.succeeded ?? ids.length
    const failed = res.data?.failed ?? 0
    if (succeeded > 0) {
      toast.success(
        language === "ar"
          ? `تم تحديث ${formatCount("ar", succeeded)} تذكرة بنجاح`
          : `Updated ${succeeded} ticket(s)`
      )
    }
    if (failed > 0) {
      toast.error(
        language === "ar"
          ? `تعذّر تحديث ${formatCount("ar", failed)} تذكرة`
          : `Failed to update ${failed} ticket(s)`
      )
    }
    clearSelection()
    triggerRefresh()
    return { success: succeeded, failed }
  }

  const exportColumns = React.useMemo<ExportColumn[]>(
    () => EXPORTABLE_COLUMNS.map((c) => ({ id: c.id, label: text(c.label), visible: c.defaultVisible })),
    [text]
  )

  const handleExportSlideOver = async (_format: ExportFormat, columnIds: string[], scope: ExportScope) => {
    try {
      const res = await ticketsService.export(buildTicketFilters(), {
        scope,
        columns: columnIds,
        ids: scope === "selected" ? Array.from(selectedIds) : undefined,
        sortBy,
        sortDir,
      })

      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Export failed")))
        return false
      }

      if (res.data?.csv) {
        const blob = new Blob([res.data.csv], { type: "text/csv;charset=utf-8;" })
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = res.data.file_name || `tickets-${Date.now()}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        toast.success(
          language === "ar"
            ? `تم تصدير ${formatCount("ar", res.data.count)} تذكرة بنجاح`
            : `Exported ${res.data.count} ticket(s)`
        )
        return true
      }
      return false
    } catch {
      toast.error(text("Export failed"))
      return false
    }
  }

  const countForSystemTab = (id: TicketBaseView): number | undefined => {
    const c = listMeta?.counts
    if (!c) return activeTab === id ? listMeta?.total : undefined
    return c[id]
  }

  const savedTabItems = [
    ...SYSTEM_TABS.map((t) => ({
      id: t.id,
      label: text(t.label),
      closable: false,
      canRename: false,
      canReorder: false,
      count: countForSystemTab(t.id),
      showCount: countForSystemTab(t.id) !== undefined,
    })),
    ...savedViews.views.map((view) => ({
      id: view.id,
      label: view.name,
      closable: !savedViews.busy && view.can_delete,
      canRename: !savedViews.busy && view.can_edit,
      canReorder: !savedViews.busy && view.can_edit,
      count: activeTab === view.id ? listMeta?.total : undefined,
      showCount: activeTab === view.id && listMeta?.total !== undefined,
    })),
  ]

  const displayedView = (id: string) =>
    savedViews.active?.id === id ? savedViews.active : savedViews.views.find((v) => v.id === id)

  const canSaveView = !savedViews.busy && !unsupportedFilters

  const ownerFilterOptions = React.useMemo(
    () => [
      { value: "unassigned", label: text("Unassigned") },
      ...memberOptions.map((m) => ({ value: m.id, label: m.name })),
    ],
    [memberOptions, text]
  )

  const activeFilters: GenericActiveFilter[] = [
    {
      id: "status",
      label: text("Ticket status"),
      type: "simple-property",
      options: statusFilterOptions,
      value: filters.properties.status || [],
      onChange: (val) => {
        toggleProperty("status", val)
        setPage(1)
      },
    },
    {
      id: "priority",
      label: text("Priority"),
      type: "simple-property",
      options: priorityFilterOptions,
      value: filters.properties.priority || [],
      onChange: (val) => {
        toggleProperty("priority", val)
        setPage(1)
      },
    },
    {
      id: "pipeline",
      label: text("Pipeline"),
      type: "searchable-property",
      options: pipelineFilterOptions,
      value: filters.properties.pipeline || [],
      onChange: (val) => {
        toggleProperty("pipeline", val)
        setPage(1)
      },
    },
    {
      id: "source",
      label: text("Source"),
      type: "simple-property",
      options: sourceFilterOptions,
      value: filters.properties.source || [],
      onChange: (val) => {
        toggleProperty("source", val)
        setPage(1)
      },
    },
    {
      id: "category",
      label: text("Category"),
      type: "searchable-property",
      options: categoryFilterOptions,
      value: filters.properties.category || [],
      onChange: (val) => {
        toggleProperty("category", val)
        setPage(1)
      },
    },
    {
      id: "owner",
      label: text("Ticket owner"),
      type: "searchable-property",
      options: ownerFilterOptions,
      value: filters.properties.owner || [],
      onChange: (val) => {
        toggleProperty("owner", val)
        setPage(1)
      },
    },
    {
      id: "closeDate",
      label: text("Close date"),
      type: "date",
      value: filters.dateRanges.closeDate || "all",
      onChange: (val) => {
        updateDateRange("closeDate", val)
        setPage(1)
      },
    },
    {
      id: "createDate",
      label: text("Create date"),
      type: "date",
      value: filters.dateRanges.createDate || "all",
      onChange: (val) => {
        updateDateRange("createDate", val)
        setPage(1)
      },
    },
  ]

  const sidebarConfig = React.useMemo<SidebarFilterConfig[]>(() => {
    const base: SidebarFilterConfig[] = [
      { id: "status", label: text("Ticket status"), type: "property", options: statusFilterOptions },
      { id: "priority", label: text("Priority"), type: "property", options: priorityFilterOptions },
      { id: "pipeline", label: text("Pipeline"), type: "property", options: pipelineFilterOptions },
      { id: "source", label: text("Source"), type: "property", options: sourceFilterOptions },
      { id: "category", label: text("Category"), type: "property", options: categoryFilterOptions },
      { id: "owner", label: text("Ticket owner"), type: "property", options: ownerFilterOptions },
      { id: "closeDate", label: text("Close date"), type: "date" },
      { id: "createDate", label: text("Create date"), type: "date" },
    ]
    const dynamicAvailable = (filterMeta?.fields ?? [])
      .filter((f) => f.available && f.key.startsWith("custom."))
      .map<SidebarFilterConfig>((f) => ({
        id: f.key,
        label: f.label,
        type: f.type === "number" ? "number" : f.type === "date" ? "date" : f.options?.length ? "property" : "text",
        options: f.options ?? undefined,
        available: true,
      }))
    return [...base, ...dynamicAvailable]
  }, [
    text,
    statusFilterOptions,
    priorityFilterOptions,
    pipelineFilterOptions,
    sourceFilterOptions,
    categoryFilterOptions,
    ownerFilterOptions,
    filterMeta?.fields,
  ])

  const unavailableSidebarConfig = React.useMemo<SidebarFilterCategory[]>(() => {
    const unavailable = (filterMeta?.fields ?? []).filter((f) => !f.available)
    if (!unavailable.length) return []
    const grouped = new Map<string, SidebarFilterConfig[]>()
    for (const f of unavailable) {
      const list = grouped.get(f.group) ?? []
      list.push({
        id: f.key,
        label: text(`filter.field.${f.key}`) !== `filter.field.${f.key}` ? text(`filter.field.${f.key}`) : f.label,
        type: f.type === "number" ? "number" : f.type === "date" ? "date" : "text",
        available: false,
        reason: f.reason,
      })
      grouped.set(f.group, list)
    }
    return Array.from(grouped.entries()).map(([category, items]) => ({
      category: text(category),
      items,
    }))
  }, [filterMeta?.fields, text])

  const ticketStats: SummaryStat<Ticket>[] = React.useMemo(
    () => [
      {
        key: "open",
        label: text("Open"),
        color: "text-sky-600 dark:text-sky-400",
        filterFn: (t: Ticket) => t.status !== "closed" && t.status !== "resolved",
        displayValue: () => formatCount(language, listMeta?.counts?.open ?? 0),
      },
      {
        key: "waiting",
        label: text("Waiting"),
        color: "text-badge-warning-text",
        filterFn: (t: Ticket) => t.status === "waiting" || t.status === "pending",
        displayValue: () => formatCount(language, listMeta?.counts?.waiting ?? 0),
      },
      {
        key: "unassigned",
        label: text("Unassigned"),
        color: "text-muted-foreground",
        filterFn: (t: Ticket) => !t.owner_id,
        displayValue: () => formatCount(language, listMeta?.counts?.unassigned ?? 0),
      },
      {
        key: "closed",
        label: text("Closed"),
        color: "text-emerald-600 dark:text-emerald-400",
        filterFn: (t: Ticket) => t.status === "closed" || t.status === "resolved",
        displayValue: () => formatCount(language, listMeta?.counts?.closed ?? 0),
      },
      {
        key: "duplicates",
        label: text("Duplicates"),
        color: "text-destructive",
        filterFn: () => false,
        displayValue: () => formatCount(language, listMeta?.counts?.duplicates ?? 0),
      },
    ],
    [text, language, listMeta?.counts]
  )

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text("Tickets")}
        icon={<TicketCheck className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              disabled={!canCreate}
              className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-4 gap-2 border-0 shadow-sm transition-all active:scale-95"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4" />
              {text("Create ticket")}
            </Button>
          </div>
        }
      >
        <CrmTabs
          items={savedTabItems}
          activeTab={activeTab}
          onTabChange={(id) => {
            if (!savedViews.busy) {
              clearSelection()
              savedViews.select(id)
            }
          }}
          onTabClose={(id) => {
            const view = displayedView(id)
            if (view?.can_delete) setDeleteView(view)
          }}
          onReorder={(tabs) => {
            void savedViews.reorder(tabs.map((t) => t.id).filter((id) => !isSystemTicketView(id)))
          }}
          onAddTab={() => setViewDialog({})}
          addDisabled={!canSaveView || !savedViews.sharing?.can_create_private}
          onRenameTab={(id, newName) => {
            const view = displayedView(id)
            if (view?.can_edit) void savedViews.update(view, { name: newName })
          }}
          language={language}
          dir={dir}
          className="ms-0"
        />
      </CrmPageHeader>

      {(savedViews.loading || savedViews.error || savedViews.active) && (
        <div className="px-4 py-1.5 space-y-1.5" aria-label={text("Saved views")}>
          {savedViews.loading && (
            <p role="status" className="text-xs text-muted-foreground">
              {text("Loading saved views...")}
            </p>
          )}
          {savedViews.error && (
            <div role="alert" className="text-xs text-destructive">
              {serviceErrorText(language, savedViews.error)}{" "}
              <button className="underline" onClick={() => void savedViews.reload()}>
                {text("Retry")}
              </button>
            </div>
          )}
          {savedViews.active && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {savedViews.dirty && <span role="status">{text("Unsaved view changes")}</span>}
              {savedViews.conflict && (
                <span role="alert" className="text-destructive">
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
                onClick={() => setViewDialog({})}
              >
                {text("Save as new")}
              </Button>
              {savedViews.dirty && (
                <Button size="sm" variant="ghost" onClick={savedViews.discard}>
                  {text("Discard")}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col flex-1 min-h-0 border border-border rounded-xl overflow-hidden mx-2 mt-2">
        <CrmFilterBar
          placeholder={text("Search tickets...")}
          searchValue={filters.search}
          onSearchChange={(val) => {
            updateSearch(val)
            setPage(1)
          }}
          activeFilters={activeFilters}
          pinnedFilterIds={pinnedFilterIds}
          onAddPinnedFilter={addPinnedFilter}
          onRemovePinnedFilter={removePinnedFilter}
          onClearAll={() => {
            clearAll()
            setSummaryFilter(null)
            setPage(1)
          }}
          activeFilterCount={activeFilterCount}
          onAdvancedFilterClick={() => setSidebarOpen(true)}
          onEditColumnsClick={() => setColumnEditorOpen(true)}
          onExportClick={() => setExportOpen(true)}
          tableSettings={tableSettings}
          onTableSettingsChange={saveTableSettings}
          hideCopyButton
          language={language}
          dir={dir}
        />

        <CrmPageContent
          inlinePanel={
            <RecordPreviewPanel
              recordType="ticket"
              recordId={selectedTicket?.id || null}
              open={previewOpen}
              onOpenChange={setPreviewOpen}
              onSuccess={triggerRefresh}
              refreshSignal={refreshKey}
              language={language}
              dir={dir}
            />
          }
        >
          <div className="p-2 flex-1 min-h-0 flex flex-col">
            <div className="bg-background rounded-xl border border-border/60 overflow-hidden flex-1 flex flex-col min-h-0">
              {!loading && (
                <SummaryStatsBar
                  data={tickets}
                  stats={ticketStats}
                  activeFilter={summaryFilter}
                  onFilterChange={(key) => {
                    setSummaryFilter(summaryFilter === key ? null : key)
                    setPage(1)
                  }}
                  language={language}
                  dir={dir}
                />
              )}

              {loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <CrmTableSkeleton columnCount={7} rowCount={8} />
                </div>
              ) : tickets.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-6">
                  {filters.search || activeFilterCount > 0 || summaryFilter ? (
                    <EmptyState
                      variant="fancy"
                      title={text("No tickets found.")}
                      description={text("No tickets match your search or filters.")}
                      icon={TicketCheck}
                      actionLabel={text("Clear all")}
                      onAction={() => {
                        clearAll()
                        setSummaryFilter(null)
                        setPage(1)
                      }}
                    />
                  ) : (
                    <EmptyState
                      variant="fancy"
                      title={text("No tickets found.")}
                      description={text("Create your first ticket to start tracking support requests.")}
                      icon={TicketCheck}
                      actionLabel={canCreate ? text("Create ticket") : undefined}
                      onAction={canCreate ? () => setCreateOpen(true) : undefined}
                    />
                  )}
                </div>
              ) : (
                <CrmDataTable
                  columns={tableColumns}
                  data={tickets}
                  onRowClick={(ticket) => {
                    setSelectedTicket(ticket)
                    setPreviewOpen(true)
                  }}
                  onUpdateCell={handleUpdateCell}
                  entityName="ticket"
                  selectedIds={selectedIds}
                  onToggleOne={toggleOne}
                  tableSettings={tableSettings}
                  onHistoryClick={(ticket) => {
                    setHistoryTicket(ticket)
                    setHistoryPanelOpen(true)
                  }}
                  serverPagination={serverPagination}
                  sorting={sorting}
                  onSortingChange={(updater) => {
                    setSorting(updater)
                    setPage(1)
                  }}
                  language={language}
                  dir={dir}
                />
              )}
            </div>
          </div>
        </CrmPageContent>
      </div>

      <CrmFilterSidebar
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        filters={filters}
        config={sidebarConfig}
        unavailableConfig={unavailableSidebarConfig}
        onToggleProperty={(id, val) => {
          toggleProperty(id, val)
          setPage(1)
        }}
        onUpdateNumber={(id, bound, val) => {
          updateNumber(id, bound, val)
          setPage(1)
        }}
        onUpdateDate={(id, val) => {
          updateDateRange(id, val)
          setPage(1)
        }}
        onClearAll={() => {
          clearAll()
          setSummaryFilter(null)
          setPage(1)
        }}
        onAddAdvancedFilter={addAdvancedFilter}
        onRemoveAdvancedFilter={removeAdvancedFilter}
        activeFilterCount={activeFilterCount}
        language={language}
        dir={dir}
      />

      <CrmColumnEditor
        open={columnEditorOpen}
        onOpenChange={setColumnEditorOpen}
        columns={columnEditorItems}
        onSave={handleSaveColumns}
        language={language}
        dir={dir}
      />

      {createOpen && (
        <CreateTicketSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          onSuccess={triggerRefresh}
        />
      )}

      {count > 0 && (
        <div className="fixed bottom-6 start-1/2 -translate-x-1/2 z-50">
          <BulkActionToolbar
            count={count}
            entityName="ticket"
            onDelete={handleBulkDelete}
            onAssignOwner={handleBulkAssign}
            onExport={() => setExportOpen(true)}
            onEdit={() => setBulkEditOpen(true)}
            onClear={clearSelection}
            members={memberOptions}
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
            triggerRefresh()
          }}
          entityName="ticket"
          count={count}
          fields={bulkEditFields}
          onBulkUpdate={handleBulkEditUpdate}
          language={language}
          dir={dir}
        />
      )}

      <ExportSlideOver
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel={text("Tickets")}
        columns={exportColumns}
        totalCount={listMeta?.total ?? tickets.length}
        filteredCount={listMeta?.total ?? tickets.length}
        selectedCount={count}
        hasActiveFilter={activeFilterCount > 0 || !!filters.search || !!summaryFilter}
        onExport={handleExportSlideOver}
        formats={["csv"]}
        language={language}
        dir={dir}
      />

      {historyPanelOpen && (
        <PropertyHistoryPanel
          entityType="ticket"
          entityId={historyTicket?.id || null}
          entityTitle={historyTicket?.subject}
          open={historyPanelOpen}
          onOpenChange={setHistoryPanelOpen}
          language={language}
          dir={dir}
        />
      )}

      {viewDialog && (
        <SavedViewDialog
          view={viewDialog.view}
          options={savedViews.sharing}
          language={language}
          dir={dir}
          busy={savedViews.busy}
          onClose={() => setViewDialog(null)}
          onSave={(metadata) =>
            viewDialog.view
              ? savedViews.update(viewDialog.view, metadata)
              : savedViews.create({ ...metadata, definition })
          }
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        dir={dir}
        title={text("Delete ticket")}
        description={text("Are you sure you want to delete this?")}
        cancelText={text("Cancel")}
        confirmText={text("Delete")}
        variant="destructive"
        onConfirm={handleDeleteSingle}
      />

      <ConfirmDialog
        open={!!deleteView}
        onOpenChange={(open) => {
          if (!open) setDeleteView(null)
        }}
        dir={dir}
        title={text("Delete view")}
        description={text("Delete this saved view? Tickets will not be deleted.")}
        cancelText={text("Cancel")}
        confirmText={text("Delete")}
        variant="destructive"
        onConfirm={() => {
          if (deleteView) void savedViews.remove(deleteView)
        }}
      />
    </CrmPageLayout>
  )
}
