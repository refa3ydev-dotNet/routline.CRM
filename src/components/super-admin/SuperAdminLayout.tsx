"use client"

import React, { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowLeft, KeyRound, RefreshCw, ShieldAlert } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { Button } from "@/components/ui/button"
import { fromThrown } from "@/lib/service-error"
import {
  superAdminDirection,
  superAdminErrorText,
  superAdminText,
} from "@/lib/super-admin-i18n"
import type { ServiceError } from "@/lib/types/crm"
import { getPlatformAccess } from "@/services/super-admin/_client"
import { SuperAdminMasthead } from "./SuperAdminMasthead"
import { SuperAdminSidebar } from "./SuperAdminSidebar"

interface SuperAdminLayoutProps {
  children: React.ReactNode
}

type GuardState =
  | { status: "checking" }
  | { status: "authorized" }
  | { status: "unauthenticated" }
  | { status: "forbidden"; code: "forbidden" | "ip_not_allowed" | "admin_mfa_required"; error: ServiceError }
  | { status: "error"; error: ServiceError }

export function SuperAdminLayout({ children }: SuperAdminLayoutProps) {
  const router = useRouter()
  const { user, loading: authLoading, workspaces, signOut } = useAuth()
  const { language, status: languageStatus, applyLanguage } = useSettingsLanguage()
  const dir = superAdminDirection(language)
  const [mobileOpen, setMobileOpen] = useState(false)
  // The mobile Sheet is opened from the masthead, not a SheetTrigger, so focus is returned here on close.
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null)
  const [guard, setGuard] = useState<GuardState>({ status: "checking" })
  const [attempt, setAttempt] = useState(0)

  const workspacesCount = workspaces?.length ?? 0
  const userId = user?.id ?? null

  const handleRetry = useCallback(() => {
    setGuard({ status: "checking" })
    setAttempt((n) => n + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    const verify = async () => {
      await Promise.resolve()
      if (!active) return

      if (authLoading) {
        setGuard({ status: "checking" })
        return
      }

      if (!userId) {
        setGuard({ status: "unauthenticated" })
        router.replace("/login")
        return
      }

      setGuard({ status: "checking" })

      try {
        const actor = await getPlatformAccess(controller.signal)
        if (!active) return
        if (!actor.is_platform_admin) {
          setGuard({
            status: "forbidden",
            code: "forbidden",
            error: { message: "Platform administrator access is required.", status: 403, code: "forbidden" },
          })
          return
        }
        setGuard({ status: "authorized" })
      } catch (err) {
        if (!active || controller.signal.aborted) return
        const parsed = fromThrown(err, "Unable to load platform data.")
        if (parsed.status === 401 || parsed.code === "session_invalid" || parsed.code === "unauthorized") {
          setGuard({ status: "unauthenticated" })
          router.replace("/login")
          return
        }
        if (parsed.status === 403) {
          const code =
            parsed.code === "admin_mfa_required"
              ? "admin_mfa_required"
              : parsed.code === "ip_not_allowed"
                ? "ip_not_allowed"
                : "forbidden"
          setGuard({ status: "forbidden", code, error: parsed })
          return
        }
        setGuard({ status: "error", error: parsed })
      }
    }

    void verify()
    return () => {
      active = false
      controller.abort()
    }
  }, [authLoading, userId, attempt, router])

  if (guard.status === "unauthenticated") {
    return (
      <div
        lang={language}
        dir={dir}
        role="status"
        className="flex min-h-full items-center justify-center bg-background text-foreground p-6"
      >
        <p className="text-sm text-muted-foreground">
          {superAdminText(language, "shell.guard.redirectingLogin")}
        </p>
      </div>
    )
  }

  if (authLoading || (user && languageStatus === "loading") || guard.status === "checking") {
    return (
      <div
        lang={language}
        dir={dir}
        data-testid="super-admin-loading-skeleton"
        className="flex flex-col h-dvh overflow-hidden bg-background text-foreground"
      >
        <div className="h-14 shrink-0 border-b border-border bg-card/80 px-4 lg:px-6 flex items-center justify-between">
          <div className="h-5 w-44 rounded bg-muted animate-pulse" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 rounded bg-muted animate-pulse" />
            <div className="h-8 w-20 rounded bg-muted animate-pulse" />
          </div>
        </div>
        <div className="flex flex-1 min-h-0">
          <div className="hidden md:block w-[260px] shrink-0 border-e border-border bg-card/30 p-4 space-y-3">
            <div className="h-9 rounded bg-muted animate-pulse" />
            <div className="h-4 w-24 rounded bg-muted animate-pulse mt-4" />
            <div className="h-8 rounded bg-muted animate-pulse" />
            <div className="h-8 rounded bg-muted animate-pulse" />
            <div className="h-8 rounded bg-muted animate-pulse" />
          </div>
          <div className="flex-1 p-6 space-y-4">
            <p className="text-xs text-muted-foreground" role="status">
              {superAdminText(language, "shell.guard.checking")}
            </p>
            <div className="h-8 w-64 rounded bg-muted animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-28 rounded-xl border border-border bg-card animate-pulse" />
              <div className="h-28 rounded-xl border border-border bg-card animate-pulse" />
              <div className="h-28 rounded-xl border border-border bg-card animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (guard.status === "forbidden") {
    const isMfa = guard.code === "admin_mfa_required"
    const isIp = guard.code === "ip_not_allowed"
    const titleKey = isMfa
      ? "shell.guard.mfaRequiredTitle"
      : isIp
        ? "shell.guard.ipBlockedTitle"
        : "shell.guard.forbiddenTitle"
    const bodyKey = isMfa
      ? "shell.guard.mfaRequiredBody"
      : isIp
        ? "shell.guard.ipBlockedBody"
        : "shell.guard.forbiddenBody"

    return (
      <div lang={language} dir={dir} className="flex flex-col h-dvh overflow-hidden bg-background text-foreground">
        <SuperAdminMasthead
          language={language}
          dir={dir}
          applyLanguage={applyLanguage}
          userEmail={user?.email}
          workspacesCount={workspacesCount}
          onSignOut={signOut}
          accessVerified={false}
          showMobileMenu={false}
        />
        <main className="flex-1 flex items-center justify-center p-6">
          <section
            role="alert"
            className="w-full max-w-lg rounded-xl border border-border bg-card p-6 space-y-4 text-start"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive border border-destructive/20">
                {isMfa ? <KeyRound className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
              </span>
              <div className="space-y-1">
                <h1 className="text-lg font-semibold text-foreground">
                  {superAdminText(language, titleKey)}
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {superAdminText(language, bodyKey)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {isMfa && (
                <Button asChild size="sm">
                  <Link href="/settings/personal-security">
                    {superAdminText(language, "shell.guard.mfaSetupAction")}
                  </Link>
                </Button>
              )}
              {workspacesCount > 0 && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/contacts" className="gap-1.5">
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                    <span>{superAdminText(language, "shell.guard.backToCrm")}</span>
                  </Link>
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={() => void signOut()}>
                {superAdminText(language, "shell.masthead.signOut")}
              </Button>
            </div>
          </section>
        </main>
      </div>
    )
  }

  if (guard.status === "error") {
    const errorMessage = superAdminErrorText(language, guard.error, superAdminText(language, "common.loadFailed"))
    return (
      <div lang={language} dir={dir} className="flex flex-col h-dvh overflow-hidden bg-background text-foreground">
        <SuperAdminMasthead
          language={language}
          dir={dir}
          applyLanguage={applyLanguage}
          userEmail={user?.email}
          workspacesCount={workspacesCount}
          onSignOut={signOut}
          accessVerified={false}
          showMobileMenu={false}
        />
        <main className="flex-1 flex items-center justify-center p-6">
          <section
            role="alert"
            className="w-full max-w-lg rounded-xl border border-border bg-card p-6 space-y-4 text-start"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive border border-destructive/20">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <h1 className="text-lg font-semibold text-foreground">
                  {superAdminText(language, "shell.guard.errorTitle")}
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed">{errorMessage}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button type="button" size="sm" onClick={handleRetry} className="gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{superAdminText(language, "common.retry")}</span>
              </Button>
              {workspacesCount > 0 && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/contacts">{superAdminText(language, "shell.guard.backToCrm")}</Link>
                </Button>
              )}
            </div>
          </section>
        </main>
      </div>
    )
  }

  return (
    <div lang={language} dir={dir} className="flex flex-col h-dvh overflow-hidden bg-background text-foreground">
      <SuperAdminMasthead
        language={language}
        dir={dir}
        applyLanguage={applyLanguage}
        userEmail={user?.email}
        workspacesCount={workspacesCount}
        onSignOut={signOut}
        onOpenMobileMenu={() => setMobileOpen(true)}
        mobileMenuTriggerRef={mobileMenuTriggerRef}
        accessVerified={true}
        showMobileMenu={true}
      />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <SuperAdminSidebar
          language={language}
          dir={dir}
          mobileOpen={mobileOpen}
          onMobileOpenChange={setMobileOpen}
          mobileReturnFocusRef={mobileMenuTriggerRef}
        />
        <main className="flex-1 overflow-y-auto h-full crm-scrollbar w-full min-w-0">
          {children}
        </main>
      </div>
    </div>
  )
}
