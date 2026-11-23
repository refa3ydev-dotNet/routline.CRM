'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { useAuth } from '@/hooks/use-auth'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { isMockMode } from '@/lib/api-mode'
import { reportText } from '@/lib/reports-i18n'
import type { ServiceError } from '@/lib/types/crm'
import { toast } from 'sonner'

export interface DateRange {
  from?: Date
  to?: Date
}
import {
  reportsService,
  type ReportFilterMetadata,
  type ReportGroupBy,
  type ReportPreset,
  type ReportQueryParams,
  type ReportSectionKey,
} from '@/services/reports'

export interface SharedSectionFilters {
  preset: ReportPreset
  fromDate?: string
  toDate?: string
  groupBy: ReportGroupBy
  ownerIds: string[]
  teamIds: string[]
  currencies: string[]
}

export interface SalesSectionFilters extends SharedSectionFilters {
  pipelineId: string | null
  stageIds: string[]
}

export interface CustomersSectionFilters extends SharedSectionFilters {
  sources: string[]
}

export interface OrdersSectionFilters extends SharedSectionFilters {
  orderStatuses: string[]
  productIds: string[]
}

export interface SupportSectionFilters extends SharedSectionFilters {
  ticketStatuses: string[]
  ticketPriorities: string[]
  ticketCategories: string[]
}

export interface ProductivitySectionFilters extends SharedSectionFilters {
  taskStatuses: string[]
  taskPriorities: string[]
}

export interface CallsLogSectionFilters extends SharedSectionFilters {
  callDirections: string[]
  callOutcomes: string[]
  q: string
  page: number
  limit: number
  sortBy: string
  sortDir: 'asc' | 'desc'
}

export type ReportsFilters = {
  executive: SharedSectionFilters
  sales: SalesSectionFilters
  customers: CustomersSectionFilters
  'orders-products': OrdersSectionFilters
  support: SupportSectionFilters
  productivity: ProductivitySectionFilters
  'calls-log': CallsLogSectionFilters
}

const baseDefaults: SharedSectionFilters = {
  preset: 'this_month',
  groupBy: 'auto',
  ownerIds: [],
  teamIds: [],
  currencies: [],
}

export const initialReportsFilters: ReportsFilters = {
  executive: { ...baseDefaults },
  sales: { ...baseDefaults, pipelineId: null, stageIds: [] },
  customers: { ...baseDefaults, sources: [] },
  'orders-products': { ...baseDefaults, orderStatuses: [], productIds: [] },
  support: { ...baseDefaults, ticketStatuses: [], ticketPriorities: [], ticketCategories: [] },
  productivity: { ...baseDefaults, taskStatuses: [], taskPriorities: [] },
  'calls-log': {
    ...baseDefaults,
    callDirections: [],
    callOutcomes: [],
    q: '',
    page: 1,
    limit: 25,
    sortBy: 'call_at',
    sortDir: 'desc',
  },
}

export type ReportTabKey = keyof ReportsFilters

export function toReportQueryParams<K extends ReportTabKey>(
  tab: K,
  filters: ReportsFilters[K]
): ReportQueryParams {
  const f = filters
  const base: ReportQueryParams = {
    preset: f.preset,
    fromDate: f.preset === 'custom' ? f.fromDate : undefined,
    toDate: f.preset === 'custom' ? f.toDate : undefined,
    groupBy: f.groupBy,
    ownerIds: f.ownerIds,
    teamIds: f.teamIds,
    currencies: f.currencies,
  }
  switch (tab) {
    case 'sales': {
      const s = f as SalesSectionFilters
      return { ...base, pipelineId: s.pipelineId, stageIds: s.stageIds }
    }
    case 'customers': {
      const c = f as CustomersSectionFilters
      return { ...base, sources: c.sources }
    }
    case 'orders-products': {
      const o = f as OrdersSectionFilters
      return { ...base, orderStatuses: o.orderStatuses, productIds: o.productIds }
    }
    case 'support': {
      const sp = f as SupportSectionFilters
      return {
        ...base,
        ticketStatuses: sp.ticketStatuses,
        ticketPriorities: sp.ticketPriorities,
        ticketCategories: sp.ticketCategories,
      }
    }
    case 'productivity': {
      const p = f as ProductivitySectionFilters
      return { ...base, taskStatuses: p.taskStatuses, taskPriorities: p.taskPriorities }
    }
    case 'calls-log': {
      const cl = f as CallsLogSectionFilters
      return {
        ...base,
        callDirections: cl.callDirections,
        callOutcomes: cl.callOutcomes,
        q: cl.q,
        page: cl.page,
        limit: cl.limit,
        sortBy: cl.sortBy,
        sortDir: cl.sortDir,
      }
    }
    default:
      return base
  }
}

function countActiveFilters(filters: ReportsFilters, tab: ReportTabKey): number {
  const f = filters[tab]
  let count = 0
  if (f.preset !== 'this_month') count++
  if (f.groupBy !== 'auto') count++
  if (f.ownerIds.length > 0) count++
  if (f.teamIds.length > 0) count++
  if (f.currencies.length > 0) count++

  switch (tab) {
    case 'sales': {
      const s = filters.sales
      if (s.pipelineId) count++
      if (s.stageIds.length > 0) count++
      break
    }
    case 'customers':
      if (filters.customers.sources.length > 0) count++
      break
    case 'orders-products':
      if (filters['orders-products'].orderStatuses.length > 0) count++
      if (filters['orders-products'].productIds.length > 0) count++
      break
    case 'support':
      if (filters.support.ticketStatuses.length > 0) count++
      if (filters.support.ticketPriorities.length > 0) count++
      if (filters.support.ticketCategories.length > 0) count++
      break
    case 'productivity':
      if (filters.productivity.taskStatuses.length > 0) count++
      if (filters.productivity.taskPriorities.length > 0) count++
      break
    case 'calls-log':
      if (filters['calls-log'].callDirections.length > 0) count++
      if (filters['calls-log'].callOutcomes.length > 0) count++
      if (filters['calls-log'].q.trim()) count++
      break
  }
  return count
}

interface ReportsFilterContextValue {
  filters: ReportsFilters
  activeTab: ReportTabKey
  setActiveTab: (tab: ReportTabKey) => void
  setFilters: <K extends ReportTabKey>(tab: K, partial: Partial<ReportsFilters[K]>) => void
  resetFilters: (tab: ReportTabKey) => void
  activeFilterCount: number
  metadata: ReportFilterMetadata | null
  metadataLoading: boolean
  metadataError: ServiceError | null
  reloadMetadata: () => void
  realtimeTick: number
  permissionBanner: boolean
  exporting: boolean
  exportActiveReport: () => Promise<void>
}

const ReportsFilterContext = createContext<ReportsFilterContextValue | null>(null)

export function useReportsFilters() {
  const ctx = useContext(ReportsFilterContext)
  if (!ctx) throw new Error('useReportsFilters must be used within ReportsFilterProvider')
  return ctx
}

export function ReportsFilterProvider({
  children,
  initialTab = 'executive',
}: {
  children: React.ReactNode
  initialTab?: ReportSectionKey
}) {
  const { language } = useSettingsLanguage()
  const { workspaceId: activeWorkspaceId } = useAuth()

  const [filters, setFiltersState] = useState<ReportsFilters>(initialReportsFilters)
  const [activeTab, setActiveTab] = useState<ReportTabKey>(initialTab)
  const [metaTick, setMetaTick] = useState(0)
  const metaRequestKey = `${activeWorkspaceId ?? ''}:${activeTab}:${metaTick}`
  const [metaState, setMetaState] = useState<{
    workspaceId: string | null
    loadedKey: string | null
    data: ReportFilterMetadata | null
    error: ServiceError | null
  }>({
    workspaceId: activeWorkspaceId ?? null,
    loadedKey: null,
    data: null,
    error: null,
  })
  const [realtimeTick, setRealtimeTick] = useState(0)
  const [permissionBanner, setPermissionBanner] = useState(false)
  const [exporting, setExporting] = useState(false)

  const metaReqId = useRef(0)

  const reloadMetadata = useCallback(() => {
    setMetaTick((n) => n + 1)
  }, [])

  useEffect(() => {
    if (isMockMode || !activeWorkspaceId) {
      return
    }
    const controller = new AbortController()
    const reqId = ++metaReqId.current

    reportsService
      .getFilterFields(activeTab, controller.signal)
      .then((res) => {
        if (controller.signal.aborted || reqId !== metaReqId.current) return
        if (res.error) {
          setMetaState((prev) => ({
            workspaceId: activeWorkspaceId,
            loadedKey: metaRequestKey,
            data: res.error?.status === 403 ? null : prev.workspaceId === activeWorkspaceId ? prev.data : null,
            error: res.error,
          }))
        } else {
          setMetaState({
            workspaceId: activeWorkspaceId,
            loadedKey: metaRequestKey,
            data: res.data,
            error: null,
          })
          setPermissionBanner(false)
        }
      })

    return () => controller.abort()
  }, [activeWorkspaceId, activeTab, metaRequestKey])

  const isMetaActive = !isMockMode && Boolean(activeWorkspaceId)
  const metadata = isMetaActive && metaState.workspaceId === activeWorkspaceId ? metaState.data : null
  const metadataError = isMetaActive && metaState.workspaceId === activeWorkspaceId ? metaState.error : null
  const metadataLoading = isMetaActive && metaState.loadedKey !== metaRequestKey

  const watchedResources = useMemo(
    () => metadata?.subscribed_resources ?? ['reports'],
    [metadata?.subscribed_resources]
  )

  useRealtimeRecords({
    workspaceId: activeWorkspaceId,
    resources: watchedResources,
    enabled: !isMockMode && Boolean(activeWorkspaceId) && Boolean(metadata),
    onChange: (update) => {
      if (update.resync) {
        setMetaTick((n) => n + 1)
      }
      setRealtimeTick((n) => n + 1)
    },
    onStatus: (status) => {
      if (status === 'revoked') {
        setPermissionBanner(true)
        setMetaTick((n) => n + 1)
        setRealtimeTick((n) => n + 1)
      }
    },
  })

  const setFilters = useCallback(
    <K extends ReportTabKey>(tab: K, partial: Partial<ReportsFilters[K]>) => {
      setFiltersState((prev) => {
        const nextSection = { ...prev[tab], ...partial }
        // Changing pipeline invalidates previously selected stage IDs from another pipeline.
        if (tab === 'sales' && 'pipelineId' in partial && !('stageIds' in partial)) {
          ;(nextSection as SalesSectionFilters).stageIds = []
        }
        // Any filter/search/sort change on calls-log resets pagination back to page 1 unless page is explicit.
        if (tab === 'calls-log' && !('page' in partial)) {
          ;(nextSection as CallsLogSectionFilters).page = 1
        }
        return {
          ...prev,
          [tab]: nextSection,
        }
      })
    },
    []
  )

  const resetFilters = useCallback((tab: ReportTabKey) => {
    setFiltersState((prev) => ({
      ...prev,
      [tab]: { ...initialReportsFilters[tab] },
    }))
  }, [])

  const exportActiveReport = useCallback(async () => {
    if (exporting) return
    setExporting(true)
    try {
      const params = toReportQueryParams(activeTab, filters[activeTab])
      const { data, error } = await reportsService.exportCsv(activeTab, params, language)
      if (error || !data) {
        toast.error(error?.message || reportText(language, 'Failed to export report'))
        return
      }
      const blob = new Blob([data.csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = data.filename || `report_${activeTab}.csv`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      URL.revokeObjectURL(url)
      toast.success(reportText(language, 'Report exported'))
    } finally {
      setExporting(false)
    }
  }, [exporting, activeTab, filters, language])

  const activeFilterCount = countActiveFilters(filters, activeTab)

  const value = useMemo<ReportsFilterContextValue>(
    () => ({
      filters,
      activeTab,
      setActiveTab,
      setFilters,
      resetFilters,
      activeFilterCount,
      metadata,
      metadataLoading,
      metadataError,
      reloadMetadata,
      realtimeTick,
      permissionBanner,
      exporting,
      exportActiveReport,
    }),
    [
      filters,
      activeTab,
      setFilters,
      resetFilters,
      activeFilterCount,
      metadata,
      metadataLoading,
      metadataError,
      reloadMetadata,
      realtimeTick,
      permissionBanner,
      exporting,
      exportActiveReport,
    ]
  )

  return <ReportsFilterContext.Provider value={value}>{children}</ReportsFilterContext.Provider>
}
