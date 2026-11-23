"use client"

import * as React from "react"
import { CrmDataTable, type CrmServerPagination } from "@/components/crm/CrmDataTable"
import { Contact } from "@/lib/types/crm"
import type { ColumnDef, SortingState } from "@tanstack/react-table"
import type { TableSettings } from "@/components/crm/TableSettingsDialog"
import type { CrmDisplayProps } from "@/lib/application-i18n"

interface ContactsTableViewProps extends CrmDisplayProps {
  data: Contact[]
  tableColumns: ColumnDef<Contact, unknown>[]
  columnVersion: number
  selectedIds: Set<string>
  toggleOne: (id: string) => void
  tableSettings: TableSettings | null
  handleUpdateCell: (contact: Contact, columnId: string, value: string | number | boolean | null) => Promise<void>
  setPreviewContact: (contact: Contact | null) => void
  onHistoryClick?: (contact: Contact) => void
  /** Rendered as a full-width bar between the table body and the pagination. */
  footerToolbar?: React.ReactNode
  /** Server-side paging: the rendered rows are exactly one page from the API. */
  serverPagination?: CrmServerPagination
  sorting?: SortingState
  onSortingChange?: (sorting: SortingState) => void
}

export function ContactsTableView({
  data,
  tableColumns,
  columnVersion,
  selectedIds,
  toggleOne,
  tableSettings,
  handleUpdateCell,
  setPreviewContact,
  onHistoryClick,
  footerToolbar,
  serverPagination,
  sorting,
  onSortingChange,
  language,
  dir,
}: ContactsTableViewProps) {
  return (
    <div className="flex-1 flex min-h-0">
      {/* Table Panel */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        <CrmDataTable<Contact, unknown>
          key={`contacts-table-${columnVersion}`}
          columns={tableColumns}
          data={data}
          onRowClick={setPreviewContact as any}
          onUpdateCell={handleUpdateCell}
          entityName="contact"
          selectedIds={selectedIds}
          onToggleOne={toggleOne}
          tableSettings={tableSettings ?? undefined}
          onHistoryClick={onHistoryClick as any}
          footerToolbar={footerToolbar}
          serverPagination={serverPagination}
          sorting={sorting}
          onSortingChange={onSortingChange}
          language={language}
          dir={dir}
        />
      </div>
    </div>
  )
}
