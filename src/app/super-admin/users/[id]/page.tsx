"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { ArrowLeft, RefreshCw, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { getSaBadgeClassName } from "@/lib/badge-colors"
import { fromThrown } from "@/lib/service-error"
import {
  formatSaDate,
  formatSaDateTime,
  formatSaNumber,
  saTenantStatusLabel,
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import {
  superAdminUsersService,
  type PlatformUserDto,
} from "@/services/super-admin/users"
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

export default function ViewUserPage() {
  const params = useParams()
  const router = useRouter()
  const id = String(params.id ?? "")
  const { language } = useSettingsLanguage()
  const dir = superAdminDirection(language)

  const [user, setUser] = React.useState<PlatformUserDto | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [notFound, setNotFound] = React.useState(false)
  const [error, setError] = React.useState<ServiceError | null>(null)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [reloadTick, setReloadTick] = React.useState(0)

  React.useEffect(() => {
    const controller = new AbortController()
    let active = true

    const load = async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError(null)
      setNotFound(false)

      try {
        const data = await superAdminUsersService.get(id, controller.signal)
        if (!active) return
        setUser(data)
      } catch (err) {
        if (!active || controller.signal.aborted) return
        const parsed = fromThrown(err, superAdminText(language, "common.loadFailed"))
        if (parsed.status === 404) setNotFound(true)
        else setError(parsed)
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
      controller.abort()
    }
  }, [id, reloadTick, language])

  const handleStatusToggle = async () => {
    if (!user) return
    setSaving(true)
    try {
      const nextActive = !user.is_active
      const updated = await superAdminUsersService.updateStatus(user.id, nextActive)
      setUser(updated)
      setConfirmOpen(false)
      toast.success(
        superAdminText(language, nextActive ? "users.reactivatedToast" : "users.deactivatedToast")
      )
    } catch (err) {
      const parsed = fromThrown(err, superAdminText(language, "common.saveFailed"))
      toast.error(
        superAdminErrorText(language, parsed, superAdminText(language, "common.saveFailed")) ??
          parsed.message
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div lang={language} dir={dir} className="p-6 space-y-4">
        <div className="h-8 w-56 rounded bg-muted animate-pulse" />
        <div className="h-48 max-w-2xl rounded-lg bg-muted animate-pulse" />
      </div>
    )
  }

  if (notFound) {
    return (
      <div lang={language} dir={dir} className="flex flex-col h-full">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => router.push("/super-admin/users")}
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <h1 className="text-[15px] font-semibold text-foreground">
            {superAdminText(language, "users.detail.notFoundTitle")}
          </h1>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <p className="text-muted-foreground">{superAdminText(language, "users.detail.notFoundBody")}</p>
        </div>
      </div>
    )
  }

  if (error || !user) {
    return (
      <div lang={language} dir={dir} className="p-6">
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-destructive">
            {superAdminErrorText(language, error, superAdminText(language, "common.loadFailed"))}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
            <RefreshCw className="h-3.5 w-3.5 me-1.5" />
            {superAdminText(language, "common.retry")}
          </Button>
        </div>
      </div>
    )
  }

  const labelClass = "text-[13px] font-semibold text-foreground"
  const readOnlyClass = "h-10 bg-muted/50 border-border rounded-md cursor-not-allowed"

  return (
    <div lang={language} dir={dir} className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => router.push("/super-admin/users")}
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>
          <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-[13px] font-bold text-muted-foreground shrink-0">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0 text-start">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold text-foreground truncate">{user.name}</h1>
              {user.is_platform_admin && (
                <Badge variant="outline" className="gap-1 border-primary/30 bg-primary/10 text-primary text-[11px]">
                  <ShieldCheck className="h-3 w-3" />
                  <span>{superAdminText(language, "users.detail.platformAdminBadge")}</span>
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {superAdminText(language, "users.detail.userIdLabel")}:{" "}
              <bdi dir="ltr" className="font-mono">{user.id}</bdi>
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant={user.is_active ? "destructive" : "default"}
          size="sm"
          disabled={saving}
          className="h-8 px-3 text-xs font-semibold"
          onClick={() => setConfirmOpen(true)}
        >
          {superAdminText(language, user.is_active ? "users.deactivate" : "users.reactivate")}
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto crm-scrollbar">
        <div className="max-w-2xl mx-auto p-6 space-y-8 text-start">
          {/* Account Profile */}
          <section className="space-y-5">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "users.detail.userInfo")}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "users.col.name")}</label>
                <Input value={user.name} readOnly className={readOnlyClass} tabIndex={-1} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="user-detail-email" className={labelClass}>
                  {superAdminText(language, "users.col.email")}
                </label>
                <Input id="user-detail-email" value={user.email} readOnly dir="ltr" className={readOnlyClass} tabIndex={-1} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "users.col.status")}</label>
                <div className="h-10 flex items-center">
                  <Badge
                    variant="outline"
                    className={getSaBadgeClassName("sa:user_status", user.is_active ? "active" : "deactivated")}
                  >
                    {superAdminText(language, user.is_active ? "users.status.active" : "users.status.deactivated")}
                  </Badge>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "users.col.created")}</label>
                <Input
                  value={formatSaDate(language, user.created_at)}
                  readOnly
                  className={`${readOnlyClass} tabular-nums`}
                  tabIndex={-1}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="user-detail-last-seen" className={labelClass}>
                  {superAdminText(language, "users.col.lastSeen")}
                </label>
                <Input
                  id="user-detail-last-seen"
                  value={
                    user.last_seen_at
                      ? formatSaDateTime(language, user.last_seen_at)
                      : superAdminText(language, "common.never")
                  }
                  readOnly
                  className={`${readOnlyClass} tabular-nums`}
                  tabIndex={-1}
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "users.detail.securitySummary")}</label>
                <div className="h-10 flex items-center gap-2 flex-wrap">
                  <Badge
                    variant="outline"
                    className={
                      user.two_factor_enabled
                        ? getSaBadgeClassName("sa:user_status", "active")
                        : "border-border text-muted-foreground"
                    }
                  >
                    2FA:{" "}
                    {superAdminText(
                      language,
                      user.two_factor_enabled ? "users.twoFactorEnabled" : "users.twoFactorDisabled"
                    )}
                  </Badge>
                  <Badge variant="outline" className="border-border text-muted-foreground tabular-nums">
                    {superAdminText(language, "users.detail.passkeysCount", {
                      count: formatSaNumber(language, user.passkey_count, 0),
                    })}
                  </Badge>
                </div>
              </div>
            </div>
          </section>

          {/* Terms & Conditions */}
          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "users.detail.termsSection")}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "users.detail.termsStatus")}</label>
                <div className="h-10 flex items-center">
                  <Badge
                    variant="outline"
                    className={
                      user.terms_accepted_at
                        ? getSaBadgeClassName("sa:user_status", "active")
                        : "border-border text-muted-foreground bg-muted/40"
                    }
                  >
                    {superAdminText(
                      language,
                      user.terms_accepted_at ? "users.terms.accepted" : "users.terms.notRecorded"
                    )}
                  </Badge>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "users.detail.termsAcceptedAt")}</label>
                <Input
                  value={
                    user.terms_accepted_at
                      ? formatSaDateTime(language, user.terms_accepted_at)
                      : superAdminText(language, "users.terms.notRecorded")
                  }
                  readOnly
                  className={`${readOnlyClass} tabular-nums`}
                  tabIndex={-1}
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>{superAdminText(language, "users.detail.termsVersion")}</label>
                <Input
                  value={user.terms_version || "—"}
                  readOnly
                  dir="ltr"
                  className={`${readOnlyClass} font-mono`}
                  tabIndex={-1}
                />
              </div>
            </div>
          </section>

          {/* Memberships */}
          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              {superAdminText(language, "users.detail.membershipsTitle")}
            </h2>

            {user.workspaces.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {superAdminText(language, "users.detail.membershipsEmpty")}
              </p>
            ) : (
              <div className="space-y-2">
                {user.workspaces.map((ws) => (
                  <div
                    key={ws.workspace_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/super-admin/tenants/${ws.workspace_id}`}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {ws.workspace_name}
                      </Link>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatSaDate(language, ws.joined_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="border-border text-foreground capitalize">
                        {ws.role}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={getSaBadgeClassName("sa:tenant_status", ws.workspace_status)}
                      >
                        {saTenantStatusLabel(language, ws.workspace_status)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {superAdminText(
                language,
                user.is_active ? "users.confirmDeactivateTitle" : "users.confirmReactivateTitle"
              )}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {superAdminText(
                language,
                user.is_active ? "users.confirmDeactivateBody" : "users.confirmReactivateBody",
                { email: user.email }
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{superAdminText(language, "common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleStatusToggle()
              }}
              className={
                user.is_active
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }
            >
              {superAdminText(language, user.is_active ? "users.deactivate" : "users.reactivate")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
