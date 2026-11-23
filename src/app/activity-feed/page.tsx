'use client'

import * as React from 'react'
import Link from 'next/link'
import type { ColumnDef } from '@tanstack/react-table'
import { formatDistanceToNow } from 'date-fns'
import { ar } from 'date-fns/locale'
import {
  Activity,
  Building2,
  CheckSquare,
  ExternalLink,
  FileText,
  Info,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Settings2,
  Ticket,
  User,
  Users,
} from 'lucide-react'

import { CrmPageContent, CrmPageHeader, CrmPageLayout } from '@/components/crm/CrmPageLayout'
import { CrmDataTable } from '@/components/crm/CrmDataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { useAuth } from '@/hooks/use-auth'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { displayText, formatCount } from '@/lib/application-i18n'
import { serviceErrorText } from '@/lib/service-error'
import { cn } from '@/lib/utils'
import { activityFeedService } from '@/services/activity-feed'
import type {
  ActivityFeedFilterMetadata,
  ActivityFeedItem,
  ActivityFeedRelatedRecordType,
  ActivityFeedSupportedType,
  ActivityFeedType,
  ActivityFeedTypeCapability,
} from '@/lib/types/activity-feed'
import type { ServiceError, ServiceResponse } from '@/lib/types/crm'

const DEFAULT_TYPES: ActivityFeedTypeCapability[] = [
  { value: 'all', supported: true, available: true, reason_code: null },
  { value: 'task', supported: true, available: true, reason_code: null },
  { value: 'call', supported: true, available: true, reason_code: null },
  { value: 'note', supported: true, available: true, reason_code: null },
  { value: 'email', supported: false, available: false, reason_code: 'unsupported_activity_type' },
  { value: 'meeting', supported: false, available: false, reason_code: 'unsupported_activity_type' },
  { value: 'system', supported: false, available: false, reason_code: 'unsupported_activity_type' },
]

const TYPE_LABEL_KEYS: Record<ActivityFeedType, string> = {
  all: 'All',
  task: 'Task',
  call: 'Call',
  note: 'Note',
  email: 'Email',
  meeting: 'Meeting',
  system: 'System',
}

const RELATED_LABEL_KEYS: Record<ActivityFeedRelatedRecordType, string> = {
  contact: 'Contact',
  company: 'Company',
  deal: 'Deal',
  ticket: 'Ticket',
}

function sourceRecordHref(type: ActivityFeedSupportedType, sourceId: string): string {
  switch (type) {
    case 'task':
      return `/tasks/${sourceId}`
    case 'call':
      return `/calls/${sourceId}`
    case 'note':
      return `/notes/${sourceId}`
  }
}

function relatedRecordHref(type: ActivityFeedRelatedRecordType, id: string): string {
  switch (type) {
    case 'contact':
      return `/contacts/${id}`
    case 'company':
      return `/companies/${id}`
    case 'deal':
      return `/deals/${id}`
    case 'ticket':
      return `/tickets/${id}`
  }
}

function resolveTimeZone(zone: string | undefined): string {
  if (!zone) return 'UTC'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(new Date())
    return zone
  } catch {
    return 'UTC'
  }
}

function toLatinDigits(value: string): string {
  return value.replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
}

function formatTooltipTimestamp(date: Date, language: string, timeZone: string): string {
  const safeZone = resolveTimeZone(timeZone)
  const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeStyle: 'medium',
    calendar: 'gregory',
    timeZone: safeZone,
  }).format(date)
}

function ActivityTypeIcon({ type, className }: { type: ActivityFeedType; className?: string }) {
  switch (type) {
    case 'task':
      return <CheckSquare className={className} />
    case 'call':
      return <Phone className={className} />
    case 'note':
      return <FileText className={className} />
    case 'email':
      return <Mail className={className} />
    case 'meeting':
      return <Users className={className} />
    case 'system':
      return <Settings2 className={className} />
    default:
      return <Activity className={className} />
  }
}

function RelatedRecordIcon({ type }: { type: ActivityFeedRelatedRecordType }) {
  switch (type) {
    case 'contact':
      return <User className="h-3 w-3 shrink-0" />
    case 'company':
      return <Building2 className="h-3 w-3 shrink-0" />
    case 'deal':
      return <Activity className="h-3 w-3 shrink-0" />
    case 'ticket':
      return <Ticket className="h-3 w-3 shrink-0" />
  }
}

function typeBadgeClass(type: ActivityFeedSupportedType): string {
  switch (type) {
    case 'call':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
    case 'task':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
    case 'note':
      return 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200'
  }
}

function ActivityDateCell({
  value,
  language,
  timeZone,
}: {
  value: string
  language: string
  timeZone: string
}) {
  const dateObj = new Date(value)
  if (Number.isNaN(dateObj.getTime())) {
    return (
      <span className="text-xs text-muted-foreground">
        {displayText({ language }, 'Invalid date')}
      </span>
    )
  }

  const relative = toLatinDigits(
    formatDistanceToNow(dateObj, {
      addSuffix: true,
      locale: language === 'ar' ? ar : undefined,
    })
  )
  const fullTooltip = formatTooltipTimestamp(dateObj, language, timeZone)

  return (
    <span
      data-testid="activity-timestamp"
      title={fullTooltip}
      aria-label={fullTooltip}
      className="text-[13px] font-medium text-foreground whitespace-nowrap"
    >
      {relative}
    </span>
  )
}

function ActivityFeedWorkspaceView({
  workspaceId,
  language,
  dir,
}: {
  workspaceId: string
  language: string
  dir: 'ltr' | 'rtl'
}) {
  const text = React.useCallback(
    (key: string, params?: Record<string, string | number>) => displayText({ language }, key, params),
    [language]
  )

  const [items, setItems] = React.useState<ActivityFeedItem[]>([])
  const [total, setTotal] = React.useState(0)
  const [timeZone, setTimeZone] = React.useState('UTC')
  const [metadata, setMetadata] = React.useState<ActivityFeedFilterMetadata | null>(null)
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = React.useState(25)
  const [typeFilter, setTypeFilter] = React.useState<ActivityFeedType>('all')
  const [searchInput, setSearchInput] = React.useState('')
  const [debouncedSearch, setDebouncedSearch] = React.useState('')
  const [initialLoading, setInitialLoading] = React.useState(true)
  const [isRefreshing, setIsRefreshing] = React.useState(false)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [permissionRevoked, setPermissionRevoked] = React.useState(false)

  const listAbortRef = React.useRef<AbortController | null>(null)
  const metaAbortRef = React.useRef<AbortController | null>(null)
  const listSeqRef = React.useRef(0)
  const metaSeqRef = React.useRef(0)
  const hasMetadataRef = React.useRef(false)

  const searchTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleSearchChange = (value: string) => {
    setSearchInput(value)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearch(value)
      setPage(1)
    }, 250)
  }

  React.useEffect(() => () => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
  }, [])

  const applyMetadataResult = React.useCallback((res: ServiceResponse<ActivityFeedFilterMetadata>) => {
    if (res.error) {
      hasMetadataRef.current = false
      setMetadata(null)
      setItems([])
      setTotal(0)
      setError(res.error)
      setInitialLoading(false)
      setIsRefreshing(false)
      if (res.error.status === 403 || res.error.status === 401) {
        setPermissionRevoked(true)
      }
      return
    }

    if (res.data) {
      hasMetadataRef.current = true
      setPermissionRevoked(false)
      setMetadata(res.data)
      if (res.data.time_zone) {
        setTimeZone(res.data.time_zone)
      }
      setTypeFilter((current) => {
        const match = res.data!.types.find((entry) => entry.value === current)
        return match && (!match.supported || !match.available) ? 'all' : current
      })
    }
  }, [])

  const refreshMetadata = React.useCallback(() => {
    metaAbortRef.current?.abort()
    const controller = new AbortController()
    metaAbortRef.current = controller
    const seq = ++metaSeqRef.current

    void activityFeedService.getFilterFields(controller.signal).then((res) => {
      if (controller.signal.aborted || seq !== metaSeqRef.current) return
      applyMetadataResult(res)
    })
  }, [applyMetadataResult])

  const applyFeedResult = React.useCallback(
    (res: Awaited<ReturnType<typeof activityFeedService.list>>, requestedPage: number) => {
      setInitialLoading(false)
      setIsRefreshing(false)

      if (res.error) {
        setItems([])
        setTotal(0)
        setError(res.error)
        if (res.error.status === 403 && !hasMetadataRef.current) {
          setPermissionRevoked(true)
        }
        return
      }

      setPermissionRevoked(false)
      setError(null)
      setItems(res.data)
      setTotal(res.meta.total)
      if (res.meta.time_zone) {
        setTimeZone(res.meta.time_zone)
      }

      const totalPages = Math.max(1, Math.ceil(res.meta.total / limit))
      if (res.data.length === 0 && requestedPage > totalPages) {
        setPage(totalPages)
      }
    },
    [limit]
  )

  const refreshFeed = React.useCallback(
    (quiet: boolean) => {
      listAbortRef.current?.abort()
      const controller = new AbortController()
      listAbortRef.current = controller
      const seq = ++listSeqRef.current

      if (quiet) {
        setIsRefreshing(true)
      }

      void activityFeedService
        .list({
          page,
          limit,
          type: typeFilter,
          q: debouncedSearch,
          signal: controller.signal,
        })
        .then((res) => {
          if (controller.signal.aborted || seq !== listSeqRef.current) return
          applyFeedResult(res, page)
        })
    },
    [page, limit, typeFilter, debouncedSearch, applyFeedResult]
  )

  React.useEffect(() => {
    metaAbortRef.current?.abort()
    const controller = new AbortController()
    metaAbortRef.current = controller
    const seq = ++metaSeqRef.current

    void activityFeedService.getFilterFields(controller.signal).then((res) => {
      if (controller.signal.aborted || seq !== metaSeqRef.current) return
      applyMetadataResult(res)
    })

    return () => {
      controller.abort()
    }
  }, [applyMetadataResult])

  React.useEffect(() => {
    listAbortRef.current?.abort()
    const controller = new AbortController()
    listAbortRef.current = controller
    const seq = ++listSeqRef.current

    void activityFeedService
      .list({
        page,
        limit,
        type: typeFilter,
        q: debouncedSearch,
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted || seq !== listSeqRef.current) return
        applyFeedResult(res, page)
      })

    return () => {
      controller.abort()
    }
  }, [page, limit, typeFilter, debouncedSearch, applyFeedResult])

  const subscribedResources = metadata?.subscribed_resources ?? []

  useRealtimeRecords({
    workspaceId,
    resources: subscribedResources,
    enabled: Boolean(!permissionRevoked && subscribedResources.length > 0),
    onChange: ({ resync }) => {
      if (resync) {
        refreshMetadata()
      }
      refreshFeed(true)
    },
    onStatus: (status, reason) => {
      if (status === 'revoked' && reason === 'subscription_changed') {
        refreshMetadata()
        refreshFeed(true)
        return
      }
      if (
        status === 'revoked' &&
        (reason === 'subscription_forbidden' || reason === 'workspace_forbidden')
      ) {
        listAbortRef.current?.abort()
        metaAbortRef.current?.abort()
        hasMetadataRef.current = false
        setPermissionRevoked(true)
        setItems([])
        setTotal(0)
        setMetadata(null)
        setInitialLoading(false)
        setIsRefreshing(false)
        setError({
          message: 'This action is not permitted.',
          status: 403,
          code: 'permission_denied',
        })
      }
    },
  })

  const typeCapabilities = metadata?.types ?? DEFAULT_TYPES
  const hasUnsupportedNotice = typeCapabilities.some((entry) => !entry.supported)

  const columns = React.useMemo<ColumnDef<ActivityFeedItem>[]>(
    () => [
      {
        accessorKey: 'type',
        header: text('Type'),
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original
          return (
            <Badge
              variant="outline"
              className={cn(
                'inline-flex items-center gap-1.5 font-medium whitespace-nowrap',
                typeBadgeClass(item.type)
              )}
            >
              <ActivityTypeIcon type={item.type} className="h-3.5 w-3.5" />
              <span>{text(TYPE_LABEL_KEYS[item.type])}</span>
            </Badge>
          )
        },
      },
      {
        accessorKey: 'title',
        header: text('Title'),
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original
          const href = sourceRecordHref(item.type, item.source_id)
          return (
            <div className="max-w-[340px] space-y-1">
              <Link
                href={href}
                className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary hover:underline"
              >
                <bdi>{item.title || text(TYPE_LABEL_KEYS[item.type])}</bdi>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
              </Link>
              {item.description_excerpt ? (
                <p className="text-xs text-muted-foreground line-clamp-2 break-words">
                  <bdi>{item.description_excerpt}</bdi>
                </p>
              ) : null}
            </div>
          )
        },
      },
      {
        id: 'owner',
        header: text('Owner'),
        enableSorting: false,
        cell: ({ row }) => {
          const owner = row.original.owner
          if (!owner) {
            return (
              <span className="text-xs text-muted-foreground">
                {text('Unassigned')}
              </span>
            )
          }
          return (
            <span className="text-sm text-foreground whitespace-nowrap">
              <bdi>{owner.name}</bdi>
            </span>
          )
        },
      },
      {
        id: 'related_records',
        header: text('Related records'),
        enableSorting: false,
        cell: ({ row }) => {
          const links = row.original.related_records
          if (!links || links.length === 0) {
            return <span className="text-xs text-muted-foreground">—</span>
          }
          return (
            <div className="flex flex-wrap gap-1.5 max-w-[320px]">
              {links.map((rel) => (
                <Link
                  key={`${rel.type}:${rel.id}`}
                  href={relatedRecordHref(rel.type, rel.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs text-foreground hover:bg-muted hover:text-primary transition-colors"
                >
                  <RelatedRecordIcon type={rel.type} />
                  <span className="text-muted-foreground">
                    {text(RELATED_LABEL_KEYS[rel.type])}:
                  </span>
                  <bdi className="truncate max-w-[140px]">{rel.name}</bdi>
                </Link>
              ))}
            </div>
          )
        },
      },
      {
        accessorKey: 'created_at',
        header: text('Date'),
        enableSorting: false,
        cell: ({ row }) => (
          <ActivityDateCell
            value={row.original.created_at}
            language={language}
            timeZone={timeZone}
          />
        ),
      },
    ],
    [text, language, timeZone]
  )

  const errorMessage = serviceErrorText(
    language,
    error,
    text('Failed to load activity feed. Please try again.')
  )

  const emptyMessage = debouncedSearch.trim() || typeFilter !== 'all'
    ? text('No activities matched your current filters.')
    : text('No activities recorded yet.')

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text('Activity Feed')}
        subtitle={text('Unified timeline across tasks, calls, and notes')}
        count={total}
        hideTitleChevron
        icon={<Activity className="h-5 w-5 text-primary" />}
        actions={
          <div className="flex items-center gap-2">
            {isRefreshing ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                {text('Refreshing...')}
              </span>
            ) : null}
            <span className="hidden sm:inline-flex text-xs text-muted-foreground">
              {text('Time zone: {zone}', { zone: timeZone })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                refreshMetadata()
                refreshFeed(true)
              }}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')} />
              {text('Refresh')}
            </Button>
          </div>
        }
      />

      <CrmPageContent>
        <div className="flex flex-col flex-1 min-h-0 gap-3 px-4 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={text('Type')}>
              {typeCapabilities.map((cap) => {
                const isSelected = typeFilter === cap.value
                const isDisabled = !cap.supported || !cap.available
                const statusBadge = !cap.supported
                  ? text('Not supported yet')
                  : !cap.available
                    ? text('No permission')
                    : null
                const disabledReason = !cap.supported
                  ? text('Email, meeting, and system activity types are not yet supported in this workspace.')
                  : !cap.available
                    ? text('You do not have permission to view this activity type.')
                    : undefined

                return (
                  <button
                    key={cap.value}
                    type="button"
                    disabled={isDisabled}
                    title={disabledReason}
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (isDisabled) return
                      setTypeFilter(cap.value)
                      setPage(1)
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : isDisabled
                          ? 'border-border/70 bg-muted/40 text-muted-foreground opacity-65 cursor-not-allowed'
                          : 'border-border bg-background text-foreground hover:bg-muted'
                    )}
                  >
                    <ActivityTypeIcon type={cap.value} className="h-3.5 w-3.5" />
                    <span>{text(TYPE_LABEL_KEYS[cap.value])}</span>
                    {statusBadge ? (
                      <span className="rounded bg-background/80 px-1.5 py-0.5 text-[10px] text-muted-foreground border border-border/60">
                        {statusBadge}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={text('Search activity feed...')}
                aria-label={text('Search activity feed...')}
                className="ps-8 h-9 text-sm"
                disabled={permissionRevoked}
              />
            </div>
          </div>

          {hasUnsupportedNotice ? (
            <div className="flex items-center gap-2 rounded-md border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>
                {text('Email, meeting, and system activity types are not yet supported in this workspace.')}
              </span>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              <span>{errorMessage}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setPermissionRevoked(false)
                  refreshMetadata()
                  refreshFeed(false)
                }}
              >
                {text('Try again')}
              </Button>
            </div>
          ) : null}

          {!errorMessage ? (
            <CrmDataTable
              columns={columns}
              data={items}
              isLoading={initialLoading}
              hideRowActions
              hideFullPreview
              language={language}
              dir={dir}
              emptyState={
                <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-muted-foreground gap-1">
                  <span>{emptyMessage}</span>
                  <span className="text-xs opacity-80">
                    {formatCount(language, total)}
                  </span>
                </div>
              }
              serverPagination={{
                page,
                pageSize: limit,
                total,
                onPageChange: (nextPage) => setPage(nextPage),
                onPageSizeChange: (nextSize) => {
                  setLimit(nextSize)
                  setPage(1)
                },
              }}
            />
          ) : null}
        </div>
      </CrmPageContent>
    </CrmPageLayout>
  )
}

export default function ActivityFeedPage() {
  const { workspaceId, loading: authLoading } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (key: string) => displayText({ language }, key),
    [language]
  )

  if (authLoading || !workspaceId) {
    return (
      <CrmPageLayout lang={language} dir={dir}>
        <CrmPageHeader
          title={text('Activity Feed')}
          subtitle={text('Unified timeline across tasks, calls, and notes')}
          count={0}
          hideTitleChevron
          icon={<Activity className="h-5 w-5 text-primary" />}
        />
        <CrmPageContent>
          <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
            {text('Loading...')}
          </div>
        </CrmPageContent>
      </CrmPageLayout>
    )
  }

  return (
    <ActivityFeedWorkspaceView
      key={workspaceId}
      workspaceId={workspaceId}
      language={language}
      dir={dir}
    />
  )
}
