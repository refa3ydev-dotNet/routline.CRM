"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { toast } from "sonner"
import {
  DollarSign,
  CalendarClock,
  AlertTriangle,
  TrendingUp,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { FormField } from "@/components/shared/FormField"
import { DatePicker } from "@/components/shared/date-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ReportsChartCard } from "@/app/reports/reports-chart-card"
import { ReportsSectionSkeleton } from "@/components/shared/LoadingSkeleton"
import { Pagination } from "@/components/shared/Pagination"
import { EmptyState } from "@/components/shared/EmptyState"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { getSaBadgeClassName } from "@/lib/badge-colors"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaCurrency,
  formatSaDate,
  formatSaNumber,
  saInvoiceStatusLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminBillingService,
  type PlatformBillingSummaryDto,
  type PlatformInvoiceDto,
} from "@/services/super-admin/billing"
import {
  superAdminTenantsService,
  type BillingCurrency,
  type PlatformTenantDto,
} from "@/services/super-admin/tenants"
import type { ServiceError } from "@/lib/types/crm"

const BillingChartsSection = dynamic(
  () => import("./billing-charts-section").then((m) => ({ default: m.BillingChartsSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

function todayIso(): string {
  return new Date().toISOString().split("T")[0]
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + days)
  return d.toISOString().split("T")[0]
}

export default function BillingPage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [summary, setSummary] = React.useState<PlatformBillingSummaryDto | null>(null)
  const [invoices, setInvoices] = React.useState<PlatformInvoiceDto[]>([])
  const [total, setTotal] = React.useState(0)
  const [tenants, setTenants] = React.useState<PlatformTenantDto[]>([])
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = React.useState(20)
  const [searchInput, setSearchInput] = React.useState("")
  const [q, setQ] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [currencyFilter, setCurrencyFilter] = React.useState("all")
  const [loadingSummary, setLoadingSummary] = React.useState(true)
  const [loadingInvoices, setLoadingInvoices] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [reloadTick, setReloadTick] = React.useState(0)
  const [markingId, setMarkingId] = React.useState<string | null>(null)

  // Create dialog state
  const [createOpen, setCreateOpen] = React.useState(false)
  const [workspaceId, setWorkspaceId] = React.useState("")
  const [currency, setCurrency] = React.useState<BillingCurrency>("USD")
  const [amount, setAmount] = React.useState<string>("")
  const [issuedDate, setIssuedDate] = React.useState(todayIso)
  const [dueDate, setDueDate] = React.useState(() => addDays(todayIso(), 14))
  const [notes, setNotes] = React.useState("")
  const [markPaid, setMarkPaid] = React.useState(false)
  const [paidDate, setPaidDate] = React.useState(todayIso)
  const [creating, setCreating] = React.useState(false)

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  React.useEffect(() => {
    const controller = new AbortController()
    superAdminTenantsService
      .list({ page: 1, limit: 100 }, controller.signal)
      .then((res) => setTenants(res.data))
      .catch(() => {})
    return () => controller.abort()
  }, [])

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoadingSummary(true)
      setError(null)

      try {
        const data = await superAdminBillingService.summary(controller.signal)
        if (active) setSummary(data)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoadingSummary(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadTick, language])

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoadingInvoices(true)

      try {
        const res = await superAdminBillingService.listInvoices(
          {
            q: q || undefined,
            status: statusFilter === "all" ? undefined : statusFilter,
            currency: currencyFilter === "all" ? undefined : currencyFilter,
            page,
            limit,
          },
          controller.signal
        )
        if (!active) return
        setInvoices(res.data)
        setTotal(res.meta.total)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoadingInvoices(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [q, statusFilter, currencyFilter, page, limit, reloadTick, language])

  const handleMarkPaid = async (inv: PlatformInvoiceDto) => {
    setMarkingId(inv.id)
    try {
      await superAdminBillingService.markInvoicePaid(inv.id, inv.version)
      toast.success(superAdminText(language, "billing.markedPaidToast"))
      setReloadTick((n) => n + 1)
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
          parsed.message
      )
      if (parsed.status === 412) setReloadTick((n) => n + 1)
    } finally {
      setMarkingId(null)
    }
  }

  const handleTenantSelect = (id: string) => {
    setWorkspaceId(id)
    const found = tenants.find((t) => t.id === id)
    if (found) {
      setCurrency(found.currency)
      if (found.monthly_price > 0) setAmount(String(found.monthly_price))
    }
  }

  const resetCreateForm = () => {
    const today = todayIso()
    setWorkspaceId("")
    setCurrency("USD")
    setAmount("")
    setIssuedDate(today)
    setDueDate(addDays(today, 14))
    setNotes("")
    setMarkPaid(false)
    setPaidDate(today)
    setFormErrors({})
  }

  const [formErrors, setFormErrors] = React.useState<{
    workspaceId?: string
    amount?: string
    dueDate?: string
    paidDate?: string
  }>({})

  const handleCreateInvoice = async () => {
    const nextErrors: typeof formErrors = {}
    const numericAmount = Number(amount)
    if (!workspaceId) {
      nextErrors.workspaceId = superAdminText(language, "billing.validation.tenantRequired")
    }
    if (!amount.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      nextErrors.amount = superAdminText(language, "billing.validation.amountPositive")
    }
    if (issuedDate && dueDate && dueDate < issuedDate) {
      nextErrors.dueDate = superAdminText(language, "billing.validation.dueDateBeforeIssued")
    }
    if (markPaid && !paidDate) {
      nextErrors.paidDate = superAdminText(language, "billing.validation.paidDateRequired")
    }
    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setCreating(true)
    try {
      await superAdminBillingService.createInvoice({
        workspace_id: workspaceId,
        amount: numericAmount,
        currency,
        issued_date: issuedDate,
        due_date: dueDate,
        paid_date: markPaid ? paidDate : null,
        notes: notes.trim() || null,
      })
      toast.success(superAdminText(language, "billing.dialog.createdToast"))
      resetCreateForm()
      setCreateOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
          parsed.message
      )
    } finally {
      setCreating(false)
    }
  }

  const currencyTotals = summary?.currency_totals ?? []
  const overdueCount = summary?.overdue_invoice_count ?? 0
  const pageCount = Math.max(1, Math.ceil(total / limit))

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="text-start">
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "billing.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {superAdminText(language, "billing.subtitle")}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <div className="p-6 space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-sm text-destructive">
                {superAdminErrorText(language, error, superAdminText(language, "common.loadFailed"))}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadTick((n) => n + 1)}
              >
                <RefreshCw className="h-3.5 w-3.5 me-1.5" />
                {superAdminText(language, "common.retry")}
              </Button>
            </div>
          )}

          {/* Multi-currency KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* MRR */}
            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "billing.mrr")}
                </span>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </div>
              {loadingSummary ? (
                <div className="h-8 w-28 rounded bg-muted animate-pulse" />
              ) : currencyTotals.length === 0 ? (
                <p className="text-2xl font-bold tabular-nums">—</p>
              ) : (
                <div className="space-y-1">
                  {currencyTotals.map((c) => (
                    <div key={c.currency} className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-bold text-foreground tabular-nums">
                        {formatSaCurrency(language, c.mrr, c.currency)}
                      </span>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {c.currency}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ARR */}
            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "billing.arr")}
                </span>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </div>
              {loadingSummary ? (
                <div className="h-8 w-28 rounded bg-muted animate-pulse" />
              ) : currencyTotals.length === 0 ? (
                <p className="text-2xl font-bold tabular-nums">—</p>
              ) : (
                <div className="space-y-1">
                  {currencyTotals.map((c) => (
                    <div key={c.currency} className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-bold text-foreground tabular-nums">
                        {formatSaCurrency(language, c.arr, c.currency)}
                      </span>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {c.currency}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">
                {superAdminText(language, "billing.projectedAnnual")}
              </p>
            </div>

            {/* Overdue Invoices */}
            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "billing.overdueInvoices")}
                </span>
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
              </div>
              {loadingSummary ? (
                <div className="h-8 w-16 rounded bg-muted animate-pulse" />
              ) : (
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {formatSaNumber(language, overdueCount, 0)}
                </p>
              )}
              <p className="text-[11px] text-muted-foreground">
                {overdueCount > 0
                  ? superAdminText(language, "billing.overdueCountPlural", {
                      count: formatSaNumber(language, overdueCount, 0),
                    })
                  : superAdminText(language, "billing.noIssues")}
              </p>
            </div>

            {/* Avg Rev / Tenant */}
            <div className="bg-card rounded-xl border border-border p-5 space-y-2 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  {superAdminText(language, "billing.avgRevPerTenant")}
                </span>
                <CalendarClock className="h-4 w-4 text-muted-foreground" />
              </div>
              {loadingSummary ? (
                <div className="h-8 w-28 rounded bg-muted animate-pulse" />
              ) : currencyTotals.length === 0 ? (
                <p className="text-2xl font-bold tabular-nums">—</p>
              ) : (
                <div className="space-y-1">
                  {currencyTotals.map((c) => (
                    <div key={c.currency} className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-bold text-foreground tabular-nums">
                        {formatSaCurrency(language, c.avg_revenue_per_tenant, c.currency)}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {superAdminText(language, "billing.activeTenantsCount", {
                          count: formatSaNumber(language, c.active_tenant_count, 0),
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Charts */}
          <BillingChartsSection
            planDistribution={summary?.plan_distribution ?? []}
            revenueTrendByCurrency={summary?.revenue_trend_by_currency ?? []}
            loading={loadingSummary}
          />

          {/* Invoices Table */}
          <ReportsChartCard
            title={superAdminText(language, "billing.invoices")}
            action={
              <Button
                type="button"
                size="sm"
                className="h-8 px-3 text-xs font-semibold gap-1.5"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{superAdminText(language, "billing.createInvoice")}</span>
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={superAdminText(language, "common.searchPlaceholder")}
                    className="h-8 ps-8 text-xs bg-background"
                  />
                </div>

                <Select
                  dir={dir}
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger
                    aria-label={superAdminText(language, "billing.col.status")}
                    className="w-[140px] h-8 text-xs bg-background"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="all">{superAdminText(language, "common.all")}</SelectItem>
                    <SelectItem value="paid">{superAdminText(language, "billing.status.paid")}</SelectItem>
                    <SelectItem value="pending">{superAdminText(language, "billing.status.pending")}</SelectItem>
                    <SelectItem value="overdue">{superAdminText(language, "billing.status.overdue")}</SelectItem>
                    <SelectItem value="void">{superAdminText(language, "billing.status.void")}</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  dir={dir}
                  value={currencyFilter}
                  onValueChange={(v) => {
                    setCurrencyFilter(v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="w-[130px] h-8 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="all">{superAdminText(language, "common.all")}</SelectItem>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EGP">EGP</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/60">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "billing.col.invoiceNumber")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "billing.col.company")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "billing.col.amount")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "billing.col.status")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "billing.col.issued")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "billing.col.due")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-end">
                        {superAdminText(language, "common.actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadingInvoices ? (
                      Array.from({ length: 4 }).map((_, idx) => (
                        <TableRow key={idx} className="border-b border-border">
                          <TableCell colSpan={7}>
                            <div className="h-6 w-full rounded bg-muted animate-pulse" />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : invoices.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-10">
                          <EmptyState
                            title={superAdminText(language, "billing.emptyTitle")}
                            description={superAdminText(language, "billing.emptyDescription")}
                          />
                        </TableCell>
                      </TableRow>
                    ) : (
                      invoices.map((inv) => (
                        <TableRow key={inv.id} className="border-b border-border hover:bg-muted/40">
                          <TableCell className="font-mono text-xs text-foreground text-start">
                            <bdi dir="ltr">{inv.invoice_number}</bdi>
                          </TableCell>
                          <TableCell className="text-start">
                            <Link
                              href={`/super-admin/tenants/${inv.workspace_id}`}
                              className="text-primary hover:underline font-medium"
                            >
                              {inv.tenant_name}
                            </Link>
                          </TableCell>
                          <TableCell className="font-medium text-foreground tabular-nums text-start">
                            {formatSaCurrency(language, inv.amount, inv.currency)}
                          </TableCell>
                          <TableCell className="text-start">
                            <Badge
                              variant="outline"
                              className={getSaBadgeClassName("sa:invoice_status", inv.status)}
                            >
                              {saInvoiceStatusLabel(language, inv.status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground tabular-nums whitespace-nowrap text-start">
                            {formatSaDate(language, inv.issued_date)}
                          </TableCell>
                          <TableCell className="text-muted-foreground tabular-nums whitespace-nowrap text-start">
                            {formatSaDate(language, inv.due_date)}
                          </TableCell>
                          <TableCell className="text-end">
                            {(inv.status === "pending" || inv.status === "overdue") && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={markingId === inv.id}
                                onClick={() => void handleMarkPaid(inv)}
                                className="h-7 px-2 text-xs text-primary"
                              >
                                {superAdminText(language, "billing.markAsPaid")}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {total > 0 && (
                <Pagination
                  language={language}
                  dir={dir}
                  pageIndex={page - 1}
                  pageSize={limit}
                  totalRows={total}
                  canPreviousPage={page > 1}
                  canNextPage={page < pageCount}
                  onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
                  onNextPage={() => setPage((p) => Math.min(pageCount, p + 1))}
                  onGoToPage={(idx) => setPage(idx + 1)}
                  onSetPageSize={(size) => {
                    setLimit(size)
                    setPage(1)
                  }}
                />
              )}
            </div>
          </ReportsChartCard>
        </div>
      </div>

      {/* Create Invoice Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={(next) => {
          if (!next) resetCreateForm()
          setCreateOpen(next)
        }}
      >
        <DialogContent dir={dir} className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{superAdminText(language, "billing.createInvoice")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 text-start">
            <FormField
              label={superAdminText(language, "billing.dialog.tenant")}
              required
              error={formErrors.workspaceId}
            >
              <Select
                dir={dir}
                value={workspaceId}
                onValueChange={(v) => {
                  handleTenantSelect(v)
                  setFormErrors((prev) => ({ ...prev, workspaceId: undefined }))
                }}
              >
                <SelectTrigger
                  aria-invalid={Boolean(formErrors.workspaceId)}
                  className={`h-9 text-xs bg-background ${
                    formErrors.workspaceId ? "border-destructive focus:ring-destructive" : ""
                  }`}
                >
                  <SelectValue placeholder={superAdminText(language, "billing.dialog.selectTenant")} />
                </SelectTrigger>
                <SelectContent dir={dir}>
                  {tenants.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <div className="grid grid-cols-2 gap-4">
              <FormField label={superAdminText(language, "billing.dialog.currency")} required>
                <Select dir={dir} value={currency} onValueChange={(v) => setCurrency(v as BillingCurrency)}>
                  <SelectTrigger className="h-9 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="USD">{superAdminText(language, "common.usd")} (USD)</SelectItem>
                    <SelectItem value="EGP">{superAdminText(language, "common.egp")} (EGP)</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={superAdminText(language, "billing.dialog.amount")}
                required
                error={formErrors.amount}
              >
                <Input
                  type="number"
                  min={0.01}
                  step="0.01"
                  dir="ltr"
                  aria-invalid={Boolean(formErrors.amount)}
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value)
                    setFormErrors((prev) => ({ ...prev, amount: undefined }))
                  }}
                  className={`h-9 text-xs tabular-nums ${
                    formErrors.amount ? "border-destructive focus-visible:ring-destructive" : ""
                  }`}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField label={superAdminText(language, "billing.dialog.issuedDate")}>
                <DatePicker
                  dir={dir}
                  value={issuedDate}
                  onChange={(date) => {
                    setIssuedDate(date)
                    setDueDate(addDays(date, 14))
                    setFormErrors((prev) => ({ ...prev, dueDate: undefined }))
                  }}
                />
              </FormField>
              <FormField
                label={superAdminText(language, "billing.dialog.dueDate")}
                error={formErrors.dueDate}
              >
                <DatePicker
                  dir={dir}
                  value={dueDate}
                  onChange={(date) => {
                    setDueDate(date)
                    setFormErrors((prev) => ({ ...prev, dueDate: undefined }))
                  }}
                  className={formErrors.dueDate ? "border-destructive" : undefined}
                />
              </FormField>
            </div>

            <FormField label={superAdminText(language, "billing.dialog.notes")}>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="text-xs"
              />
            </FormField>

            <div className="space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <Checkbox
                  checked={markPaid}
                  onCheckedChange={(v) => {
                    setMarkPaid(!!v)
                    setFormErrors((prev) => ({ ...prev, paidDate: undefined }))
                  }}
                />
                <span className="text-xs text-foreground">
                  {superAdminText(language, "billing.dialog.markAlreadyPaid")}
                </span>
              </label>
              {markPaid && (
                <div className="ps-6">
                  <FormField
                    label={superAdminText(language, "billing.dialog.paidDate")}
                    required
                    error={formErrors.paidDate}
                  >
                    <DatePicker
                      dir={dir}
                      value={paidDate}
                      onChange={(date) => {
                        setPaidDate(date)
                        setFormErrors((prev) => ({ ...prev, paidDate: undefined }))
                      }}
                      className={formErrors.paidDate ? "border-destructive" : undefined}
                    />
                  </FormField>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCreateOpen(false)}
            >
              {superAdminText(language, "common.cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={creating}
              onClick={() => void handleCreateInvoice()}
            >
              {creating
                ? superAdminText(language, "common.creating")
                : superAdminText(language, "billing.createInvoice")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
