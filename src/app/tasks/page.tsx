"use client"

import * as React from "react"
import { getTaskColumns } from "./columns"
import { CheckCircle2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import type { SortingState } from "@tanstack/react-table"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"

// Generic CRM Components
import { EmptyState } from "@/components/shared/EmptyState"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"
import { CrmPageLayout, CrmPageHeader, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { CrmDataTable, type CrmServerPagination } from "@/components/crm/CrmDataTable"
import { CrmFilterBar, type GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import { CrmFilterSidebar, type SidebarFilterConfig } from "@/components/crm/CrmFilterSidebar"
import { useCrmFilters } from "@/hooks/use-crm-filters"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import type { BulkEditField } from "@/components/crm/BulkEditSheet"
import { ExportSlideOver, type ExportColumn, type ExportFormat, type ExportScope } from "@/components/crm/ExportSlideOver"
import { TaskEditSidebar } from "@/components/tasks/TaskEditSidebar"
import { SavedViewDialog } from "./SavedViewDialog"

// Services, Hooks, Types & i18n
import { tasksService, type TaskFilters } from "@/services/tasks"
import type { SavedView } from "@/services/saved-views"
import { authService } from "@/services/auth"
import { useAuth } from "@/hooks/use-auth"
import { usePermissions } from "@/hooks/use-permissions"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText, formatCount } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import {
  decodeTaskDefinition,
  defaultTaskColumns,
  encodeTaskDefinition,
  type SavedTaskDefinition,
  type TaskBaseView,
} from "@/lib/saved-task-view"
import { isSystemTaskView, useSavedTaskViews } from "@/hooks/use-saved-task-views"
import {
  TASK_PRIORITY_OPTIONS,
  TASK_QUEUE_OPTIONS,
  TASK_TYPE_OPTIONS,
} from "@/lib/field-configs/tasks"
import type { Activity, Profile, TaskListMeta } from "@/lib/types/crm"

const RecordPreviewPanel = dynamic(
  () => import("@/components/crm/RecordPreviewPanel").then((mod) => ({ default: mod.RecordPreviewPanel })),
  { ssr: false }
)
const CreateTaskSheet = dynamic(
  () => import("./create-task-sheet").then((mod) => ({ default: mod.CreateTaskSheet })),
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

const SYSTEM_TABS: { id: TaskBaseView; label: string }[] = [
  { id: "all", label: "All tasks" },
  { id: "my", label: "My tasks" },
  { id: "overdue", label: "Overdue" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
]

export default function TasksPage() {
  const router = useRouter()
  const { user, workspaceId, loading: authLoading } = useAuth()
  const { canEdit } = usePermissions()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])

  const [activeTab, setActiveTab] = React.useState<string>("all")
  const [savedBaseView, setSavedBaseView] = React.useState<TaskBaseView>("all")
  const [page, setPage] = React.useState(1)
  const [tasks, setTasks] = React.useState<Activity[]>([])
  const [listMeta, setListMeta] = React.useState<TaskListMeta | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [summaryFilter, setSummaryFilter] = React.useState<string | null>(null)
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "created_at", desc: true }])
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [owners, setOwners] = React.useState<Profile[]>([])

  // Sheets, Panels & Dialogs
  const [selectedTask, setSelectedTask] = React.useState<Activity | null>(null)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [editSidebarOpen, setEditSidebarOpen] = React.useState(false)
  const [taskForEdit, setTaskForEdit] = React.useState<Activity | null>(null)
  const [historyPanelOpen, setHistoryPanelOpen] = React.useState(false)
  const [historyTask, setHistoryTask] = React.useState<Activity | null>(null)
  const [viewDialog, setViewDialog] = React.useState<{ view?: SavedView<SavedTaskDefinition> } | null>(null)
  const [deleteView, setDeleteView] = React.useState<SavedView<SavedTaskDefinition> | null>(null)

  const { tableSettings, saveTableSettings } = usePanelCards("tasks")
  const pageSize = typeof tableSettings?.pagination === "number" ? tableSettings.pagination : DEFAULT_PAGE_SIZE

  const {
    filters,
    replaceFilters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    updateSearch,
    toggleProperty,
    updateDateRange,
    updateNumber,
    clearAll,
    removeAdvancedFilter,
    addAdvancedFilter,
  } = useCrmFilters(["owner", "task_type", "priority", "dueDate", "queue"])

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  // Real-time synchronization
  useRealtimeRecords({
    workspaceId,
    resources: ["tasks", "saved_views"],
    onChange: () => {
      setRefreshKey((k) => k + 1)
    },
  })

  // Load workspace members
  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    authService
      .listProfiles(workspaceId)
      .then(({ data }) => {
        if (active && data) setOwners(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [workspaceId])

  const sortBy = sorting[0]?.id || "created_at"
  const sortDir = sorting[0]?.desc ? "desc" : "asc"

  const baseView: TaskBaseView = !isSystemTaskView(activeTab)
    ? savedBaseView
    : (activeTab as TaskBaseView)

  const visibleColumns = React.useMemo(() => [...defaultTaskColumns], [])

  const definition = React.useMemo(
    () =>
      encodeTaskDefinition({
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
    (id: string, value: SavedTaskDefinition, draftFilters?: typeof filters) => {
      const decoded = decodeTaskDefinition(value)
      replaceFilters(draftFilters ?? decoded.filters, id)
      setSavedBaseView(value.base_view)
      setSorting(decoded.sorting)
      setSummaryFilter(value.filters.summary)
      setPage(1)
    },
    [replaceFilters]
  )

  const unsupportedFilters =
    filters.advancedFilters.length > 0 ||
    Object.values(filters.dateRanges).some((v) => v === "custom")

  const savedViews = useSavedTaskViews({
    workspaceId,
    activeId: activeTab,
    definition,
    draftFilters: filters,
    unsupported: unsupportedFilters,
    deferApply: bulkEditOpen || editSidebarOpen,
    apply: applyDefinition,
    select: (id) => {
      setActiveTab(id)
      setPage(1)
      setSelectedTask(null)
      setPreviewOpen(false)
      setEditSidebarOpen(false)
      setHistoryPanelOpen(false)
    },
  })

  const buildTaskFilters = React.useCallback((): TaskFilters => {
    const selectedOwners = filters.properties["owner"] || []
    const ownerUnassigned = selectedOwners.includes("unassigned")
    const ownerIds = selectedOwners.filter((id) => id !== "unassigned")
    const completedVals = filters.properties["completed"] || []
    const completed =
      completedVals.length === 1
        ? completedVals[0] === "true"
          ? true
          : completedVals[0] === "false"
            ? false
            : undefined
        : undefined

    const reqSummary =
      summaryFilter === "overdue" || summaryFilter === "unassigned" || summaryFilter === "duplicates"
        ? summaryFilter
        : undefined

    return {
      search: filters.search || undefined,
      baseView,
      taskTypes: filters.properties["task_type"]?.length ? filters.properties["task_type"] : undefined,
      priorities: filters.properties["priority"]?.length ? filters.properties["priority"] : undefined,
      queues: filters.properties["queue"]?.length ? filters.properties["queue"] : undefined,
      ownerIds: ownerIds.length > 0 ? ownerIds : undefined,
      ownerUnassigned: ownerUnassigned || undefined,
      completed,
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

  // Load tasks from server
  React.useEffect(() => {
    if (!workspaceId) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync loading state on query changes
    setLoading(true)

    const loadTasks = async () => {
      try {
        const queryFilters = buildTaskFilters()
        const hasAdvanced = filters.advancedFilters.length > 0

        const res = hasAdvanced
          ? await tasksService.advancedSearch(
              {
                q: queryFilters.search,
                base_view: queryFilters.baseView,
                summary: queryFilters.summary,
                filter: {
                  logic: "and",
                  conditions: filters.advancedFilters.map((f) => ({
                    field: f.property,
                    op: f.operator,
                    value: f.value,
                  })),
                },
                page,
                limit: pageSize,
                sort_by: sortBy,
                sort_dir: sortDir,
              },
              controller.signal
            )
          : await tasksService.getAll(queryFilters, {
              page,
              limit: pageSize,
              sortBy,
              sortDir,
              signal: controller.signal,
            })

        if (controller.signal.aborted) return

        if (res.error) {
          toast.error(serviceErrorText(languageRef.current, res.error, textRef.current("Failed to load tasks")))
          return
        }

        const loaded = (res.data || []) as unknown as Activity[]
        setTasks(loaded)
        setListMeta(res.meta || null)
        setTaskForEdit((prev) => (prev ? loaded.find((item) => item.id === prev.id) ?? prev : null))
        setSelectedTask((prev) => (prev ? loaded.find((item) => item.id === prev.id) ?? prev : null))
      } catch {
        if (!controller.signal.aborted) {
          toast.error(textRef.current("Failed to load tasks"))
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadTasks()
    return () => {
      controller.abort()
    }
  }, [
    workspaceId,
    buildTaskFilters,
    filters.advancedFilters,
    page,
    pageSize,
    sortBy,
    sortDir,
    refreshKey,
  ])

  const triggerRefresh = React.useCallback(() => {
    setRefreshKey((k) => k + 1)
  }, [])

  // Completion toggle
  const handleToggleComplete = React.useCallback(
    async (task: Activity) => {
      if (!canEdit) {
        toast.error(text("You don't have permission to edit tasks"))
        return
      }
      const nextCompleted = !task.completed
      const res = await tasksService.update(
        task.id,
        { completed: nextCompleted },
        task.version
      )
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to update task")))
        return
      }
      toast.success(nextCompleted ? text("Task marked as completed") : text("Task marked as pending"))
      triggerRefresh()
    },
    [canEdit, language, text, triggerRefresh]
  )

  const { selectedIds, selectedItems, toggleOne, clearSelection, count } = useBulkSelection(tasks)

  const taskColumns = React.useMemo(
    () =>
      getTaskColumns({
        language,
        workspaceToday: listMeta?.workspace_today,
        onToggleComplete: handleToggleComplete,
        onRowClick: (task) => {
          setSelectedTask(task)
          setPreviewOpen(true)
          setEditSidebarOpen(false)
        },
      }),
    [language, listMeta?.workspace_today, handleToggleComplete]
  )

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
      total: listMeta?.total ?? tasks.length,
      onPageChange: (newPage) => setPage(newPage),
      onPageSizeChange: handlePageSizeChange,
    }),
    [page, pageSize, listMeta?.total, tasks.length, handlePageSizeChange]
  )

  // Inline cell edit
  const handleUpdateCell = async (
    task: Activity,
    columnId: string,
    value: string | number | boolean | null
  ) => {
    if (!canEdit) {
      toast.error(text("You don't have permission to edit tasks"))
      return
    }
    const standardFields = ["title", "task_type", "priority", "due_date", "queue", "completed"]
    const updates: Record<string, unknown> = standardFields.includes(columnId)
      ? { [columnId]: value }
      : {
          custom_fields: {
            ...((task.custom_fields as Record<string, unknown>) || {}),
            [columnId]: value,
          },
        }

    const res = await tasksService.update(task.id, updates, task.version)
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to update task")))
      return
    }
    toast.success(text("Task updated"))
    triggerRefresh()
  }

  // Summary statistics bar
  const taskStats: SummaryStat<Activity>[] = React.useMemo(
    () => [
      {
        key: "all",
        label: text("All tasks"),
        filterFn: () => true,
        count: listMeta?.counts?.all ?? listMeta?.workspace_total ?? 0,
      },
      {
        key: "overdue",
        label: text("Overdue"),
        color: "text-destructive",
        filterFn: () => true,
        count: listMeta?.counts?.overdue ?? 0,
      },
      {
        key: "unassigned",
        label: text("Unassigned"),
        color: "text-amber-600 dark:text-amber-400",
        filterFn: () => true,
        count: listMeta?.counts?.unassigned ?? 0,
      },
      {
        key: "duplicates",
        label: text("Duplicates"),
        color: "text-destructive",
        filterFn: () => true,
        count: listMeta?.counts?.duplicates ?? 0,
      },
    ],
    [text, listMeta]
  )

  // Bulk delete
  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    const versions: Record<string, string> = {}
    for (const item of selectedItems) {
      if (item.version) versions[item.id] = item.version
    }
    const res = await tasksService.bulk("delete", ids, { versions })
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to delete tasks")))
      return
    }
    const succeeded = res.data?.succeeded ?? ids.length
    const failed = res.data?.failed ?? 0
    if (succeeded > 0) {
      toast.success(
        language === "ar"
          ? `تم حذف ${formatCount("ar", succeeded)} مهمة بنجاح`
          : `Deleted ${succeeded} task${succeeded > 1 ? "s" : ""}`
      )
    }
    if (failed > 0) {
      toast.error(
        language === "ar"
          ? `تعذّر حذف ${formatCount("ar", failed)} مهمة`
          : `Failed to delete ${failed} task${failed > 1 ? "s" : ""}`
      )
    }
    clearSelection()
    triggerRefresh()
  }

  // Bulk assign
  const handleBulkAssign = async (ownerId: string, ownerName: string) => {
    const ids = Array.from(selectedIds)
    const versions: Record<string, string> = {}
    for (const item of selectedItems) {
      if (item.version) versions[item.id] = item.version
    }
    const res = await tasksService.bulk("assign", ids, { versions, ownerId })
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to assign tasks")))
      return
    }
    const succeeded = res.data?.succeeded ?? ids.length
    const failed = res.data?.failed ?? 0
    if (succeeded > 0) {
      toast.success(
        language === "ar"
          ? `تم إسناد ${formatCount("ar", succeeded)} مهمة إلى ${ownerName}`
          : `Assigned ${succeeded} task${succeeded > 1 ? "s" : ""} to ${ownerName}`
      )
    }
    if (failed > 0) {
      toast.error(
        language === "ar"
          ? `تعذّر إسناد ${formatCount("ar", failed)} مهمة`
          : `Failed to assign ${failed} task${failed > 1 ? "s" : ""}`
      )
    }
    clearSelection()
    triggerRefresh()
  }

  // Bulk edit
  const memberOptions = React.useMemo(
    () =>
      owners.map((o) => ({
        id: o.id,
        name: `${o.first_name || ""} ${o.last_name || ""}`.trim() || o.id,
      })),
    [owners]
  )

  const bulkEditFields: BulkEditField[] = React.useMemo(
    () => [
      {
        id: "completed",
        label: text("Status"),
        type: "select",
        options: [
          { value: "true", label: text("Completed") },
          { value: "false", label: text("Pending") },
        ],
      },
      {
        id: "task_type",
        label: text("Task type"),
        type: "select",
        options: TASK_TYPE_OPTIONS.map((o) => ({
          value: o.value,
          label: language === "ar" ? o.labelAr : o.label,
        })),
      },
      {
        id: "priority",
        label: text("Priority"),
        type: "select",
        options: TASK_PRIORITY_OPTIONS.map((o) => ({
          value: o.value,
          label: language === "ar" ? o.labelAr : o.label,
        })),
      },
      {
        id: "queue",
        label: text("Queue"),
        type: "select",
        options: TASK_QUEUE_OPTIONS.map((o) => ({
          value: o.value,
          label: language === "ar" ? o.labelAr : o.label,
        })),
      },
      {
        id: "owner_id",
        label: text("Assigned to"),
        type: "select",
        options: memberOptions.map((m) => ({ value: m.id, label: m.name })),
      },
    ],
    [text, language, memberOptions]
  )

  const handleBulkEditUpdate = async (updates: Record<string, unknown>) => {
    const ids = Array.from(selectedIds)
    const versions: Record<string, string> = {}
    for (const item of selectedItems) {
      if (item.version) versions[item.id] = item.version
    }

    const patch: Record<string, unknown> = {}
    if (updates.completed === "true") patch.completed = true
    else if (updates.completed === "false") patch.completed = false
    if (updates.task_type) patch.task_type = updates.task_type
    if (updates.priority) patch.priority = updates.priority
    if (updates.queue) patch.queue = updates.queue
    if (updates.owner_id) patch.owner_id = updates.owner_id

    const patchKeys = Object.keys(patch)
    const res =
      patchKeys.length === 1 && patchKeys[0] === "completed"
        ? await tasksService.bulk("complete", ids, {
            versions,
            completed: Boolean(patch.completed),
          })
        : await tasksService.bulk("update", ids, { versions, fields: patch })

    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text("Failed to update tasks")))
      return { success: 0, failed: ids.length }
    }

    const succeeded = res.data?.succeeded ?? ids.length
    const failed = res.data?.failed ?? 0
    if (succeeded > 0) {
      toast.success(
        language === "ar"
          ? `تم تحديث ${formatCount("ar", succeeded)} مهمة بنجاح`
          : `Updated ${succeeded} task${succeeded > 1 ? "s" : ""}`
      )
    }
    if (failed > 0) {
      toast.error(
        language === "ar"
          ? `تعذّر تحديث ${formatCount("ar", failed)} مهمة`
          : `Failed to update ${failed} task${failed > 1 ? "s" : ""}`
      )
    }
    clearSelection()
    triggerRefresh()
    return { success: succeeded, failed }
  }

  // Export SlideOver
  const exportColumns = React.useMemo<ExportColumn[]>(
    () => [
      { id: "title", label: text("Title"), visible: true },
      { id: "task_type", label: text("Task type"), visible: true },
      { id: "priority", label: text("Priority"), visible: true },
      { id: "queue", label: text("Queue"), visible: true },
      { id: "owner", label: text("Assigned to"), visible: true },
      { id: "due_date", label: text("Due date"), visible: true },
      { id: "completed", label: text("Completed"), visible: true },
      { id: "created_at", label: text("Created"), visible: true },
    ],
    [text]
  )

  const handleExportSlideOver = async (
    _format: ExportFormat,
    columnIds: string[],
    scope: ExportScope
  ) => {
    try {
      const res = await tasksService.export(buildTaskFilters(), {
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
        link.download = res.data.file_name || `tasks-${Date.now()}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        toast.success(
          language === "ar"
            ? `تم تصدير ${formatCount("ar", res.data.count)} مهمة بنجاح`
            : `Exported ${res.data.count} task(s)`
        )
        return true
      }
      return false
    } catch {
      toast.error(text("Export failed"))
      return false
    }
  }

  // Saved views + System tabs
  const countForSystemTab = (id: TaskBaseView): number | undefined => {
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

  // Filter options
  const ownerFilterOptions = React.useMemo(
    () => [
      { value: "unassigned", label: text("Unassigned") },
      ...memberOptions.map((m) => ({ value: m.id, label: m.name })),
    ],
    [memberOptions, text]
  )

  const typeFilterOptions = React.useMemo(
    () => TASK_TYPE_OPTIONS.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label })),
    [language]
  )

  const priorityFilterOptions = React.useMemo(
    () => TASK_PRIORITY_OPTIONS.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label })),
    [language]
  )

  const queueFilterOptions = React.useMemo(
    () => TASK_QUEUE_OPTIONS.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label })),
    [language]
  )

  const activeFilters: GenericActiveFilter[] = [
    {
      id: "owner",
      label: text("Assigned to"),
      type: "searchable-property",
      options: ownerFilterOptions,
      value: filters.properties["owner"] || [],
      onChange: (val) => {
        toggleProperty("owner", val)
        setPage(1)
      },
    },
    {
      id: "task_type",
      label: text("Task type"),
      type: "simple-property",
      options: typeFilterOptions,
      value: filters.properties["task_type"] || [],
      onChange: (val) => {
        toggleProperty("task_type", val)
        setPage(1)
      },
    },
    {
      id: "priority",
      label: text("Priority"),
      type: "simple-property",
      options: priorityFilterOptions,
      value: filters.properties["priority"] || [],
      onChange: (val) => {
        toggleProperty("priority", val)
        setPage(1)
      },
    },
    {
      id: "dueDate",
      label: text("Due date"),
      type: "date",
      value: filters.dateRanges["dueDate"] || "all",
      onChange: (val) => {
        updateDateRange("dueDate", val)
        setPage(1)
      },
    },
    {
      id: "queue",
      label: text("Queue"),
      type: "searchable-property",
      options: queueFilterOptions,
      value: filters.properties["queue"] || [],
      onChange: (val) => {
        toggleProperty("queue", val)
        setPage(1)
      },
    },
  ]

  const sidebarConfig: SidebarFilterConfig[] = [
    { id: "title", label: text("Task title"), type: "text" },
    { id: "owner", label: text("Assigned to"), type: "property", options: ownerFilterOptions },
    { id: "task_type", label: text("Task type"), type: "property", options: typeFilterOptions },
    { id: "priority", label: text("Priority"), type: "property", options: priorityFilterOptions },
    { id: "queue", label: text("Queue"), type: "property", options: queueFilterOptions },
    { id: "dueDate", label: text("Due date"), type: "date" },
    { id: "createDate", label: text("Create date"), type: "date" },
  ]

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text("Tasks")}
        icon={<CheckCircle2 className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-4 gap-2 border-0 shadow-sm transition-all active:scale-95"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4" />
              {text("Create task")}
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
            void savedViews.reorder(tabs.map((t) => t.id).filter((id) => !isSystemTaskView(id)))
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
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col flex-1 min-h-0 border border-border rounded-xl overflow-hidden mx-2 mt-2">
        <CrmFilterBar
          placeholder={text("Search tasks...")}
          searchValue={filters.search}
          onSearchChange={(val) => {
            updateSearch(val)
            setPage(1)
          }}
          activeFilters={activeFilters}
          onClearAll={() => {
            clearAll()
            setSummaryFilter(null)
            setPage(1)
          }}
          activeFilterCount={activeFilterCount}
          onAdvancedFilterClick={() => setSidebarOpen(true)}
          onExportClick={() => setExportOpen(true)}
          tableSettings={tableSettings}
          onTableSettingsChange={saveTableSettings}
          hideCopyButton
          language={language}
          dir={dir}
        />

        <CrmPageContent
          inlinePanel={
            editSidebarOpen ? (
              <TaskEditSidebar
                task={taskForEdit}
                open={editSidebarOpen}
                onOpenChange={setEditSidebarOpen}
                onSaved={triggerRefresh}
              />
            ) : (
              <RecordPreviewPanel
                recordType="task"
                recordId={selectedTask?.id || null}
                open={previewOpen}
                onOpenChange={setPreviewOpen}
                onSuccess={triggerRefresh}
                refreshSignal={refreshKey}
                language={language}
                dir={dir}
              />
            )
          }
        >
          <div className="p-2 flex-1 min-h-0 flex flex-col">
            <div className="bg-background rounded-xl border border-border/60 overflow-hidden flex-1 flex flex-col min-h-0">
              {!loading && (
                <SummaryStatsBar
                  data={tasks}
                  stats={taskStats}
                  activeFilter={summaryFilter}
                  onFilterChange={(key) => {
                    setSummaryFilter(summaryFilter === key ? null : key)
                    setPage(1)
                  }}
                />
              )}

              {loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <CrmTableSkeleton columnCount={7} rowCount={8} />
                </div>
              ) : tasks.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-6">
                  {filters.search || activeFilterCount > 0 || summaryFilter ? (
                    <EmptyState
                      variant="fancy"
                      title={text("No tasks found")}
                      description={text(
                        "We couldn't find any tasks matching your criteria. Try adjusting your filters or search query."
                      )}
                      icon={CheckCircle2}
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
                      title={text("No tasks yet")}
                      description={text("Add your first task to start tracking follow-ups and deliverables.")}
                      icon={CheckCircle2}
                      actionLabel={text("Create task")}
                      onAction={() => setCreateOpen(true)}
                    />
                  )}
                </div>
              ) : (
                <CrmDataTable
                  columns={taskColumns}
                  data={tasks}
                  onRowClick={(task) => {
                    setSelectedTask(task)
                    setPreviewOpen(true)
                    setEditSidebarOpen(false)
                  }}
                  onEditRow={(task) => {
                    setTaskForEdit(task)
                    setEditSidebarOpen(true)
                    setPreviewOpen(false)
                  }}
                  onUpdateCell={handleUpdateCell}
                  entityName="task"
                  selectedIds={selectedIds}
                  onToggleOne={toggleOne}
                  tableSettings={tableSettings}
                  onHistoryClick={(task) => {
                    setHistoryTask(task)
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

      {createOpen && (
        <CreateTaskSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          onSuccess={triggerRefresh}
          ownerId={user?.profileId || undefined}
        />
      )}

      {count > 0 && (
        <div className="fixed bottom-6 start-1/2 -translate-x-1/2 z-50">
          <BulkActionToolbar
            count={count}
            entityName="task"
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
          entityName="task"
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
        entityLabel={text("Tasks")}
        columns={exportColumns}
        totalCount={listMeta?.total ?? tasks.length}
        filteredCount={listMeta?.total ?? tasks.length}
        selectedCount={count}
        hasActiveFilter={activeFilterCount > 0 || !!filters.search || !!summaryFilter}
        onExport={handleExportSlideOver}
        formats={["csv"]}
        language={language}
        dir={dir}
      />

      {historyPanelOpen && (
        <PropertyHistoryPanel
          entityType="task"
          entityId={historyTask?.id || null}
          entityTitle={historyTask?.title}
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
        open={!!deleteView}
        onOpenChange={(open) => {
          if (!open) setDeleteView(null)
        }}
        dir={dir}
        title={text("Delete view")}
        description={text("Delete this saved view? Tasks will not be deleted.")}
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
