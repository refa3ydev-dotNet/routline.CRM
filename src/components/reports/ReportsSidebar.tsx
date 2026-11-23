'use client'

import React from 'react'
import {
  BarChart3,
  TrendingUp,
  Users,
  ShoppingBag,
  Headphones,
  CheckSquare,
  Phone,
  Lock,
} from 'lucide-react'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { reportText } from '@/lib/reports-i18n'
import { cn } from '@/lib/utils'
import type { ReportSectionKey } from '@/services/reports'

export interface ReportsSidebarItem {
  id: ReportSectionKey
  labelKey: string
  href: string
  icon: React.ElementType
}

export const REPORTS_NAV_ITEMS: ReportsSidebarItem[] = [
  { id: 'executive', labelKey: 'Executive Summary', href: '/reports', icon: BarChart3 },
  { id: 'sales', labelKey: 'Sales Reports', href: '/reports/sales', icon: TrendingUp },
  { id: 'customers', labelKey: 'Customers Reports', href: '/reports/customers', icon: Users },
  { id: 'orders-products', labelKey: 'Orders & Products', href: '/reports/orders-products', icon: ShoppingBag },
  { id: 'support', labelKey: 'Support Reports', href: '/reports/support', icon: Headphones },
  { id: 'productivity', labelKey: 'Productivity Reports', href: '/reports/productivity', icon: CheckSquare },
  { id: 'calls-log', labelKey: 'Calls Log Reports', href: '/reports/calls-log', icon: Phone },
]

interface ReportsSidebarProps {
  activeTab: ReportSectionKey
  onTabChange: (tab: ReportSectionKey, href: string) => void
  allowedSections?: ReportSectionKey[]
}

export function ReportsSidebar({
  activeTab,
  onTabChange,
  allowedSections,
}: ReportsSidebarProps) {
  const { language, dir } = useSettingsLanguage()

  return (
    <aside
      lang={language}
      dir={dir}
      className="w-[220px] shrink-0 border-e border-border bg-background/50 flex flex-col py-4 px-3"
    >
      <div className="px-3 mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {reportText(language, 'Report Sections')}
        </span>
      </div>
      <nav className="space-y-0.5" aria-label={reportText(language, 'Report Sections')}>
        {REPORTS_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          const isAllowed = !allowedSections || allowedSections.includes(item.id)
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id, item.href)}
              className={cn(
                'w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors text-start cursor-pointer',
                isActive
                  ? 'bg-muted text-foreground font-semibold'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
                !isAllowed && !isActive && 'opacity-60'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{reportText(language, item.labelKey)}</span>
              </span>
              {!isAllowed && <Lock className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />}
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
