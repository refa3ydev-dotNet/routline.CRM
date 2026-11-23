"use client"

import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import { applicationText } from '@/lib/application-i18n';
import React from 'react'
import { useTheme } from "next-themes"
import { Sidebar, MobileSidebar } from "@/components/Sidebar"
import { TopNav } from "@/components/Topnav"
import { LAYOUT_CONSTANTS } from "@/lib/layout-constants"
import { cn } from "@/lib/utils"
import { usePathname } from "next/navigation"
import { useLaravelClient } from "@/lib/api"
import { useSidebar } from "./SidebarContext"
import { useAuth } from "@/hooks/use-auth"
import { isMockMode } from "@/lib/api-mode"
import { appearanceService } from "@/services/appearance"
import { applyAppearance } from "@/lib/appearance"

// Appearance settings are per account, so one successful sync per signed-in user is enough.
let appearanceSyncedForUser: string | null = null

export function AppShell({ children }: { children: React.ReactNode }) {
  const { language, dir } = useSettingsLanguage();
  useLaravelClient()
  const pathname = usePathname()
  const { workspaceId, loading: authLoading, user } = useAuth()
  const { isCollapsed } = useSidebar()
  const { setTheme } = useTheme()
  const [isMobile, setIsMobile] = React.useState(false)
  const [mobileOpen, setMobileOpen] = React.useState(false)

  React.useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener("resize", check)
    return () => window.removeEventListener("resize", check)
  }, [])

  // Sync the account's saved appearance once after sign-in; ThemeInitializer
  // has already applied this device's cached values, so failures here are logged, not toasted.
  React.useEffect(() => {
    if (isMockMode || authLoading || !workspaceId || !user || appearanceSyncedForUser === user.id) return
    let cancelled = false
    appearanceService.get()
      .then((saved) => {
        if (cancelled) return
        appearanceSyncedForUser = user.id
        applyAppearance(saved)
        setTheme(saved.mode)
      })
      .catch(() => {
        console.error('[appearance] Could not sync saved appearance settings from the API.')
      })
    return () => { cancelled = true }
  }, [authLoading, workspaceId, user, setTheme])

  const marketingPaths = [
    "/", "/about", "/contact", "/features", "/demo", "/faq", "/customers",
    "/testimonials", "/blog", "/help", "/privacy", "/terms", "/careers", "/security",
  ]

  const isFullScreenPage =
    marketingPaths.includes(pathname) ||
    pathname?.startsWith("/blog/") ||
    pathname?.match(/^\/(login|register|sign-in|sign-up|create-workspace|forgot-password|reset-password|auth-callback|super-admin|settings\/properties\/create|(companies|deals|products|orders|tickets)\/settings\/form|(companies|deals|products|orders|tasks|tickets|documents)\/settings\/record-fields|(companies|deals|tickets)\/[^\/]+\/settings|contacts\/settings(\/[^\/]+)?|contacts\/settings\/form)/)

  if (isFullScreenPage) {
    return <>{children}</>
  }

  const sidebarWidth = isMobile ? 0 : isCollapsed ? 64 : LAYOUT_CONSTANTS.SIDEBAR_WIDTH

  return (
    <div lang={language} dir={dir} className="h-screen bg-background relative flex flex-col">
      <TopNav onMobileMenuOpen={() => setMobileOpen(true)} />
      {isMobile && <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />}
      <Sidebar />

      <div
        style={{ paddingInlineStart: `${sidebarWidth}px` }}
        className="flex-1 flex flex-col min-h-0 transition-[padding-inline-start] duration-200 ease-in-out"
      >
        {/* Spacer to push content below the fixed TopNav */}
        <div
          style={{ height: `${LAYOUT_CONSTANTS.TOPNAV_HEIGHT}px` }}
          className="shrink-0"
        />

        <main dir="ltr" id="main-content" className={cn(
          "flex flex-col flex-1 h-full min-h-0 bg-background/80 relative overflow-hidden border-l border-border",
          "transition-[background-color] duration-500 ease-in-out",
          "m-0 p-0"
        )}>
          {!isMockMode && authLoading
            ? <div className="p-6" role="status">{applicationText(language, "Loading workspace…")}</div>
            : <React.Fragment key={workspaceId || 'no-workspace'}>{children}</React.Fragment>}
        </main>
      </div>
    </div>
  )
}
