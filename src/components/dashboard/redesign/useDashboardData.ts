"use client"

import * as React from "react"
import {
  startOfDay,
  startOfMonth,
  subDays,
  subMonths,
  format,
} from "date-fns"

import { useAuth } from "@/hooks/use-auth"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { getApiCacheGeneration } from "@/lib/http-api"
import {
  dashboardService,
  type DashboardCodeSliceChartSection,
  type DashboardOverview,
  type DashboardOverdueSection,
  type DashboardPeriod,
  type DashboardPipelineChartSection,
  type DashboardRecentTasksSection,
  type DashboardSectionState,
} from "@/services/dashboard"
import { getBadgeCssVar } from "@/lib/badge-colors"
import {
  applicationText,
  codeLabel,
  dealStageLabel,
} from "@/lib/application-i18n"
import type { ServiceError } from "@/lib/types/crm"
import { useDateFilter, type CustomDateRange } from "./DateFilterContext"

export type { DashboardPeriod } from "@/services/dashboard"

export interface PeriodPreset {
  value: DashboardPeriod
  label: string
  noun: string
}

export const PERIOD_PRESETS: PeriodPreset[] = [
  { value: "all_time", label: "All Time", noun: "All Time" },
  { value: "today", label: "Today", noun: "Today" },
  { value: "yesterday", label: "Yesterday", noun: "Yesterday" },
  { value: "last_7", label: "Last 7 Days", noun: "Last 7 Days" },
  { value: "last_30", label: "Last 30 Days", noun: "Last 30 Days" },
  { value: "this_month", label: "This Month", noun: "This Month" },
  { value: "last_month", label: "Last Month", noun: "Last Month" },
  { value: "custom", label: "Custom Range", noun: "Custom Range" },
]

export const DEFAULT_PERIOD: DashboardPeriod = "all_time"

export interface PeriodWindow {
  from: Date | null
  to: Date
  prevFrom: Date | null
  prevTo: Date | null
}

export function resolvePeriodWindow(
  key: DashboardPeriod,
  now = new Date(),
  custom?: CustomDateRange | null
): PeriodWindow {
  const today = startOfDay(now)

  switch (key) {
    case "today":
      return { from: today, to: now, prevFrom: subDays(today, 1), prevTo: today }
    case "yesterday": {
      const from = subDays(today, 1)
      return { from, to: today, prevFrom: subDays(from, 1), prevTo: from }
    }
    case "last_7": {
      const from = subDays(today, 6)
      return { from, to: now, prevFrom: subDays(from, 7), prevTo: from }
    }
    case "last_30": {
      const from = subDays(today, 29)
      return { from, to: now, prevFrom: subDays(from, 30), prevTo: from }
    }
    case "this_month": {
      const from = startOfMonth(now)
      return { from, to: now, prevFrom: startOfMonth(subMonths(now, 1)), prevTo: from }
    }
    case "last_month": {
      const from = startOfMonth(subMonths(now, 1))
      const to = subDays(startOfMonth(now), 1)
      return { from, to, prevFrom: startOfMonth(subMonths(now, 2)), prevTo: from }
    }
    case "custom": {
      if (custom?.from && custom?.to) {
        return { from: custom.from, to: custom.to, prevFrom: null, prevTo: null }
      }
      return { from: null, to: now, prevFrom: null, prevTo: null }
    }
    case "all_time":
    default:
      return { from: null, to: now, prevFrom: null, prevTo: null }
  }
}

export function formatPeriodRange(
  key: DashboardPeriod,
  w: PeriodWindow,
  language = "en"
): string {
  if (key === "all_time") return codeLabel(language, "All Time", "All time")
  if (!w.from) return applicationText(language, "Custom Range")
  const locale = language === "ar" ? "ar-EG-u-nu-latn" : "en-US"
  const fmt = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
  return `${fmt.format(w.from)} - ${fmt.format(w.to)}`
}

export function formatIsoDate(d: Date): string {
  return format(d, "yyyy-MM-dd")
}

// ── UI Data Shapes ──────────────────────────────────────────────────────────

export interface TrendInfo {
  current: number
  previous: number
  percent: number | null
  direction: "up" | "down" | "flat" | "new"
}

export interface CountRow {
  key: string
  label: string
  count: number
  color: string | null
}

export interface KpiRowGroup {
  label?: string
  rows: CountRow[]
}

export interface SliceDatum {
  key: string
  label: string
  count: number
  color: string
}

export type StageSource = "deal_stage" | "lead_status"

export type TaskBucket = "overdue" | "due_today" | "upcoming" | "completed"

export const TASK_BUCKETS: TaskBucket[] = [
  "overdue",
  "due_today",
  "upcoming",
  "completed",
]

export const TASK_BUCKET_COLORS: Record<TaskBucket, string> = {
  overdue: "hsl(var(--status-danger))",
  due_today: "hsl(var(--status-warning))",
  upcoming: "hsl(var(--status-info))",
  completed: "hsl(var(--status-success))",
}

export interface DashboardTaskRecord {
  id: string
  version: string
  title: string
  task_subtype: string
  task_priority: string
  due_date: string | null
  due_at: string | null
  completed: boolean
  owner_id: string | null
  contact_id: string | null
  can_edit: boolean
}

export interface DashboardLinkedContact {
  id: string
  name: string
  phone: string | null
}

export interface TaskView {
  task: DashboardTaskRecord
  contact: DashboardLinkedContact | null
  bucket: TaskBucket
  daysOverdue: number
}

export interface OverdueRowData extends TaskView {
  bucket: "overdue"
  stage: { code: string; label: string; color: string; source: StageSource } | null
}

export interface OverdueChip {
  key: string
  label: string
  count: number
}

export type TaskRowData = TaskView

export interface WidgetQueryState {
  loading: boolean
  error: ServiceError | null
  retry: () => void
}

export interface DashboardData {
  loading: boolean
  refreshing: boolean
  error: ServiceError | null
  reloadKey: number
  refetch: () => void

  timeZone: string
  authorizationRevision: number | null
  subscribedResources: string[]

  // Section permissions
  contactsState: DashboardSectionState
  companiesState: DashboardSectionState
  dealsState: DashboardSectionState
  tasksState: DashboardSectionState
  ticketsState: DashboardSectionState
  callsState: DashboardSectionState

  // All-time headline totals
  totalContacts: number
  totalCompanies: number
  totalDeals: number
  totalOpenTasks: number
  totalTickets: number
  totalCalls: number
  duplicatedNumbers: number

  // KPI status rows
  contactRows: CountRow[]
  dealRows: CountRow[]
  taskRows: CountRow[]
  ticketRows: CountRow[]
  callRowGroups: KpiRowGroup[]

  // Period-scoped trends
  newContactsInPeriod: number
  newContactsLabel: string
  contactsTrend: TrendInfo | null
  dealsTrend: TrendInfo | null
  tasksTrend: TrendInfo | null
  ticketsTrend: TrendInfo | null
  callsTrend: TrendInfo | null

  // Charts
  pipelineChartState: DashboardSectionState
  taskTypesChartState: DashboardSectionState
  ticketStatusesChartState: DashboardSectionState
  activeStages: SliceDatum[]
  activeTotal: number
  closedWon: SliceDatum
  closedLost: SliceDatum
  taskTypeSlices: SliceDatum[]
  taskTypeTotal: number
  ticketStatusSlices: SliceDatum[]
  ticketStatusTotal: number
  chartsStatus: {
    deals: WidgetQueryState
    tasks: WidgetQueryState
    tickets: WidgetQueryState
  }

  // Overdue table (server-paginated & filtered)
  overdueState: DashboardSectionState
  overdueTotal: number
  overduePage: number
  overdueLimit: number
  overdueChip: string
  overdueRows: OverdueRowData[]
  overdueChips: OverdueChip[]
  overdueStatus: WidgetQueryState
  setOverdueQuery: (chip: string, page?: number) => void

  // Recent & Upcoming table (server-paginated & filtered)
  recentState: DashboardSectionState
  recentTotal: number
  recentPage: number
  recentLimit: number
  recentChip: "all" | "open" | "completed"
  recentTasks: TaskRowData[]
  recentAllCount: number
  recentOpenCount: number
  recentCompletedCount: number
  recentStatus: WidgetQueryState
  setRecentQuery: (chip: "all" | "open" | "completed", page?: number) => void
}

// ── Translation & Formatting Helpers ────────────────────────────────────────

const SUBTYPE_CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
]

const TASK_TYPE_LABELS: Record<string, string> = {
  to_do: "To Do",
  call: "Call",
  follow_up: "Follow Up",
  follow_up_after_meeting: "Follow Up After Meeting",
  email: "Email",
  message: "Message",
}

const TICKET_STATUS_LABELS: Record<string, string> = {
  open: "Open",
  pending: "Pending",
  resolved: "Resolved",
  closed: "Closed",
  in_progress: "In Progress",
  waiting: "Waiting on Contact",
}

const CALL_DIRECTION_LABELS: Record<string, string> = {
  inbound: "Incoming",
  outbound: "Outgoing",
}

const CALL_OUTCOME_LABELS: Record<string, string> = {
  connected: "Answered",
  no_answer: "No Answer",
  voicemail: "Voicemail",
  busy: "Busy",
  wrong_number: "Wrong Number",
  resolved: "Resolved",
  unspecified: "Unspecified",
}

export const TASK_BUCKET_LABELS: Record<TaskBucket, string> = {
  overdue: "Overdue",
  due_today: "Due Today",
  upcoming: "Upcoming",
  completed: "Completed",
}

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function translateTaskType(key: string, language: string): string {
  const norm = key.trim().toLowerCase().replace(/[\s-]+/g, "_") || "to_do"
  if (language === "ar") {
    if (norm === "call") return applicationText(language, "Calls") === "المكالمات" ? "مكالمة" : "Call"
    if (norm === "email") return "بريد إلكتروني"
    return codeLabel(language, norm, TASK_TYPE_LABELS[norm] ?? titleCase(norm))
  }
  return TASK_TYPE_LABELS[norm] ?? titleCase(norm)
}

export function translateTaskBucket(bucket: TaskBucket, language: string): string {
  return codeLabel(language, `task_bucket.${bucket}`, TASK_BUCKET_LABELS[bucket])
}

export function translateTicketStatus(key: string, language: string): string {
  const norm = key.trim().toLowerCase()
  const fallback = TICKET_STATUS_LABELS[norm] ?? titleCase(norm)
  return language === "ar" ? codeLabel(language, norm, applicationText(language, fallback)) : fallback
}

export function translateCallDirection(key: string, language: string): string {
  const norm = key.trim().toLowerCase()
  const fallback = CALL_DIRECTION_LABELS[norm] ?? titleCase(norm)
  return codeLabel(language, `call_direction.${norm}`, fallback)
}

export function translateCallOutcome(key: string, language: string): string {
  const norm = key.trim().toLowerCase()
  const fallback = CALL_OUTCOME_LABELS[norm] ?? titleCase(norm)
  return codeLabel(language, `call_outcome.${norm}`, fallback)
}

function translateStageLabel(
  language: string,
  code: string,
  name: string,
  pipelineName: string,
  hasDuplicateStageNames: boolean
): string {
  const translated = dealStageLabel(language, code, name)
  return hasDuplicateStageNames ? `${translated} (${pipelineName})` : translated
}

function buildStageSlices(
  stages: {
    stage_id: string
    pipeline_name: string
    code: string
    name: string
    count: number
  }[],
  language: string
): SliceDatum[] {
  const nameCounts = new Map<string, number>()
  for (const s of stages) {
    const key = s.name.trim().toLowerCase()
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1)
  }
  return stages.map((s) => {
    const hasDup = (nameCounts.get(s.name.trim().toLowerCase()) ?? 0) > 1
    return {
      key: s.stage_id,
      label: translateStageLabel(language, s.code, s.name, s.pipeline_name, hasDup),
      count: s.count,
      color: getBadgeCssVar("deal_stage", s.code),
    }
  })
}

function buildStageRowsForCard(
  stages: {
    stage_id: string
    pipeline_name: string
    code: string
    name: string
    count: number
  }[],
  language: string
): CountRow[] {
  return buildStageSlices(stages, language).map((s) => ({
    key: s.key,
    label: s.label,
    count: s.count,
    color: s.color,
  }))
}

function mapOverdueSection(
  section: DashboardOverdueSection | null | undefined,
  language: string
): {
  state: DashboardSectionState
  total: number
  page: number
  limit: number
  chips: OverdueChip[]
  rows: OverdueRowData[]
} {
  if (!section || section.state === "forbidden") {
    return { state: "forbidden", total: 0, page: 1, limit: 8, chips: [], rows: [] }
  }

  const chips: OverdueChip[] = section.chips.map((c) => ({
    key: c.key,
    label: c.key === "__all__" ? applicationText(language, "All") : translateTaskType(c.key, language),
    count: c.count,
  }))

  const rows: OverdueRowData[] = section.items.map((item) => {
    let stage: OverdueRowData["stage"] = null
    if (item.stage) {
      if (item.stage.source === "deal_stage") {
        stage = {
          code: item.stage.code,
          label: dealStageLabel(language, item.stage.code, item.stage.name),
          color: getBadgeCssVar("deal_stage", item.stage.code),
          source: "deal_stage",
        }
      } else {
        const leadKey = item.stage.code.toLowerCase().replace(/\s+/g, "_")
        stage = {
          code: item.stage.code,
          label: codeLabel(language, `lead_status.${leadKey}`, titleCase(item.stage.name)),
          color: getBadgeCssVar("lead_status", item.stage.code.toLowerCase()),
          source: "lead_status",
        }
      }
    }

    return {
      task: {
        id: item.id,
        version: item.version,
        title: item.title,
        task_subtype: item.task_type,
        task_priority: item.priority,
        due_date: item.due_date,
        due_at: item.due_at,
        completed: false,
        owner_id: item.owner_id,
        contact_id: item.contact?.id ?? null,
        can_edit: item.can_edit,
      },
      contact: item.contact,
      bucket: "overdue",
      daysOverdue: item.days_overdue,
      stage,
    }
  })

  return {
    state: "ready",
    total: section.total ?? 0,
    page: section.page ?? 1,
    limit: section.limit ?? 8,
    chips,
    rows,
  }
}

function mapRecentSection(
  section: DashboardRecentTasksSection | null | undefined
): {
  state: DashboardSectionState
  total: number
  page: number
  limit: number
  allCount: number
  openCount: number
  completedCount: number
  rows: TaskRowData[]
} {
  if (!section || section.state === "forbidden") {
    return {
      state: "forbidden",
      total: 0,
      page: 1,
      limit: 8,
      allCount: 0,
      openCount: 0,
      completedCount: 0,
      rows: [],
    }
  }

  const rows: TaskRowData[] = section.items.map((item) => ({
    task: {
      id: item.id,
      version: item.version,
      title: item.title,
      task_subtype: item.task_type,
      task_priority: item.priority,
      due_date: item.due_date,
      due_at: item.due_at,
      completed: item.completed,
      owner_id: item.owner_id,
      contact_id: item.contact?.id ?? null,
      can_edit: item.can_edit,
    },
    contact: item.contact,
    bucket: item.bucket,
    daysOverdue: item.days_overdue,
  }))

  return {
    state: "ready",
    total: section.total ?? 0,
    page: section.page ?? 1,
    limit: section.limit ?? 8,
    allCount: section.counts?.all ?? 0,
    openCount: section.counts?.open ?? 0,
    completedCount: section.counts?.completed ?? 0,
    rows,
  }
}

// ── Hook ────────────────────────────────────────────────────────────────────

interface KeyedQueryState<T> {
  key: string | null
  data: T | null
  error: ServiceError | null
  loading: boolean
}

function emptyKeyedState<T>(): KeyedQueryState<T> {
  return { key: null, data: null, error: null, loading: false }
}

function isAuthorizationFailure(error?: Pick<ServiceError, "status" | "code"> | null): boolean {
  if (!error) return false
  if (error.status === 401 || error.status === 403) return true
  const code = error.code?.toLowerCase()
  return (
    code === "permission_denied" ||
    code === "workspace_forbidden" ||
    code === "forbidden" ||
    code === "forbidden_scope" ||
    code === "unauthorized" ||
    code === "session_revoked"
  )
}

function isWorkspaceOrSessionFailure(
  error?: Pick<ServiceError, "status" | "code"> | null
): boolean {
  if (!error) return false
  if (error.status === 401) return true
  const code = error.code?.toLowerCase()
  return (
    code === "workspace_forbidden" ||
    code === "unauthorized" ||
    code === "session_revoked"
  )
}

type DashboardSectionResource = "deals" | "tasks" | "tickets" | "overdue" | "recent"
type DashboardPermissionDomain = "deals" | "tasks" | "tickets"

interface ForbiddenResourcesState {
  key: string | null
  deals: boolean
  tasks: boolean
  tickets: boolean
}

function emptyForbiddenResources(key: string | null = null): ForbiddenResourcesState {
  return { key, deals: false, tasks: false, tickets: false }
}

function toPermissionDomain(resource: DashboardSectionResource): DashboardPermissionDomain {
  if (resource === "deals") return "deals"
  if (resource === "tickets") return "tickets"
  return "tasks"
}

function toServiceError(err: unknown, fallback: string): ServiceError {
  if (err instanceof Error) {
    const withStatus = err as Error & { status?: number; code?: string }
    return {
      message: err.message || fallback,
      status: withStatus.status,
      code: withStatus.code,
    }
  }
  if (typeof err === "object" && err !== null) {
    const obj = err as { message?: unknown; status?: unknown; code?: unknown }
    return {
      message: typeof obj.message === "string" ? obj.message : fallback,
      status: typeof obj.status === "number" ? obj.status : undefined,
      code: typeof obj.code === "string" ? obj.code : undefined,
    }
  }
  return { message: fallback }
}

const OVERVIEW_CACHE_TTL_MS = 3 * 60 * 1000
const OVERVIEW_CACHE_MAX_ENTRIES = 12

interface CachedOverviewEntry {
  workspaceId: string
  data: DashboardOverview
  cachedAt: number
}

const overviewMemoryCache = new Map<string, CachedOverviewEntry>()

function makeOverviewCacheKey(
  userId: string | null,
  workspaceId: string | null,
  period: DashboardPeriod
): string | null {
  if (!workspaceId) return null
  return `${getApiCacheGeneration()}:${userId ?? "anon"}:${workspaceId}:${period}`
}

function readCachedOverview(cacheKey: string | null): DashboardOverview | null {
  if (!cacheKey) return null
  const entry = overviewMemoryCache.get(cacheKey)
  if (!entry) return null
  if (Date.now() - entry.cachedAt > OVERVIEW_CACHE_TTL_MS) {
    overviewMemoryCache.delete(cacheKey)
    return null
  }
  return entry.data
}

function writeCachedOverview(cacheKey: string | null, workspaceId: string, data: DashboardOverview) {
  if (!cacheKey) return
  overviewMemoryCache.delete(cacheKey)
  overviewMemoryCache.set(cacheKey, { workspaceId, data, cachedAt: Date.now() })
  while (overviewMemoryCache.size > OVERVIEW_CACHE_MAX_ENTRIES) {
    const oldestKey = overviewMemoryCache.keys().next().value
    if (oldestKey === undefined) break
    overviewMemoryCache.delete(oldestKey)
  }
}

export function clearDashboardOverviewCache(workspaceId?: string) {
  if (!workspaceId) {
    overviewMemoryCache.clear()
    return
  }
  for (const [key, entry] of overviewMemoryCache.entries()) {
    if (entry.workspaceId === workspaceId) {
      overviewMemoryCache.delete(key)
    }
  }
}

export function useDashboardData(
  period: DashboardPeriod,
  language = "en"
): DashboardData {
  const { workspaceId, user } = useAuth()
  const userId = user?.id ?? null
  const { localRanges, customRanges, setLocalRange } = useDateFilter()

  const overviewCacheKey = makeOverviewCacheKey(userId, workspaceId ?? null, period)

  const [reloadKey, setReloadKey] = React.useState(0)
  const [overviewState, setOverviewState] = React.useState<KeyedQueryState<DashboardOverview>>(() => {
    const cached = readCachedOverview(overviewCacheKey)
    if (workspaceId && cached) {
      return { key: workspaceId, data: cached, error: null, loading: true }
    }
    return emptyKeyedState()
  })

  const [pipelineState, setPipelineState] = React.useState<KeyedQueryState<DashboardPipelineChartSection>>(
    () => emptyKeyedState()
  )
  const [taskTypesState, setTaskTypesState] = React.useState<KeyedQueryState<DashboardCodeSliceChartSection>>(
    () => emptyKeyedState()
  )
  const [ticketStatusesState, setTicketStatusesState] = React.useState<KeyedQueryState<DashboardCodeSliceChartSection>>(
    () => emptyKeyedState()
  )
  const [chartRetryKey, setChartRetryKey] = React.useState<{ deals: number; tasks: number; tickets: number }>({
    deals: 0,
    tasks: 0,
    tickets: 0,
  })

  const [overdueFilter, setOverdueFilter] = React.useState<{
    workspaceId: string | null
    chip: string
    page: number
  }>({ workspaceId: null, chip: "__all__", page: 1 })
  const [overdueState, setOverdueState] = React.useState<KeyedQueryState<DashboardOverdueSection>>(
    () => emptyKeyedState()
  )
  const [overdueRetryKey, setOverdueRetryKey] = React.useState(0)

  const [recentFilter, setRecentFilter] = React.useState<{
    workspaceId: string | null
    chip: "all" | "open" | "completed"
    page: number
  }>({ workspaceId: null, chip: "open", page: 1 })
  const [recentState, setRecentState] = React.useState<KeyedQueryState<DashboardRecentTasksSection>>(
    () => emptyKeyedState()
  )
  const [recentRetryKey, setRecentRetryKey] = React.useState(0)

  const [forbiddenResources, setForbiddenResources] = React.useState<ForbiddenResourcesState>(
    () => emptyForbiddenResources()
  )

  const overviewSeqRef = React.useRef(0)
  const overviewInFlightRef = React.useRef(false)
  const pendingOverviewAfterInFlightRef = React.useRef<string | null>(null)
  const forbiddenClearSeqRef = React.useRef({ deals: 0, tasks: 0, tickets: 0 })
  const chartSeqRef = React.useRef({ deals: 0, tasks: 0, tickets: 0 })
  const overdueSeqRef = React.useRef(0)
  const recentSeqRef = React.useRef(0)

  const clearAllOnAuthFailure = React.useCallback(
    (key: string, error: ServiceError) => {
      overviewSeqRef.current += 1
      overviewInFlightRef.current = false
      pendingOverviewAfterInFlightRef.current = null
      forbiddenClearSeqRef.current = { deals: 0, tasks: 0, tickets: 0 }
      chartSeqRef.current.deals += 1
      chartSeqRef.current.tasks += 1
      chartSeqRef.current.tickets += 1
      overdueSeqRef.current += 1
      recentSeqRef.current += 1

      clearDashboardOverviewCache(key)
      setOverviewState({
        key,
        data: null,
        error,
        loading: false,
      })
      setForbiddenResources(emptyForbiddenResources(key))
      setPipelineState(emptyKeyedState())
      setTaskTypesState(emptyKeyedState())
      setTicketStatusesState(emptyKeyedState())
      setOverdueState(emptyKeyedState())
      setRecentState(emptyKeyedState())
      setLocalRange("deals", null)
      setLocalRange("tasks", null)
      setLocalRange("tickets", null)
      setOverdueFilter({ workspaceId: null, chip: "__all__", page: 1 })
      setRecentFilter({ workspaceId: null, chip: "open", page: 1 })
    },
    [setLocalRange]
  )

  const handleResourcePermissionDenied = React.useCallback(
    (key: string, resource: DashboardSectionResource) => {
      clearDashboardOverviewCache(key)
      const domain = toPermissionDomain(resource)
      // Any overview request already started at or before this denial must never lift the block.
      const nextOverviewSeq = overviewSeqRef.current + 1
      forbiddenClearSeqRef.current[domain] = Math.max(
        forbiddenClearSeqRef.current[domain],
        nextOverviewSeq
      )
      setForbiddenResources((prev) => ({
        ...(prev.key === key ? prev : emptyForbiddenResources(key)),
        key,
        [domain]: true,
      }))

      if (domain === "deals") {
        chartSeqRef.current.deals += 1
        setPipelineState(emptyKeyedState())
        setLocalRange("deals", null)
      } else if (domain === "tickets") {
        chartSeqRef.current.tickets += 1
        setTicketStatusesState(emptyKeyedState())
        setLocalRange("tickets", null)
      } else {
        chartSeqRef.current.tasks += 1
        overdueSeqRef.current += 1
        recentSeqRef.current += 1
        setTaskTypesState(emptyKeyedState())
        setOverdueState(emptyKeyedState())
        setRecentState(emptyKeyedState())
        setLocalRange("tasks", null)
        setOverdueFilter({ workspaceId: null, chip: "__all__", page: 1 })
        setRecentFilter({ workspaceId: null, chip: "open", page: 1 })
      }

      if (overviewInFlightRef.current) {
        pendingOverviewAfterInFlightRef.current = key
      } else {
        pendingOverviewAfterInFlightRef.current = null
        setReloadKey((k) => k + 1)
      }
    },
    [setLocalRange]
  )

  const handleSectionAuthError = React.useCallback(
    (key: string, resource: DashboardSectionResource, error: ServiceError): boolean => {
      if (isWorkspaceOrSessionFailure(error)) {
        clearAllOnAuthFailure(key, error)
        return true
      }
      if (isAuthorizationFailure(error)) {
        handleResourcePermissionDenied(key, resource)
        return true
      }
      return false
    },
    [clearAllOnAuthFailure, handleResourcePermissionDenied]
  )

  const refetch = React.useCallback(() => {
    setReloadKey((k) => k + 1)
  }, [])

  // 1. Overview fetch (keyed by workspaceId; state for another workspace is ignored synchronously)
  React.useEffect(() => {
    if (!workspaceId) {
      overviewInFlightRef.current = false
      pendingOverviewAfterInFlightRef.current = null
      return
    }
    const seq = ++overviewSeqRef.current
    const controller = new AbortController()
    const key = workspaceId
    const cacheKey = makeOverviewCacheKey(userId, workspaceId, period)
    const cached = readCachedOverview(cacheKey)
    overviewInFlightRef.current = true
    pendingOverviewAfterInFlightRef.current = null

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== overviewSeqRef.current) return
      setOverviewState((prev) => ({
        key,
        data: prev.key === key && prev.data ? prev.data : cached,
        error: prev.key === key ? prev.error : null,
        loading: true,
      }))
    })

    dashboardService
      .getOverview(workspaceId, { preset: period, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted || seq !== overviewSeqRef.current) return
        overviewInFlightRef.current = false
        if (res.error || !res.data) {
          const err = res.error ?? { message: "Failed to load dashboard data." }
          if (isAuthorizationFailure(err)) {
            clearAllOnAuthFailure(key, err)
            return
          }
          setOverviewState((prev) => ({
            key,
            data: prev.key === key ? prev.data : null,
            error: err,
            loading: false,
          }))
          if (pendingOverviewAfterInFlightRef.current === key) {
            pendingOverviewAfterInFlightRef.current = null
            setReloadKey((k) => k + 1)
          }
          return
        }
        writeCachedOverview(cacheKey, key, res.data)
        setForbiddenResources((prev) => {
          if (prev.key !== key) return emptyForbiddenResources(key)
          const clearSeq = forbiddenClearSeqRef.current
          const deals = prev.deals && seq < clearSeq.deals
          const tasks = prev.tasks && seq < clearSeq.tasks
          const tickets = prev.tickets && seq < clearSeq.tickets
          if (!deals && !tasks && !tickets) {
            return prev.deals || prev.tasks || prev.tickets
              ? emptyForbiddenResources(key)
              : prev
          }
          return { key, deals, tasks, tickets }
        })
        setOverviewState({
          key,
          data: res.data,
          error: null,
          loading: false,
        })
        if (pendingOverviewAfterInFlightRef.current === key) {
          pendingOverviewAfterInFlightRef.current = null
          setReloadKey((k) => k + 1)
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== overviewSeqRef.current) return
        overviewInFlightRef.current = false
        const serviceErr = toServiceError(err, "Failed to load dashboard data.")
        if (isAuthorizationFailure(serviceErr)) {
          clearAllOnAuthFailure(key, serviceErr)
          return
        }
        setOverviewState((prev) => ({
          key,
          data: prev.key === key ? prev.data : null,
          error: serviceErr,
          loading: false,
        }))
        if (pendingOverviewAfterInFlightRef.current === key) {
          pendingOverviewAfterInFlightRef.current = null
          setReloadKey((k) => k + 1)
        }
      })

    return () => {
      controller.abort()
      if (seq === overviewSeqRef.current) {
        overviewInFlightRef.current = false
        pendingOverviewAfterInFlightRef.current = null
      }
    }
  }, [userId, workspaceId, period, reloadKey, clearAllOnAuthFailure])

  // 2. Independent chart override fetches
  const dealsChartKey = React.useMemo(() => {
    if (!workspaceId || localRanges.deals === null) return null
    if (localRanges.deals === "custom" && (!customRanges.deals?.from || !customRanges.deals?.to)) return null
    return `${workspaceId}:deals:${localRanges.deals}:${customRanges.deals?.from ? formatIsoDate(customRanges.deals.from) : ""}:${customRanges.deals?.to ? formatIsoDate(customRanges.deals.to) : ""}`
  }, [workspaceId, localRanges.deals, customRanges.deals])

  const tasksChartKey = React.useMemo(() => {
    if (!workspaceId || localRanges.tasks === null) return null
    if (localRanges.tasks === "custom" && (!customRanges.tasks?.from || !customRanges.tasks?.to)) return null
    return `${workspaceId}:tasks:${localRanges.tasks}:${customRanges.tasks?.from ? formatIsoDate(customRanges.tasks.from) : ""}:${customRanges.tasks?.to ? formatIsoDate(customRanges.tasks.to) : ""}`
  }, [workspaceId, localRanges.tasks, customRanges.tasks])

  const ticketsChartKey = React.useMemo(() => {
    if (!workspaceId || localRanges.tickets === null) return null
    if (localRanges.tickets === "custom" && (!customRanges.tickets?.from || !customRanges.tickets?.to)) return null
    return `${workspaceId}:tickets:${localRanges.tickets}:${customRanges.tickets?.from ? formatIsoDate(customRanges.tickets.from) : ""}:${customRanges.tickets?.to ? formatIsoDate(customRanges.tickets.to) : ""}`
  }, [workspaceId, localRanges.tickets, customRanges.tickets])

  React.useEffect(() => {
    if (!workspaceId || !dealsChartKey || !localRanges.deals) return
    const seq = ++chartSeqRef.current.deals
    const controller = new AbortController()
    const preset = localRanges.deals
    const custom = customRanges.deals

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== chartSeqRef.current.deals) return
      setPipelineState((prev) => ({
        key: dealsChartKey,
        data: prev.key === dealsChartKey ? prev.data : null,
        error: null,
        loading: true,
      }))
    })

    dashboardService
      .getChart(workspaceId, "pipeline", {
        preset,
        from_date: preset === "custom" && custom?.from ? formatIsoDate(custom.from) : undefined,
        to_date: preset === "custom" && custom?.to ? formatIsoDate(custom.to) : undefined,
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted || seq !== chartSeqRef.current.deals) return
        if (res.error || !res.data) {
          const err = res.error ?? { message: "Failed to update chart." }
          if (handleSectionAuthError(workspaceId, "deals", err)) return
          setPipelineState({
            key: dealsChartKey,
            data: null,
            error: err,
            loading: false,
          })
          return
        }
        setPipelineState({
          key: dealsChartKey,
          data: res.data.pipeline,
          error: null,
          loading: false,
        })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== chartSeqRef.current.deals) return
        const serviceErr = toServiceError(err, "Failed to update chart.")
        if (handleSectionAuthError(workspaceId, "deals", serviceErr)) return
        setPipelineState({
          key: dealsChartKey,
          data: null,
          error: serviceErr,
          loading: false,
        })
      })

    return () => controller.abort()
  }, [workspaceId, dealsChartKey, localRanges.deals, customRanges.deals, reloadKey, chartRetryKey.deals, handleSectionAuthError])

  React.useEffect(() => {
    if (!workspaceId || !tasksChartKey || !localRanges.tasks) return
    const seq = ++chartSeqRef.current.tasks
    const controller = new AbortController()
    const preset = localRanges.tasks
    const custom = customRanges.tasks

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== chartSeqRef.current.tasks) return
      setTaskTypesState((prev) => ({
        key: tasksChartKey,
        data: prev.key === tasksChartKey ? prev.data : null,
        error: null,
        loading: true,
      }))
    })

    dashboardService
      .getChart(workspaceId, "task-types", {
        preset,
        from_date: preset === "custom" && custom?.from ? formatIsoDate(custom.from) : undefined,
        to_date: preset === "custom" && custom?.to ? formatIsoDate(custom.to) : undefined,
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted || seq !== chartSeqRef.current.tasks) return
        if (res.error || !res.data) {
          const err = res.error ?? { message: "Failed to update chart." }
          if (handleSectionAuthError(workspaceId, "tasks", err)) return
          setTaskTypesState({
            key: tasksChartKey,
            data: null,
            error: err,
            loading: false,
          })
          return
        }
        setTaskTypesState({
          key: tasksChartKey,
          data: res.data.chart_slices,
          error: null,
          loading: false,
        })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== chartSeqRef.current.tasks) return
        const serviceErr = toServiceError(err, "Failed to update chart.")
        if (handleSectionAuthError(workspaceId, "tasks", serviceErr)) return
        setTaskTypesState({
          key: tasksChartKey,
          data: null,
          error: serviceErr,
          loading: false,
        })
      })

    return () => controller.abort()
  }, [workspaceId, tasksChartKey, localRanges.tasks, customRanges.tasks, reloadKey, chartRetryKey.tasks, handleSectionAuthError])

  React.useEffect(() => {
    if (!workspaceId || !ticketsChartKey || !localRanges.tickets) return
    const seq = ++chartSeqRef.current.tickets
    const controller = new AbortController()
    const preset = localRanges.tickets
    const custom = customRanges.tickets

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== chartSeqRef.current.tickets) return
      setTicketStatusesState((prev) => ({
        key: ticketsChartKey,
        data: prev.key === ticketsChartKey ? prev.data : null,
        error: null,
        loading: true,
      }))
    })

    dashboardService
      .getChart(workspaceId, "ticket-statuses", {
        preset,
        from_date: preset === "custom" && custom?.from ? formatIsoDate(custom.from) : undefined,
        to_date: preset === "custom" && custom?.to ? formatIsoDate(custom.to) : undefined,
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted || seq !== chartSeqRef.current.tickets) return
        if (res.error || !res.data) {
          const err = res.error ?? { message: "Failed to update chart." }
          if (handleSectionAuthError(workspaceId, "tickets", err)) return
          setTicketStatusesState({
            key: ticketsChartKey,
            data: null,
            error: err,
            loading: false,
          })
          return
        }
        setTicketStatusesState({
          key: ticketsChartKey,
          data: res.data.chart_slices,
          error: null,
          loading: false,
        })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== chartSeqRef.current.tickets) return
        const serviceErr = toServiceError(err, "Failed to update chart.")
        if (handleSectionAuthError(workspaceId, "tickets", serviceErr)) return
        setTicketStatusesState({
          key: ticketsChartKey,
          data: null,
          error: serviceErr,
          loading: false,
        })
      })

    return () => controller.abort()
  }, [workspaceId, ticketsChartKey, localRanges.tickets, customRanges.tickets, reloadKey, chartRetryKey.tickets, handleSectionAuthError])

  // 3. Overdue table filter/page fetch
  const activeOverdueChip = overdueFilter.workspaceId === workspaceId ? overdueFilter.chip : "__all__"
  const activeOverduePage = overdueFilter.workspaceId === workspaceId ? overdueFilter.page : 1
  const overdueKey =
    workspaceId && !(activeOverdueChip === "__all__" && activeOverduePage === 1)
      ? `${workspaceId}:overdue:${activeOverdueChip}:${activeOverduePage}`
      : null

  React.useEffect(() => {
    if (!workspaceId || !overdueKey) return
    const seq = ++overdueSeqRef.current
    const controller = new AbortController()

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== overdueSeqRef.current) return
      setOverdueState((prev) => ({
        key: overdueKey,
        data: prev.key === overdueKey ? prev.data : null,
        error: null,
        loading: true,
      }))
    })

    dashboardService
      .getTasks(workspaceId, {
        kind: "overdue",
        task_type: activeOverdueChip,
        page: activeOverduePage,
        limit: 8,
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted || seq !== overdueSeqRef.current) return
        if (res.error || !res.data?.overdue) {
          const err = res.error ?? { message: "Failed to load tasks." }
          if (handleSectionAuthError(workspaceId, "overdue", err)) return
          setOverdueState({
            key: overdueKey,
            data: null,
            error: err,
            loading: false,
          })
          return
        }
        setOverdueState({
          key: overdueKey,
          data: res.data.overdue,
          error: null,
          loading: false,
        })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== overdueSeqRef.current) return
        const serviceErr = toServiceError(err, "Failed to load tasks.")
        if (handleSectionAuthError(workspaceId, "overdue", serviceErr)) return
        setOverdueState({
          key: overdueKey,
          data: null,
          error: serviceErr,
          loading: false,
        })
      })

    return () => controller.abort()
  }, [workspaceId, overdueKey, activeOverdueChip, activeOverduePage, reloadKey, overdueRetryKey, handleSectionAuthError])

  // 4. Recent tasks table filter/page fetch
  const activeRecentChip: "all" | "open" | "completed" =
    recentFilter.workspaceId === workspaceId ? recentFilter.chip : "open"
  const activeRecentPage = recentFilter.workspaceId === workspaceId ? recentFilter.page : 1
  const recentKey =
    workspaceId && !(activeRecentChip === "open" && activeRecentPage === 1)
      ? `${workspaceId}:recent:${activeRecentChip}:${activeRecentPage}`
      : null

  React.useEffect(() => {
    if (!workspaceId || !recentKey) return
    const seq = ++recentSeqRef.current
    const controller = new AbortController()

    Promise.resolve().then(() => {
      if (controller.signal.aborted || seq !== recentSeqRef.current) return
      setRecentState((prev) => ({
        key: recentKey,
        data: prev.key === recentKey ? prev.data : null,
        error: null,
        loading: true,
      }))
    })

    dashboardService
      .getTasks(workspaceId, {
        kind: "recent",
        status: activeRecentChip,
        page: activeRecentPage,
        limit: 8,
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted || seq !== recentSeqRef.current) return
        if (res.error || !res.data?.recent_tasks) {
          const err = res.error ?? { message: "Failed to load tasks." }
          if (handleSectionAuthError(workspaceId, "recent", err)) return
          setRecentState({
            key: recentKey,
            data: null,
            error: err,
            loading: false,
          })
          return
        }
        setRecentState({
          key: recentKey,
          data: res.data.recent_tasks,
          error: null,
          loading: false,
        })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== recentSeqRef.current) return
        const serviceErr = toServiceError(err, "Failed to load tasks.")
        if (handleSectionAuthError(workspaceId, "recent", serviceErr)) return
        setRecentState({
          key: recentKey,
          data: null,
          error: serviceErr,
          loading: false,
        })
      })

    return () => controller.abort()
  }, [workspaceId, recentKey, activeRecentChip, activeRecentPage, reloadKey, recentRetryKey, handleSectionAuthError])

  // 5. Real-time SignalR subscription scoped strictly to meta.subscribed_resources
  const activeOverview =
    workspaceId && overviewState.key === workspaceId ? overviewState.data : null
  const overviewError =
    workspaceId && overviewState.key === workspaceId ? overviewState.error : null
  const overviewLoading =
    Boolean(workspaceId) && (overviewState.key !== workspaceId || overviewState.loading)

  const dealsBlocked = Boolean(
    workspaceId && forbiddenResources.key === workspaceId && forbiddenResources.deals
  )
  const tasksBlocked = Boolean(
    workspaceId && forbiddenResources.key === workspaceId && forbiddenResources.tasks
  )
  const ticketsBlocked = Boolean(
    workspaceId && forbiddenResources.key === workspaceId && forbiddenResources.tickets
  )

  const subscribedResources = React.useMemo(() => {
    const raw = activeOverview?.meta.subscribed_resources ?? []
    if (!dealsBlocked && !tasksBlocked && !ticketsBlocked) return raw
    return raw.filter((resource) => {
      if (dealsBlocked && resource === "deals") return false
      if (tasksBlocked && resource === "tasks") return false
      if (ticketsBlocked && resource === "tickets") return false
      return true
    })
  }, [activeOverview, dealsBlocked, tasksBlocked, ticketsBlocked])

  useRealtimeRecords({
    workspaceId: workspaceId ?? null,
    resources: subscribedResources,
    enabled: Boolean(workspaceId && activeOverview && subscribedResources.length > 0),
    onChange: () => {
      refetch()
    },
  })

  const setOverdueQuery = React.useCallback(
    (chip: string, page = 1) => {
      setOverdueFilter({ workspaceId: workspaceId ?? null, chip, page })
    },
    [workspaceId]
  )

  const setRecentQuery = React.useCallback(
    (chip: "all" | "open" | "completed", page = 1) => {
      setRecentFilter({ workspaceId: workspaceId ?? null, chip, page })
    },
    [workspaceId]
  )

  const pipelineOverride =
    dealsChartKey && pipelineState.key === dealsChartKey ? pipelineState.data : null
  const taskTypesOverride =
    tasksChartKey && taskTypesState.key === tasksChartKey ? taskTypesState.data : null
  const ticketStatusesOverride =
    ticketsChartKey && ticketStatusesState.key === ticketsChartKey ? ticketStatusesState.data : null

  const overdueOverride =
    overdueKey && overdueState.key === overdueKey ? overdueState.data : null
  const recentOverride =
    recentKey && recentState.key === recentKey ? recentState.data : null

  const loading = Boolean(workspaceId) && !activeOverview && !overviewError
  const refreshing = Boolean(workspaceId) && Boolean(activeOverview) && overviewLoading

  const chartsFetchState = React.useMemo(
    () => ({
      deals: {
        loading:
          Boolean(activeOverview && dealsChartKey) &&
          (pipelineState.key !== dealsChartKey || pipelineState.loading),
        error: dealsChartKey && pipelineState.key === dealsChartKey ? pipelineState.error : null,
      },
      tasks: {
        loading:
          Boolean(activeOverview && tasksChartKey) &&
          (taskTypesState.key !== tasksChartKey || taskTypesState.loading),
        error: tasksChartKey && taskTypesState.key === tasksChartKey ? taskTypesState.error : null,
      },
      tickets: {
        loading:
          Boolean(activeOverview && ticketsChartKey) &&
          (ticketStatusesState.key !== ticketsChartKey || ticketStatusesState.loading),
        error:
          ticketsChartKey && ticketStatusesState.key === ticketsChartKey
            ? ticketStatusesState.error
            : null,
      },
    }),
    [
      activeOverview,
      dealsChartKey,
      pipelineState,
      tasksChartKey,
      taskTypesState,
      ticketsChartKey,
      ticketStatusesState,
    ]
  )

  const overdueLoading =
    Boolean(activeOverview && overdueKey) && (overdueState.key !== overdueKey || overdueState.loading)
  const overdueError = overdueKey && overdueState.key === overdueKey ? overdueState.error : null
  const recentLoading =
    Boolean(activeOverview && recentKey) && (recentState.key !== recentKey || recentState.loading)
  const recentError = recentKey && recentState.key === recentKey ? recentState.error : null

  return React.useMemo(() => {
    const preset = PERIOD_PRESETS.find((p) => p.value === period) ?? PERIOD_PRESETS[0]
    const periodNoun = applicationText(language, preset.noun)
    const newContactsLabel = applicationText(language, "New {period}", { period: periodNoun })

    const cards = activeOverview?.cards
    const contactsCard = cards?.contacts
    const companiesCard = cards?.companies
    const dealsCard = cards?.deals
    const tasksCard = cards?.tasks
    const ticketsCard = cards?.tickets
    const callsCard = cards?.calls

    const contactsState: DashboardSectionState = contactsCard?.state ?? "forbidden"
    const companiesState: DashboardSectionState = companiesCard?.state ?? "forbidden"
    const dealsState: DashboardSectionState = dealsBlocked ? "forbidden" : (dealsCard?.state ?? "forbidden")
    const tasksState: DashboardSectionState = tasksBlocked ? "forbidden" : (tasksCard?.state ?? "forbidden")
    const ticketsState: DashboardSectionState = ticketsBlocked ? "forbidden" : (ticketsCard?.state ?? "forbidden")
    const callsState: DashboardSectionState = callsCard?.state ?? "forbidden"

    const totalContacts = contactsState === "ready" ? (contactsCard?.total ?? 0) : 0
    const totalCompanies = companiesState === "ready" ? (companiesCard?.total ?? 0) : 0
    const duplicatedNumbers = contactsState === "ready" ? (contactsCard?.duplicated_numbers ?? 0) : 0
    const newContactsInPeriod = contactsState === "ready" ? (contactsCard?.new_in_period ?? 0) : 0

    const contactRows: CountRow[] = []
    if (contactsState === "ready") {
      contactRows.push({
        key: "contacts",
        label: applicationText(language, "Contacts"),
        count: totalContacts,
        color: null,
      })
    }
    if (companiesState === "ready") {
      contactRows.push({
        key: "companies",
        label: applicationText(language, "Companies"),
        count: totalCompanies,
        color: null,
      })
    }
    if (contactsState === "ready") {
      contactRows.push(
        {
          key: "duplicates",
          label: applicationText(language, "Duplicated Numbers"),
          count: duplicatedNumbers,
          color: null,
        },
        {
          key: "new",
          label: newContactsLabel,
          count: newContactsInPeriod,
          color: null,
        }
      )
    }

    const dealRows: CountRow[] =
      dealsState === "ready" && dealsCard
        ? buildStageRowsForCard(dealsCard.stages, language)
        : []

    const taskRows: CountRow[] =
      tasksState === "ready" && tasksCard
        ? [
            {
              key: "overdue",
              label: translateTaskBucket("overdue", language),
              count: tasksCard.overdue ?? 0,
              color: TASK_BUCKET_COLORS.overdue,
            },
            {
              key: "due_today",
              label: translateTaskBucket("due_today", language),
              count: tasksCard.due_today ?? 0,
              color: TASK_BUCKET_COLORS.due_today,
            },
            {
              key: "upcoming",
              label: translateTaskBucket("upcoming", language),
              count: tasksCard.upcoming ?? 0,
              color: TASK_BUCKET_COLORS.upcoming,
            },
          ]
        : []

    const ticketRows: CountRow[] =
      ticketsState === "ready" && ticketsCard
        ? ticketsCard.statuses.map((s) => ({
            key: s.key,
            label: translateTicketStatus(s.key, language),
            count: s.count,
            color: getBadgeCssVar("ticket_status", s.key),
          }))
        : []

    const callRowGroups: KpiRowGroup[] =
      callsState === "ready" && callsCard
        ? [
            {
              label: applicationText(language, "Direction"),
              rows: callsCard.directions.map((d) => ({
                key: d.key,
                label: translateCallDirection(d.key, language),
                count: d.count,
                color: null,
              })),
            },
            {
              label: applicationText(language, "Outcome"),
              rows: callsCard.outcomes.map((o) => ({
                key: o.key,
                label: translateCallOutcome(o.key, language),
                count: o.count,
                color: null,
              })),
            },
          ]
        : []

    const effectivePipeline = dealsBlocked ? null : (pipelineOverride ?? activeOverview?.charts.pipeline)
    const effectiveTaskTypes = tasksBlocked ? null : (taskTypesOverride ?? activeOverview?.charts.task_types)
    const effectiveTicketStatuses = ticketsBlocked ? null : (ticketStatusesOverride ?? activeOverview?.charts.ticket_statuses)

    const activeStages =
      effectivePipeline?.state === "ready"
        ? buildStageSlices(effectivePipeline.active_stages, language)
        : []
    const closedWonCount =
      effectivePipeline?.state === "ready" ? (effectivePipeline.closed_won_total ?? 0) : 0
    const closedLostCount =
      effectivePipeline?.state === "ready" ? (effectivePipeline.closed_lost_total ?? 0) : 0

    const taskTypeSlices: SliceDatum[] =
      effectiveTaskTypes?.state === "ready"
        ? effectiveTaskTypes.slices.map((s, idx) => ({
            key: s.key,
            label: translateTaskType(s.key, language),
            count: s.count,
            color: SUBTYPE_CHART_COLORS[idx % SUBTYPE_CHART_COLORS.length],
          }))
        : []

    const ticketStatusSlices: SliceDatum[] =
      effectiveTicketStatuses?.state === "ready"
        ? effectiveTicketStatuses.slices.map((s) => ({
            key: s.key,
            label: translateTicketStatus(s.key, language),
            count: s.count,
            color: getBadgeCssVar("ticket_status", s.key),
          }))
        : []

    const overdueAdapted = mapOverdueSection(
      tasksBlocked ? null : (overdueOverride ?? activeOverview?.overdue),
      language
    )
    const recentAdapted = mapRecentSection(
      tasksBlocked ? null : (recentOverride ?? activeOverview?.recent_tasks)
    )

    return {
      loading,
      refreshing,
      error: overviewError,
      reloadKey,
      refetch,

      timeZone: activeOverview?.meta.time_zone ?? "UTC",
      authorizationRevision: activeOverview?.meta.authorization_revision ?? null,
      subscribedResources,

      contactsState,
      companiesState,
      dealsState,
      tasksState,
      ticketsState,
      callsState,

      totalContacts,
      totalCompanies,
      totalDeals: dealsState === "ready" ? (dealsCard?.total ?? 0) : 0,
      totalOpenTasks: tasksState === "ready" ? (tasksCard?.total_open ?? 0) : 0,
      totalTickets: ticketsState === "ready" ? (ticketsCard?.total ?? 0) : 0,
      totalCalls: callsState === "ready" ? (callsCard?.total ?? 0) : 0,
      duplicatedNumbers,

      contactRows,
      dealRows,
      taskRows,
      ticketRows,
      callRowGroups,

      newContactsInPeriod,
      newContactsLabel,
      contactsTrend: contactsState === "ready" ? (contactsCard?.trend ?? null) : null,
      dealsTrend: dealsState === "ready" ? (dealsCard?.trend ?? null) : null,
      tasksTrend: tasksState === "ready" ? (tasksCard?.trend ?? null) : null,
      ticketsTrend: ticketsState === "ready" ? (ticketsCard?.trend ?? null) : null,
      callsTrend: callsState === "ready" ? (callsCard?.trend ?? null) : null,

      pipelineChartState: effectivePipeline?.state ?? "forbidden",
      taskTypesChartState: effectiveTaskTypes?.state ?? "forbidden",
      ticketStatusesChartState: effectiveTicketStatuses?.state ?? "forbidden",
      activeStages,
      activeTotal: effectivePipeline?.state === "ready" ? (effectivePipeline.active_total ?? 0) : 0,
      closedWon: {
        key: "closed_won",
        label: applicationText(language, "Closed Won"),
        count: closedWonCount,
        color: getBadgeCssVar("deal_stage", "closed_won"),
      },
      closedLost: {
        key: "closed_lost",
        label: applicationText(language, "Closed Lost"),
        count: closedLostCount,
        color: getBadgeCssVar("deal_stage", "closed_lost"),
      },
      taskTypeSlices,
      taskTypeTotal: effectiveTaskTypes?.state === "ready" ? (effectiveTaskTypes.total ?? 0) : 0,
      ticketStatusSlices,
      ticketStatusTotal:
        effectiveTicketStatuses?.state === "ready" ? (effectiveTicketStatuses.total ?? 0) : 0,
      chartsStatus: {
        deals: {
          ...chartsFetchState.deals,
          retry: () => setChartRetryKey((k) => ({ ...k, deals: k.deals + 1 })),
        },
        tasks: {
          ...chartsFetchState.tasks,
          retry: () => setChartRetryKey((k) => ({ ...k, tasks: k.tasks + 1 })),
        },
        tickets: {
          ...chartsFetchState.tickets,
          retry: () => setChartRetryKey((k) => ({ ...k, tickets: k.tickets + 1 })),
        },
      },

      overdueState: overdueAdapted.state,
      overdueTotal: overdueAdapted.total,
      overduePage: overdueAdapted.page,
      overdueLimit: overdueAdapted.limit,
      overdueChip: activeOverdueChip,
      overdueRows: overdueAdapted.rows,
      overdueChips: overdueAdapted.chips,
      overdueStatus: {
        loading: overdueLoading,
        error: overdueError,
        retry: () => setOverdueRetryKey((k) => k + 1),
      },
      setOverdueQuery,

      recentState: recentAdapted.state,
      recentTotal: recentAdapted.total,
      recentPage: recentAdapted.page,
      recentLimit: recentAdapted.limit,
      recentChip: activeRecentChip,
      recentTasks: recentAdapted.rows,
      recentAllCount: recentAdapted.allCount,
      recentOpenCount: recentAdapted.openCount,
      recentCompletedCount: recentAdapted.completedCount,
      recentStatus: {
        loading: recentLoading,
        error: recentError,
        retry: () => setRecentRetryKey((k) => k + 1),
      },
      setRecentQuery,
    }
  }, [
    activeOverview,
    activeOverdueChip,
    activeRecentChip,
    chartsFetchState,
    dealsBlocked,
    language,
    loading,
    overdueError,
    overdueLoading,
    overdueOverride,
    overviewError,
    period,
    pipelineOverride,
    recentError,
    recentLoading,
    recentOverride,
    refetch,
    refreshing,
    reloadKey,
    setOverdueQuery,
    setRecentQuery,
    subscribedResources,
    taskTypesOverride,
    tasksBlocked,
    ticketStatusesOverride,
    ticketsBlocked,
  ])
}
