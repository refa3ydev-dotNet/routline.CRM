"use client"

import * as React from "react"
import { Search, X, History } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  propertyHistoryService,
  type EntityType,
  type PropertyHistoryEntry,
} from "@/services/propertyHistory"
import { dealStageLabel, displayDir, displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"
import { fromThrown, serviceErrorText } from "@/lib/service-error"
import type { ServiceError } from "@/lib/types/crm"
import { toast } from "sonner"

interface PropertyHistoryPanelProps extends CrmDisplayProps {
  entityType: EntityType
  entityId: string | null
  entityTitle?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  refreshSignal?: number
}

const PAGE_SIZE = 10

const SOURCE_OPTIONS = [
  { value: "CRM UI", label: "CRM UI" },
]

function DateFilterSelect({ value, onChange, language, dir }: { value: string; onChange: (v: string) => void } & CrmDisplayProps) {
  const text = (value: string) => displayText({ language }, value)
  return (
    <Select dir={dir} value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-[110px] text-[12px] border-border">
        <SelectValue placeholder={text('Date')} />
      </SelectTrigger>
      <SelectContent dir={dir}>
        <SelectItem value="all">{text('All dates')}</SelectItem>
        <SelectItem value="today">{text('Today')}</SelectItem>
        <SelectItem value="7d">{text('Last 7 days')}</SelectItem>
        <SelectItem value="30d">{text('Last 30 days')}</SelectItem>
        <SelectItem value="90d">{text('Last 90 days')}</SelectItem>
      </SelectContent>
    </Select>
  )
}

function matchesDateFilter(dateStr: string, filter: string): boolean {
  if (filter === 'all') return true
  const date = new Date(dateStr)
  const now = new Date()
  if (isNaN(date.getTime())) return false

  const diffMs = now.getTime() - date.getTime()
  const diffDays = diffMs / (1000 * 60 * 60 * 24)

  switch (filter) {
    case 'today': return diffDays < 1
    case '7d': return diffDays <= 7
    case '30d': return diffDays <= 30
    case '90d': return diffDays <= 90
    default: return true
  }
}

export function PropertyHistoryPanel({
  entityType,
  entityId,
  entityTitle,
  refreshSignal,
  open,
  onOpenChange,
  language = 'en',
  dir = displayDir({ language }),
}: PropertyHistoryPanelProps) {
  const text = (value: string, params?: Parameters<typeof displayText>[2]) => displayText({ language }, value, params)
  const [entries, setEntries] = React.useState<PropertyHistoryEntry[]>([])
  const [search, setSearch] = React.useState("")
  const [propertyFilter, setPropertyFilter] = React.useState("all")
  const [sourceFilter, setSourceFilter] = React.useState("all")
  const [dateFilter, setDateFilter] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const [settledKey, setSettledKey] = React.useState('')
  const [loadError, setLoadError] = React.useState<ServiceError | null>(null)
  const [retry, setRetry] = React.useState(0)
  const requestKey = `${entityType}:${entityId}:${open}:${retry}`
  const loading = open && !!entityId && settledKey !== requestKey

  const propertyOptions = React.useMemo(() => {
    return propertyHistoryService.getFieldConfigForEntity(entityType)
      .filter(f => f.editable && f.key !== 'created_at')
      .map(f => ({ value: f.key, label: f.label }))
      .concat(entityType === 'deal' ? [
        { value: 'stage_id', label: 'Deal stage' }, { value: 'pipeline_id', label: 'Pipeline' },
        { value: 'currency', label: 'Currency' }, { value: 'contact_id', label: 'Contact' },
        { value: 'company_id', label: 'Company' },
      ] : [])
  }, [entityType])

  React.useEffect(() => {
    let active = true
    if (open && entityId) {
      propertyHistoryService.loadByEntity(entityType, entityId)
        .then(data => {
          if (!active) return
          setLoadError(null)
          setSettledKey(requestKey)
          setEntries(data)
          setPage(1)
          setSearch("")
          setPropertyFilter("all")
          setSourceFilter("all")
          setDateFilter("all")
        })
        .catch(error => {
          if (!active) return
          setLoadError(fromThrown(error))
          setSettledKey(requestKey)
        })
    }
    return () => { active = false }
  }, [open, entityType, entityId, requestKey])

  const prevSignalRef = React.useRef(refreshSignal)
  React.useEffect(() => {
    if (prevSignalRef.current === refreshSignal) return
    prevSignalRef.current = refreshSignal
    if (!open || !entityId || settledKey !== requestKey) return
    let active = true
    propertyHistoryService.loadByEntity(entityType, entityId)
      .then(data => {
        if (!active) return
        setLoadError(null)
        setEntries(data)
      })
      .catch(error => {
        if (!active) return
        const err = fromThrown(error)
        if (err.status === 404 || err.status === 403) {
          toast.error(displayText({ language },
            entityType === 'deal' ? 'This deal is no longer available to you.'
              : entityType === 'contact' ? 'This contact is no longer available to you.'
              : entityType === 'product' ? 'This product is no longer available to you.'
              : 'This record is no longer available to you.'
          ))
          onOpenChange(false)
        }
      })
    return () => { active = false }
  }, [refreshSignal, open, entityType, entityId, settledKey, requestKey, language, onOpenChange])

  const filteredEntries = React.useMemo(() => {
    return entries.filter(entry => {
      if (search) {
        const q = search.toLowerCase()
        if (
          !displayText({ language }, entry.property_label).toLowerCase().includes(q) &&
          !entry.changed_to_display.toLowerCase().includes(q)
        ) {
          return false
        }
      }
      if (propertyFilter !== 'all' && entry.property_key !== propertyFilter) return false
      if (sourceFilter !== 'all' && entry.source !== sourceFilter) return false
      if (!matchesDateFilter(entry.changed_at, dateFilter)) return false
      return true
    })
  }, [entries, search, propertyFilter, sourceFilter, dateFilter, language])

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedEntries = filteredEntries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const uniquePropertyLabels = React.useMemo(() => {
    return propertyOptions.filter(opt =>
      entries.some(e => e.property_key === opt.value)
    )
  }, [entries, propertyOptions])

  const entityLabel = entityType === 'task' ? 'task' : entityType === 'note' ? 'note' : entityType === 'company' ? 'company' : entityType === 'deal' ? 'deal' : entityType === 'product' ? 'product' : entityType === 'order' ? 'order' : entityType === 'ticket' ? 'ticket' : 'contact'

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        dir={dir}
        side={dir === 'rtl' ? 'left' : 'right'}
        showCloseButton={false}
        style={{ top: "56px", height: "calc(100vh - 56px)" }}
        className="w-full sm:max-w-[480px] p-0 overflow-hidden gap-0 border-s border-border shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-background shrink-0">
          <div>
            <SheetTitle className="text-[17px] font-bold text-foreground tracking-tight flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              {text('Property History')}
            </SheetTitle>
            <SheetDescription className="text-[13px] text-muted-foreground font-medium mt-0.5">
              {entityTitle
                ? text('Changes for "{title}"', { title: entityTitle })
                : text('View all property changes for this {entity}.', { entity: text(entityLabel) })}
            </SheetDescription>
          </div>
          <button
            aria-label={text('Close')}
            onClick={() => onOpenChange(false)}
            className="h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Search */}
          <div className="px-5 pt-4 pb-3 border-b border-border shrink-0">
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder={text('Search properties...')}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                className="h-8 ps-9 pe-8 text-[13px] border-border rounded-full"
              />
              {search && (
                <button
                  aria-label={text('Clear search')}
                  onClick={() => setSearch("")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="px-5 py-3 flex items-center gap-2 border-b border-border shrink-0">
            <Select dir={dir} value={propertyFilter} onValueChange={(v) => { setPropertyFilter(v); setPage(1) }}>
              <SelectTrigger className="h-8 w-[120px] text-[12px] border-border">
                <SelectValue placeholder={text('Property')} />
              </SelectTrigger>
              <SelectContent dir={dir}>
                <SelectItem value="all">{text('All properties')}</SelectItem>
                {uniquePropertyLabels.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{text(opt.label)}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select dir={dir} value={sourceFilter} onValueChange={(v) => { setSourceFilter(v); setPage(1) }}>
              <SelectTrigger className="h-8 w-[100px] text-[12px] border-border">
                <SelectValue placeholder={text('Source')} />
              </SelectTrigger>
              <SelectContent dir={dir}>
                <SelectItem value="all">{text('All sources')}</SelectItem>
                {SOURCE_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{text(opt.label)}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <DateFilterSelect language={language} dir={dir} value={dateFilter} onChange={(v) => { setDateFilter(v); setPage(1) }} />
          </div>

          {/* Table */}
          <div className="flex-1 overflow-y-auto">
            {loading ? <p role="status" className="p-5 text-sm">{text('Loading...')}</p> : loadError ? (
              <div role="alert" className="p-5 text-sm">
                <p>{serviceErrorText(language, loadError)}</p>
                <button className="mt-2 text-primary underline" onClick={() => setRetry(value => value + 1)}>{text('Retry')}</button>
              </div>
            ) : pagedEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                <History className="h-8 w-8 mb-3 opacity-40" />
                <p className="text-[13px] font-medium">{text('No property changes recorded')}</p>
                <p className="text-[12px] mt-1">
                  {entries.length === 0
                    ? text('Changes will appear here as you edit this {entity}.', { entity: text(entityLabel) })
                    : text('No changes match your filters.')}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider h-9">{text('Property')}</TableHead>
                    <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider h-9">{text('Changed To')}</TableHead>
                    <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider h-9">{text('Date')}</TableHead>
                    <TableHead className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider h-9">{text('Source')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedEntries.map((entry) => (
                    <TableRow key={`${entry.id}:${entry.property_key}`} className="group">
                      <TableCell className="py-2.5">
                        <span className="text-[13px] font-medium text-foreground">
                          {text(propertyOptions.find(option => option.value === entry.property_key)?.label || entry.property_label)}
                        </span>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <span className="text-[13px] text-muted-foreground">
                          {entityType === 'deal' && entry.property_key === 'stage'
                            ? dealStageLabel(language, entry.changed_to, entry.changed_to_display)
                            : entry.changed_to_display}
                        </span>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <span className="text-[13px] text-muted-foreground">
                          {new Date(entry.changed_at).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[12px] text-muted-foreground">{entry.source === 'CRM UI' || entry.source === 'CRM API' ? text(entry.source) : entry.source}</span>
                          <span className="text-[12px] text-muted-foreground">{text('by')}</span>
                          <Avatar className="h-4 w-4">
                            <AvatarImage src={entry.changed_by_avatar || ""} />
                            <AvatarFallback className="text-[8px] bg-muted">
                              {entry.changed_by?.[0]}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-[12px] text-muted-foreground">{entry.changed_by}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Pagination */}
          {!loading && !loadError && totalPages > 1 && (
            <div className="px-5 py-3 border-t border-border shrink-0 flex items-center justify-between">
              <span className="text-[12px] text-muted-foreground">
                {text(filteredEntries.length === 1 ? '{count} change' : '{count} changes', { count: formatCount(language, filteredEntries.length) })}
              </span>
              <Pagination aria-label={text('Pagination')}>
                <PaginationContent className="gap-1">
                  <PaginationItem>
                    <PaginationPrevious
                      text={text('Prev')}
                      aria-label={text('Go to previous page')}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      className={safePage <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer h-7 text-[12px] px-2"}
                    />
                  </PaginationItem>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => Math.abs(p - safePage) <= 2 || p === 1 || p === totalPages)
                    .map((p, idx, arr) => (
                      <React.Fragment key={p}>
                        {idx > 0 && arr[idx - 1] !== p - 1 && (
                          <PaginationItem>
                            <span className="px-1 text-muted-foreground text-[12px]">...</span>
                          </PaginationItem>
                        )}
                        <PaginationItem>
                          <PaginationLink
                            isActive={p === safePage}
                            onClick={() => setPage(p)}
                            className="cursor-pointer h-7 w-7 text-[12px]"
                          >
                            {formatCount(language, p)}
                          </PaginationLink>
                        </PaginationItem>
                      </React.Fragment>
                    ))}
                  <PaginationItem>
                    <PaginationNext
                      text={text('Next')}
                      aria-label={text('Go to next page')}
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      className={safePage >= totalPages ? "pointer-events-none opacity-50" : "cursor-pointer h-7 text-[12px] px-2"}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
