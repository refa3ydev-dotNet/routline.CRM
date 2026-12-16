"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Users, Search, RefreshCw, ShieldCheck } from "lucide-react"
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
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
  formatSaDate,
  formatSaDateTime,
  formatSaNumber,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminUsersService,
  type PlatformUserDto,
} from "@/services/super-admin/users"
import {
  superAdminTenantsService,
  type PlatformTenantDto,
} from "@/services/super-admin/tenants"
import type { ServiceError } from "@/lib/types/crm"

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function roleLabel(language: string, role?: string | null, isPlatformAdmin?: boolean): string {
  if (isPlatformAdmin && !role) return superAdminText(language, "users.role.superAdmin")
  switch (role?.toLowerCase()) {
    case "owner":
      return superAdminText(language, "users.role.owner")
    case "admin":
      return superAdminText(language, "users.role.admin")
    case "member":
      return superAdminText(language, "users.role.member")
    case "viewer":
      return superAdminText(language, "users.role.viewer")
    default:
      return role || "—"
  }
}

export default function UsersPage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [users, setUsers] = React.useState<PlatformUserDto[]>([])
  const [total, setTotal] = React.useState(0)
  const [tenants, setTenants] = React.useState<PlatformTenantDto[]>([])
  const [page, setPage] = React.useState(1)
  const [limit, setLimit] = React.useState(20)
  const [searchInput, setSearchInput] = React.useState("")
  const [q, setQ] = React.useState("")
  const [workspaceFilter, setWorkspaceFilter] = React.useState("all")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [roleFilter, setRoleFilter] = React.useState("all")
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [reloadTick, setReloadTick] = React.useState(0)

  const [confirmUser, setConfirmUser] = React.useState<PlatformUserDto | null>(null)
  const [mutatingId, setMutatingId] = React.useState<string | null>(null)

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
      .catch(() => {
        // Non-blocking lookup for org filter
      })
    return () => controller.abort()
  }, [])

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError(null)

      try {
        const res = await superAdminUsersService.list(
          {
            q: q || undefined,
            status: statusFilter === "all" ? undefined : statusFilter,
            role: roleFilter === "all" ? undefined : roleFilter,
            workspace_id: workspaceFilter === "all" ? undefined : workspaceFilter,
            page,
            limit,
          },
          controller.signal
        )
        if (!active) return
        setUsers(res.data)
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
  }, [q, statusFilter, roleFilter, workspaceFilter, page, limit, reloadTick, language])

  const handleConfirmToggle = async () => {
    if (!confirmUser) return
    const target = confirmUser
    const nextActive = !target.is_active
    setMutatingId(target.id)
    try {
      const updated = await superAdminUsersService.updateStatus(target.id, nextActive)
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)))
      toast.success(
        superAdminText(language, nextActive ? "users.reactivatedToast" : "users.deactivatedToast")
      )
      setConfirmUser(null)
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
          parsed.message
      )
    } finally {
      setMutatingId(null)
    }
  }

  const hasFilters =
    q !== "" || workspaceFilter !== "all" || statusFilter !== "all" || roleFilter !== "all"
  const pageCount = Math.max(1, Math.ceil(total / limit))

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 border border-primary/15 shrink-0">
            <Users className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0 text-start">
            <h1 className="text-[15px] font-semibold text-foreground">
              {superAdminText(language, "users.title")}
            </h1>
            <p className="text-xs text-muted-foreground tabular-nums">
              {superAdminText(language, "users.subtitle", {
                users: formatSaNumber(language, total, 0),
                orgs: formatSaNumber(language, tenants.length, 0),
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-border/60 shrink-0 bg-card/30">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={superAdminText(language, "common.searchPlaceholder")}
            aria-label={superAdminText(language, "common.searchPlaceholder")}
            className="h-8 ps-8 text-xs bg-background"
          />
        </div>

        <Select
          dir={dir}
          value={workspaceFilter}
          onValueChange={(v) => {
            setWorkspaceFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[180px] h-8 text-xs bg-background">
            <SelectValue placeholder={superAdminText(language, "users.allCompanies")} />
          </SelectTrigger>
          <SelectContent dir={dir}>
            <SelectItem value="all">{superAdminText(language, "users.allCompanies")}</SelectItem>
            {tenants.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.company_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          dir={dir}
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[140px] h-8 text-xs bg-background">
            <SelectValue placeholder={superAdminText(language, "users.allStatuses")} />
          </SelectTrigger>
          <SelectContent dir={dir}>
            <SelectItem value="all">{superAdminText(language, "users.allStatuses")}</SelectItem>
            <SelectItem value="active">{superAdminText(language, "users.status.active")}</SelectItem>
            <SelectItem value="deactivated">{superAdminText(language, "users.status.deactivated")}</SelectItem>
          </SelectContent>
        </Select>

        <Select
          dir={dir}
          value={roleFilter}
          onValueChange={(v) => {
            setRoleFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[150px] h-8 text-xs bg-background">
            <SelectValue placeholder={superAdminText(language, "users.allRoles")} />
          </SelectTrigger>
          <SelectContent dir={dir}>
            <SelectItem value="all">{superAdminText(language, "users.allRoles")}</SelectItem>
            <SelectItem value="super_admin">{superAdminText(language, "users.role.superAdmin")}</SelectItem>
            <SelectItem value="owner">{superAdminText(language, "users.role.owner")}</SelectItem>
            <SelectItem value="admin">{superAdminText(language, "users.role.admin")}</SelectItem>
            <SelectItem value="member">{superAdminText(language, "users.role.member")}</SelectItem>
            <SelectItem value="viewer">{superAdminText(language, "users.role.viewer")}</SelectItem>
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
              setWorkspaceFilter("all")
              setStatusFilter("all")
              setRoleFilter("all")
              setPage(1)
            }}
          >
            {superAdminText(language, "common.clearFilters")}
          </Button>
        )}
      </div>

      {/* Table */}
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
                      {superAdminText(language, "users.col.name")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "users.col.email")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "users.col.primaryCompany")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "users.col.role")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "users.col.twoFactor")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "users.col.terms")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "users.col.status")}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                      {superAdminText(language, "users.col.lastSeen")}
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
                        <TableCell colSpan={9}>
                          <div className="h-6 w-full rounded bg-muted animate-pulse" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : users.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-12">
                        <EmptyState
                          title={superAdminText(language, "users.emptyTitle")}
                          description={superAdminText(language, "users.emptyDescription")}
                        />
                      </TableCell>
                    </TableRow>
                  ) : (
                    users.map((u) => (
                      <TableRow key={u.id} className="border-b border-border hover:bg-muted/40">
                        <TableCell className="text-start">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-[11px] font-bold text-muted-foreground shrink-0">
                              {getInitials(u.name)}
                            </div>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Link
                                href={`/super-admin/users/${u.id}`}
                                className="font-medium text-foreground hover:text-primary hover:underline truncate"
                              >
                                {u.name}
                              </Link>
                              {u.is_platform_admin && (
                                <ShieldCheck
                                  className="h-3.5 w-3.5 text-primary shrink-0"
                                  aria-label={superAdminText(language, "users.role.superAdmin")}
                                />
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-start">
                          <bdi dir="ltr">{u.email}</bdi>
                        </TableCell>
                        <TableCell className="text-start">
                          {u.primary_workspace ? (
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/super-admin/tenants/${u.primary_workspace.workspace_id}`}
                                className="text-primary hover:underline font-medium"
                              >
                                {u.primary_workspace.workspace_name}
                              </Link>
                              {u.workspace_count > 1 && (
                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                  +{formatSaNumber(language, u.workspace_count - 1, 0)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-start">
                          {roleLabel(language, u.primary_workspace?.role, u.is_platform_admin)}
                        </TableCell>
                        <TableCell className="text-start">
                          <Badge
                            variant="outline"
                            className={
                              u.two_factor_enabled || u.has_passkey
                                ? getSaBadgeClassName("sa:user_status", "active")
                                : "border-border text-muted-foreground bg-muted/40"
                            }
                          >
                            {u.two_factor_enabled || u.has_passkey
                              ? superAdminText(language, "users.twoFactorEnabled")
                              : superAdminText(language, "users.twoFactorDisabled")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-start">
                          <Badge
                            variant="outline"
                            title={
                              u.terms_accepted_at
                                ? `${formatSaDateTime(language, u.terms_accepted_at)}${u.terms_version ? ` (${u.terms_version})` : ""}`
                                : undefined
                            }
                            className={
                              u.terms_accepted_at
                                ? getSaBadgeClassName("sa:user_status", "active")
                                : "border-border text-muted-foreground bg-muted/40"
                            }
                          >
                            {u.terms_accepted_at
                              ? superAdminText(language, "users.terms.accepted")
                              : superAdminText(language, "users.terms.notRecorded")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-start">
                          <Badge
                            variant="outline"
                            className={getSaBadgeClassName(
                              "sa:user_status",
                              u.is_active ? "active" : "deactivated"
                            )}
                          >
                            {superAdminText(
                              language,
                              u.is_active ? "users.status.active" : "users.status.deactivated"
                            )}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums whitespace-nowrap text-start">
                          {u.last_seen_at
                            ? formatSaDateTime(language, u.last_seen_at)
                            : formatSaDate(language, u.created_at)}
                        </TableCell>
                        <TableCell className="text-end">
                          <div className="flex items-center justify-end gap-1">
                            <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                              <Link href={`/super-admin/users/${u.id}`}>
                                {superAdminText(language, "common.view")}
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={mutatingId === u.id}
                              className={`h-7 px-2 text-xs ${
                                u.is_active
                                  ? "text-status-danger hover:text-status-danger/80 hover:bg-badge-danger-bg"
                                  : "text-status-success hover:text-status-success/80 hover:bg-badge-success-bg"
                              }`}
                              onClick={() => setConfirmUser(u)}
                            >
                              {superAdminText(language, u.is_active ? "users.deactivate" : "users.reactivate")}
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

      <AlertDialog open={Boolean(confirmUser)} onOpenChange={(open) => !open && setConfirmUser(null)}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmUser
                ? superAdminText(
                    language,
                    confirmUser.is_active ? "users.confirmDeactivateTitle" : "users.confirmReactivateTitle"
                  )
                : ""}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmUser
                ? superAdminText(
                    language,
                    confirmUser.is_active ? "users.confirmDeactivateBody" : "users.confirmReactivateBody",
                    { email: confirmUser.email }
                  )
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{superAdminText(language, "common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleConfirmToggle()
              }}
              className={
                confirmUser?.is_active
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }
            >
              {confirmUser
                ? superAdminText(language, confirmUser.is_active ? "users.deactivate" : "users.reactivate")
                : ""}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
