"use client"

import React, { useState } from "react"
import Link from "next/link"
import {
  Activity,
  ArrowUpRight,
  Globe,
  Loader2,
  LogOut,
  Menu,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/ThemeToggle"
import { personalProfileService } from "@/services/personal-profile"
import {
  superAdminText,
  type SuperAdminDir,
} from "@/lib/super-admin-i18n"

interface SuperAdminMastheadProps {
  language: string
  dir: SuperAdminDir
  applyLanguage: (language: string) => void
  userEmail?: string | null
  workspacesCount: number
  onSignOut: () => Promise<void> | void
  onOpenMobileMenu?: () => void
  mobileMenuTriggerRef?: React.Ref<HTMLButtonElement>
  accessVerified?: boolean
  showMobileMenu?: boolean
}

export function SuperAdminMasthead({
  language,
  dir,
  applyLanguage,
  userEmail,
  workspacesCount,
  onSignOut,
  onOpenMobileMenu,
  mobileMenuTriggerRef,
  accessVerified = false,
  showMobileMenu = true,
}: SuperAdminMastheadProps) {
  const [switchingLanguage, setSwitchingLanguage] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [languageError, setLanguageError] = useState<string | null>(null)

  const nextLanguage = language === "ar" ? "en" : "ar"

  const handleToggleLanguage = async () => {
    if (switchingLanguage) return
    setSwitchingLanguage(true)
    setLanguageError(null)
    try {
      const current = await personalProfileService.get()
      const updated = await personalProfileService.update({
        first_name: current.first_name,
        last_name: current.last_name,
        phone_number: current.phone_number,
        language: nextLanguage,
        date_format: current.date_format,
        phone_country: current.phone_country,
      })
      applyLanguage(updated.language || nextLanguage)
    } catch {
      setLanguageError(superAdminText(language, "shell.masthead.languageError"))
    } finally {
      setSwitchingLanguage(false)
    }
  }

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await onSignOut()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <header
      dir={dir}
      className="h-14 shrink-0 border-b border-border bg-card/95 backdrop-blur-sm px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {showMobileMenu && onOpenMobileMenu && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            ref={mobileMenuTriggerRef}
            onClick={onOpenMobileMenu}
            aria-label={superAdminText(language, "sidebar.open")}
            className="md:hidden shrink-0 text-foreground hover:bg-muted"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 border border-primary/20 text-primary">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-foreground truncate">
              {superAdminText(language, "shell.title")}
            </span>
            {accessVerified && (
              <span
                data-testid="super-admin-verified-badge"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary shrink-0"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                {superAdminText(language, "shell.badge")}
              </span>
            )}
          </div>
        </div>
      </div>

      {accessVerified && (
        <div className="hidden lg:flex items-center">
          <Link
            href="/super-admin/health"
            aria-label={superAdminText(language, "shell.masthead.statusLinkAria")}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <Activity className="h-3.5 w-3.5 text-primary" />
            <span>{superAdminText(language, "shell.masthead.statusReady")}</span>
          </Link>
        </div>
      )}

      <div className="ms-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
        {languageError && (
          <span role="alert" className="text-xs text-destructive hidden md:inline">
            {languageError}
          </span>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleToggleLanguage}
          disabled={switchingLanguage}
          aria-label={superAdminText(
            language,
            language === "ar" ? "shell.masthead.switchToEnglish" : "shell.masthead.switchToArabic"
          )}
          className="h-8 gap-1.5 px-2.5 text-xs font-medium border-border text-foreground bg-background hover:bg-muted"
        >
          {switchingLanguage ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
          )}
          <span>
            {superAdminText(
              language,
              language === "ar" ? "shell.masthead.switchToEnglish" : "shell.masthead.switchToArabic"
            )}
          </span>
        </Button>

        <ThemeToggle
          className="h-8 w-8 text-foreground hover:text-foreground hover:bg-muted"
          ariaLabel={superAdminText(language, "shell.masthead.toggleTheme")}
        />

        {workspacesCount > 0 && (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-2.5 text-xs font-medium border-border text-foreground bg-background hover:bg-muted"
          >
            <Link href="/contacts">
              <span>{superAdminText(language, "shell.masthead.openCrm")}</span>
              <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
            </Link>
          </Button>
        )}

        {userEmail && (
          <span
            data-testid="super-admin-user-email"
            className="hidden md:inline-block max-w-[200px] truncate px-2 text-xs text-muted-foreground text-start"
          >
            <bdi dir="ltr">{userEmail}</bdi>
          </span>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          disabled={signingOut}
          className="h-8 gap-1.5 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          {signingOut ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LogOut className="h-3.5 w-3.5 rtl:rotate-180" />
          )}
          <span className="hidden sm:inline">
            {superAdminText(language, signingOut ? "shell.masthead.signingOut" : "shell.masthead.signOut")}
          </span>
        </Button>
      </div>
    </header>
  )
}
