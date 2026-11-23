'use client'

import * as React from 'react'
import type { SortingState } from '@tanstack/react-table'
import { Bookmark, Copy, Edit3, Eye, Phone, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react'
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

import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { usePanelCards } from '@/hooks/use-panel-cards'
import { useCrmFilters, type DateRangeFilter, type GenericCrmFilters } from '@/hooks/use-crm-filters'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { isSystemCallView, useSavedCallViews } from '@/hooks/use-saved-call-views'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'

import { authService } from '@/services/auth'
import { callsService, type CallFilterMetadata } from '@/services/calls'
import type { SavedViewVisibility } from '@/services/saved-views'
import { isMockMode } from '@/lib/api-mode'
import { displayText, formatCount } from '@/lib/application-i18n'
import { CALL_DIRECTION_OPTIONS, CALL_OUTCOME_OPTIONS } from '@/lib/field-configs/calls'
import {
  type CallBaseView,
  type SavedCallDefinition,
  decodeCallDefinition,
  defaultCallColumns,
  encodeCallDefinition,
} from '@/lib/saved-call-view'
import { serviceErrorText } from '@/lib/service-error'
import type { CallListMeta, CallQueryParams, CallRecord, Profile } from '@/lib/types/crm'

import { createCallColumns } from './columns'
import { CreateCallSheet } from './create-call-sheet'
import { SavedViewDialog, type CallSavedViewDialogMode } from './SavedViewDialog'

const SYSTEM_TABS: Array<{ id: CallBaseView; label: string }> = [
  { id: 'all', label: 'All calls' },
  { id: 'my', label: 'My calls' },
  { id: 'recorded', label: 'Recorded' },
  { id: 'inbound', label: 'Inbound' },
  { id: 'outbound', label: 'Outbound' },
]

interface WorkspaceMember {
  id: string
  name: string
}

const CALL_COLUMN_LABELS: Record<string, string> = {
  title: 'Call title',
  call_direction: 'Call direction',
  call_outcome: 'Call outcome',
  call_duration: 'Call duration',
  phone_number: 'Phone number',
  recording_url: 'Recording',
  contact: 'Contact',
  company: 'Company',
  owner: 'Activity assigned to',
  call_at: 'Activity date',
  created_at: 'Create date',
}

type CallSummaryKey = 'outgoing' | 'inbound' | 'recorded' | 'unassigned' | 'duplicates'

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

export default function CallsPage() {
  const { workspaceId, loading: authLoading } = useAuth()
  const { canEdit, canCreate, canDelete } = usePermissions()
  const { tableSettings, saveTableSettings } = usePanelCards('calls')
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (key: string, params?: Record<string, string | number>) => displayText({ language }, key, params),
    [language]
  )

  const [activeTab, setActiveTab] = React.useState<string>('all')
  const [baseView, setBaseView] = React.useState<CallBaseView>('all')
  const [summaryFilter, setSummaryFilter] = React.useState<CallSummaryKey | null>(null)
  const [sorting, setSorting] = React.useState<SortingState>([{ id: 'call_at', desc: true }])
  const [columnIds, setColumnIds] = React.useState<string[]>([...defaultCallColumns])
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(() =>
    typeof tableSettings.pagination === 'number' ? tableSettings.pagination : 25
  )

  const [calls, setCalls] = React.useState<CallRecord[]>([])
  const [listMeta, setListMeta] = React.useState<CallListMeta>({
    page: 1,
    limit: 25,
    total: 0,
    view_total: 0,
    workspace_total: 0,
    counts: {
      all: 0,
      total: 0,
      my: 0,
      recorded: 0,
      inbound: 0,
      outbound: 0,
      outgoing: 0,
      unassigned: 0,
      duplicates: 0,
    },
  })
  const [loading, setLoading] = React.useState(true)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [filterMeta, setFilterMeta] = React.useState<CallFilterMetadata | null>(null)

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const lastBulkFailedIdsRef = React.useRef<Set<string> | null>(null)
  const [isInlineEditing, setIsInlineEditing] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [columnEditorOpen, setColumnEditorOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [exportDefaultScope, setExportDefaultScope] = React.useState<ExportScope>('all')
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [previewCallId, setPreviewCallId] = React.useState<string | null>(null)
  const [previewSignal, setPreviewSignal] = React.useState(0)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [historyCall, setHistoryCall] = React.useState<CallRecord | null>(null)
  const [viewDialog, setViewDialog] = React.useState<CallSavedViewDialogMode>(null)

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
  } = useCrmFilters(['call_direction', 'call_outcome', 'owner', 'has_recording', 'callDate'], undefined, activeTab)

  const sortPair = React.useMemo<{
    sortBy:
      | 'call_at'
      | 'created_at'
      | 'updated_at'
      | 'call_duration'
      | 'duration_seconds'
      | 'call_direction'
      | 'call_outcome'
      | 'title'
      | 'owner'
    sortDir: 'asc' | 'desc'
  }>(() => {
    const first = sorting[0]
    const valid = [
      'call_at',
      'created_at',
      'updated_at',
      'call_duration',
      'duration_seconds',
      'call_direction',
      'call_outcome',
      'title',
      'owner',
    ]
    const field = (first && valid.includes(first.id) ? first.id : 'call_at') as
      | 'call_at'
      | 'created_at'
      | 'updated_at'
      | 'call_duration'
      | 'duration_seconds'
      | 'call_direction'
      | 'call_outcome'
      | 'title'
      | 'owner'
    return { sortBy: field, sortDir: first?.desc === false ? 'asc' : 'desc' }
  }, [sorting])

  const currentDefinition = React.useMemo<SavedCallDefinition>(
    () =>
      encodeCallDefinition({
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
    (tabId: string, definition: SavedCallDefinition, restoredFilters?: GenericCrmFilters) => {
      const decoded = decodeCallDefinition(definition)
      setBaseView(definition.base_view)
      setSummaryFilter((definition.filters.summary as CallSummaryKey | null) ?? null)
      setSorting(decoded.sorting)
      setColumnIds(definition.columns.length >= 2 ? [...definition.columns] : [...defaultCallColumns])
      replaceFilters(restoredFilters ?? decoded.filters, tabId)
      setPage(1)
    },
    [replaceFilters]
  )

  const hasSidebarFilterExtras =
    Boolean(filters.properties.title?.[0]?.trim()) ||
    Boolean(filters.numbers.duration_seconds?.min || filters.numbers.duration_seconds?.max) ||
    Boolean(filters.dateRanges.created_at && filters.dateRanges.created_at !== 'all') ||
    Boolean(filters.dateRanges.updated_at && filters.dateRanges.updated_at !== 'all')

  const savedViews = useSavedCallViews({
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

    if (typeof callsService.getFilterFields === 'function') {
      callsService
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

  const callDateRange = filters.dateRanges.callDate ?? filters.dateRanges.call_at
  const dateBounds = React.useMemo(
    () => resolveDateRangeBounds(callDateRange, listMeta.workspace_today),
    [callDateRange, listMeta.workspace_today]
  )

  const listQuery = React.useMemo<CallQueryParams>(() => {
    const ownerIds = filters.properties.owner ?? []
    const hasUnassigned = ownerIds.includes('unassigned')
    const realOwners = ownerIds.filter((id) => id !== 'unassigned')
    const recFlags = filters.properties.has_recording ?? []
    const hasRecording =
      recFlags.length === 1
        ? recFlags[0] === 'yes' || recFlags[0] === 'true'
          ? true
          : recFlags[0] === 'no' || recFlags[0] === 'false'
            ? false
            : undefined
        : undefined
    const directions = filters.properties.call_direction?.length
      ? filters.properties.call_direction
      : undefined
    const outcomes = filters.properties.call_outcome?.length
      ? filters.properties.call_outcome
      : undefined
    const phoneFilter = filters.properties.phone_number?.[0]?.trim() || undefined

    return {
      page,
      limit: pageSize,
      q: filters.search.trim() || undefined,
      sort_by: sortPair.sortBy,
      sort_dir: sortPair.sortDir,
      base_view: baseView,
      summary: summaryFilter ?? undefined,
      call_direction: directions,
      call_outcome: outcomes,
      owner_ids: realOwners.length ? realOwners : undefined,
      owner_unassigned: hasUnassigned || undefined,
      has_recording: hasRecording,
      phone_number: phoneFilter,
      date_from: dateBounds.from,
      date_to: dateBounds.to,
    }
  }, [
    page,
    pageSize,
    filters,
    sortPair,
    baseView,
    summaryFilter,
    dateBounds.from,
    dateBounds.to,
  ])

  const searchWhere = React.useMemo<Record<string, unknown> | undefined>(() => {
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

    if (listQuery.call_direction?.length) {
      rules.push({ field: 'call_direction', operator: 'in', values: listQuery.call_direction })
    }
    if (listQuery.call_outcome?.length) {
      rules.push({ field: 'call_outcome', operator: 'in', values: listQuery.call_outcome })
    }
    if (listQuery.owner_ids?.length) {
      rules.push({ field: 'owner_id', operator: 'in', values: listQuery.owner_ids })
    } else if (listQuery.owner_unassigned) {
      rules.push({ field: 'owner_id', operator: 'is_empty' })
    }
    if (typeof listQuery.has_recording === 'boolean') {
      rules.push({
        field: 'has_recording',
        operator: listQuery.has_recording ? 'is_true' : 'is_false',
      })
    }
    if (listQuery.phone_number) {
      rules.push({ field: 'phone_number', operator: 'contains', value: listQuery.phone_number })
    }
    const titleFilter = filters.properties.title?.[0]?.trim()
    if (titleFilter) {
      rules.push({ field: 'title', operator: 'contains', value: titleFilter })
    }
    const durMinRaw = filters.numbers.duration_seconds?.min?.trim()
    const durMaxRaw = filters.numbers.duration_seconds?.max?.trim()
    const durMin = durMinRaw ? Number(durMinRaw) : NaN
    const durMax = durMaxRaw ? Number(durMaxRaw) : NaN
    if (Number.isFinite(durMin) && Number.isFinite(durMax)) {
      rules.push({ field: 'duration_seconds', operator: 'between', values: [durMin, durMax] })
    } else if (Number.isFinite(durMin)) {
      rules.push({ field: 'duration_seconds', operator: 'greater_or_equal', value: durMin })
    } else if (Number.isFinite(durMax)) {
      rules.push({ field: 'duration_seconds', operator: 'less_or_equal', value: durMax })
    }
    const callPreset = normalizeDatePresetForApi(callDateRange)
    if (callPreset) {
      rules.push({ field: 'call_at', operator: 'relative', value: callPreset })
    }
    for (const dateField of ['created_at', 'updated_at'] as const) {
      const preset = normalizeDatePresetForApi(filters.dateRanges[dateField])
      if (preset) {
        rules.push({ field: dateField, operator: 'relative', value: preset })
      }
    }

    return rules.length ? { op: 'and', rules } : undefined
  }, [
    filters.advancedFilters,
    filters.properties.title,
    filters.numbers.duration_seconds,
    filters.dateRanges,
    hasSidebarFilterExtras,
    listQuery,
    callDateRange,
  ])

  const fetchCalls = React.useCallback(
    async (signal?: AbortSignal) => {
      if (!workspaceId) return
      setLoading(true)
      try {
        let res
        const useSearch =
          (filters.advancedFilters.length > 0 || hasSidebarFilterExtras) &&
          typeof callsService.search === 'function'

        if (useSearch) {
          res = await callsService.search(
            {
              view: { kind: 'system', key: baseView },
              base_view: baseView,
              search: listQuery.q,
              summary: listQuery.summary,
              where: searchWhere,
              sort: [{ field: sortPair.sortBy, direction: sortPair.sortDir }],
              page: { number: page, size: pageSize },
            },
            signal
          )
        } else {
          res = await callsService.getAll(listQuery, signal)
        }

        if (signal?.aborted) return
        if (res.error) {
          toast.error(serviceErrorText(language, res.error, text('Failed to load calls')))
          return
        }
        setCalls(res.data)
        setListMeta(res.meta)
        setPreviewSignal((n) => n + 1)
      } catch (err) {
        if (signal?.aborted) return
        console.error('[calls]', err)
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [
      workspaceId,
      filters.advancedFilters.length,
      hasSidebarFilterExtras,
      searchWhere,
      listQuery,
      baseView,
      sortPair,
      page,
      pageSize,
      language,
      text,
    ]
  )

  React.useEffect(() => {
    if (authLoading || !workspaceId) return
    const controller = new AbortController()
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void fetchCalls(controller.signal)
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [authLoading, workspaceId, fetchCalls])

  useRealtimeRecords({
    workspaceId,
    resources: ['calls', 'saved_views'],
    enabled: !isMockMode && Boolean(workspaceId),
    onChange: () => {
      if (!isInlineEditing) void fetchCalls()
    },
  })

  const handleInlineUpdate = React.useCallback(
    async (call: CallRecord, columnId: string, value: string | number | boolean | null) => {
      if (columnId !== 'title') return
      const res = await callsService.update(call.id, { title: String(value ?? '') }, undefined, call.version)
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text('Failed to update call')))
        return
      }
      toast.success(text('Call updated'))
      await fetchCalls()
    },
    [language, text, fetchCalls]
  )

  const toggleSelectOne = React.useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectedVersions = React.useMemo(() => {
    const versions: Record<string, string> = {}
    for (const c of calls) {
      if (selectedIds.has(c.id) && c.version) versions[c.id] = c.version
    }
    return versions
  }, [calls, selectedIds])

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
        toast.success(
          language === 'ar' ? messages.successAr(succeeded) : messages.successEn(succeeded)
        )
      }
      if (failed > 0) {
        const firstCode = results.find((r) => !r.ok && r.code)?.code
        const detail = firstCode
          ? serviceErrorText(language, { code: firstCode, message: '' }, '')
          : ''
        const baseMsg = language === 'ar' ? messages.failAr(failed) : messages.failEn(failed)
        toast.error(detail ? `${baseMsg}: ${detail}` : baseMsg)
        const failedIds = new Set(results.filter((r) => !r.ok).map((r) => r.id))
        if (failedIds.size > 0) {
          setSelectedIds((prev) => new Set(Array.from(prev).filter((id) => failedIds.has(id))))
        }
      } else {
        setSelectedIds(new Set())
      }
      await fetchCalls()
    },
    [language, fetchCalls]
  )

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (!ids.length) return
    const res = await callsService.bulk('delete', ids, { versions: selectedVersions })
    await applyBulkOutcome(res, {
      fallbackError: text('Failed to delete calls'),
      successEn: (n) => `Deleted ${n} call(s)`,
      successAr: (n) => `تم حذف ${formatCount('ar', n)} مكالمة بنجاح`,
      failEn: (n) => `Failed to delete ${n} call(s)`,
      failAr: (n) => `تعذّر حذف ${formatCount('ar', n)} مكالمة`,
    })
  }

  const handleBulkAssignOwner = async (ownerId: string, ownerName: string) => {
    const ids = Array.from(selectedIds)
    if (!ids.length) return
    const res = await callsService.bulk('assign', ids, {
      ownerId: ownerId || null,
      versions: selectedVersions,
    })
    await applyBulkOutcome(res, {
      fallbackError: text('Failed to assign calls'),
      successEn: (n) => `Assigned ${n} call(s) to ${ownerName}`,
      successAr: (n) => `تم إسناد ${formatCount('ar', n)} مكالمة إلى ${ownerName}`,
      failEn: (n) => `Failed to assign ${n} call(s)`,
      failAr: (n) => `تعذّر إسناد ${formatCount('ar', n)} مكالمة`,
    })
  }

  const handleExport = async (format: ExportFormat, colIds: string[], scope: ExportScope) => {
    if (format !== 'csv') {
      toast.info(text('CSV format will be exported from the server'))
    }
    const ids = scope === 'selected' ? Array.from(selectedIds) : undefined
    const exportCols = colIds.filter((c) => c !== 'select' && c !== 'actions')
    const exportQuery: CallQueryParams =
      scope === 'filtered' && searchWhere
        ? {
            page: 1,
            limit: listQuery.limit,
            q: listQuery.q,
            sort_by: listQuery.sort_by,
            sort_dir: listQuery.sort_dir,
            base_view: listQuery.base_view,
            summary: listQuery.summary,
            filters: JSON.stringify(searchWhere),
          }
        : listQuery
    const res = await callsService.exportCsv(exportQuery, {
      scope,
      columns: exportCols.length ? exportCols : ['title', 'call_direction', 'call_outcome', 'call_duration', 'call_at'],
      ids,
      sortBy: sortPair.sortBy,
      sortDir: sortPair.sortDir,
    })
    if (res.error || !res.data) {
      toast.error(serviceErrorText(language, res.error, text('Export failed')))
      return false
    }
    const blob = new Blob([res.data.csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = res.data.file_name || 'calls-export.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast.success(text('Export complete'))
    return true
  }

  const allColumns = React.useMemo(
    () => createCallColumns({ text, language, dir, canEdit }),
    [text, language, dir, canEdit]
  )

  const visibleColumns = React.useMemo(() => {
    const ordered = columnIds
      .map((id) => allColumns.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c))
    const selectCol = allColumns.find((c) => c.id === 'select')
    const titleCol = allColumns.find((c) => c.id === 'title')
    const withSelect = ordered.some((c) => c.id === 'select')
      ? ordered
      : selectCol
        ? [selectCol, ...ordered]
        : ordered
    return withSelect.some((c) => c.id === 'title')
      ? withSelect
      : titleCol
        ? [withSelect[0], titleCol, ...withSelect.slice(1)].filter(Boolean)
        : withSelect
  }, [columnIds, allColumns])

  const editorColumnItems: ColumnItem[] = React.useMemo(() => {
    const ids = Object.keys(CALL_COLUMN_LABELS)
    const active = columnIds.filter((id) => ids.includes(id))
    const hidden = ids.filter((id) => !active.includes(id))
    return [...active, ...hidden].map((id) => ({
      id,
      label: text(CALL_COLUMN_LABELS[id] || id),
      visible: columnIds.includes(id),
    }))
  }, [columnIds, text])

  const exportColumns: ExportColumn[] = React.useMemo(
    () =>
      Object.entries(CALL_COLUMN_LABELS).map(([id, label]) => ({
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

  const directionOptions = React.useMemo(
    () =>
      CALL_DIRECTION_OPTIONS.map((opt) => ({
        value: opt.value,
        label: text(opt.label),
      })),
    [text]
  )

  const outcomeOptions = React.useMemo(
    () =>
      CALL_OUTCOME_OPTIONS.map((opt) => ({
        value: opt.value,
        label: text(opt.label),
      })),
    [text]
  )

  const recordingLabel = language === 'ar' ? text('filter.field.has_recording') : 'Has recording'
  const callDateLabel = language === 'ar' ? text('filter.field.call_at') : 'Call date'

  const quickFilters = React.useMemo<GenericActiveFilter[]>(() => {
    const result: GenericActiveFilter[] = []
    if (pinnedFilterIds.includes('call_direction')) {
      result.push({
        id: 'call_direction',
        label: text('Direction'),
        type: 'simple-property',
        options: directionOptions,
        value: filters.properties.call_direction ?? [],
        onChange: (val: string[]) => {
          setProperty('call_direction', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('call_outcome')) {
      result.push({
        id: 'call_outcome',
        label: text('Outcome'),
        type: 'simple-property',
        options: outcomeOptions,
        value: filters.properties.call_outcome ?? [],
        onChange: (val: string[]) => {
          setProperty('call_outcome', val)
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
    if (pinnedFilterIds.includes('has_recording')) {
      result.push({
        id: 'has_recording',
        label: recordingLabel,
        type: 'simple-property',
        options: [
          { value: 'yes', label: text('Yes') },
          { value: 'no', label: text('No') },
        ],
        value: filters.properties.has_recording ?? [],
        onChange: (val: string[]) => {
          setProperty('has_recording', val)
          setPage(1)
        },
      })
    }
    if (pinnedFilterIds.includes('callDate')) {
      result.push({
        id: 'callDate',
        label: callDateLabel,
        type: 'date',
        value: filters.dateRanges.callDate ?? 'all',
        onChange: (val: DateRangeFilter) => {
          updateDateRange('callDate', val)
          setPage(1)
        },
      })
    }
    return result
  }, [
    pinnedFilterIds,
    text,
    directionOptions,
    outcomeOptions,
    ownerOptions,
    recordingLabel,
    callDateLabel,
    filters,
    setProperty,
    updateDateRange,
  ])

  const sidebarConfig = React.useMemo<SidebarFilterCategory[]>(() => {
    const extraServerFields = (filterMeta?.fields ?? [])
      .filter(
        (f) =>
          f.available &&
          ['title', 'phone_number', 'duration_seconds', 'created_at', 'updated_at'].includes(f.key)
      )
      .map((f) => {
        const mappedType: 'text' | 'number' | 'date' =
          f.key === 'duration_seconds' || f.type === 'number'
            ? 'number'
            : f.type === 'date'
              ? 'date'
              : 'text'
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
        category: text('Call information'),
        items: [
          { id: 'call_direction', label: text('Direction'), type: 'property', options: directionOptions, available: true },
          { id: 'call_outcome', label: text('Outcome'), type: 'property', options: outcomeOptions, available: true },
          { id: 'owner', label: text('Owner'), type: 'property', options: ownerOptions, available: true },
          {
            id: 'has_recording',
            label: recordingLabel,
            type: 'property',
            options: [
              { value: 'yes', label: text('Yes') },
              { value: 'no', label: text('No') },
            ],
            available: true,
          },
          { id: 'callDate', label: callDateLabel, type: 'date', available: true },
          ...extraServerFields,
        ],
      },
    ]
  }, [filterMeta, directionOptions, outcomeOptions, ownerOptions, recordingLabel, callDateLabel, text])

  const counts = React.useMemo(
    () =>
      listMeta.counts ?? {
        all: 0,
        total: 0,
        my: 0,
        recorded: 0,
        inbound: 0,
        outbound: 0,
        outgoing: 0,
        unassigned: 0,
        duplicates: 0,
      },
    [listMeta.counts]
  )

  const summaryStats = React.useMemo<SummaryStat<CallRecord>[]>(
    () => [
      {
        key: 'all',
        label: text('All calls'),
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.all),
      },
      {
        key: 'outgoing',
        label: text('Outbound'),
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.outgoing ?? counts.outbound),
      },
      {
        key: 'inbound',
        label: text('Inbound'),
        color: 'text-status-success',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.inbound),
      },
      {
        key: 'recorded',
        label: text('Recorded'),
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.recorded),
      },
      {
        key: 'unassigned',
        label: text('Unassigned'),
        color: 'text-badge-warning-text',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.unassigned),
      },
      {
        key: 'duplicates',
        label: text('Duplicates'),
        color: 'text-destructive',
        filterFn: () => true,
        displayValue: () => formatCount(language, counts.duplicates),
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
        resource: 'calls',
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
        title={text('Calls')}
        icon={<Phone className="h-4 w-4" />}
        actions={
          canCreate ? (
            <Button
              onClick={() => setCreateOpen(true)}
              size="sm"
              className="h-9 gap-1.5 font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              {text('Log a call')}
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
            const customIds = ordered.map((o) => o.id).filter((id) => !isSystemCallView(id))
            if (customIds.length) void savedViews.reorder(customIds)
          }}
          language={language}
          dir={dir}
        />
      </CrmPageHeader>

      {!isSystemCallView(activeTab) && savedViews.active && (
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
        data={calls}
        stats={summaryStats}
        activeFilter={summaryFilter}
        onFilterChange={(key) => {
          setSummaryFilter(key === 'all' || !key ? null : (key as CallSummaryKey))
          setPage(1)
        }}
        language={language}
        dir={dir}
      />

      <CrmFilterBar
        searchValue={filters.search}
        onSearchChange={(val) => {
          updateSearch(val)
          setPage(1)
        }}
        placeholder={text('Search calls...')}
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
          previewOpen && previewCallId ? (
            <RecordPreviewPanel
              recordType="call"
              recordId={previewCallId}
              open={previewOpen}
              onOpenChange={setPreviewOpen}
              refreshSignal={previewSignal}
              onSuccess={() => void fetchCalls()}
              language={language}
              dir={dir}
            />
          ) : null
        }
      >
        <CrmDataTable
          columns={visibleColumns}
          data={calls}
          isLoading={loading}
          entityName="call"
          selectedIds={selectedIds}
          onToggleOne={toggleSelectOne}
          onRowClick={(call) => {
            setPreviewCallId(call.id)
            setPreviewOpen(true)
          }}
          onHistoryClick={(call) => {
            setHistoryCall(call)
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
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
                <Phone className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-foreground mb-1">
                {activeFilterCount > 0 || filters.search || summaryFilter
                  ? text('No calls match your search or filters.')
                  : text('No calls yet')}
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-4">
                {activeFilterCount > 0 || filters.search || summaryFilter
                  ? text('Try adjusting your search or filter criteria.')
                  : text('Log your first call to track customer conversations and outcomes.')}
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
                    {text('Log a call')}
                  </Button>
                )}
              </div>
            </div>
          }
          language={language}
          dir={dir}
        />
      </CrmPageContent>

      {selectedIds.size > 0 && (
        <BulkActionToolbar
          count={selectedIds.size}
          entityName="call"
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
          void fetchCalls()
        }}
        entityName="call"
        count={selectedIds.size}
        fields={[
          {
            id: 'call_direction',
            label: text('Direction'),
            type: 'select',
            options: directionOptions,
          },
          {
            id: 'call_outcome',
            label: text('Outcome'),
            type: 'select',
            options: outcomeOptions,
          },
          {
            id: 'owner_id',
            label: text('Owner'),
            type: 'select',
            options: ownerOptions.map((o) => ({ value: o.value, label: o.label })),
          },
        ]}
        onBulkUpdate={async (updates) => {
          const ids = Array.from(selectedIds)
          const fields: Record<string, unknown> = {}
          if (updates.call_direction) fields.call_direction = String(updates.call_direction)
          if (updates.call_outcome) fields.call_outcome = String(updates.call_outcome)
          if (updates.owner_id !== undefined) {
            fields.owner_id = updates.owner_id === 'unassigned' ? null : String(updates.owner_id || '') || null
          }
          const res = await callsService.bulk('update', ids, {
            fields,
            versions: selectedVersions,
          })
          if (res.error || !res.data) {
            lastBulkFailedIdsRef.current = new Set(ids)
            return { success: 0, failed: ids.length }
          }
          lastBulkFailedIdsRef.current =
            res.data.failed > 0
              ? new Set((res.data.results ?? []).filter((r) => !r.ok).map((r) => r.id))
              : null
          return { success: res.data.succeeded, failed: res.data.failed }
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
        title={text('Edit call columns')}
        onSave={(cols) => {
          const next = ['select', 'title', ...cols.filter((c) => c.visible && c.id !== 'title').map((c) => c.id)]
          setColumnIds(next)
          setColumnEditorOpen(false)
        }}
        language={language}
        dir={dir}
      />

      <ExportSlideOver
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel="calls"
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

      <CreateCallSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={() => void fetchCalls()}
      />

      {historyOpen && historyCall && (
        <PropertyHistoryPanel
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          entityType="call"
          entityId={historyCall.id}
          entityTitle={historyCall.title || text('Call')}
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
