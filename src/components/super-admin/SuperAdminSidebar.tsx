"use client"

import React, { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  Building2,
  CreditCard,
  HeadphonesIcon,
  HeartPulse,
  Search,
  Settings2,
  Shield,
  Users,
  X,
} from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  VisuallyHidden,
} from "@/components/ui/sheet"
import {
  normalizeSuperAdminSearch,
  superAdminSearchTerms,
  superAdminText,
  type SuperAdminDir,
  type SuperAdminKey,
  type SuperAdminRouteKey,
} from "@/lib/super-admin-i18n"

interface NavItem {
  labelKey: SuperAdminRouteKey
  href: string
  icon: typeof Building2
}

interface NavGroup {
  groupKey: SuperAdminKey
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: "sidebar.group.management",
    items: [
      { labelKey: "sidebar.tenants", href: "/super-admin/tenants", icon: Building2 },
      { labelKey: "sidebar.billing", href: "/super-admin/billing", icon: CreditCard },
      { labelKey: "sidebar.users", href: "/super-admin/users", icon: Users },
    ],
  },
  {
    groupKey: "sidebar.group.monitoring",
    items: [
      { labelKey: "sidebar.usage", href: "/super-admin/usage", icon: BarChart3 },
      { labelKey: "sidebar.health", href: "/super-admin/health", icon: HeartPulse },
    ],
  },
  {
    groupKey: "sidebar.group.administration",
    items: [
      { labelKey: "sidebar.security", href: "/super-admin/security", icon: Shield },
      { labelKey: "sidebar.support", href: "/super-admin/support", icon: HeadphonesIcon },
      { labelKey: "sidebar.settings", href: "/super-admin/settings", icon: Settings2 },
    ],
  },
]

interface SuperAdminSidebarProps {
  language: string
  dir: SuperAdminDir
  mobileOpen: boolean
  onMobileOpenChange: (open: boolean) => void
  /** Element that opened the mobile Sheet; it gets focus back when the Sheet closes. */
  mobileReturnFocusRef?: React.RefObject<HTMLElement | null>
}

export function SuperAdminSidebar({
  language,
  dir,
  mobileOpen,
  onMobileOpenChange,
  mobileReturnFocusRef,
}: SuperAdminSidebarProps) {
  const pathname = usePathname()
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    onMobileOpenChange(false)
  }, [pathname, onMobileOpenChange])

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
    const desktop = window.matchMedia("(min-width: 768px)")
    const closeOnDesktop = () => {
      if (desktop.matches) onMobileOpenChange(false)
    }
    desktop.addEventListener("change", closeOnDesktop)
    return () => desktop.removeEventListener("change", closeOnDesktop)
  }, [onMobileOpenChange])

  const normalizedQuery = normalizeSuperAdminSearch(searchQuery)

  const filteredGroups = useMemo(() => {
    if (!normalizedQuery) return NAV_GROUPS
    return NAV_GROUPS.map((group) => {
      const groupTerms = normalizeSuperAdminSearch(
        `${superAdminText("en", group.groupKey)} ${superAdminText("ar", group.groupKey)}`
      )
      return {
        ...group,
        items: group.items.filter((item) => {
          const itemTerms = normalizeSuperAdminSearch(superAdminSearchTerms(item.labelKey))
          return itemTerms.includes(normalizedQuery) || groupTerms.includes(normalizedQuery)
        }),
      }
    }).filter((group) => group.items.length > 0)
  }, [normalizedQuery])

  const sidebarContent = (
    <div className="flex flex-col w-[260px] h-full bg-card/50 border-e border-border overflow-y-auto crm-scrollbar">
      <div className="p-4 bg-card/90 backdrop-blur-sm sticky top-0 z-10 border-b border-border/60">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground text-start">
            {superAdminText(language, "sidebar.title")}
          </h2>
          <button
            type="button"
            onClick={() => onMobileOpenChange(false)}
            className="md:hidden p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
            aria-label={superAdminText(language, "sidebar.close")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute start-3 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            role="searchbox"
            aria-label={superAdminText(language, "sidebar.searchLabel")}
            placeholder={superAdminText(language, "sidebar.searchPlaceholder")}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation()
                setSearchQuery("")
              }
            }}
            className="w-full ps-9 pe-9 py-2 bg-background border border-border rounded-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-[13px] text-foreground placeholder:text-muted-foreground transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={superAdminText(language, "sidebar.clearSearch")}
              onClick={() => setSearchQuery("")}
              className="absolute end-2 top-2 p-0.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <nav aria-label={superAdminText(language, "sidebar.navLabel")} className="py-4 flex-1">
        {filteredGroups.map((group) => (
          <div key={group.groupKey} className="mb-5">
            <div className="px-4 py-1.5 font-semibold text-muted-foreground text-xs text-start">
              {superAdminText(language, group.groupKey)}
            </div>
            <div className="space-y-0.5 px-2">
              {group.items.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 py-2 px-3 rounded-md text-[13px] text-start transition-colors group ${
                      isActive
                        ? "border-s-2 border-primary bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                      }`}
                    />
                    <span className="truncate">{superAdminText(language, item.labelKey)}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}

        {filteredGroups.length === 0 && (
          <p role="status" className="px-4 py-2 text-[13px] text-muted-foreground text-start">
            {superAdminText(language, "sidebar.empty")}
          </p>
        )}
      </nav>
    </div>
  )

  return (
    <>
      <aside className="hidden md:flex shrink-0 h-full">{sidebarContent}</aside>

      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent
          dir={dir}
          side={dir === "rtl" ? "right" : "left"}
          showCloseButton={false}
          overlayClassName="md:hidden"
          className="md:hidden w-[260px]! max-w-[calc(100%-2rem)]! p-0 gap-0"
          onEscapeKeyDown={(event) => {
            if (searchQuery) {
              event.preventDefault()
              setSearchQuery("")
            }
          }}
          onCloseAutoFocus={(event) => {
            const trigger = mobileReturnFocusRef?.current
            if (!trigger) return
            event.preventDefault()
            trigger.focus()
          }}
        >
          <VisuallyHidden>
            <SheetTitle>{superAdminText(language, "sidebar.title")}</SheetTitle>
            <SheetDescription>{superAdminText(language, "sidebar.navLabel")}</SheetDescription>
          </VisuallyHidden>
          {sidebarContent}
        </SheetContent>
      </Sheet>
    </>
  )
}
