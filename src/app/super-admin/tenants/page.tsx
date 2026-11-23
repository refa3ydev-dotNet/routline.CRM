"use client"

import * as React from "react"
import Link from "next/link"
import { Building2, Plus, RefreshCw, Search, ArrowUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
import { Pagination } from "@/components/shared/Pagination"
import { EmptyState } from "@/components/shared/EmptyState"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { getSaBadgeClassName } from "@/lib/badge-colors"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaCurrency,
  formatSaDate,
  formatSaNumber,
  saPlanLabel,
  saTenantStatusLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminTenantsService,
  type PlatformTenantDto,
} from "@/services/super-admin/tenants"
import type { ServiceError } from "@/lib/types/crm"

export default function TenantsPage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [items, setItems] = React.useState<PlatformTenantDto[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = React.useState(20)
  const [searchInput, setSearchInput] = React.useState("")
  const [q, setQ] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [planFilter, setPlanFilter] = React.useState("all")
  const [sort, setSort] = React.useState("created_at")
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc")
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [reloadTick, setReloadTick] = React.useState(0)

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError(null)

      try {
        const res = await superAdminTenantsService.list(
          {
            q: q || undefined,
            status: statusFilter === "all" ? undefined : statusFilter,
            plan: planFilter === "all" ? undefined : planFilter,
            sort,
            dir: sortDir,
            page,
            limit,
          },
          controller.signal
        )
        if (!active) return
        setItems(res.data)
        setTotal(res.meta.total)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [q, statusFilter, planFilter, sort, sortDir, page, limit, reloadTick, language])

  const toggleSort = (field: string) => {
    if (sort === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSort(field)
      setSortDir("asc")
    }
    setPage(1)
  }

  const hasFilters = q !== "" || statusFilter !== "all" || planFilter !== "all"
  const pageCount = Math.max(1, Math.ceil(total / limit))

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 border border-primary/15 shrink-0">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0 text-start">
            <h1 className="text-[15px] font-semibold text-foreground truncate">
              {superAdminText(language, "tenants.title")}
            </h1>
            <p className="text-xs text-muted-foreground tabular-nums">
              {superAdminText(language, "tenants.subtitle", { count: formatSaNumber(language, total, 0) })}
            </p>
          </div>
        </div>
        <Button asChild size="sm" className="gap-1.5 h-8 px-3 text-xs font-semibold">
          <Link href="/super-admin/tenants/new">
            <Plus className="w-3.5 h-3.5" />
            <span>{superAdminText(language, "tenants.createAccount")}</span>
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-border/60 shrink-0 bg-card/30">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={superAdminText(language, "tenants.searchPlaceholder")}
            aria-label={superAdminText(language, "tenants.searchPlaceholder")}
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
          <SelectTrigger className="w-[150px] h-8 text-xs bg-background">
            <SelectValue placeholder={superAdminText(language, "tenants.allStatuses")} />
          </SelectTrigger>
          <SelectContent dir={dir}>
            <SelectItem value="all">{superAdminText(language, "tenants.allStatuses")}</SelectItem>
            <SelectItem value="active">{superAdminText(language, "tenants.status.active")}</SelectItem>
            <SelectItem value="trial">{superAdminText(language, "tenants.status.trial")}</SelectItem>
            <SelectItem value="suspended">{superAdminText(language, "tenants.status.suspended")}</SelectItem>
            <SelectItem value="churned">{superAdminText(language, "tenants.status.churned")}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          dir={dir}
          value={planFilter}
          onValueChange={(v) => {
            setPlanFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[160px] h-8 text-xs bg-background">
            <SelectValue placeholder={superAdminText(language, "tenants.allPlans")} />
          </SelectTrigger>
          <SelectContent dir={dir}>
            <SelectItem value="all">{superAdminText(language, "tenants.allPlans")}</SelectItem>
            <SelectItem value="starter">{superAdminText(language, "tenants.plan.starter")}</SelectItem>
            <SelectItem value="pro">{superAdminText(language, "tenants.plan.pro")}</SelectItem>
            <SelectItem value="enterprise">{superAdminText(language, "tenants.plan.enterprise")}</SelectItem>
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-muted-foreground"
            onClick={() => {
              setSearchInput("")
              setQ("")
              setStatusFilter("all")
              setPlanFilter("all")
              setPage(1)
            }}
          >
            {superAdminText(language, "common.clearFilters")}
          </Button>
        )}
      </div>

      {/* Table Area */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {error ? (
          <div className="p-6">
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
                className="gap-1.5 h-8 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{superAdminText(language, "common.retry")}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto p-6">
            <div className="rounded-lg border border-border bg-card overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/60">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("company_name")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        <span>{superAdminText(language, "tenants.col.company")}</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("plan")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        <span>{superAdminText(language, "tenants.col.plan")}</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        <span>{superAdminText(language, "tenants.col.status")}</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "tenants.col.users")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("created_at")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        <span>{superAdminText(language, "tenants.col.created")}</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "tenants.col.adminEmail")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-end">
                      {superAdminText(language, "common.actions")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx} className="border-b border-border">
                        <TableCell colSpan={7}>
                          <div className="h-6 w-full rounded bg-muted animate-pulse" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-12">
                        <EmptyState
                          title={superAdminText(language, "tenants.emptyTitle")}
                          description={superAdminText(language, "tenants.emptyDescription")}
                          action={
                            !hasFilters ? (
                              <Button asChild size="sm" className="gap-1.5">
                                <Link href="/super-admin/tenants/new">
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>{superAdminText(language, "tenants.emptyCta")}</span>
                                </Link>
                              </Button>
                            ) : undefined
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((tenant) => (
                      <TableRow key={tenant.id} className="border-b border-border hover:bg-muted/40">
                        <TableCell className="font-medium text-foreground text-start">
                          <Link
                            href={`/super-admin/tenants/${tenant.id}`}
                            className="hover:text-primary hover:underline"
                          >
                            {tenant.company_name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-start">
                          <div className="flex flex-col">
                            <span>{saPlanLabel(language, tenant.plan)}</span>
                            <span className="text-[11px] tabular-nums">
                              {formatSaCurrency(language, tenant.monthly_price, tenant.currency)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-start">
                          <Badge
                            variant="outline"
                            className={getSaBadgeClassName("sa:tenant_status", tenant.status)}
                          >
                            {saTenantStatusLabel(language, tenant.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums text-start">
                          <span className="font-medium text-foreground">
                            {formatSaNumber(language, tenant.current_user_count, 0)}
                          </span>
                          {" / "}
                          {formatSaNumber(language, tenant.user_limit, 0)}
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums whitespace-nowrap text-start">
                          {formatSaDate(language, tenant.created_at)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-start">
                          <bdi dir="ltr">{tenant.admin_email || "—"}</bdi>
                        </TableCell>
                        <TableCell className="text-end">
                          <div className="flex items-center justify-end gap-1">
                            <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                              <Link href={`/super-admin/tenants/${tenant.id}`}>
                                {superAdminText(language, "common.view")}
                              </Link>
                            </Button>
                            <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                              <Link href={`/super-admin/tenants/${tenant.id}`}>
                                {superAdminText(language, "common.edit")}
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {!error && total > 0 && (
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
    </div>
  )
}
