"use client"

import * as React from "react"
import {
  flexRender,
  Row,
} from "@tanstack/react-table"
import {
  TableCell,
  TableRow,
} from "@/components/ui/table"
import { ChevronDown, Search } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

export type TableOption = string | { value: string; label: string; badgeColor?: string; color?: string };

/**
 * The open cell editor. `rowKey` is the record's own id when the row has one: the editor follows that
 * record when the rows are re-read or re-ordered, instead of staying on a row position that may now
 * hold another record. Column cells that open their own editor (calls, notes, orders) still address
 * it by `rowIndex` alone.
 */
export interface EditingCell {
  rowIndex: number
  columnId: string
  value: string
  rowKey?: string
  /** The stored value when the editor opened; a different value now means someone saved meanwhile. */
  startValue?: string
  /** Set when the last save was refused: the reason, and the draft it refused. */
  error?: string
  failedValue?: string
}

/** The record id a row carries, if any. */
export function rowKeyOf(original: unknown): string | undefined {
  const id = (original as { id?: unknown } | null | undefined)?.id
  return typeof id === "string" || typeof id === "number" ? String(id) : undefined
}

function sameCell(a: EditingCell, b: EditingCell) {
  return a.columnId === b.columnId && (a.rowKey !== undefined ? a.rowKey === b.rowKey : a.rowIndex === b.rowIndex)
}

interface DataTableRowProps<TData> extends CrmDisplayProps {
  row: Row<TData>
  /** Invalidates React.memo when caller-supplied column cell closures change. */
  columnsRef?: unknown
  isSelected: boolean
  onRowClick?: (item: TData) => void
  editingCell: EditingCell | null
  setEditingCell: React.Dispatch<React.SetStateAction<EditingCell | null>>
  onUpdateCellRef: React.MutableRefObject<
    ((row: TData, columnId: string, value: string | number | boolean | null) => Promise<void>) | undefined
  >
  className?: string
  language?: string
  dir?: 'ltr' | 'rtl'
  /** False when the member may not edit this row: its cells offer no editor, whatever the column allows. */
  rowEditable?: boolean
}

function DataTableRowInner<TData>({
  row,
  isSelected,
  onRowClick,
  editingCell,
  setEditingCell,
  onUpdateCellRef,
  className,
  language,
  dir,
  rowEditable = true,
}: DataTableRowProps<TData>) {
  const [searchTerm, setSearchTerm] = React.useState("")
  const prevEditingCellIdRef = React.useRef<string | null>(null)
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params)
  const rowKey = rowKeyOf(row.original)
  const savingRef = React.useRef(false)

  const editingCellId = editingCell ? `${editingCell.rowKey ?? editingCell.rowIndex}-${editingCell.columnId}` : null
  if (editingCellId !== prevEditingCellIdRef.current) {
    prevEditingCellIdRef.current = editingCellId
    if (searchTerm) setSearchTerm("")
  }

  return (
    <TableRow
      data-state={isSelected && "selected"}
      className={cn(
        "group hover:bg-muted/40 border-b border-border/70 [&:last-child]:border-0 cursor-pointer transition-colors",
        isSelected && "bg-primary/5 hover:bg-primary/10"
      )}
    >
      {row.getVisibleCells().map((cell, cellIdx) => {
        const isEditing = editingCell !== null && editingCell.columnId === cell.column.id &&
          (editingCell.rowKey !== undefined ? editingCell.rowKey === rowKey : editingCell.rowIndex === row.index)
        const meta = cell.column.columnDef.meta
        const isEditable = Boolean(meta?.editable) && rowEditable
        const isFirstDataColumn = cellIdx === 1

        return (
          <TableCell
            key={cell.id}
            className={cn(
              "text-[13px] text-foreground truncate relative",
              cell.column.id === "select" ? "px-0" : "px-4",
              className,
              isEditable && !isEditing && "group/cell cursor-default hover:ring-1 hover:ring-inset hover:ring-primary/30 hover:bg-primary/[0.03]"
            )}
          >
            {isEditing ? (
              meta?.options ? (
                <div className="absolute inset-0 z-30 bg-background">
                  <DropdownMenu dir={dir} open={true} onOpenChange={(open) => !open && setEditingCell(null)}>
                    <DropdownMenuTrigger asChild>
                      <button className="w-full h-full text-start px-4 outline-none border-2 border-primary bg-background flex items-center justify-between">
                        <span className="truncate">{editingCell.value}</span>
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="min-w-[200px] z-[100] p-1 shadow-lg border-border">
                       <div className="flex items-center px-2 py-1.5 border-b border-border gap-2 mb-1">
                        <Search className="h-3.5 w-3.5 text-muted-foreground" />
                        <input
                          className="flex-1 bg-transparent border-none outline-none text-[13px] placeholder:text-muted-foreground h-6"
                          placeholder={text('Search options...')}
                          autoFocus
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          onKeyDown={(e) => e.stopPropagation()}
                        />
                      </div>
                      <div className="max-h-[250px] overflow-y-auto">
                        {(meta.options as TableOption[])
                          .filter(opt => {
                            const label = typeof opt === 'string' ? opt : opt.label
                            return label.toLowerCase().includes(searchTerm.toLowerCase())
                          })
                          .map((opt) => {
                            const val = typeof opt === 'string' ? opt : opt.value
                            const label = typeof opt === 'string'
                              ? opt.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
                              : opt.label
                            const badgeColor = typeof opt === 'string' ? undefined : opt.badgeColor
                            const optColor = typeof opt === 'string' ? undefined : opt.color

                            return (
                              <DropdownMenuItem
                                key={val}
                                className="py-2 px-2 cursor-pointer font-medium hover:bg-muted transition-colors"
                                onClick={async () => {
                                  if (val !== String(cell.getValue() || "")) {
                                    await onUpdateCellRef.current?.(row.original, cell.column.id, val)
                                  }
                                  setEditingCell(null)
                                }}
                              >
                                <div className="flex items-center gap-2 w-full">
                                  {optColor ? (
                                    <Badge className="font-bold rounded-full px-3 py-0.5 border-0 shadow-sm whitespace-nowrap" style={{ backgroundColor: optColor, color: "#fff" }}>
                                      {label}
                                    </Badge>
                                  ) : badgeColor ? (
                                    <Badge className={cn("font-bold rounded-full px-3 py-0.5 border-0 shadow-sm whitespace-nowrap", badgeColor)}>
                                      {label}
                                    </Badge>
                                  ) : (
                                    <span className="truncate">{label}</span>
                                  )}
                                  {val === String(cell.getValue() || "") && (
                                    <div className="ms-auto h-1.5 w-1.5 rounded-full bg-primary" />
                                  )}
                                </div>
                              </DropdownMenuItem>
                            )
                          })}
                        {(meta.options as TableOption[]).filter(opt => {
                          const label = typeof opt === 'string' ? opt : opt.label
                          return label.toLowerCase().includes(searchTerm.toLowerCase())
                        }).length === 0 && (
                            <div className="py-4 text-center text-[12px] text-muted-foreground">
                              {text('No options found')}
                            </div>
                          )}
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ) : (
                <TextCellEditor
                  editingCell={editingCell}
                  stored={String(cell.getValue() || "")}
                  text={text}
                  dir={dir}
                  onChange={(value) => setEditingCell(prev => prev && sameCell(prev, editingCell) ? { ...prev, value } : prev)}
                  onCancel={() => setEditingCell(null)}
                  onCommit={async (cause) => {
                    const draft = editingCell
                    const stored = String(cell.getValue() || "")
                    if (draft.value === stored) { setEditingCell(null); return }
                    // A refused draft is not sent again just because focus left it: the user retries with Enter.
                    if (cause === "blur" && draft.error !== undefined && draft.failedValue === draft.value) return
                    if (savingRef.current) return
                    savingRef.current = true
                    try {
                      await onUpdateCellRef.current?.(row.original, cell.column.id, draft.value)
                      setEditingCell(prev => prev && sameCell(prev, draft) ? null : prev)
                    } catch (error) {
                      // The page refused the save and said why; the draft stays in the cell for another try.
                      const reason = error instanceof Error ? error.message : ""
                      setEditingCell(prev => prev && sameCell(prev, draft) ? { ...prev, error: reason, failedValue: draft.value } : prev)
                    } finally {
                      savingRef.current = false
                    }
                  }}
                />
              )
            ) : (
              <>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                {isEditable && !isFirstDataColumn && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      const stored = String(cell.getValue() || "")
                      setEditingCell({ rowIndex: row.index, rowKey, columnId: cell.column.id, value: stored, startValue: stored })
                    }}
                    className="absolute end-2 top-1/2 -translate-y-1/2 opacity-0 group-hover/cell:opacity-100 transition-opacity cursor-pointer hover:bg-primary/10 rounded p-0.5"
                  >
                    <svg className="h-3 w-3 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                )}
              </>
            )}
          </TableCell>
        )
      })}
    </TableRow>
  )
}

interface TextCellEditorProps {
  editingCell: EditingCell
  /** The value stored for this cell now. */
  stored: string
  text: (value: string, params?: Record<string, string | number>) => string
  dir?: "ltr" | "rtl"
  onChange: (value: string) => void
  onCancel: () => void
  onCommit: (cause: "enter" | "blur") => Promise<void>
}

/**
 * The text editor of a cell. After a refused save it keeps the draft, marks itself invalid and says
 * beside the cell why, and — when someone else saved meanwhile — what is stored now, so saving again
 * is a choice made with the newer value in view.
 */
function TextCellEditor({ editingCell, stored, text, dir, onChange, onCancel, onCommit }: TextCellEditorProps) {
  const refused = editingCell.error !== undefined
  const changedMeanwhile = editingCell.startValue !== undefined && stored !== editingCell.startValue
  const notes: string[] = []
  if (refused) notes.push(editingCell.error || text("The change was not saved."))
  if (changedMeanwhile) notes.push(text("Saved value is now: {value}", { value: stored || "--" }))
  if (refused) notes.push(text("Press Enter to try again or Esc to discard."))
  const input = (
    <input
      autoFocus
      aria-invalid={refused || undefined}
      className={cn(
        "absolute inset-0 w-full h-full px-4 text-[13px] border-2 outline-none z-30 bg-background",
        refused ? "border-destructive" : "border-primary"
      )}
      value={editingCell.value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => { void onCommit("blur") }}
      onKeyDown={(e) => {
        if (e.key === "Enter") void onCommit("enter")
        if (e.key === "Escape") onCancel()
      }}
      onClick={(e) => e.stopPropagation()}
    />
  )
  if (notes.length === 0) return input
  return (
    <TooltipProvider>
      <Tooltip open>
        <TooltipTrigger asChild>{input}</TooltipTrigger>
        <TooltipContent side="bottom" align="start" dir={dir} className="max-w-sm flex-col items-start text-start">
          {notes.map((note) => <span key={note}>{note}</span>)}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export const DataTableRow = React.memo(DataTableRowInner) as typeof DataTableRowInner & { displayName: string }
DataTableRow.displayName = "DataTableRow"
