"use client"

import * as React from "react"
import { CrmDataTable, type CrmServerPagination } from "@/components/crm/CrmDataTable"
import { Deal } from "@/lib/types/crm"
import type { ColumnDef, SortingState } from "@tanstack/react-table"
import type { TableSettings } from "@/components/crm/TableSettingsDialog"
import type { CrmDisplayProps } from "@/lib/application-i18n"

interface DealsTableViewProps extends CrmDisplayProps {
  filteredData: Deal[]
  tableColumns: ColumnDef<Deal, unknown>[]
  columnVersion: number
  selectedIds: Set<string>
  toggleOne: (id: string) => void
  handleUpdateCell: (deal: Deal, columnId: string, value: string | number | boolean | null) => Promise<void>
  setSelectedDeal: (deal: Deal | null) => void
  tableSettings?: TableSettings
  onHistoryClick?: (deal: Deal) => void
  serverPagination?: CrmServerPagination
  sorting?: SortingState
  onSortingChange?: (sorting: SortingState) => void
  isLoading?: boolean
  onEditingChange?: (editing: boolean) => void
}

export function DealsTableView({
  filteredData,
  tableColumns,
  columnVersion,
  selectedIds,
  toggleOne,
  handleUpdateCell,
  setSelectedDeal,
  tableSettings,
  onHistoryClick,
  serverPagination,
  sorting,
  onSortingChange,
  isLoading,
  onEditingChange,
  language,
  dir,
}: DealsTableViewProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <CrmDataTable
        key={`deals-table-${columnVersion}`}
        columns={tableColumns}
        data={filteredData}
        onRowClick={setSelectedDeal}
        onUpdateCell={handleUpdateCell}
        entityName="deal"
        selectedIds={selectedIds}
        onToggleOne={toggleOne}
        tableSettings={tableSettings}
        onHistoryClick={onHistoryClick as ((item: Deal) => void) | undefined}
        serverPagination={serverPagination}
        sorting={sorting}
        onSortingChange={onSortingChange}
        isLoading={isLoading}
        onEditingChange={onEditingChange}
        language={language}
        dir={dir}
      />
    </div>
  )
}
