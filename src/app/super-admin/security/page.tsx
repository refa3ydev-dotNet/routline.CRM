"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Monitor, Smartphone, RefreshCw, AlertTriangle, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { ReportsChartCard } from "@/app/reports/reports-chart-card"
import { Pagination } from "@/components/shared/Pagination"
import { EmptyState } from "@/components/shared/EmptyState"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaDateTime,
  saAuditTargetLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminSecurityService,
  type PlatformAdminSessionDto,
  type PlatformAuditLogDto,
  type PlatformSecuritySettingsDto,
} from "@/services/super-admin/security"
import type { ServiceError } from "@/lib/types/crm"

const AUDIT_ACTIONS = [
  "tenant.created",
  "tenant.updated",
  "user.deactivated",
  "user.reactivated",
  "invoice.created",
  "invoice.paid",
  "security.settings_updated",
  "session.revoked",
  "support_ticket.created",
  "support_ticket.updated",
  "broadcast.sent",
  "settings.general_updated",
  "email_template.updated",
  "api_key.created",
  "api_key.revoked",
  "webhook.created",
  "webhook.updated",
  "webhook.deleted",
]

export default function SecurityPage() {
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [settings, setSettings] = React.useState<PlatformSecuritySettingsDto | null>(null)
  const [twoFactor, setTwoFactor] = React.useState(false)
  const [ipWhitelist, setIpWhitelist] = React.useState(false)
  const [whitelistedIps, setWhitelistedIps] = React.useState<string[]>([])
  const [newIp, setNewIp] = React.useState("")
  const [sessionTimeout, setSessionTimeout] = React.useState(60)
  const [savingSettings, setSavingSettings] = React.useState(false)
  const [conflictBanner, setConflictBanner] = React.useState(false)

  const [sessions, setSessions] = React.useState<PlatformAdminSessionDto[]>([])
  const [revokingId, setRevokingId] = React.useState<string | null>(null)

  const [auditLogs, setAuditLogs] = React.useState<PlatformAuditLogDto[]>([])
  const [auditTotal, setAuditTotal] = React.useState(0)
  const [auditPage, setAuditPage] = React.useState(1)
  const [auditLimit, setAuditLimit] = React.useState(20)
  const [actionFilter, setActionFilter] = React.useState("all")
  const [searchInput, setSearchInput] = React.useState("")
  const [q, setQ] = React.useState("")

  const [loadingCore, setLoadingCore] = React.useState(true)
  const [loadingAudit, setLoadingAudit] = React.useState(true)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [reloadTick, setReloadTick] = React.useState(0)

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(searchInput.trim())
      setAuditPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoadingCore(true)
      setError(null)

      try {
        const [secSettings, activeSessions] = await Promise.all([
          superAdminSecurityService.getSettings(controller.signal),
          superAdminSecurityService.listSessions(controller.signal),
        ])
        if (!active) return
        setSettings(secSettings)
        setTwoFactor(secSettings.require_admin_mfa)
        setIpWhitelist(secSettings.ip_whitelist_enabled)
        setWhitelistedIps(secSettings.whitelisted_cidrs)
        setSessionTimeout(secSettings.admin_session_timeout_minutes)
        setSessions(activeSessions)
        setConflictBanner(false)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoadingCore(false)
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
      setLoadingAudit(true)

      try {
        const res = await superAdminSecurityService.listAuditLogs(
          {
            action: actionFilter === "all" ? undefined : actionFilter,
            q: q || undefined,
            page: auditPage,
            limit: auditLimit,
          },
          controller.signal
        )
        if (!active) return
        setAuditLogs(res.data)
        setAuditTotal(res.meta.total)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        setError(fromThrown(err, superAdminText(language, "common.loadFailed")))
      } finally {
        if (active) setLoadingAudit(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [actionFilter, q, auditPage, auditLimit, reloadTick, language])

  const [ipError, setIpError] = React.useState<string | null>(null)
  const [timeoutError, setTimeoutError] = React.useState<string | null>(null)

  const isValidIpOrCidr = (value: string): boolean => {
    const [addr, prefix] = value.split("/")
    if (value.split("/").length > 2 || !addr) return false
    const isIpv4 = /^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/.test(addr)
    const isIpv6 = addr.includes(":") && /^[0-9a-fA-F:]+$/.test(addr)
    if (!isIpv4 && !isIpv6) return false
    if (prefix === undefined) return true
    if (!/^\d+$/.test(prefix)) return false
    const bits = Number(prefix)
    return isIpv4 ? bits >= 0 && bits <= 32 : bits >= 0 && bits <= 128
  }

  const handleAddIp = () => {
    const ip = newIp.trim()
    if (!ip) {
      setIpError(superAdminText(language, "security.validation.ipInvalid"))
      return
    }
    if (!isValidIpOrCidr(ip)) {
      setIpError(superAdminText(language, "security.validation.ipInvalid"))
      return
    }
    if (whitelistedIps.includes(ip)) {
      setIpError(superAdminText(language, "security.ipDuplicate"))
      return
    }
    setIpError(null)
    setWhitelistedIps((prev) => [...prev, ip])
    setNewIp("")
  }

  const handleRemoveIp = (ip: string) => {
    setIpError(null)
    setWhitelistedIps((prev) => prev.filter((item) => item !== ip))
  }

  const handleSaveSettings = async () => {
    if (!settings) return
    let hasError = false
    if (ipWhitelist && whitelistedIps.length === 0) {
      setIpError(superAdminText(language, "security.validation.ipListRequired"))
      hasError = true
    } else {
      setIpError(null)
    }
    if (!Number.isFinite(sessionTimeout) || sessionTimeout < 5 || sessionTimeout > 480) {
      setTimeoutError(superAdminText(language, "security.validation.sessionTimeoutRange"))
      hasError = true
    } else {
      setTimeoutError(null)
    }
    if (hasError) return

    setSavingSettings(true)
    setConflictBanner(false)
    try {
      const updated = await superAdminSecurityService.updateSettings(
        {
          require_admin_mfa: twoFactor,
          ip_whitelist_enabled: ipWhitelist,
          whitelisted_cidrs: whitelistedIps,
          admin_session_timeout_minutes: sessionTimeout,
        },
        settings.version
      )
      setSettings(updated)
      setTwoFactor(updated.require_admin_mfa)
      setIpWhitelist(updated.ip_whitelist_enabled)
      setWhitelistedIps(updated.whitelisted_cidrs)
      setSessionTimeout(updated.admin_session_timeout_minutes)
      toast.success(superAdminText(language, "security.savedToast"))
      setReloadTick((n) => n + 1)
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      if (parsed.status === 412 || parsed.status === 428) setConflictBanner(true)
      const msg =
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
        parsed.message
      if (parsed.code === "ip_whitelist_locks_out_caller") {
        setIpError(msg)
      }
      toast.error(msg)
    } finally {
      setSavingSettings(false)
    }
  }

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingId(sessionId)
    try {
      await superAdminSecurityService.revokeSession(sessionId)
      setSessions((prev) => prev.filter((s) => s.id !== sessionId))
      toast.success(superAdminText(language, "security.revokedToast"))
      setReloadTick((n) => n + 1)
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
          parsed.message
      )
    } finally {
      setRevokingId(null)
    }
  }

  const auditPageCount = Math.max(1, Math.ceil(auditTotal / auditLimit))

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
        <div className="text-start">
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "security.title")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {superAdminText(language, "security.subtitle")}
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <div className="p-6 space-y-6 max-w-5xl text-start">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-sm text-destructive">
                {superAdminErrorText(language, error, superAdminText(language, "common.loadFailed"))}
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
                <RefreshCw className="h-3.5 w-3.5 me-1.5" />
                {superAdminText(language, "common.retry")}
              </Button>
            </div>
          )}

          {conflictBanner && (
            <div
              role="alert"
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-sm text-foreground">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{superAdminText(language, "common.versionConflictBanner")}</span>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => setReloadTick((n) => n + 1)}>
                {superAdminText(language, "common.reload")}
              </Button>
            </div>
          )}

          {/* Security Policies */}
          <Card className="border-border shadow-none">
            <CardHeader className="pb-4">
              <CardTitle className="text-[15px] font-semibold text-foreground">
                {superAdminText(language, "security.settingsTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {loadingCore ? (
                <div className="space-y-3">
                  <div className="h-10 rounded bg-muted animate-pulse" />
                  <div className="h-10 rounded bg-muted animate-pulse" />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-4 py-3 border-b border-border">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-foreground">
                        {superAdminText(language, "security.requireMfaTitle")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {superAdminText(language, "security.requireMfaDesc")}
                      </p>
                    </div>
                    <Switch checked={twoFactor} onCheckedChange={setTwoFactor} />
                  </div>

                  <div className="py-3 border-b border-border">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-foreground">
                          {superAdminText(language, "security.ipWhitelistTitle")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {superAdminText(language, "security.ipWhitelistDesc")}
                        </p>
                      </div>
                      <Switch checked={ipWhitelist} onCheckedChange={setIpWhitelist} />
                    </div>
                    {ipWhitelist && (
                      <div className="mt-4 space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Input
                              value={newIp}
                              dir="ltr"
                              aria-invalid={Boolean(ipError)}
                              onChange={(e) => {
                                setNewIp(e.target.value)
                                setIpError(null)
                              }}
                              placeholder={superAdminText(language, "security.ipPlaceholder")}
                              className={`max-w-[260px] h-8 text-xs font-mono ${
                                ipError ? "border-destructive focus-visible:ring-destructive" : ""
                              }`}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault()
                                  handleAddIp()
                                }
                              }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs font-semibold"
                              onClick={handleAddIp}
                            >
                              {superAdminText(language, "common.add")}
                            </Button>
                          </div>
                          {ipError && (
                            <p className="text-[12px] text-destructive font-medium">{ipError}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {whitelistedIps.map((ip) => (
                            <div
                              key={ip}
                              className="flex items-center gap-1.5 px-2.5 py-1 bg-muted rounded-md text-xs font-mono text-foreground"
                            >
                              <bdi dir="ltr">{ip}</bdi>
                              <button
                                type="button"
                                onClick={() => handleRemoveIp(ip)}
                                className="ms-1 text-muted-foreground hover:text-destructive text-sm leading-none"
                                aria-label={`${superAdminText(language, "common.delete")} ${ip}`}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-foreground">
                          {superAdminText(language, "security.sessionTimeoutTitle")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {superAdminText(language, "security.sessionTimeoutDesc")}
                        </p>
                      </div>
                      <Input
                        type="number"
                        min={5}
                        max={480}
                        dir="ltr"
                        aria-invalid={Boolean(timeoutError)}
                        value={sessionTimeout}
                        onChange={(e) => {
                          setSessionTimeout(Number(e.target.value))
                          setTimeoutError(null)
                        }}
                        className={`w-[90px] h-8 text-xs text-center tabular-nums ${
                          timeoutError ? "border-destructive focus-visible:ring-destructive" : ""
                        }`}
                      />
                    </div>
                    {timeoutError && (
                      <p className="text-[12px] text-destructive font-medium text-end">{timeoutError}</p>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingSettings || !settings}
                      className="h-8 px-4 text-xs font-semibold"
                      onClick={() => void handleSaveSettings()}
                    >
                      {savingSettings
                        ? superAdminText(language, "common.saving")
                        : superAdminText(language, "common.saveChanges")}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Active Sessions */}
          <ReportsChartCard
            title={superAdminText(language, "security.sessionsTitle")}
            loading={loadingCore}
            empty={!loadingCore && sessions.length === 0}
            emptyLabel={superAdminText(language, "security.emptySessions")}
          >
            <div className="space-y-0">
              {sessions.map((s) => {
                const isMobile =
                  (s.device_label ?? "").toLowerCase().includes("iphone") ||
                  (s.device_label ?? "").toLowerCase().includes("android")
                return (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 border-b border-border last:border-b-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        {isMobile ? (
                          <Smartphone className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Monitor className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-semibold text-foreground">{s.user_name}</p>
                          <span className="text-[11px] text-muted-foreground">
                            <bdi dir="ltr">{s.user_email}</bdi>
                          </span>
                          {s.is_current_session && (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 bg-badge-success-bg text-badge-success-text border-badge-success-border"
                            >
                              {superAdminText(language, "security.currentBadge")}
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-muted-foreground">
                          <span>{s.device_label || "Web session"}</span>
                          {s.ip_address && (
                            <Badge variant="secondary" className="text-[10px] font-mono px-1.5 py-0">
                              <bdi dir="ltr">{s.ip_address}</bdi>
                            </Badge>
                          )}
                          <span className="tabular-nums">
                            {superAdminText(language, "security.lastSeen")}:{" "}
                            {formatSaDateTime(language, s.last_seen_at ?? s.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-status-danger hover:text-status-danger/80 hover:bg-badge-danger-bg"
                      disabled={s.is_current_session || revokingId === s.id}
                      onClick={() => void handleRevokeSession(s.id)}
                    >
                      {superAdminText(language, "security.revoke")}
                    </Button>
                  </div>
                )
              })}
            </div>
          </ReportsChartCard>

          {/* Platform Audit Log */}
          <ReportsChartCard title={superAdminText(language, "security.auditLogTitle")}>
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
                  value={actionFilter}
                  onValueChange={(v) => {
                    setActionFilter(v)
                    setAuditPage(1)
                  }}
                >
                  <SelectTrigger className="w-[210px] h-8 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent dir={dir}>
                    <SelectItem value="all">{superAdminText(language, "security.allActions")}</SelectItem>
                    {AUDIT_ACTIONS.map((action) => (
                      <SelectItem key={action} value={action}>
                        {action}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/60">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "security.col.timestamp")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "security.col.actor")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "security.col.action")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "security.col.target")}
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-start">
                        {superAdminText(language, "security.col.ip")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadingAudit ? (
                      Array.from({ length: 4 }).map((_, idx) => (
                        <TableRow key={idx} className="border-b border-border">
                          <TableCell colSpan={5}>
                            <div className="h-6 w-full rounded bg-muted animate-pulse" />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : auditLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-10">
                          <EmptyState
                            title={superAdminText(language, "security.emptyAuditTitle")}
                            description={superAdminText(language, "security.emptyAuditDesc")}
                          />
                        </TableCell>
                      </TableRow>
                    ) : (
                      auditLogs.map((entry) => (
                        <TableRow key={entry.id} className="border-b border-border hover:bg-muted/40">
                          <TableCell className="text-xs text-muted-foreground font-mono whitespace-nowrap tabular-nums text-start">
                            {formatSaDateTime(language, entry.created_at)}
                          </TableCell>
                          <TableCell className="text-start">
                            <p className="text-xs font-medium text-foreground">{entry.actor_name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              <bdi dir="ltr">{entry.actor_email}</bdi>
                            </p>
                          </TableCell>
                          <TableCell className="text-xs font-mono text-foreground text-start">
                            <bdi dir="ltr">{entry.action}</bdi>
                          </TableCell>
                          <TableCell className="text-start">
                            {entry.target_type === "tenant" && entry.target_workspace_id ? (
                              <Link
                                href={`/super-admin/tenants/${entry.target_workspace_id}`}
                                className="text-xs font-medium text-primary hover:underline"
                              >
                                {entry.target_label}
                              </Link>
                            ) : entry.target_type === "user" && entry.target_user_id ? (
                              <Link
                                href={`/super-admin/users/${entry.target_user_id}`}
                                className="text-xs font-medium text-primary hover:underline"
                              >
                                {entry.target_label}
                              </Link>
                            ) : (
                              <span className="text-xs font-medium text-foreground">{entry.target_label}</span>
                            )}
                            <p className="text-[11px] text-muted-foreground">
                              {saAuditTargetLabel(language, entry.target_type)}
                            </p>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono text-start">
                            <bdi dir="ltr">{entry.ip_address || "—"}</bdi>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {auditTotal > 0 && (
                <Pagination
                  language={language}
                  dir={dir}
                  pageIndex={auditPage - 1}
                  pageSize={auditLimit}
                  totalRows={auditTotal}
                  canPreviousPage={auditPage > 1}
                  canNextPage={auditPage < auditPageCount}
                  onPreviousPage={() => setAuditPage((p) => Math.max(1, p - 1))}
                  onNextPage={() => setAuditPage((p) => Math.min(auditPageCount, p + 1))}
                  onGoToPage={(idx) => setAuditPage(idx + 1)}
                  onSetPageSize={(size) => {
                    setAuditLimit(size)
                    setAuditPage(1)
                  }}
                />
              )}
            </div>
          </ReportsChartCard>
        </div>
      </div>
    </div>
  )
}
