"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  AlertTriangle,
  HeadphonesIcon,
  Plus,
  RefreshCw,
  Search,
  Send,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { getSaBadgeClassName } from "@/lib/badge-colors"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/shared/FormField"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { ReportsKpiCard } from "@/app/reports/reports-kpi-card"
import { ReportsChartCard } from "@/app/reports/reports-chart-card"
import { Pagination } from "@/components/shared/Pagination"
import { EmptyState } from "@/components/shared/EmptyState"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaDate,
  formatSaDateTime,
  formatSaNumber,
  saBroadcastAudienceLabel,
  saTicketPriorityLabel,
  saTicketStatusLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminSupportService,
  type BroadcastAudience,
  type PlatformBroadcastDto,
  type PlatformSupportTicketDto,
  type SupportTicketPriority,
  type SupportTicketStatus,
} from "@/services/super-admin/support"
import {
  superAdminTenantsService,
  type PlatformTenantDto,
} from "@/services/super-admin/tenants"
import type { ServiceError } from "@/lib/types/crm"

const PRIORITY_BADGE: Record<SupportTicketPriority, string> = {
  low: getSaBadgeClassName("sa:support_priority", "low"),
  medium: getSaBadgeClassName("sa:support_priority", "medium"),
  high: getSaBadgeClassName("sa:support_priority", "high"),
  urgent: getSaBadgeClassName("sa:support_priority", "urgent"),
}

const AUDIENCE_BADGE: Record<BroadcastAudience, string> = {
  all_tenants: getSaBadgeClassName("sa:broadcast_audience", "all tenants"),
  active_only: getSaBadgeClassName("sa:broadcast_audience", "active only"),
  trial_only: getSaBadgeClassName("sa:broadcast_audience", "trial only"),
}

export default function SupportPage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  // Tickets state
  const [tickets, setTickets] = React.useState<PlatformSupportTicketDto[]>([])
  const [ticketTotal, setTicketTotal] = React.useState(0)
  const [ticketPage, setTicketPage] = React.useState(1)
  const [ticketLimit, setTicketLimit] = React.useState(20)
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [priorityFilter, setPriorityFilter] = React.useState("all")
  const [searchInput, setSearchInput] = React.useState("")
  const [q, setQ] = React.useState("")
  const [loadingTickets, setLoadingTickets] = React.useState(true)
  const [updatingTicketId, setUpdatingTicketId] = React.useState<string | null>(null)

  // KPI counts
  const [openCount, setOpenCount] = React.useState(0)
  const [urgentCount, setUrgentCount] = React.useState(0)

  // Broadcasts state
  const [broadcasts, setBroadcasts] = React.useState<PlatformBroadcastDto[]>([])
  const [broadcastTotal, setBroadcastTotal] = React.useState(0)
  const [broadcastPage, setBroadcastPage] = React.useState(1)
  const [broadcastLimit, setBroadcastLimit] = React.useState(10)
  const [loadingBroadcasts, setLoadingBroadcasts] = React.useState(true)

  // Errors & reload
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [conflictBanner, setConflictBanner] = React.useState(false)
  const [reloadTick, setReloadTick] = React.useState(0)

  // Create Ticket dialog state
  const [createTicketOpen, setCreateTicketOpen] = React.useState(false)
  const [tenantOptions, setTenantOptions] = React.useState<PlatformTenantDto[]>([])
  const [loadingTenants, setLoadingTenants] = React.useState(false)
  const [newWorkspaceId, setNewWorkspaceId] = React.useState("")
  const [newSubject, setNewSubject] = React.useState("")
  const [newDescription, setNewDescription] = React.useState("")
  const [newPriority, setNewPriority] = React.useState<SupportTicketPriority>("medium")
  const [creatingTicket, setCreatingTicket] = React.useState(false)

  // Broadcast dialog state
  const [broadcastOpen, setBroadcastOpen] = React.useState(false)
  const [bcTitle, setBcTitle] = React.useState("")
  const [bcMessage, setBcMessage] = React.useState("")
  const [bcAudience, setBcAudience] = React.useState<BroadcastAudience>("all_tenants")
  const [sendingBroadcast, setSendingBroadcast] = React.useState(false)

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchInput.trim())
      setTicketPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoadingTickets(true)
      setError(null)

      try {
        const [listRes, openRes, urgentOpenRes] = await Promise.all([
          superAdminSupportService.listTickets(
            {
              q: q || undefined,
              status: statusFilter === "all" ? undefined : statusFilter,
              priority: priorityFilter === "all" ? undefined : priorityFilter,
              page: ticketPage,
              limit: ticketLimit,
            },
            controller.signal
          ),
          superAdminSupportService.listTickets(
            { status: "open", page: 1, limit: 1 },
            controller.signal
          ),
          superAdminSupportService.listTickets(
            { priority: "urgent", status: "open", page: 1, limit: 1 },
            controller.signal
          ),
        ])
        if (!active) return
        setTickets(listRes.data)
        setTicketTotal(listRes.meta.total)
        setOpenCount(openRes.meta.total)
        setUrgentCount(urgentOpenRes.meta.total)
        setConflictBanner(false)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoadingTickets(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [q, statusFilter, priorityFilter, ticketPage, ticketLimit, reloadTick, language])

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoadingBroadcasts(true)

      try {
        const res = await superAdminSupportService.listBroadcasts(
          { page: broadcastPage, limit: broadcastLimit },
          controller.signal
        )
        if (!active) return
        setBroadcasts(res.data)
        setBroadcastTotal(res.meta.total)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError((prev) => prev ?? fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoadingBroadcasts(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [broadcastPage, broadcastLimit, reloadTick, language])

  React.useEffect(() => {
    if (!createTicketOpen || tenantOptions.length > 0) return
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoadingTenants(true)

      try {
        const res = await superAdminTenantsService.list({ page: 1, limit: 100 }, controller.signal)
        if (!active) return
        setTenantOptions(res.data)
        if (res.data.length > 0 && !newWorkspaceId) {
          setNewWorkspaceId(res.data[0].id)
        }
      } catch (err) {
        if (!active || controller.signal.aborted) return
        const se = fromThrown(err, superAdminText(language, "common.loadFailed"))
        toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.loadFailed"))
      } finally {
        if (active) setLoadingTenants(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [createTicketOpen, tenantOptions.length, newWorkspaceId, language])

  const handleStatusChange = async (
    ticket: PlatformSupportTicketDto,
    nextStatus: SupportTicketStatus
  ) => {
    if (ticket.status === nextStatus) return
    setUpdatingTicketId(ticket.id)
    try {
      const updated = await superAdminSupportService.updateTicket(
        ticket.id,
        { status: nextStatus },
        ticket.version
      )
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      toast.success(superAdminText(language, "support.statusUpdatedToast"))
      setReloadTick((t) => t + 1)
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      if (se.status === 412 || se.status === 409) {
        setConflictBanner(true)
      }
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setUpdatingTicketId(null)
    }
  }

  const [ticketErrors, setTicketErrors] = React.useState<{
    workspaceId?: string
    subject?: string
    description?: string
  }>({})
  const [broadcastErrors, setBroadcastErrors] = React.useState<{
    title?: string
    message?: string
  }>({})

  const handleCreateTicket = async () => {
    const nextErrors: typeof ticketErrors = {}
    if (!newWorkspaceId) {
      nextErrors.workspaceId = superAdminText(language, "support.validation.tenantRequired")
    }
    if (!newSubject.trim()) {
      nextErrors.subject = superAdminText(language, "support.validation.subjectRequired")
    }
    if (!newDescription.trim()) {
      nextErrors.description = superAdminText(language, "support.validation.descriptionRequired")
    }
    setTicketErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setCreatingTicket(true)
    try {
      await superAdminSupportService.createTicket({
        workspace_id: newWorkspaceId,
        subject: newSubject.trim(),
        description: newDescription.trim(),
        priority: newPriority,
      })
      toast.success(superAdminText(language, "support.createdToast"))
      setCreateTicketOpen(false)
      setNewSubject("")
      setNewDescription("")
      setNewPriority("medium")
      setTicketErrors({})
      setTicketPage(1)
      setReloadTick((t) => t + 1)
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setCreatingTicket(false)
    }
  }

  const handleBroadcast = async () => {
    const nextErrors: typeof broadcastErrors = {}
    if (!bcTitle.trim()) {
      nextErrors.title = superAdminText(language, "support.validation.broadcastTitleRequired")
    }
    if (!bcMessage.trim()) {
      nextErrors.message = superAdminText(language, "support.validation.broadcastMessageRequired")
    }
    setBroadcastErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSendingBroadcast(true)
    try {
      await superAdminSupportService.createBroadcast({
        title: bcTitle.trim(),
        message: bcMessage.trim(),
        audience: bcAudience,
      })
      toast.success(superAdminText(language, "support.broadcast.sentToast"))
      setBcTitle("")
      setBcMessage("")
      setBcAudience("all_tenants")
      setBroadcastErrors({})
      setBroadcastOpen(false)
      setBroadcastPage(1)
      setReloadTick((t) => t + 1)
    } catch (err) {
      const se = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(superAdminErrorText(language, se) ?? superAdminText(language, "common.saveFailed"))
    } finally {
      setSendingBroadcast(false)
    }
  }

  return (
    <div className="flex flex-col h-full" dir={dir}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div>
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "support.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {superAdminText(language, "support.subtitle")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => setReloadTick((t) => t + 1)}
          disabled={loadingTickets && loadingBroadcasts}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingTickets ? "animate-spin" : ""}`} />
          {superAdminText(language, "common.reload")}
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <div className="p-6 space-y-6">
          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-destructive">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{superAdminErrorText(language, error) ?? superAdminText(language, "common.loadFailed")}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs shrink-0"
                onClick={() => setReloadTick((t) => t + 1)}
              >
                {superAdminText(language, "common.retry")}
              </Button>
            </div>
          )}

          {conflictBanner && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{superAdminText(language, "common.versionConflictBanner")}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs shrink-0"
                onClick={() => {
                  setConflictBanner(false)
                  setReloadTick((t) => t + 1)
                }}
              >
                {superAdminText(language, "common.reload")}
              </Button>
            </div>
          )}

          {/* Support Tickets KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ReportsKpiCard
              title={superAdminText(language, "support.openTickets")}
              value={formatSaNumber(language, openCount, 0)}
              trend={superAdminText(language, "support.awaitingResponse")}
              trendUp={openCount < 5}
              icon={HeadphonesIcon}
            />
            <ReportsKpiCard
              title={superAdminText(language, "support.urgentTickets")}
              value={formatSaNumber(language, urgentCount, 0)}
              trend={
                urgentCount > 0
                  ? superAdminText(language, "support.needAttention")
                  : superAdminText(language, "support.noUrgent")
              }
              trendUp={urgentCount === 0}
              icon={HeadphonesIcon}
            />
          </div>

          {/* Tickets Table */}
          <ReportsChartCard
            title={superAdminText(language, "support.ticketsTitle")}
            action={
              <Button
                size="sm"
                className="h-8 px-3 text-[12px] font-bold gap-1.5"
                onClick={() => setCreateTicketOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                {superAdminText(language, "support.createTicket")}
              </Button>
            }
          >
            <div className="space-y-4">
              {/* Filter bar */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={superAdminText(language, "common.searchPlaceholder")}
                    className="h-8 ps-8 text-xs"
                  />
                </div>
                <Select
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v)
                    setTicketPage(1)
                  }}
                >
                  <SelectTrigger
                    aria-label={superAdminText(language, "support.col.status")}
                    className="h-8 w-[150px] text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="all">{superAdminText(language, "common.all")}</SelectItem>
                    <SelectItem value="open">{saTicketStatusLabel(language, "open")}</SelectItem>
                    <SelectItem value="in_progress">{saTicketStatusLabel(language, "in_progress")}</SelectItem>
                    <SelectItem value="resolved">{saTicketStatusLabel(language, "resolved")}</SelectItem>
                    <SelectItem value="closed">{saTicketStatusLabel(language, "closed")}</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={priorityFilter}
                  onValueChange={(v) => {
                    setPriorityFilter(v)
                    setTicketPage(1)
                  }}
                >
                  <SelectTrigger
                    aria-label={superAdminText(language, "support.col.priority")}
                    className="h-8 w-[140px] text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="all">{superAdminText(language, "common.all")}</SelectItem>
                    <SelectItem value="low">{saTicketPriorityLabel(language, "low")}</SelectItem>
                    <SelectItem value="medium">{saTicketPriorityLabel(language, "medium")}</SelectItem>
                    <SelectItem value="high">{saTicketPriorityLabel(language, "high")}</SelectItem>
                    <SelectItem value="urgent">{saTicketPriorityLabel(language, "urgent")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {loadingTickets ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  {superAdminText(language, "common.loading")}
                </div>
              ) : tickets.length === 0 ? (
                <EmptyState
                  title={superAdminText(language, "support.emptyTicketsTitle")}
                  description={superAdminText(language, "support.emptyTicketsDesc")}
                />
              ) : (
                <div className="rounded-md border border-border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{superAdminText(language, "support.col.ticketNumber")}</TableHead>
                        <TableHead>{superAdminText(language, "support.col.tenant")}</TableHead>
                        <TableHead>{superAdminText(language, "support.col.subject")}</TableHead>
                        <TableHead>{superAdminText(language, "support.col.priority")}</TableHead>
                        <TableHead>{superAdminText(language, "support.col.status")}</TableHead>
                        <TableHead>{superAdminText(language, "support.col.assignedTo")}</TableHead>
                        <TableHead>{superAdminText(language, "support.col.created")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tickets.map((ticket) => (
                        <TableRow key={ticket.id}>
                          <TableCell className="whitespace-nowrap">
                            <bdi dir="ltr" className="font-mono text-xs text-muted-foreground">
                              {ticket.ticket_number}
                            </bdi>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Link
                              href={`/super-admin/tenants/${ticket.workspace_id}`}
                              className="text-primary hover:underline font-medium text-[13px]"
                            >
                              {ticket.tenant_name}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-[260px]">
                              <p className="text-[13px] font-medium text-foreground truncate">
                                {ticket.subject}
                              </p>
                              {ticket.description && (
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {ticket.description}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={PRIORITY_BADGE[ticket.priority] ?? ""}
                            >
                              {saTicketPriorityLabel(language, ticket.priority)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={ticket.status}
                              disabled={updatingTicketId === ticket.id}
                              onValueChange={(v) =>
                                handleStatusChange(ticket, v as SupportTicketStatus)
                              }
                            >
                              <SelectTrigger className="h-7 w-[135px] text-[12px] border-border bg-background">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent dir={dir}>
                                <SelectItem value="open">
                                  {saTicketStatusLabel(language, "open")}
                                </SelectItem>
                                <SelectItem value="in_progress">
                                  {saTicketStatusLabel(language, "in_progress")}
                                </SelectItem>
                                <SelectItem value="resolved">
                                  {saTicketStatusLabel(language, "resolved")}
                                </SelectItem>
                                <SelectItem value="closed">
                                  {saTicketStatusLabel(language, "closed")}
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-[13px] text-muted-foreground whitespace-nowrap">
                            {ticket.assigned_admin_name ??
                              superAdminText(language, "support.unassigned")}
                          </TableCell>
                          <TableCell className="text-[12px] text-muted-foreground whitespace-nowrap">
                            {formatSaDate(language, ticket.created_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {ticketTotal > ticketLimit && (
                <Pagination
                  pageIndex={ticketPage - 1}
                  pageSize={ticketLimit}
                  totalRows={ticketTotal}
                  canPreviousPage={ticketPage > 1}
                  canNextPage={ticketPage * ticketLimit < ticketTotal}
                  onPreviousPage={() => setTicketPage((p) => Math.max(1, p - 1))}
                  onNextPage={() => setTicketPage((p) => p + 1)}
                  onGoToPage={(idx) => setTicketPage(idx + 1)}
                  onSetPageSize={(size) => {
                    setTicketLimit(size)
                    setTicketPage(1)
                  }}
                  language={language}
                  dir={dir}
                />
              )}
            </div>
          </ReportsChartCard>

          {/* Broadcast Messages */}
          <ReportsChartCard
            title={superAdminText(language, "support.broadcastsTitle")}
            action={
              <Button
                size="sm"
                className="h-8 px-3 text-[12px] font-bold gap-1.5"
                onClick={() => setBroadcastOpen(true)}
              >
                <Send className="h-3.5 w-3.5" />
                {superAdminText(language, "support.newBroadcast")}
              </Button>
            }
          >
            {loadingBroadcasts ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                {superAdminText(language, "common.loading")}
              </div>
            ) : broadcasts.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                {superAdminText(language, "common.noResults")}
              </div>
            ) : (
              <div className="space-y-0">
                {broadcasts.map((b) => (
                  <div
                    key={b.id}
                    className="py-4 border-b border-border last:border-b-0"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-foreground">
                          {b.title}
                        </p>
                        <p className="text-[12px] text-muted-foreground mt-1 whitespace-pre-wrap line-clamp-3">
                          {b.message}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant="outline"
                          className={AUDIENCE_BADGE[b.audience] ?? ""}
                        >
                          {saBroadcastAudienceLabel(language, b.audience)}
                        </Badge>
                        <span className="text-[12px] text-muted-foreground whitespace-nowrap">
                          {superAdminText(language, "support.recipientsCount", {
                            count: formatSaNumber(language, b.recipient_count, 0),
                          })}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                      <span>
                        {superAdminText(language, "support.sentAtBy", {
                          date: formatSaDateTime(language, b.sent_at),
                          name: b.sent_by_name,
                        })}
                      </span>
                    </div>
                  </div>
                ))}
                {broadcastTotal > broadcastLimit && (
                  <div className="pt-4">
                    <Pagination
                      pageIndex={broadcastPage - 1}
                      pageSize={broadcastLimit}
                      totalRows={broadcastTotal}
                      canPreviousPage={broadcastPage > 1}
                      canNextPage={broadcastPage * broadcastLimit < broadcastTotal}
                      onPreviousPage={() => setBroadcastPage((p) => Math.max(1, p - 1))}
                      onNextPage={() => setBroadcastPage((p) => p + 1)}
                      onGoToPage={(idx) => setBroadcastPage(idx + 1)}
                      onSetPageSize={(size) => {
                        setBroadcastLimit(size)
                        setBroadcastPage(1)
                      }}
                      language={language}
                      dir={dir}
                    />
                  </div>
                )}
              </div>
            )}
          </ReportsChartCard>
        </div>
      </div>

      {/* Create Ticket Dialog */}
      <Dialog
        open={createTicketOpen}
        onOpenChange={(open) => {
          if (!open) setTicketErrors({})
          setCreateTicketOpen(open)
        }}
      >
        <DialogContent className="sm:max-w-md" dir={dir}>
          <DialogHeader>
            <DialogTitle>{superAdminText(language, "support.createTicket")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <FormField
              label={superAdminText(language, "support.dialog.tenant")}
              required
              error={ticketErrors.workspaceId}
            >
              <Select
                value={newWorkspaceId}
                onValueChange={(v) => {
                  setNewWorkspaceId(v)
                  setTicketErrors((prev) => ({ ...prev, workspaceId: undefined }))
                }}
                disabled={loadingTenants}
              >
                <SelectTrigger
                  aria-invalid={Boolean(ticketErrors.workspaceId)}
                  className={`h-9 text-[13px] ${
                    ticketErrors.workspaceId ? "border-destructive focus:ring-destructive" : ""
                  }`}
                >
                  <SelectValue
                    placeholder={
                      loadingTenants
                        ? superAdminText(language, "common.loading")
                        : superAdminText(language, "support.dialog.tenant")
                    }
                  />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  {tenantOptions.map((tenant) => (
                    <SelectItem key={tenant.id} value={tenant.id}>
                      {tenant.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label={superAdminText(language, "support.dialog.subject")}
              required
              error={ticketErrors.subject}
            >
              <Input
                aria-invalid={Boolean(ticketErrors.subject)}
                value={newSubject}
                onChange={(e) => {
                  setNewSubject(e.target.value)
                  setTicketErrors((prev) => ({ ...prev, subject: undefined }))
                }}
                className={`h-9 text-[13px] ${
                  ticketErrors.subject ? "border-destructive focus-visible:ring-destructive" : ""
                }`}
              />
            </FormField>
            <FormField
              label={superAdminText(language, "support.dialog.description")}
              required
              error={ticketErrors.description}
            >
              <Textarea
                aria-invalid={Boolean(ticketErrors.description)}
                value={newDescription}
                onChange={(e) => {
                  setNewDescription(e.target.value)
                  setTicketErrors((prev) => ({ ...prev, description: undefined }))
                }}
                rows={4}
                className={`text-[13px] ${
                  ticketErrors.description ? "border-destructive focus-visible:ring-destructive" : ""
                }`}
              />
            </FormField>
            <FormField label={superAdminText(language, "support.dialog.priority")}>
              <Select
                value={newPriority}
                onValueChange={(v) => setNewPriority(v as SupportTicketPriority)}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value="low">{saTicketPriorityLabel(language, "low")}</SelectItem>
                  <SelectItem value="medium">{saTicketPriorityLabel(language, "medium")}</SelectItem>
                  <SelectItem value="high">{saTicketPriorityLabel(language, "high")}</SelectItem>
                  <SelectItem value="urgent">{saTicketPriorityLabel(language, "urgent")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[12px] font-bold"
              onClick={() => setCreateTicketOpen(false)}
              disabled={creatingTicket}
            >
              {superAdminText(language, "common.cancel")}
            </Button>
            <Button
              size="sm"
              className="h-8 text-[12px] font-bold"
              onClick={handleCreateTicket}
              disabled={creatingTicket}
            >
              {creatingTicket
                ? superAdminText(language, "common.saving")
                : superAdminText(language, "support.createTicket")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Broadcast Dialog */}
      <Dialog
        open={broadcastOpen}
        onOpenChange={(open) => {
          if (!open) setBroadcastErrors({})
          setBroadcastOpen(open)
        }}
      >
        <DialogContent className="sm:max-w-md" dir={dir}>
          <DialogHeader>
            <DialogTitle>{superAdminText(language, "support.broadcast.dialogTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <FormField
              label={superAdminText(language, "support.broadcast.titleLabel")}
              required
              error={broadcastErrors.title}
            >
              <Input
                aria-invalid={Boolean(broadcastErrors.title)}
                value={bcTitle}
                onChange={(e) => {
                  setBcTitle(e.target.value)
                  setBroadcastErrors((prev) => ({ ...prev, title: undefined }))
                }}
                placeholder={superAdminText(language, "support.broadcast.titlePlaceholder")}
                className={`h-9 text-[13px] ${
                  broadcastErrors.title ? "border-destructive focus-visible:ring-destructive" : ""
                }`}
              />
            </FormField>
            <FormField
              label={superAdminText(language, "support.broadcast.messageLabel")}
              required
              error={broadcastErrors.message}
            >
              <Textarea
                aria-invalid={Boolean(broadcastErrors.message)}
                value={bcMessage}
                onChange={(e) => {
                  setBcMessage(e.target.value)
                  setBroadcastErrors((prev) => ({ ...prev, message: undefined }))
                }}
                placeholder={superAdminText(language, "support.broadcast.messagePlaceholder")}
                rows={4}
                className={`text-[13px] ${
                  broadcastErrors.message ? "border-destructive focus-visible:ring-destructive" : ""
                }`}
              />
            </FormField>
            <FormField label={superAdminText(language, "support.broadcast.audienceLabel")}>
              <Select
                value={bcAudience}
                onValueChange={(v) => setBcAudience(v as BroadcastAudience)}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  <SelectItem value="all_tenants">
                    {saBroadcastAudienceLabel(language, "all_tenants")}
                  </SelectItem>
                  <SelectItem value="active_only">
                    {saBroadcastAudienceLabel(language, "active_only")}
                  </SelectItem>
                  <SelectItem value="trial_only">
                    {saBroadcastAudienceLabel(language, "trial_only")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[12px] font-bold"
              onClick={() => setBroadcastOpen(false)}
              disabled={sendingBroadcast}
            >
              {superAdminText(language, "common.cancel")}
            </Button>
            <Button
              size="sm"
              className="h-8 text-[12px] font-bold"
              onClick={handleBroadcast}
              disabled={sendingBroadcast}
            >
              {sendingBroadcast
                ? superAdminText(language, "common.saving")
                : superAdminText(language, "support.broadcast.send")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
