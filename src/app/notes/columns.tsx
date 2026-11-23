'use client'

import * as React from 'react'
import Link from 'next/link'
import { ColumnDef } from '@tanstack/react-table'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { CrmDateCell } from '@/components/crm/CrmDateCell'
import type { Note } from '@/lib/types/crm'
import { Building2, Check, Edit2, TrendingUp, User, X } from 'lucide-react'

interface NoteTableMeta {
  editingCell?: { rowIndex: number; columnId: string; value: string } | null
  setEditingCell?: (cell: { rowIndex: number; columnId: string; value: string } | null) => void
  onUpdateCell?: (row: Note, columnId: string, value: string | number | boolean | null) => Promise<void>
  onRowClick?: (row: Note) => void
}

export function buildNoteColumns(options: {
  text: (key: string, params?: Record<string, string | number>) => string
  language: string
  canEdit: boolean
}): ColumnDef<Note>[] {
  const { text, language, canEdit } = options

  return [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={text('Select all rows')}
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={text('Select row')}
          onClick={(e) => e.stopPropagation()}
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
      minSize: 40,
    },
    {
      id: 'title',
      accessorKey: 'title',
      header: text('Note title'),
      enableSorting: true,
      size: 260,
      cell: ({ row, table }) => {
        const note = row.original
        const meta = table.options.meta as NoteTableMeta | undefined
        const isEditing =
          meta?.editingCell?.rowIndex === row.index && meta?.editingCell?.columnId === 'title'

        if (isEditing && meta?.editingCell) {
          return (
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <Input
                value={meta.editingCell.value}
                onChange={(e) =>
                  meta.setEditingCell?.({
                    rowIndex: row.index,
                    columnId: 'title',
                    value: e.target.value,
                  })
                }
                onKeyDown={async (e) => {
                  if (e.key === 'Enter') {
                    const nextVal = meta.editingCell?.value.trim() ?? ''
                    meta.setEditingCell?.(null)
                    if (nextVal && nextVal !== (note.title || '')) {
                      await meta.onUpdateCell?.(note, 'title', nextVal)
                    }
                  } else if (e.key === 'Escape') {
                    meta.setEditingCell?.(null)
                  }
                }}
                autoFocus
                className="h-7 text-xs px-2"
              />
              <button
                type="button"
                aria-label={text('Save')}
                onClick={async () => {
                  const nextVal = meta.editingCell?.value.trim() ?? ''
                  meta.setEditingCell?.(null)
                  if (nextVal && nextVal !== (note.title || '')) {
                    await meta.onUpdateCell?.(note, 'title', nextVal)
                  }
                }}
                className="p-1 rounded text-status-success hover:bg-muted"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label={text('Cancel')}
                onClick={() => meta.setEditingCell?.(null)}
                className="p-1 rounded text-muted-foreground hover:bg-muted"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        }

        const displayTitle = note.title?.trim() || text('Untitled note')
        return (
          <div className="flex items-center justify-between gap-2 group/cell min-w-[160px]">
            <Link
              href={`/notes/${note.id}`}
              onClick={(e) => e.stopPropagation()}
              dir="auto"
              className="font-medium text-foreground hover:text-primary hover:underline truncate"
            >
              {displayTitle}
            </Link>
            {canEdit && (
              <button
                type="button"
                aria-label={text('Edit title')}
                onClick={(e) => {
                  e.stopPropagation()
                  meta?.setEditingCell?.({
                    rowIndex: row.index,
                    columnId: 'title',
                    value: note.title || '',
                  })
                }}
                className="opacity-0 group-hover/cell:opacity-100 focus:opacity-100 p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-opacity shrink-0"
              >
                <Edit2 className="h-3 w-3" />
              </button>
            )}
          </div>
        )
      },
    },
    {
      id: 'plain_text',
      accessorFn: (row) => row.plain_text ?? '',
      header: text('Note content'),
      enableSorting: false,
      size: 300,
      cell: ({ row }) => {
        const raw =
          row.original.plain_text?.trim() ||
          row.original.content?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() ||
          ''
        if (!raw) return <span className="text-muted-foreground">--</span>
        return (
          <span dir="auto" className="text-xs text-muted-foreground line-clamp-2 max-w-[320px]">
            {raw}
          </span>
        )
      },
    },
    {
      id: 'contact',
      accessorFn: (row) => row.contact?.name ?? '',
      header: text('Contact'),
      enableSorting: false,
      cell: ({ row }) => {
        const contact = row.original.contact
        if (!contact?.id) return <span className="text-muted-foreground">--</span>
        return (
          <Link
            href={`/contacts/${contact.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 max-w-[160px]"
          >
            <Badge variant="secondary" className="font-normal truncate gap-1">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{contact.name}</span>
            </Badge>
          </Link>
        )
      },
    },
    {
      id: 'company',
      accessorFn: (row) => row.company?.name ?? '',
      header: text('Company'),
      enableSorting: false,
      cell: ({ row }) => {
        const company = row.original.company
        if (!company?.id) return <span className="text-muted-foreground">--</span>
        return (
          <Link
            href={`/companies/${company.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 max-w-[160px]"
          >
            <Badge variant="secondary" className="font-normal truncate gap-1">
              <Building2 className="h-3 w-3 shrink-0" />
              <span className="truncate">{company.name}</span>
            </Badge>
          </Link>
        )
      },
    },
    {
      id: 'deal',
      accessorFn: (row) => row.deal?.name ?? '',
      header: text('Deal'),
      enableSorting: false,
      cell: ({ row }) => {
        const deal = row.original.deal
        if (!deal?.id) return <span className="text-muted-foreground">--</span>
        return (
          <Link
            href={`/deals/${deal.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 max-w-[160px]"
          >
            <Badge variant="secondary" className="font-normal truncate gap-1">
              <TrendingUp className="h-3 w-3 shrink-0" />
              <span className="truncate">{deal.name}</span>
            </Badge>
          </Link>
        )
      },
    },
    {
      id: 'owner',
      accessorFn: (row) =>
        row.owner ? `${row.owner.first_name || ''} ${row.owner.last_name || ''}`.trim() : '',
      header: text('Owner'),
      enableSorting: true,
      cell: ({ row }) => {
        const owner = row.original.owner
        if (!owner) {
          return <span className="text-xs text-muted-foreground">{text('Unassigned')}</span>
        }
        const fullName = `${owner.first_name || ''} ${owner.last_name || ''}`.trim()
        const initials = `${owner.first_name?.[0] || ''}${owner.last_name?.[0] || ''}`.toUpperCase() || '?'
        return (
          <div className="flex items-center gap-2">
            <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center shrink-0">
              {initials}
            </span>
            <span className="text-xs text-foreground truncate max-w-[130px]">{fullName}</span>
          </div>
        )
      },
    },
    {
      id: 'author',
      accessorFn: (row) =>
        row.author ? `${row.author.first_name || ''} ${row.author.last_name || ''}`.trim() : '',
      header: text('Author'),
      enableSorting: false,
      cell: ({ row }) => {
        const author = row.original.author
        if (!author) return <span className="text-xs text-muted-foreground">{text('System')}</span>
        const fullName = `${author.first_name || ''} ${author.last_name || ''}`.trim()
        return <span className="text-xs text-foreground truncate max-w-[130px]">{fullName}</span>
      },
    },
    {
      id: 'created_at',
      accessorKey: 'created_at',
      header: text('Create date'),
      enableSorting: true,
      cell: ({ row }) => <CrmDateCell date={row.original.created_at} language={language} />,
    },
    {
      id: 'updated_at',
      accessorKey: 'updated_at',
      header: text('Last modified date'),
      enableSorting: true,
      cell: ({ row }) => <CrmDateCell date={row.original.updated_at} language={language} />,
    },
  ]
}
