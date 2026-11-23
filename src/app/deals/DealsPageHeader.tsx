"use client"

import * as React from "react"
import { Handshake } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CrmPageHeader } from "@/components/crm/CrmPageLayout"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface DealsPageHeaderProps extends CrmDisplayProps {
  canCreate: boolean
  isCreateOpen?: boolean
  setIsCreateOpen: (open: boolean) => void
  tabItems: Array<{ id: string; label: string; closable?: boolean; count?: number; canRename?: boolean; canReorder?: boolean; showCount?: boolean }>
  addViewDisabled?: boolean
  activeTab: string
  setActiveTab: (tab: string) => void
  handleTabClose: (id: string) => void
  handleTabReorder: (newTabs: { id: string; label: string; closable?: boolean }[]) => void
  handleAddTab: () => void
  onRenameTab?: (id: string, newName: string) => void
  onColorChangeTab?: (id: string, color: string) => void
}

export function DealsPageHeader({
  canCreate,
  isCreateOpen: _isCreateOpen,
  setIsCreateOpen,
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
}: DealsPageHeaderProps) {
  const text = (v: string) => displayText({ language }, v)

  return (
    <CrmPageHeader
      title={text("Deals")}
      icon={<Handshake className="h-5 w-5" />}
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          {canCreate && (
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="h-9 bg-primary text-primary-foreground hover:bg-primary/90 font-bold px-4 gap-2 border-0 shadow-sm transition-all active:scale-95"
            >
              <span className="hidden sm:inline">{text("Add deals")}</span>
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
        language={language}
        dir={dir}
        className="ms-0"
      />
    </CrmPageHeader>
  )
}
