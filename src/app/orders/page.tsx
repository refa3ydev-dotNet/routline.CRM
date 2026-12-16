'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import type { SortingState } from '@tanstack/react-table'
import {
  Bookmark,
  Copy,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'

import { CrmPageContent, CrmPageHeader, CrmPageLayout } from '@/components/crm/CrmPageLayout'
import { CrmTabs } from '@/components/crm/CrmTabs'
import { SummaryStatsBar, type SummaryStat } from '@/components/crm/SummaryStatsBar'
import { CrmFilterBar, type GenericActiveFilter } from '@/components/crm/CrmFilterBar'
import { CrmFilterSidebar, type SidebarFilterCategory } from '@/components/crm/CrmFilterSidebar'
import { CrmDataTable } from '@/components/crm/CrmDataTable'
import { CrmColumnEditor, type ColumnItem } from '@/components/crm/CrmColumnEditor'
import { BulkActionToolbar } from '@/components/crm/BulkActionToolbar'
import { BulkEditSheet } from '@/components/crm/BulkEditSheet'
import { ExportSlideOver, type ExportColumn, type ExportFormat, type ExportScope } from '@/components/crm/ExportSlideOver'
import { RecordPreviewPanel } from '@/components/crm/RecordPreviewPanel'
import { PropertyHistoryPanel } from '@/components/crm/PropertyHistoryPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CreateOrderSheet } from '@/components/orders/CreateOrderSheet'

import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { usePanelCards } from '@/hooks/use-panel-cards'
import { useCrmFilters, type DateRangeFilter, type GenericCrmFilters } from '@/hooks/use-crm-filters'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { isSystemOrderView, useSavedOrderViews } from '@/hooks/use-saved-order-views'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'

import { authService } from '@/services/auth'
import { ordersService } from '@/services/orders'
import type { SavedViewVisibility } from '@/services/saved-views'
import { isMockMode } from '@/lib/api-mode'
import { displayText, formatCount } from '@/lib/application-i18n'
import { ORDER_STAGE_OPTIONS, ORDER_STATUS_OPTIONS } from '@/lib/field-configs/orders'
import { formatOrderMoney } from '@/lib/order-format'
import {
  type OrderBaseView,
  type SavedOrderDefinition,
  decodeOrderDefinition,
  defaultOrderColumns,
  encodeOrderDefinition,
} from '@/lib/saved-order-view'
import { serviceErrorText } from '@/lib/service-error'
import type { Order, OrderFilterMetadata, OrderListMeta, OrderQueryParams, Profile } from '@/lib/types/crm'

import { createOrderColumns } from './columns'
import { SavedViewDialog, type OrderSavedViewDialogMode } from './SavedViewDialog'

const SYSTEM_TABS: Array<{ id: OrderBaseView; label: string }> = [
  { id: 'all', label: 'All orders' },
  { id: 'my', label: 'My orders' },
  { id: 'draft', label: 'Draft' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'fulfilled', label: 'Fulfilled' },
  { id: 'cancelled', label: 'Cancelled' },
]

interface WorkspaceMember {
  id: string
  name: string
}

const ORDER_COLUMN_LABELS: Record<string, string> = {
  order_number: 'Order number',
  title: 'Order name',
  status: 'Status',
  stage: 'Stage',
  total: 'Total',
  subtotal: 'Subtotal',
  currency: 'Currency',
  order_date: 'Order date',
  due_date: 'Due date',
  payment_terms: 'Payment terms',
  source: 'Source',
  contact: 'Contact',
  company: 'Company',
  deal: 'Deal',
  line_items_count: 'Line items',
  owner: 'Owner',
  closed_at: 'Closed At',
  created_at: 'Create date',
  updated_at: 'Last updated',
}

type OrderSummaryKey = 'all' | 'open' | 'draft' | 'confirmed' | 'fulfilled' | 'cancelled' | 'unassigned'

function isAuthorizationFailure(error?: { status?: number; code?: string | null } | null): boolean {
  if (!error) return false
  if (error.status === 401 || error.status === 403) return true
  return (
    error.code === 'permission_denied' ||
    error.code === 'workspace_forbidden' ||
    error.code === 'forbidden'
  )
}

const INITIAL_ORDER_LIST_META: OrderListMeta = {
  page: 1,
  limit: 25,
  total: 0,
  view_total: 0,
  workspace_total: 0,
  counts: {
    all: 0,
    total: 0,
    my: 0,
    draft: 0,
    confirmed: 0,
    fulfilled: 0,
    cancelled: 0,
    unassigned: 0,
    open: 0,
  },
  currency_totals: [],
}

function normalizeDatePresetForApi(range: DateRangeFilter | undefined): string | null {
  if (!range || range === 'all' || range === 'custom') return null
  if (range === 'last_30') return 'last_30_days'
  if (range === 'last_90') return 'last_90_days'
  return range
}

function formatIsoDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function resolveDateRangeBounds(
  range: DateRangeFilter | undefined,
  todayStr?: string
): { from?: string; to?: string } {
  if (!range || range === 'all') return {}
  const base = todayStr ? new Date(`${todayStr}T00:00:00`) : new Date()
  base.setHours(0, 0, 0, 0)
  const addDays = (days: number) => {
    const d = new Date(base)
    d.setDate(d.getDate() + days)
    return formatIsoDay(d)
  }

  switch (range) {
    case 'today':
      return { from: formatIsoDay(base), to: formatIsoDay(base) }
    case 'yesterday': {
      const y = addDays(-1)
      return { from: y, to: y }
    }
    case 'this_week': {
      const day = base.getDay()
      return { from: addDays(-day), to: formatIsoDay(base) }
    }
    case 'last_7_days':
      return { from: addDays(-6), to: formatIsoDay(base) }
    case 'this_month':
      return {
        from: formatIsoDay(new Date(base.getFullYear(), base.getMonth(), 1)),
        to: formatIsoDay(new Date(base.getFullYear(), base.getMonth() + 1, 0)),
      }
    case 'last_month':
      return {
        from: formatIsoDay(new Date(base.getFullYear(), base.getMonth() - 1, 1)),
        to: formatIsoDay(new Date(base.getFullYear(), base.getMonth(), 0)),
      }
    case 'last_30':
    case 'last_30_days':
      return { from: addDays(-29), to: formatIsoDay(base) }
    case 'last_90':
    case 'last_90_days':
      return { from: addDays(-89), to: formatIsoDay(base) }
    default:
      return {}
  }
}

function parseOptionalNumber(raw?: string): number | undefined {
  if (!raw || !raw.trim()) return undefined
  const num = Number(raw.trim())
  return Number.isFinite(num) && num >= 0 ? num : undefined
}

export default function OrdersPage() {
  const router = useRouter()
  const { workspaceId, loading: authLoading } = useAuth()
  const { canEdit, canCreate, canDelete } = usePermissions()
  const { tableSettings, saveTableSettings } = usePanelCards('orders')
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (key: string, params?: Record<string, string | number>) => displayText({ language }, key, params),
    [language]
  )

  const [activeTab, setActiveTab] = React.useState<string>('all')
  const [baseView, setBaseView] = React.useState<OrderBaseView>('all')
  const [summaryFilter, setSummaryFilter] = React.useState<OrderSummaryKey | null>(null)
  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'created_at', desc: true }])
  const [columnIds, setColumnIds] = React.useState<string[]>([...defaultOrderColumns])
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(() =>
    typeof tableSettings.pagination === 'number' ? tableSettings.pagination : 25
  )

  const [orders, setOrders] = React.useState<Order[]>([])
  const [listMeta, setListMeta] = React.useState<OrderListMeta>(INITIAL_ORDER_LIST_META)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [filterMeta, setFilterMeta] = React.useState<OrderFilterMetadata | null>(null)

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const lastBulkFailedIdsRef = React.useRef<Set<string> | null>(null)
  const [isInlineEditing, setIsInlineEditing] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [exportDefaultScope, setExportDefaultScope] = React.useState<ExportScope>('all')
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [previewOrderId, setPreviewOrderId] = React.useState<string | null>(null)
  const [previewSignal, setPreviewSignal] = React.useState(0)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [historyOrder, setHistoryOrder] = React.useState<Order | null>(null)
  const [viewDialog, setViewDialog] = React.useState<OrderSavedViewDialogMode>(null)

  const {
    filters,
    replaceFilters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    pinnedFilterIds,
    updateSearch,
    toggleProperty,
    setProperty,
    updateDateRange,
    updateNumber,
    clearAll,
    addAdvancedFilter,
    removeAdvancedFilter,
    addPinnedFilter,
    removePinnedFilter,
  } = useCrmFilters(['status', 'stage', 'owner', 'currency', 'orderDate'], undefined, activeTab)

  const sortPair = React.useMemo(() => {
    const first = sorting[0]
    const valid = [
      'order_number',
      'title',
      'order_name',
      'status',
      'stage',
      'currency',
      'subtotal',
      'discount',
      'tax',
      'shipping',
      'total',
      'amount',
      'order_date',
      'due_date',
      'closed_at',
      'payment_terms',
      'source',
      'owner',
      'contact',
      'company',
      'created_at',
      'updated_at',
    ]
    const field = first && valid.includes(first.id) ? first.id : 'created_at'
    return {
      sortBy: field,
      sortDir: (first?.desc === false ? 'asc' : 'desc') as 'asc' | 'desc',
    }
  }, [sorting])

  const currentDefinition = React.useMemo<SavedOrderDefinition>(
    () =>
      encodeOrderDefinition({
        filters,
        baseView,
        summary: summaryFilter,
        sortBy: sortPair.sortBy,
        sortDir: sortPair.sortDir,
        columns: columnIds,
      }),
    [filters, baseView, summaryFilter, sortPair, columnIds]
  )

  const applyViewDefinition = React.useCallback(
    (tabId: string, definition: SavedOrderDefinition, restoredFilters?: GenericCrmFilters) => {
      const decoded = decodeOrderDefinition(definition)
      setBaseView(definition.base_view)
      setSummaryFilter((definition.filters.summary as OrderSummaryKey | null) ?? null)
      setSorting(decoded.sorting)
      setColumnIds(definition.columns.length >= 2 ? [...definition.columns] : [...defaultOrderColumns])
      replaceFilters(restoredFilters ?? decoded.filters, tabId)
      setPage(1)
    },
    [replaceFilters]
  )

  const hasSidebarFilterExtras =
    Boolean(filters.properties.title?.[0]?.trim()) ||
    Boolean(filters.properties.order_number?.[0]?.trim()) ||
    Boolean(filters.properties.payment_terms?.[0]?.trim()) ||
    Boolean(filters.properties.source?.[0]?.trim()) ||
    Boolean(filters.dateRanges.due_date && filters.dateRanges.due_date !== 'all') ||
    Boolean(filters.dateRanges.created_at && filters.dateRanges.created_at !== 'all') ||
    Boolean(filters.dateRanges.updated_at && filters.dateRanges.updated_at !== 'all')

  const savedViews = useSavedOrderViews({
    workspaceId,
    activeId: activeTab,
    definition: currentDefinition,
    draftFilters: filters,
    unsupported: filters.advancedFilters.length > 0 || hasSidebarFilterExtras,
    deferApply: isInlineEditing,
    select: (id) => {
      setActiveTab(id)
      setSelectedIds(new Set())
      setPage(1)
    },
    apply: applyViewDefinition,
  })

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    authService
      .listProfiles(workspaceId)
      .then(({ data }) => {
        if (active && data) setProfiles(data)
      })
      .catch(() => {})

    if (typeof ordersService.getFilterFields === 'function') {
      ordersService
        .getFilterFields()
        .then((meta) => {
          if (active && meta) setFilterMeta(meta)
        })
        .catch(() => {})
    }

    return () => {
      active = false
    }
  }, [workspaceId])

  const orderDateRange = filters.dateRanges.orderDate ?? filters.dateRanges.order_date
  const orderDateBounds = React.useMemo(
    () => resolveDateRangeBounds(orderDateRange, listMeta.workspace_today),
    [orderDateRange, listMeta.workspace_today]
  )

  const listQuery = React.useMemo<OrderQueryParams>(() => {
    const ownerIds = filters.properties.owner ?? []
    const hasUnassigned = ownerIds.includes('unassigned')
    const realOwners = ownerIds.filter((id) => id !== 'unassigned')
    const statuses = filters.properties.status?.length ? filters.properties.status : undefined
    const stages = filters.properties.stage?.length ? filters.properties.stage : undefined
    const currencies = filters.properties.currency?.length ? filters.properties.currency : undefined
    const totalMin = parseOptionalNumber(filters.numbers.total?.min)
    const totalMax = parseOptionalNumber(filters.numbers.total?.max)

    return {
      page,
      limit: pageSize,
      q: filters.search.trim() || undefined,
      sort_by: sortPair.sortBy,
      sort_dir: sortPair.sortDir,
      base_view: baseView,
      summary: summaryFilter ?? undefined,
      status: statuses,
      stage: stages,
      currency: currencies,
      owner_ids: realOwners.length ? realOwners : undefined,
      owner_unassigned: hasUnassigned || undefined,
      total_min: totalMin,
      total_max: totalMax,
      order_date_from: orderDateBounds.from,
      order_date_to: orderDateBounds.to,
    }
  }, [
    page,
    pageSize,
    filters,
    sortPair,
    baseView,
    summaryFilter,
    orderDateBounds.from,
    orderDateBounds.to,
  ])

  const searchFilterTree = React.useMemo<Record<string, unknown> | undefined>(() => {
    const useSearch = filters.advancedFilters.length > 0 || hasSidebarFilterExtras
    if (!useSearch) return undefined

    const rules: Array<Record<string, unknown>> = filters.advancedFilters.map((af) => {
      let op = af.operator.toLowerCase()
      if (op === 'is_known') op = 'is_not_empty'
      if (op === 'is_unknown') op = 'is_empty'
      if (op === 'eq') op = 'equals'
      if (op === 'neq') op = 'not_equals'
      if (['is_empty', 'is_not_empty', 'is_true', 'is_false'].includes(op)) {
        return { field: af.property, operator: op }
      }
      if (['in', 'not_in'].includes(op)) {
        return { field: af.property, operator: op, values: [af.value] }
      }
      return { field: af.property, operator: op, value: af.value }
    })

    if (listQuery.status?.length) {
      rules.push({ field: 'status', operator: 'in', values: listQuery.status })
    }
    if (listQuery.stage?.length) {
      rules.push({ field: 'stage', operator: 'in', values: listQuery.stage })
    }
    if (listQuery.currency?.length) {
      rules.push({ field: 'currency', operator: 'in', values: listQuery.currency })
    }
    if (listQuery.owner_ids?.length) {
      rules.push({ field: 'owner_id', operator: 'in', values: listQuery.owner_ids })
    } else if (listQuery.owner_unassigned) {
      rules.push({ field: 'owner_id', operator: 'is_empty' })
    }
    if (listQuery.total_min !== undefined && listQuery.total_max !== undefined) {
      rules.push({ field: 'total', operator: 'between', values: [listQuery.total_min, listQuery.total_max] })
    } else if (listQuery.total_min !== undefined) {
      rules.push({ field: 'total', operator: 'greater_or_equal', value: listQuery.total_min })
    } else if (listQuery.total_max !== undefined) {
      rules.push({ field: 'total', operator: 'less_or_equal', value: listQuery.total_max })
    }
    for (const textKey of ['title', 'order_number', 'payment_terms', 'source'] as const) {
      const val = filters.properties[textKey]?.[0]?.trim()
      if (val) rules.push({ field: textKey, operator: 'contains', value: val })
    }
    const orderPreset = normalizeDatePresetForApi(orderDateRange)
    if (orderPreset) {
      rules.push({ field: 'order_date', operator: 'relative', value: orderPreset })
    }
    for (const [uiKey, apiKey] of [
      ['due_date', 'due_date'],
      ['created_at', 'created_at'],
      ['updated_at', 'updated_at'],
    ] as const) {
      const preset = normalizeDatePresetForApi(filters.dateRanges[uiKey])
      if (preset) rules.push({ field: apiKey, operator: 'relative', value: preset })
    }

    return rules.length ? { op: 'and', rules } : undefined
  }, [
    filters.advancedFilters,
    filters.properties,
    filters.dateRanges,
    hasSidebarFilterExtras,
    listQuery,
    orderDateRange,
  ])

  const loadedWorkspaceRef = React.useRef<string | null>(null)
  const fetchRequestIdRef = React.useRef(0)
  const fetchAbortRef = React.useRef<AbortController | null>(null)
  const clearLoadedOrders = React.useCallback(() => {
    setOrders([])
    setListMeta(INITIAL_ORDER_LIST_META)
    setSelectedIds(new Set())
    setPreviewOpen(false)
    setPreviewOrderId(null)
    setHistoryOpen(false)
    setHistoryOrder(null)
  }, [])

  const fetchOrders = React.useCallback(
    async (externalSignal?: AbortSignal) => {
      if (!workspaceId) return
      const requestId = ++fetchRequestIdRef.current
      fetchAbortRef.current?.abort()
      const controller = new AbortController()
      fetchAbortRef.current = controller
      const onExternalAbort = () => controller.abort()
      if (externalSignal) {
        if (externalSignal.aborted) {
          controller.abort()
        } else {
          externalSignal.addEventListener('abort', onExternalAbort, { once: true })
        }
      }
      const signal = controller.signal

      setLoading(true)
      try {
        const useSearch =
          (filters.advancedFilters.length > 0 || hasSidebarFilterExtras) &&
          typeof ordersService.search === 'function'

        const res = useSearch
          ? await ordersService.search(
              {
                page,
                limit: pageSize,
                q: listQuery.q,
                sort_by: sortPair.sortBy,
                sort_dir: sortPair.sortDir,
                base_view: baseView,
                summary: listQuery.summary,
                statuses: listQuery.status,
                stages: listQuery.stage,
                currencies: listQuery.currency,
                owner_ids: listQuery.owner_ids,
                owner_unassigned: listQuery.owner_unassigned ?? false,
                total_min: listQuery.total_min,
                total_max: listQuery.total_max,
                order_date_from: listQuery.order_date_from,
                order_date_to: listQuery.order_date_to,
                filter: searchFilterTree,
              },
              signal
            )
          : await ordersService.getAll(listQuery, signal)

        if (signal.aborted || requestId !== fetchRequestIdRef.current) return
        if (res.error) {
          const message = serviceErrorText(language, res.error, text('Failed to load orders'))
          if (isAuthorizationFailure(res.error)) {
            clearLoadedOrders()
          }
          setLoadError(message)
          toast.error(message)
          return
        }
        setLoadError(null)
        if (page > 1 && res.data.length === 0 && res.meta.total > 0) {
          const maxPage = Math.max(1, Math.ceil(res.meta.total / pageSize))
          setPage(maxPage)
          return
        }
        setOrders(res.data)
        setListMeta(res.meta)
        setPreviewSignal((n) => n + 1)
      } catch (err) {
        if (signal.aborted || requestId !== fetchRequestIdRef.current) return
        console.error('[orders]', err)
      } finally {
        externalSignal?.removeEventListener('abort', onExternalAbort)
        if (fetchAbortRef.current === controller) {
          fetchAbortRef.current = null
        }
        if (!signal.aborted && requestId === fetchRequestIdRef.current) {
          setLoading(false)
        }
      }
    },
    [
      workspaceId,
      filters.advancedFilters.length,
      hasSidebarFilterExtras,
      searchFilterTree,
      listQuery,
      baseView,
      sortPair,
      page,
      pageSize,
      language,
      text,
      clearLoadedOrders,
    ]
  )

  React.useEffect(() => {
    if (authLoading || !workspaceId) return
    const controller = new AbortController()
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      if (loadedWorkspaceRef.current && loadedWorkspaceRef.current !== workspaceId) {
        fetchRequestIdRef.current += 1
        fetchAbortRef.current?.abort()
        fetchAbortRef.current = null
        clearLoadedOrders()
        setLoadError(null)
      }
      loadedWorkspaceRef.current = workspaceId
      void fetchOrders(controller.signal)
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [authLoading, workspaceId, fetchOrders, clearLoadedOrders])

  useRealtimeRecords({
    workspaceId,
    resources: ['orders', 'saved_views'],
    enabled: !isMockMode && Boolean(workspaceId),
    onChange: (update) => {
      if (update.resync || !isInlineEditing) void fetchOrders()
    },
  })

  const handleInlineUpdate = React.useCallback(
    async (order: Order, columnId: string, value: string | number | boolean | null) => {
      if (columnId !== 'title') return
      const res = await ordersService.update(order.id, { title: String(value ?? '') }, undefined, order.version)
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text('Failed to update order')))
        return
      }
      toast.success(text('Order updated'))
      await fetchOrders()
    },
    [language, text, fetchOrders]
  )

  const toggleSelectOne = React.useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectedVersionsMap = React.useMemo(() => {
    const versions: Record<string, string> = {}
    for (const o of orders) {
      if (selectedIds.has(o.id) && o.version) versions[o.id] = o.version
    }
    return versions
  }, [orders, selectedIds])

  const applyBulkOutcome = React.useCallback(
    async (
      res: {
        data: { succeeded: number; failed: number; results?: Array<{ id: string; ok: boolean; code?: string | null }> } | null
        error: Parameters<typeof serviceErrorText>[1]
      },
      messages: {
        fallbackError: string
        successEn: (n: number) => string
        successAr: (n: number) => string
        failEn: (n: number) => string
        failAr: (n: number) => string
      }
    ) => {
      if (res.error || !res.data) {
        toast.error(serviceErrorText(language, res.error, messages.fallbackError))
        return
      }
      const { succeeded, failed, results = [] } = res.data
      if (succeeded > 0) {
        toast.success(language === 'ar' ? messages.successAr(succeeded) : messages.successEn(succeeded))
      }
      if (failed > 0) {
        const firstCode = results.find((r) => !r.ok && r.code)?.code
        const detail = firstCode ? serviceErrorText(language, { code: firstCode, message: '' }, '') : ''
        const baseMsg = language === 'ar' ? messages.failAr(failed) : messages.failEn(failed)
        toast.error(detail ? `${baseMsg}: ${detail}` : baseMsg)
        const failedIds = new Set(results.filter((r) => !r.ok).map((r) => r.id))
        if (failedIds.size > 0) {
          setSelectedIds((prev) => new Set(Array.from(prev).filter((id) => failedIds.has(id))))
        }
      } else {
        setSelectedIds(new Set())
      }
      await fetchOrders()
    },
    [language, fetchOrders]
  )

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (!ids.length) return
    const res = await ordersService.bulk('delete', ids, { versions: selectedVersionsMap })
    await applyBulkOutcome(res, {
      fallbackError: text('Failed to delete orders'),
      successEn: (n) => `Deleted ${n} order(s)`,
      successAr: (n) => `تم حذف ${formatCount('ar', n)} طلب بنجاح`,
      failEn: (n) => `Failed to delete ${n} order(s)`,
      failAr: (n) => `تعذّر حذف ${formatCount('ar', n)} طلب`,
    })
  }

  const handleBulkAssignOwner = async (ownerId: string, ownerName: string) => {
    const ids = Array.from(selectedIds)
    if (!ids.length) return
    const res = await ordersService.bulk('assign_owner', ids, {
      ownerId: ownerId || null,
      versions: selectedVersionsMap,
    })
    await applyBulkOutcome(res, {
      fallbackError: text('Failed to assign orders'),
      successEn: (n) => `Assigned ${n} order(s) to ${ownerName}`,
      successAr: (n) => `تم إسناد ${formatCount('ar', n)} طلب إلى ${ownerName}`,
      failEn: (n) => `Failed to assign ${n} order(s)`,
      failAr: (n) => `تعذّر إسناد ${formatCount('ar', n)} طلب`,
    })
  }

  const handleExport = async (format: ExportFormat, colIds: string[], scope: ExportScope) => {
    if (format !== 'csv') {
      toast.info(text('CSV format will be exported from the server'))
    }
    const ids = scope === 'selected' ? Array.from(selectedIds) : undefined
    const exportCols = colIds.filter((c) => c !== 'select' && c !== 'actions')
    const exportQuery: OrderQueryParams =
      scope === 'filtered' && searchFilterTree
        ? {
            page: 1,
            limit: listQuery.limit,
            q: listQuery.q,
            sort_by: listQuery.sort_by,
            sort_dir: listQuery.sort_dir,
            base_view: listQuery.base_view,
            summary: listQuery.summary,
            status: listQuery.status,
            stage: listQuery.stage,
            currency: listQuery.currency,
            owner_ids: listQuery.owner_ids,
            owner_unassigned: listQuery.owner_unassigned,
            total_min: listQuery.total_min,
            total_max: listQuery.total_max,
            order_date_from: listQuery.order_date_from,
            order_date_to: listQuery.order_date_to,
          }
        : listQuery

    const res = await ordersService.exportCsv(exportQuery, {
      scope,
      columns: exportCols.length ? exportCols : ['order_number', 'title', 'status', 'stage', 'total', 'currency'],
      ids,
      sortBy: sortPair.sortBy,
      sortDir: sortPair.sortDir,
      advancedFilter: scope === 'filtered' ? searchFilterTree : undefined,
    })
    if (res.error || !res.data) {
      toast.error(serviceErrorText(language, res.error, text('Export failed')))
      return false
    }
    const blob = new Blob([res.data.csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = res.data.file_name || 'orders-export.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast.success(text('Export complete'))
    return true
  }

  const allColumns = React.useMemo(
    () =>
      createOrderColumns({
        text,
        language,
        dir,
        canEdit,
        onOpenOrder: (order) => router.push(`/orders/${order.id}`),
      }),
    [text, language, dir, canEdit, router]
  )

  const visibleColumns = React.useMemo(() => {
    const ordered = columnIds
      .map((id) => allColumns.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
    const selectCol = allColumns.find((c) => c.id === 'select')
    const titleCol = allColumns.find((c) => c.id === 'title')
    const numCol = allColumns.find((c) => c.id === 'order_number')
    const withSelect = ordered.some((c) => c.id === 'select')
      ? ordered
      : selectCol
        ? [selectCol, ...ordered]
        : ordered
    if (withSelect.some((c) => c.id === 'title' || c.id === 'order_number')) return withSelect
    return [withSelect[0], numCol, titleCol, ...withSelect.slice(1)].filter(
      (c): c is NonNullable<typeof c> => Boolean(c)
    )
  }, [columnIds, allColumns])

  const editorColumnItems: ColumnItem[] = React.useMemo(() => {
    const ids = Object.keys(ORDER_COLUMN_LABELS)
    const active = columnIds.filter((id) => ids.includes(id))
    const hidden = ids.filter((id) => !active.includes(id))
    return [...active, ...hidden].map((id) => ({
      id,
      label: text(ORDER_COLUMN_LABELS[id] || id),
      visible: columnIds.includes(id),
    }))
  }, [columnIds, text])

  const exportColumns: ExportColumn[] = React.useMemo(
    () =>
      Object.entries(ORDER_COLUMN_LABELS).map(([id, label]) => ({
        id,
        label: text(label),
        visible: columnIds.includes(id),
      })),
    [columnIds, text]
  )

  const ownerOptions = React.useMemo(
    () => [
      { value: 'unassigned', label: text('Unassigned') },
      ...profiles.map((p) => ({
        value: p.id,
        label: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.id,
      })),
    ],
    [profiles, text]
  )

  const statusOptions = React.useMemo(
    () =>
      ORDER_STATUS_OPTIONS.map((opt) => ({
        value: opt.value,
        label: language === 'ar' ? opt.labelAr : opt.label,
      })),
    [language]
  )

  const stageOptions = React.useMemo(
    () =>
      ORDER_STAGE_OPTIONS.map((opt) => ({
        value: opt.value,
        label: language === 'ar' ? opt.labelAr : opt.label,
      })),
    [language]
  )

  const currencyOptions = React.useMemo(
    () =>
      Array.from(
        new Set([
          'USD',
          'EUR',
          'GBP',
          'EGP',
          'SAR',
          'AED',
          ...(listMeta.currency_totals ?? []).map((ct) => ct.currency),
        ])
      ).map((code) => ({ value: code, label: code })),
    [listMeta.currency_totals]
  )

  const quickFilters = React.useMemo<GenericActiveFilter[]>(() => {
    const result: GenericActiveFilter[] = []
    if (pinnedFilterIds.includes('status')) {
      result.push({
        id: 'status',
        label: text('Status'),
        type: 'simple-property',
        options: statusOptions,
        value: filters.properties.status ?? [],
        onChange: (val: string[]) => {
          setProperty('status', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('stage')) {
      result.push({
        id: 'stage',
        label: text('Stage'),
        type: 'simple-property',
        options: stageOptions,
        value: filters.properties.stage ?? [],
        onChange: (val: string[]) => {
          setProperty('stage', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('owner')) {
      result.push({
        id: 'owner',
        label: text('Owner'),
        type: 'searchable-property',
        options: ownerOptions,
        value: filters.properties.owner ?? [],
        onChange: (val: string[]) => {
          setProperty('owner', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('currency')) {
      result.push({
        id: 'currency',
        label: text('Currency'),
        type: 'simple-property',
        options: currencyOptions,
        value: filters.properties.currency ?? [],
        onChange: (val: string[]) => {
          setProperty('currency', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('orderDate')) {
      result.push({
        id: 'orderDate',
        label: text('Order date'),
        type: 'date',
        value: filters.dateRanges.orderDate ?? 'all',
        onChange: (val: DateRangeFilter) => {
          updateDateRange('orderDate', val)
          setPage(1)
        },
      })
    }
    return result
  }, [
    pinnedFilterIds,
    text,
    statusOptions,
    stageOptions,
    ownerOptions,
    currencyOptions,
    filters,
    setProperty,
    updateDateRange,
  ])

  const sidebarConfig = React.useMemo<SidebarFilterCategory[]>(() => {
    const extraServerFields = (filterMeta?.fields ?? [])
      .filter(
        (f) =>
          f.available &&
          ['title', 'order_number', 'payment_terms', 'source', 'total', 'due_date', 'created_at', 'updated_at'].includes(f.key)
      )
      .map((f) => {
        const mappedType: 'text' | 'number' | 'date' =
          f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'
        const translatedKey = text(`filter.field.${f.key}`)
        return {
          id: f.key,
          label: translatedKey !== `filter.field.${f.key}` ? translatedKey : text(f.label),
          type: mappedType,
          available: true,
          addable: true,
        }
      })

    return [
      {
        category: text('Order information'),
        items: [
          { id: 'status', label: text('Status'), type: 'property', options: statusOptions, available: true },
          { id: 'stage', label: text('Stage'), type: 'property', options: stageOptions, available: true },
          { id: 'currency', label: text('Currency'), type: 'property', options: currencyOptions, available: true },
          { id: 'owner', label: text('Owner'), type: 'property', options: ownerOptions, available: true },
          { id: 'orderDate', label: text('Order date'), type: 'date', available: true },
          ...extraServerFields,
        ],
      },
    ]
  }, [filterMeta, statusOptions, stageOptions, currencyOptions, ownerOptions, text])

  const counts = React.useMemo(
    () =>
      listMeta.counts ?? {
        all: 0,
        total: 0,
        my: 0,
        draft: 0,
        confirmed: 0,
        fulfilled: 0,
        cancelled: 0,
        unassigned: 0,
        open: 0,
      },
    [listMeta.counts]
  )

  const summaryStats = React.useMemo<SummaryStat<Order>[]>(
    () => [
      {
        key: 'all',
        label: text('All orders'),
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.all),
      },
      {
        key: 'open',
        label: text('Open orders'),
        color: 'text-status-info',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.open),
      },
      {
        key: 'draft',
        label: text('Draft'),
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.draft),
      },
      {
        key: 'confirmed',
        label: text('Confirmed'),
        color: 'text-status-info',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.confirmed),
      },
      {
        key: 'fulfilled',
        label: text('Fulfilled'),
        color: 'text-status-success',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.fulfilled),
      },
      {
        key: 'cancelled',
        label: text('Cancelled'),
        color: 'text-destructive',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.cancelled),
      },
      {
        key: 'unassigned',
        label: text('Unassigned'),
        color: 'text-badge-warning-text',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.unassigned),
      },
    ],
    [text, language, counts]
  )

  const tabItems = React.useMemo(() => {
    const sys = SYSTEM_TABS.map((t) => ({
      id: t.id,
      label: text(t.label),
      count: counts[t.id],
      showCount: true,
    }))
    const custom = savedViews.views.map((v) => ({
      id: v.id,
      label: v.name,
      closable: v.can_delete,
      canRename: v.can_edit,
      canReorder: v.can_edit,
    }))
    return [...sys, ...custom]
  }, [text, counts, savedViews.views])

  const workspaceMembers: WorkspaceMember[] = React.useMemo(
    () =>
      profiles.map((p) => ({
        id: p.id,
        name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.id,
      })),
    [profiles]
  )

  const handleSaveViewSubmit = async (
    title: string,
    visibility: SavedViewVisibility,
    teamId: string | null
  ) => {
    if (!viewDialog) return
    if (viewDialog.type === 'create' || viewDialog.type === 'duplicate') {
      await savedViews.create({
        resource: 'orders',
        name: title,
        visibility,
        team_id: visibility === 'team' ? teamId : null,
        definition: currentDefinition,
      })
    } else if (viewDialog.type === 'rename') {
      const target = savedViews.views.find((v) => v.id === viewDialog.id)
      if (target) await savedViews.update(target, { name: title })
    } else if (viewDialog.type === 'visibility') {
      const target = savedViews.views.find((v) => v.id === viewDialog.id)
      if (target) {
        await savedViews.update(target, {
          visibility,
          team_id: visibility === 'team' ? teamId : null,
        })
      }
    }
    setViewDialog(null)
  }

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text('Orders')}
        icon={<ShoppingCart className="h-4 w-4" />}
        actions={
          canCreate ? (
            <Button
              onClick={() => setCreateOpen(true)}
              size="sm"
              className="h-9 gap-1.5 font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              {text('Create order')}
            </Button>
          ) : null
        }
      >
        <CrmTabs
          items={tabItems}
          activeTab={activeTab}
          onTabChange={(id) => savedViews.select(id)}
          onAddTab={() => setViewDialog({ type: 'create', title: '' })}
          onTabClose={(id) => {
            const target = savedViews.views.find((v) => v.id === id)
            if (target) void savedViews.remove(target)
          }}
          onRenameTab={(id, newName) => {
            const target = savedViews.views.find((v) => v.id === id)
            if (target) void savedViews.update(target, { name: newName })
          }}
          onReorder={(ordered) => {
            const customIds = ordered.map((o) => o.id).filter((id) => !isSystemOrderView(id))
            if (customIds.length) void savedViews.reorder(customIds)
          }}
          language={language}
          dir={dir}
        />
      </CrmPageHeader>

      {!isSystemOrderView(activeTab) && savedViews.active && (
        <div className="px-4 py-2 bg-muted/40 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Bookmark className="h-3.5 w-3.5 text-primary" />
            <span className="font-semibold text-foreground">{savedViews.active.name}</span>
            <Badge variant="outline" className="text-[10px]">
              {savedViews.active.visibility === 'workspace'
                ? text('Everyone in workspace')
                : savedViews.active.visibility === 'team'
                  ? text('Team view')
                  : text('Private')}
            </Badge>
            {savedViews.dirty && (
              <Badge variant="secondary" className="text-[10px]">
                {text('Unsaved changes')}
              </Badge>
            )}
            {savedViews.conflict && (
              <span className="text-destructive font-medium">
                {text('View updated elsewhere')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {savedViews.dirty && savedViews.active.can_edit && (
              <>
                <Button
                  size="sm"
                  variant="default"
                  className="h-7 text-xs gap-1"
                  disabled={savedViews.busy}
                  onClick={() =>
                    void savedViews.update(savedViews.active!, { definition: currentDefinition })
                  }
                >
                  {text('Save')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  disabled={savedViews.busy}
                  onClick={() => savedViews.discard()}
                >
                  <RotateCcw className="h-3 w-3" />
                  {text('Reset')}
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs gap-1"
              onClick={() =>
                setViewDialog({
                  type: 'duplicate',
                  title: `${savedViews.active!.name} (${text('Copy')})`,
                  visibility: 'private',
                  team_id: null,
                })
              }
            >
              <Copy className="h-3 w-3" />
              {text('Duplicate')}
            </Button>
            {savedViews.active.can_edit && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs gap-1"
                  onClick={() =>
                    setViewDialog({
                      type: 'rename',
                      id: savedViews.active!.id,
                      title: savedViews.active!.name,
                    })
                  }
                >
                  <Edit3 className="h-3 w-3" />
                  {text('Rename')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs gap-1"
                  onClick={() =>
                    setViewDialog({
                      type: 'visibility',
                      id: savedViews.active!.id,
                      title: savedViews.active!.name,
                      visibility: savedViews.active!.visibility,
                      team_id: savedViews.active!.team_id,
                    })
                  }
                >
                  <Eye className="h-3 w-3" />
                  {text('Visibility')}
                </Button>
              </>
            )}
            {savedViews.active.can_delete && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs gap-1 text-destructive hover:text-destructive"
                onClick={() => void savedViews.remove(savedViews.active!)}
              >
                <Trash2 className="h-3 w-3" />
                {text('Delete')}
              </Button>
            )}
          </div>
        </div>
      )}

      <SummaryStatsBar
        data={orders}
        stats={summaryStats}
        activeFilter={summaryFilter}
        onFilterChange={(key) => {
          setSummaryFilter(key === 'all' || !key ? null : (key as OrderSummaryKey))
          setPage(1)
        }}
        language={language}
        dir={dir}
      />

      {listMeta.currency_totals && listMeta.currency_totals.length > 0 && (
        <div
          data-testid="orders-currency-totals"
          className="flex flex-wrap items-center gap-2 px-4 py-2 bg-muted/20 border-b border-border text-xs"
        >
          <span className="font-medium text-muted-foreground">{text('Totals by currency')}:</span>
          {listMeta.currency_totals.map((ct) => (
            <Badge key={ct.currency} variant="outline" className="gap-1.5 font-medium py-0.5">
              <span className="text-muted-foreground"><bdi>{ct.currency}</bdi></span>
              <span className="tabular-nums font-semibold text-foreground">
                <bdi>{formatOrderMoney(ct.total_amount, ct.currency)}</bdi>
              </span>
              <span className="text-muted-foreground/80 tabular-nums">
                ({formatCount(language, ct.order_count)})
              </span>
            </Badge>
          ))}
        </div>
      )}

      <CrmFilterBar
        searchValue={filters.search}
        onSearchChange={(val) => {
          updateSearch(val)
          setPage(1)
        }}
        placeholder={text('Search orders...')}
        activeFilters={quickFilters}
        pinnedFilterIds={pinnedFilterIds}
        onAddPinnedFilter={addPinnedFilter}
        onRemovePinnedFilter={removePinnedFilter}
        onClearAll={() => {
          clearAll()
          setSummaryFilter(null)
          setPage(1)
        }}
        activeFilterCount={activeFilterCount + (summaryFilter ? 1 : 0)}
        onAdvancedFilterClick={() => setSidebarOpen(true)}
        onEditColumnsClick={() => setColumnEditorOpen(true)}
        onExportClick={() => {
          setExportDefaultScope(selectedIds.size > 0 ? 'selected' : 'filtered')
          setExportOpen(true)
        }}
        tableSettings={tableSettings}
        onTableSettingsChange={saveTableSettings}
        hideCopyButton
        language={language}
        dir={dir}
      />

      <CrmPageContent
        inlinePanel={
          previewOpen && previewOrderId ? (
            <RecordPreviewPanel
              recordType="order"
              recordId={previewOrderId}
              open={previewOpen}
              onOpenChange={setPreviewOpen}
              refreshSignal={previewSignal}
              onSuccess={() => void fetchOrders()}
              language={language}
              dir={dir}
            />
          ) : null
        }
      >
        <CrmDataTable
          columns={visibleColumns}
          data={orders}
          isLoading={loading}
          entityName="order"
          selectedIds={selectedIds}
          onToggleOne={toggleSelectOne}
          onRowClick={(order) => {
            setPreviewOrderId(order.id)
            setPreviewOpen(true)
          }}
          onHistoryClick={(order) => {
            setHistoryOrder(order)
            setHistoryOpen(true)
          }}
          onUpdateCell={handleInlineUpdate}
          onEditingChange={setIsInlineEditing}
          sorting={sorting}
          onSortingChange={(next) => {
            setSorting(next)
            setPage(1)
          }}
          tableSettings={tableSettings}
          serverPagination={{
            page,
            pageSize,
            total: listMeta.total,
            onPageChange: setPage,
            onPageSizeChange: (nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            },
          }}
          emptyState={
            loadError ? (
              <div
                data-testid="orders-load-error"
                className="flex flex-col items-center justify-center py-16 px-4 text-center"
              >
                <div className="h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-3">
                  <RotateCcw className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-foreground mb-1">
                  {text('Failed to load orders')}
                </h3>
                <p className="text-sm text-muted-foreground max-w-sm mb-4">{loadError}</p>
                <Button variant="outline" size="sm" onClick={() => void fetchOrders()}>
                  <RefreshCw className="h-3.5 w-3.5 me-1.5" />
                  {text('Retry')}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
                  <ShoppingCart className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-foreground mb-1">
                  {activeFilterCount > 0 || filters.search || summaryFilter
                    ? text('No orders match your search or filters.')
                    : text('No orders yet')}
                </h3>
                <p className="text-sm text-muted-foreground max-w-sm mb-4">
                  {activeFilterCount > 0 || filters.search || summaryFilter
                    ? text('Try adjusting your search or filter criteria.')
                    : text('Create your first order to track purchases, line items, and fulfillment.')}
                </p>
                <div className="flex items-center gap-2">
                  {(activeFilterCount > 0 || filters.search || summaryFilter) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        clearAll()
                        setSummaryFilter(null)
                        setPage(1)
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5 me-1.5" />
                      {text('Clear all filters')}
                    </Button>
                  )}
                  {canCreate && (
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus className="h-3.5 w-3.5 me-1.5" />
                      {text('Create order')}
                    </Button>
                  )}
                </div>
              </div>
            )
          }
          language={language}
          dir={dir}
        />
      </CrmPageContent>

      {selectedIds.size > 0 && (
        <BulkActionToolbar
          count={selectedIds.size}
          entityName="order"
          members={workspaceMembers}
          onAssignOwner={canEdit ? handleBulkAssignOwner : undefined}
          onEdit={canEdit ? () => setBulkEditOpen(true) : undefined}
          onExport={() => {
            setExportDefaultScope('selected')
            setExportOpen(true)
          }}
          onDelete={canDelete ? handleBulkDelete : async () => {}}
          onClear={() => setSelectedIds(new Set())}
          language={language}
          dir={dir}
        />
      )}

      <BulkEditSheet
        open={bulkEditOpen}
        onClose={() => setBulkEditOpen(false)}
        onSaved={() => {
          const failedIds = lastBulkFailedIdsRef.current
          lastBulkFailedIdsRef.current = null
          if (failedIds && failedIds.size > 0) {
            setSelectedIds((prev) => new Set(Array.from(prev).filter((id) => failedIds.has(id))))
          } else {
            setSelectedIds(new Set())
          }
          void fetchOrders()
        }}
        entityName="order"
        count={selectedIds.size}
        fields={[
          {
            id: 'status',
            label: text('Status'),
            type: 'select',
            options: statusOptions,
          },
          {
            id: 'stage',
            label: text('Stage'),
            type: 'select',
            options: stageOptions,
          },
          {
            id: 'owner_id',
            label: text('Owner'),
            type: 'select',
            options: ownerOptions.map((o) => ({ value: o.value, label: o.label })),
          },
        ]}
        onBulkUpdate={async (updates) => {
          let remainingIds = Array.from(selectedIds)
          let versionsMap = { ...selectedVersionsMap }
          const failedIds = new Set<string>()
          const succeededIds = new Set<string>(remainingIds)

          const steps: Array<() => Promise<{ data: { succeeded: number; failed: number; results: Array<{ id: string; ok: boolean }> } | null }>> = []
          if (updates.status) {
            steps.push(() => ordersService.bulk('update_status', remainingIds, { status: String(updates.status), versions: versionsMap }))
          }
          if (updates.stage) {
            steps.push(() => ordersService.bulk('update_stage', remainingIds, { stage: String(updates.stage), versions: versionsMap }))
          }
          if (updates.owner_id !== undefined) {
            const ownerVal = updates.owner_id === 'unassigned' ? null : String(updates.owner_id || '') || null
            steps.push(() => ordersService.bulk('assign_owner', remainingIds, { ownerId: ownerVal, versions: versionsMap }))
          }

          for (let i = 0; i < steps.length; i++) {
            if (!remainingIds.length) break
            const res = await steps[i]()
            if (!res.data) {
              remainingIds.forEach((id) => {
                failedIds.add(id)
                succeededIds.delete(id)
              })
              break
            }
            const nextRemaining: string[] = []
            for (const r of res.data.results ?? []) {
              if (r.ok) {
                nextRemaining.push(r.id)
              } else {
                failedIds.add(r.id)
                succeededIds.delete(r.id)
              }
            }
            remainingIds = nextRemaining
            if (i + 1 < steps.length && remainingIds.length > 0) {
              const refreshed = await Promise.all(remainingIds.map((id) => ordersService.getById(id)))
              const nextVersions: Record<string, string> = {}
              refreshed.forEach((r) => {
                if (r.data?.id && r.data.version) nextVersions[r.data.id] = r.data.version
              })
              versionsMap = nextVersions
            }
          }

          lastBulkFailedIdsRef.current = failedIds.size > 0 ? failedIds : null
          return { success: succeededIds.size, failed: failedIds.size }
        }}
        language={language}
        dir={dir}
      />

      <CrmFilterSidebar
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        filters={filters}
        config={sidebarConfig}
        onToggleProperty={(prop, val) => {
          toggleProperty(prop, val)
          setPage(1)
        }}
        onUpdateNumber={(prop, bound, val) => {
          updateNumber(prop, bound, val)
          setPage(1)
        }}
        onUpdateText={(prop, val) => {
          setProperty(prop, val ? [val] : [])
          setPage(1)
        }}
        onUpdateDate={(prop, val) => {
          updateDateRange(prop, val)
          setPage(1)
        }}
        onClearAll={() => {
          clearAll()
          setSummaryFilter(null)
          setPage(1)
        }}
        onAddAdvancedFilter={(f) => {
          addAdvancedFilter(f)
          setPage(1)
        }}
        onRemoveAdvancedFilter={(id) => {
          removeAdvancedFilter(id)
          setPage(1)
        }}
        activeFilterCount={activeFilterCount}
        language={language}
        dir={dir}
      />

      <CrmColumnEditor
        open={columnEditorOpen}
        onOpenChange={setColumnEditorOpen}
        columns={editorColumnItems}
        title={text('Edit order columns')}
        onSave={(cols) => {
          const next = [
            'select',
            'order_number',
            'title',
            ...cols.filter((c) => c.visible && c.id !== 'order_number' && c.id !== 'title').map((c) => c.id),
          ]
          setColumnIds(next)
          setColumnEditorOpen(false)
        }}
        language={language}
        dir={dir}
      />

      <ExportSlideOver
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel="orders"
        columns={exportColumns}
        totalCount={counts.all}
        filteredCount={listMeta.view_total ?? listMeta.total}
        selectedCount={selectedIds.size}
        hasActiveFilter={activeFilterCount > 0 || Boolean(filters.search) || Boolean(summaryFilter)}
        defaultScope={exportDefaultScope}
        formats={['csv']}
        onExport={handleExport}
        language={language}
        dir={dir}
      />

      <CreateOrderSheet
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void fetchOrders()}
      />

      {historyOpen && historyOrder && (
        <PropertyHistoryPanel
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          entityType="order"
          entityId={historyOrder.id}
          entityTitle={historyOrder.title || historyOrder.order_number || text('Order')}
          language={language}
          dir={dir}
        />
      )}

      <SavedViewDialog
        dialog={viewDialog}
        sharing={savedViews.sharing}
        busy={savedViews.busy}
        onClose={() => setViewDialog(null)}
        onSubmit={handleSaveViewSubmit}
        language={language}
        dir={dir}
      />
    </CrmPageLayout>
  )
}
