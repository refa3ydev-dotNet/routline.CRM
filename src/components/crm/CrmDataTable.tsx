"use client"

import * as React from "react"
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  RowSelectionState,
} from "@tanstack/react-table"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ChevronDown, ChevronUp, ChevronsUpDown, Loader2, History } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { TableSettings, getRowHeightClass } from "@/components/crm/TableSettingsDialog"
import { DataTableRow, rowKeyOf, type EditingCell } from "@/components/crm/DataTableRow"
import { Pagination } from "@/components/shared/Pagination"
import { SidebarPreviewButton } from "@/components/crm/SidebarPreviewButton"
import { changedRowIds, selectionFromIds } from "@/components/crm/row-selection"
import { displayDir, displayText, type CrmDisplayProps } from "@/lib/application-i18n"

/**
 * Server-driven paging/sorting. When present the table stops slicing, filtering and sorting
 * its own rows and reports intent instead, so every page reflects the database. Server mode
 * also sorts one column at a time, matching the single sort pair the list endpoint accepts.
 */
export interface CrmServerPagination {
  /** 1-based page number. */
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}

interface CrmDataTableProps<TData, TValue> extends CrmDisplayProps {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  onRowClick?: (item: TData) => void
  onUpdateCell?: (row: TData, columnId: string, value: string | number | boolean | null) => Promise<void>
  /** Whether the member may edit this row; rows it refuses show no cell editor. Every row when omitted. */
  canEditRow?: (row: TData) => boolean
  onEditingChange?: (editing: boolean) => void
  onEditRow?: (item: TData) => void
  onHistoryClick?: (item: TData) => void
  isLoading?: boolean
  emptyState?: React.ReactNode
  entityName?: string
  selectedIds?: Set<string>
  onToggleOne?: (id: string) => void
  tableSettings?: TableSettings
  hideRowActions?: boolean
  hideFullPreview?: boolean
  /** Rendered as a full-width bar between the table body and the pagination. */
  footerToolbar?: React.ReactNode
  /** Switches the pager and the sort state to server mode. */
  serverPagination?: CrmServerPagination
  /** Controlled sort state, required in server mode so the header and the query share it. */
  sorting?: SortingState
  onSortingChange?: (sorting: SortingState) => void
  /** Language code used for the table chrome. Absent keeps English. */
  language?: string
  /** Explicit direction for the portalled tooltip, which cannot inherit the page root. */
  dir?: 'ltr' | 'rtl'
}

const ENTITY_ROUTE_MAP: Record<string, string> = {
  contact: "contacts",
  company: "companies",
  deal: "deals",
  product: "products",
  task: "tasks",
  note: "notes",
  order: "orders",
  ticket: "tickets",
  call: "calls",
  document: "documents",
}

function CrmDataTableInner<TData, TValue>({
  columns,
  data,
  onRowClick,
  onUpdateCell,
  canEditRow,
  onEditingChange,
  onEditRow,
  onHistoryClick,
  isLoading,
  emptyState,
  entityName,
  selectedIds,
  onToggleOne,
  tableSettings,
  hideRowActions,
  hideFullPreview,
  footerToolbar,
  serverPagination,
  sorting: controlledSorting,
  onSortingChange,
  language = 'en',
  dir = displayDir({ language }),
}: CrmDataTableProps<TData, TValue>) {
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params),
    [language]
  )
  const [internalSorting, setInternalSorting] = React.useState<SortingState>([])
  const serverMode = Boolean(serverPagination)
  // Server mode owns the sort: the header must write the same state the query is built from.
  const sorting = serverMode ? controlledSorting ?? [] : internalSorting
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [columnWidths, setColumnWidths] = React.useState<Record<string, number>>({})
  const resizingRef = React.useRef<{ columnId: string; startX: number; startWidth: number } | null>(null)
  const [resizingCol, setResizingCol] = React.useState<string | null>(null)
  const [editingCell, setEditingCell] = React.useState<EditingCell | null>(null)
  // An editor that follows a record closes when the record leaves the rows (deleted, filtered out).
  if (editingCell?.rowKey !== undefined && !data.some((item) => rowKeyOf(item) === editingCell.rowKey)) setEditingCell(null)
  const editing = editingCell !== null
  React.useEffect(() => { onEditingChange?.(editing) }, [editing, onEditingChange])
  React.useEffect(() => () => { onEditingChange?.(false) }, [onEditingChange])

  const onRowClickRef = React.useRef(onRowClick)
  const onUpdateCellRef = React.useRef(onUpdateCell)
  const onEditRowRef = React.useRef(onEditRow)
  const onHistoryClickRef = React.useRef(onHistoryClick)
  const onToggleOneRef = React.useRef(onToggleOne)
  const editingCellRef = React.useRef(editingCell)
  const setEditingCellRef = React.useRef(setEditingCell)
  const hideFullPreviewRef = React.useRef(hideFullPreview)

  React.useEffect(() => {
    onRowClickRef.current = onRowClick
    onUpdateCellRef.current = onUpdateCell
    onEditRowRef.current = onEditRow
    onHistoryClickRef.current = onHistoryClick
    onToggleOneRef.current = onToggleOne
    editingCellRef.current = editingCell
    setEditingCellRef.current = setEditingCell
    hideFullPreviewRef.current = hideFullPreview
  }, [onRowClick, onUpdateCell, onEditRow, onHistoryClick, onToggleOne, editingCell, setEditingCell, hideFullPreview])

  const handleResizeStart = React.useCallback((columnId: string, e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const th = (e.currentTarget.closest('th') as HTMLElement)
    const startWidth = th?.offsetWidth || 150
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    resizingRef.current = { columnId, startX: clientX, startWidth }
    setResizingCol(columnId)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    const onMouseMove = (ev: MouseEvent) => {
      if (!resizingRef.current) return
      const delta = (ev.clientX - resizingRef.current.startX) * (dir === 'rtl' ? -1 : 1)
      const newWidth = Math.max(60, resizingRef.current.startWidth + delta)
      const columnId = resizingRef.current.columnId
      setColumnWidths(prev => ({ ...prev, [columnId]: newWidth }))
    }

    const onMouseUp = () => {
      resizingRef.current = null
      setResizingCol(null)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }, [dir])

  // External selection → TanStack's index-keyed selection. This effect only writes state: a sync
  // is not a click, so nothing is reported from here and no ordering with the click path matters.
  React.useEffect(() => {
    if (!selectedIds || !data) return
    setRowSelection(selectionFromIds(data, selectedIds))
  }, [selectedIds, data])

  // The single reporting point: TanStack routes row and select-all interaction through
  // onRowSelectionChange, so only a real change of the user's own selection reaches onToggleOne.
  const handleRowSelectionChange = React.useCallback(
    (updater: RowSelectionState | ((old: RowSelectionState) => RowSelectionState)) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater
      const changed = changedRowIds(data, rowSelection, next)
      setRowSelection(next)
      const report = onToggleOneRef.current
      if (report) changed.forEach(id => report(id))
    },
    [data, rowSelection]
  )

  // Dedicated "Actions" column appended as the last column of the table:
  // History · Sidebar preview · Full preview
  const columnsWithActions = React.useMemo(() => {
    if (hideRowActions) return columns

    // Avoid clashing with a page that already renders its own "actions" column
    const hasActionsColumn = columns.some(
      col => (col.id || (col as { accessorKey?: string }).accessorKey) === "actions"
    )

    const actionsColumn: ColumnDef<TData, unknown> = {
      id: hasActionsColumn ? "row_actions" : "actions",
      header: () => <span className="block w-full text-center">{text('Actions')}</span>,
      cell: ({ row, table }) => (
        <TooltipProvider>
          <div className="flex items-center justify-center gap-2">
            {onHistoryClickRef.current && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onHistoryClickRef.current?.(row.original)
                    }}
                    className="h-8 w-8 flex items-center justify-center rounded text-amber-500 hover:text-amber-600 hover:bg-amber-500/10 transition-all shrink-0"
                    title={text('Property history')}
                  >
                    <History className="h-4 w-4 text-amber-500" />
                  </button>
                </TooltipTrigger>
                <TooltipContent dir={dir}>{text('Property History')}</TooltipContent>
              </Tooltip>
            )}
            <SidebarPreviewButton
              language={language}
              dir={dir}
              onPreview={(e: React.MouseEvent) => {
                e.stopPropagation()
                table.options.meta?.onRowClick?.(row.original)
              }}
              detailHref={
                !hideFullPreviewRef.current && entityName && ENTITY_ROUTE_MAP[entityName]
                  ? `/${ENTITY_ROUTE_MAP[entityName]}/${(row.original as any)?.id}`
                  : undefined
              }
            />
          </div>
        </TooltipProvider>
      ),
      enableSorting: false,
      enableResizing: false,
      enableHiding: false,
      size: 150,
      minSize: 130,
    }

    return [...columns, actionsColumn]
  }, [columns, hideRowActions, entityName, text, dir])

  const tableOptions = React.useMemo(() => ({
    data,
    columns: columnsWithActions,
    onSortingChange: (updater: SortingState | ((old: SortingState) => SortingState)) => {
      // In server mode the owner of the state is the query, so the header only reports the intent.
      if (!serverMode) {
        setInternalSorting(updater)
        return
      }
      onSortingChange?.(typeof updater === 'function' ? updater(sorting) : updater)
    },
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: handleRowSelectionChange,
    manualSorting: serverMode,
    manualPagination: serverMode,
    // Server mode has no "no sort" state, and the query carries one sort pair, so the header
    // must neither clear the sort nor stack a second column the list cannot honour.
    ...(serverMode ? { enableSortingRemoval: false, enableMultiSort: false } : {}),
    pageCount: serverMode
      ? Math.max(1, Math.ceil((serverPagination?.total ?? 0) / (serverPagination?.pageSize || 1)))
      : undefined,
    meta: {
      onRowClick: (item: TData) => onRowClickRef.current?.(item),
      onUpdateCell: async (row: TData, columnId: string, value: string | number | boolean | null) => {
        await onUpdateCellRef.current?.(row, columnId, value)
      },
      onEditRow: (item: TData) => onEditRowRef.current?.(item),
      editingCell,
      setEditingCell,
    },
    initialState: {
      pagination: {
        pageSize: typeof tableSettings?.pagination === 'number' ? tableSettings.pagination : 25,
      },
    },
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      ...(serverPagination
        ? { pagination: { pageIndex: serverPagination.page - 1, pageSize: serverPagination.pageSize } }
        : {}),
    },
  }), [data, columnsWithActions, sorting, columnFilters, columnVisibility, rowSelection,
    tableSettings?.pagination, serverMode, serverPagination, onSortingChange, handleRowSelectionChange])



  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable(tableOptions)



  const currentPageRows = table.getRowModel().rows
  const totalFilteredRows = table.getFilteredRowModel().rows
  // The infinite setting slices nothing on its own; it cannot apply while the server pages.
  const isInfinite = !serverMode && tableSettings?.pagination === "infinite"
  const rowHeightClass = getRowHeightClass(tableSettings?.rowHeight || "default")

  // When infinite, show all filtered rows
  const displayRows = isInfinite ? totalFilteredRows : currentPageRows

  // Calculate table body content directly to avoid state sync issues
  const tableBodyContent = displayRows?.length ? (
    displayRows.map((row, idx) => (
      <DataTableRow
        key={row.id}
        row={row}
        columnsRef={columnsWithActions}
        isSelected={row.getIsSelected()}
        onRowClick={onRowClickRef.current}
        editingCell={editingCell}
        setEditingCell={setEditingCell}
        onUpdateCellRef={onUpdateCellRef}
        rowEditable={canEditRow ? canEditRow(row.original) : true}
        language={language}
        dir={dir}
        className={cn(
          rowHeightClass
        )}
      />
    ))
  ) : (
    <TableRow>
      <TableCell colSpan={columnsWithActions.length} className="p-0 border-0">
        {emptyState ? (
          emptyState
        ) : (
          <div className="h-24 flex items-center justify-center text-muted-foreground font-medium">
            {text('No records found.')}
          </div>
        )}
      </TableCell>
    </TableRow>
  )

  return (
    <div dir={dir} className="flex flex-col flex-1 min-h-0 relative min-w-0">
      <style jsx global>{`
        .crm-table-resizing {
          will-change: width;
        }
        .crm-table-resizing td,
        .crm-table-resizing th {
          will-change: width;
        }
        .crm-table-striped tbody tr:nth-child(even) {
          background-color: hsl(var(--muted) / 0.4) !important;
        }
        html.dark .crm-table-striped tbody tr:nth-child(even) {
          background-color: hsl(var(--muted) / 0.3) !important;
        }
        .crm-table-striped tbody tr:nth-child(even):hover {
          background-color: hsl(var(--muted) / 0.7) !important;
        }
        html.dark .crm-table-striped tbody tr:nth-child(even):hover {
          background-color: hsl(var(--muted) / 0.5) !important;
        }
        .crm-table-striped tbody tr:nth-child(even)[data-state="selected"] {
          background-color: hsl(var(--primary) / 0.05) !important;
        }
        .crm-table tbody tr:not(:last-child) td {
          border-bottom: 1px solid hsl(var(--border));
        }
      `}</style>

      <div
        className="flex-1 overflow-auto relative border-t border-border min-w-0"
      >
        <div>
        <table
          className={cn(
            "caption-bottom text-sm border-separate border-spacing-0 crm-table",
            resizingCol && "crm-table-resizing",
            tableSettings?.zebraStriping && "crm-table-striped"
          )}
          style={{ width: '100%', tableLayout: 'fixed' }}
        >
          <colgroup>
            {table.getVisibleLeafColumns().map((col) => (
              <col
                key={col.id}
                style={col.id === "select" ? { width: "48px" } : undefined}
              />
            ))}
          </colgroup>
          <TableHeader className="sticky top-0 z-20 border-b border-border">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="bg-muted hover:bg-muted h-11 border-b-border">
                {headerGroup.headers.map((header) => {
                  const w = header.column.id === "select" ? (columnWidths[header.column.id] || 48) : columnWidths[header.column.id]
                  return (
                    <TableHead
                      key={header.id}
                      style={w ? { width: w, minWidth: w, maxWidth: w } : undefined}
                      className={cn(
                        "text-[11px] font-semibold text-muted-foreground tracking-wider uppercase h-11 border-b border-border bg-muted relative group/th",
                        header.column.id === "select" ? "px-0 text-center w-[48px]" : "px-4"
                      )}
                    >
                      {header.isPlaceholder
                        ? null
                        : header.column.getCanSort() ? (
                          <div
                            className="flex items-center gap-1.5 cursor-pointer select-none"
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            <span className={cn(
                              "transition-colors",
                              header.column.getIsSorted() ? "text-foreground" : "group-hover/th:text-foreground"
                            )}>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </span>
                            <span className={cn(
                              "transition-opacity",
                              header.column.getIsSorted() ? "opacity-100" : "opacity-0 group-hover/th:opacity-40"
                            )}>
                              {header.column.getIsSorted() === 'asc'
                                ? <ChevronUp className="w-3 h-3" />
                                : header.column.getIsSorted() === 'desc'
                                  ? <ChevronDown className="w-3 h-3" />
                                  : <ChevronsUpDown className="w-3 h-3" />
                              }
                            </span>
                          </div>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )
                      }
                      {header.column.getCanResize() && (
                        <div
                          onMouseDown={(e) => handleResizeStart(header.column.id, e)}
                          onTouchStart={(e) => handleResizeStart(header.column.id, e)}
                          className={cn(
                            "absolute end-0 top-0 h-full w-[6px] cursor-col-resize touch-none select-none z-10",
                            "hover:bg-primary/60 transition-colors",
                            resizingCol === header.column.id && "bg-primary opacity-100"
                          )}
                        />
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={columnsWithActions.length} className="h-24 text-center">
                  <div className="flex items-center justify-center gap-2 text-muted-foreground">
                    <Loader2 className="animate-spin h-5 w-5 text-primary" />
                    <span>{text('Loading...')}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              tableBodyContent
            )}
          </TableBody>
        </table>
        </div>
      </div>

      {/* Full-width footer slot (e.g. bulk actions) — sits directly above the pagination */}
      {footerToolbar}

      {/* Standardized CRM Pagination */}
      {serverPagination ? (
        <Pagination
          pageIndex={serverPagination.page - 1}
          pageSize={serverPagination.pageSize}
          totalRows={serverPagination.total}
          canPreviousPage={serverPagination.page > 1}
          canNextPage={serverPagination.page < Math.max(1, Math.ceil(serverPagination.total / (serverPagination.pageSize || 1)))}
          onPreviousPage={() => serverPagination.onPageChange(serverPagination.page - 1)}
          onNextPage={() => serverPagination.onPageChange(serverPagination.page + 1)}
          onGoToPage={(index) => serverPagination.onPageChange(index + 1)}
          onSetPageSize={serverPagination.onPageSizeChange}
          language={language}
          dir={dir}
        />
      ) : !isInfinite ? (
        <Pagination
          pageIndex={table.getState().pagination.pageIndex}
          pageSize={table.getState().pagination.pageSize}
          totalRows={totalFilteredRows.length}
          canPreviousPage={table.getCanPreviousPage()}
          canNextPage={table.getCanNextPage()}
          onPreviousPage={() => table.previousPage()}
          onNextPage={() => table.nextPage()}
          onSetPageSize={(size) => table.setPageSize(size)}
          language={language}
          dir={dir}
        />
      ) : (
        <div className="flex items-center justify-between px-6 py-3 border-t border-border z-20 shrink-0">
          <div className="text-xs text-muted-foreground font-medium">
            {text('Showing {count} records', { count: totalFilteredRows.length })}
          </div>
        </div>
      )}
    </div>
  )
}

export const CrmDataTable = React.memo(CrmDataTableInner) as typeof CrmDataTableInner
