"use client"

import * as React from "react"
import { UserPlus, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CrmPageHeader } from "@/components/crm/CrmPageLayout"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

export interface ContactTabItem {
  id: string
  label: string
  closable?: boolean
  count?: number
  canRename?: boolean
  canReorder?: boolean
  showCount?: boolean
  color?: string
}

interface ContactsPageHeaderProps extends CrmDisplayProps {
  canCreate: boolean
  setCreateContactOpen: (open: boolean) => void
  tabItems: ContactTabItem[]
  activeTab: string
  setActiveTab: (tab: string) => void
  handleTabClose: (id: string) => void
  handleTabReorder: (newTabs: { id: string; label: string; closable?: boolean }[]) => void
  handleAddTab: () => void
  addViewDisabled?: boolean
  onRenameTab?: (id: string, newName: string) => void
  onColorChangeTab?: (id: string, color: string) => void
}

export function ContactsPageHeader({
  canCreate,
  setCreateContactOpen,
  tabItems,
  activeTab,
  setActiveTab,
  handleTabClose,
  handleTabReorder,
  handleAddTab,
  addViewDisabled,
  onRenameTab,
  onColorChangeTab,
  language,
  dir,
}: ContactsPageHeaderProps) {
  const text = (value: string) => displayText({ language }, value)
  return (
    <CrmPageHeader
      title={text('Contacts')}
      subtitle={text('Manage your contacts, leads and customers')}
      titleClassName="text-2xl font-bold"
      icon={<UserRound className="h-6 w-6" />}
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          {canCreate && (
            <Button
              onClick={() => setCreateContactOpen(true)}
              className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 gap-2 border-0 shadow-sm transition-all active:scale-95"
            >
              <UserPlus className="h-4 w-4" />
              <span className="hidden sm:inline">{text('Create contact')}</span>
            </Button>
          )}
        </div>
      }
    >
      <CrmTabs
        items={tabItems}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onTabClose={handleTabClose}
        onReorder={handleTabReorder}
        onAddTab={handleAddTab}
        addDisabled={addViewDisabled}
        maxItems={1004}
        onRenameTab={onRenameTab}
        onColorChangeTab={onColorChangeTab}
        className="ms-0"
        language={language}
        dir={dir}
      />
    </CrmPageHeader>
  )
}
