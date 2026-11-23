'use client'

import * as React from 'react'
import Link from 'next/link'
import type { ColumnDef } from '@tanstack/react-table'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CrmDateCell } from '@/components/crm/CrmDateCell'
import { displayText } from '@/lib/application-i18n'
import type { CallRecord } from '@/lib/types/crm'
import { cn } from '@/lib/utils'
import {
  Building2,
  Check,
  Edit2,
  ExternalLink,
  Link2,
  PhoneIncoming,
  PhoneOutgoing,
  User,
  X,
} from 'lucide-react'

interface CallTableMeta {
  editingCell?: { rowIndex: number; columnId: string; value: string } | null
  setEditingCell?: (cell: { rowIndex: number; columnId: string; value: string } | null) => void
  onUpdateCell?: (row: CallRecord, columnId: string, value: string | number | boolean | null) => Promise<void>
  onRowClick?: (row: CallRecord) => void
}

export interface CreateCallColumnsOptions {
  language?: string
  dir?: 'ltr' | 'rtl'
  text?: (key: string, params?: Record<string, string | number>) => string
  canEdit?: boolean
  selectedIds?: Set<string>
  onToggleRow?: (id: string) => void
  onToggleAll?: (checked: boolean) => void
  onOpenCall?: (call: CallRecord) => void
  onOpenContact?: (contactId: string) => void
  onOpenCompany?: (companyId: string) => void
}

function normalizeDirectionKey(value?: string | null): 'inbound' | 'outbound' {
  const lower = (value ?? '').trim().toLowerCase()
  return lower === 'inbound' || lower === 'incoming' || lower === 'in' ? 'inbound' : 'outbound'
}

function normalizeOutcomeKey(value?: string | null): string | null {
  if (!value || !value.trim()) return null
  const lower = value.trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (lower === 'left_voicemail') return 'left_voicemail'
  return lower
}

function outcomeToneClass(outcomeKey: string | null): string {
  switch (outcomeKey) {
    case 'connected':
    case 'resolved':
      return 'bg-status-success/10 text-status-success border-status-success/20'
    case 'busy':
    case 'no_answer':
    case 'wrong_number':
      return 'bg-status-danger/10 text-status-danger border-status-danger/20'
    case 'voicemail':
    case 'left_voicemail':
      return 'bg-badge-warning-bg text-badge-warning-text border-border'
    default:
      return 'bg-muted text-muted-foreground border-border'
  }
}

export function createCallColumns(options: CreateCallColumnsOptions = {}): ColumnDef<CallRecord>[] {
  const language = options.language ?? 'en'
  const text =
    options.text ??
    ((key: string, params?: Record<string, string | number>) => displayText({ language }, key, params))
  const canEdit = options.canEdit ?? false

  return [
    {
      id: 'select',
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && 'indeterminate')
            }
            onCheckedChange={(value) => {
              const next = !!value
              table.toggleAllPageRowsSelected(next)
              options.onToggleAll?.(next)
            }}
            aria-label={text('Select all rows')}
            className="translate-y-[2px]"
          />
        </div>
      ),
      cell: ({ row }) => {
        const checked = options.selectedIds
          ? options.selectedIds.has(row.original.id)
          : row.getIsSelected()
        return (
          <div className="flex items-center justify-center">
            <Checkbox
              checked={checked}
              onCheckedChange={(value) => {
                row.toggleSelected(!!value)
                options.onToggleRow?.(row.original.id)
              }}
              aria-label={text('Select row')}
              onClick={(e) => e.stopPropagation()}
              className="translate-y-[2px]"
            />
          </div>
        )
      },
      enableSorting: false,
      enableHiding: false,
      size: 40,
      minSize: 40,
    },
    {
      id: 'title',
      accessorKey: 'title',
      header: text('Call title'),
      enableSorting: true,
      size: 240,
      cell: ({ row, table }) => {
        const call = row.original
        const meta = table.options.meta as CallTableMeta | undefined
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
                    if (nextVal && nextVal !== (call.title || '')) {
                      await meta.onUpdateCell?.(call, 'title', nextVal)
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
                  if (nextVal && nextVal !== (call.title || '')) {
                    await meta.onUpdateCell?.(call, 'title', nextVal)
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

        const displayTitle = call.title?.trim() || text('Call')
        return (
          <div className="flex items-center justify-between gap-2 group/cell min-w-[160px]">
            {options.onOpenCall ? (
              <button
                type="button"
                dir="auto"
                onClick={(e) => {
                  e.stopPropagation()
                  options.onOpenCall?.(call)
                }}
                className="font-medium text-foreground hover:text-primary hover:underline truncate text-start"
              >
                {displayTitle}
              </button>
            ) : (
              <Link
                href={`/calls/${call.id}`}
                onClick={(e) => e.stopPropagation()}
                dir="auto"
                className="font-medium text-foreground hover:text-primary hover:underline truncate"
              >
                {displayTitle}
              </Link>
            )}
            {canEdit && (
              <button
                type="button"
                aria-label={text('Edit title')}
                onClick={(e) => {
                  e.stopPropagation()
                  meta?.setEditingCell?.({
                    rowIndex: row.index,
                    columnId: 'title',
                    value: call.title || '',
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
      id: 'call_direction',
      accessorKey: 'call_direction',
      header: text('Direction'),
      enableSorting: true,
      cell: ({ row }) => {
        const key = normalizeDirectionKey(row.original.call_direction)
        const isInbound = key === 'inbound'
        return (
          <div className="flex items-center gap-1.5">
            {isInbound ? (
              <PhoneIncoming className="h-3.5 w-3.5 text-status-success shrink-0" />
            ) : (
              <PhoneOutgoing className="h-3.5 w-3.5 text-primary shrink-0" />
            )}
            <Badge
              variant="outline"
              className={cn(
                'text-xs font-medium',
                isInbound
                  ? 'bg-status-success/10 text-status-success border-status-success/20'
                  : 'bg-primary/10 text-primary border-primary/20'
              )}
            >
              {text(key)}
            </Badge>
          </div>
        )
      },
    },
    {
      id: 'call_outcome',
      accessorKey: 'call_outcome',
      header: text('Call outcome'),
      enableSorting: true,
      cell: ({ row }) => {
        const outcomeKey = normalizeOutcomeKey(row.original.call_outcome)
        if (!outcomeKey) return <span className="text-muted-foreground">--</span>
        return (
          <Badge variant="outline" className={cn('text-xs font-normal', outcomeToneClass(outcomeKey))}>
            {text(outcomeKey)}
          </Badge>
        )
      },
    },
    {
      id: 'call_duration',
      accessorKey: 'call_duration',
      header: text('Call duration'),
      enableSorting: true,
      cell: ({ row }) => {
        const duration = row.original.call_duration
        if (!duration) return <span className="text-muted-foreground">--</span>
        return (
          <span className="text-[13px] text-muted-foreground tabular-nums">
            <bdi dir="ltr">{duration}</bdi>
          </span>
        )
      },
    },
    {
      id: 'phone_number',
      accessorFn: (row) =>
        row.phone_number ||
        row.contact?.phone ||
        row.contact?.mobile_phone ||
        row.contact?.whatsapp_phone ||
        '',
      header: text('Phone number'),
      enableSorting: false,
      cell: ({ row }) => {
        const contact = row.original.contact
        const phone =
          row.original.phone_number ||
          contact?.phone ||
          contact?.mobile_phone ||
          contact?.whatsapp_phone
        if (!phone) return <span className="text-muted-foreground">--</span>
        return (
          <a
            href={`tel:${phone}`}
            dir="ltr"
            onClick={(e) => e.stopPropagation()}
            className="text-[13px] text-primary hover:underline font-medium inline-block"
          >
            <bdi dir="ltr">{phone}</bdi>
          </a>
        )
      },
    },
    {
      id: 'recording_url',
      accessorFn: (row) => row.recording_url ?? row.call_recording_url ?? '',
      header: text('Recording'),
      enableSorting: false,
      cell: ({ row }) => {
        const url = row.original.recording_url ?? row.original.call_recording_url
        if (!url) return <span className="text-muted-foreground">--</span>
        const safe = url.startsWith('http://') || url.startsWith('https://')
        if (!safe) return <span className="text-muted-foreground">--</span>
        return (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <Link2 className="h-3 w-3 shrink-0" />
            <span>{text('Listen to recording')}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        )
      },
    },
    {
      id: 'contact',
      accessorFn: (row) =>
        row.contact?.name ||
        `${row.contact?.first_name || ''} ${row.contact?.last_name || ''}`.trim() ||
        '',
      header: text('Contact'),
      enableSorting: false,
      cell: ({ row }) => {
        const contact = row.original.contact
        if (!contact?.id) return <span className="text-muted-foreground">--</span>
        const label =
          contact.name ||
          `${contact.first_name || ''} ${contact.last_name || ''}`.trim() ||
          contact.email ||
          contact.id
        if (options.onOpenContact) {
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                options.onOpenContact?.(contact.id)
              }}
              className="inline-flex items-center gap-1 max-w-[160px]"
            >
              <Badge variant="secondary" className="font-normal truncate gap-1">
                <User className="h-3 w-3 shrink-0" />
                <span className="truncate">{label}</span>
              </Badge>
            </button>
          )
        }
        return (
          <Link
            href={`/contacts/${contact.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 max-w-[160px]"
          >
            <Badge variant="secondary" className="font-normal truncate gap-1">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{label}</span>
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
        if (options.onOpenCompany) {
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                options.onOpenCompany?.(company.id)
              }}
              className="inline-flex items-center gap-1 max-w-[160px]"
            >
              <Badge variant="secondary" className="font-normal truncate gap-1">
                <Building2 className="h-3 w-3 shrink-0" />
                <span className="truncate">{company.name}</span>
              </Badge>
            </button>
          )
        }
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
      id: 'owner',
      accessorFn: (row) =>
        `${row.owner?.first_name || ''} ${row.owner?.last_name || ''}`.trim(),
      header: text('Activity assigned to'),
      enableSorting: true,
      cell: ({ row }) => {
        const owner = row.original.owner
        if (!owner) {
          return <span className="text-[13px] text-muted-foreground">{text('Unassigned')}</span>
        }
        const fullName = `${owner.first_name || ''} ${owner.last_name || ''}`.trim()
        return (
          <div className="flex items-center gap-2">
            <Avatar className="h-5 w-5 border border-border">
              <AvatarImage src={owner.avatar_url || ''} />
              <AvatarFallback className="text-[10px] bg-muted">
                {owner.first_name?.[0] || 'U'}
              </AvatarFallback>
            </Avatar>
            <span className="text-[13px] text-muted-foreground truncate max-w-[140px]">
              {fullName || text('Unassigned')}
            </span>
          </div>
        )
      },
    },
    {
      id: 'call_at',
      accessorKey: 'call_at',
      header: text('Activity date'),
      enableSorting: true,
      cell: ({ row }) => (
        <CrmDateCell
          date={row.original.call_at || row.original.created_at}
          language={language}
          showTime
        />
      ),
    },
    {
      id: 'created_at',
      accessorKey: 'created_at',
      header: text('Create date'),
      enableSorting: true,
      cell: ({ row }) => <CrmDateCell date={row.original.created_at} language={language} showTime />,
    },
  ]
}

export const columns: ColumnDef<CallRecord>[] = createCallColumns()
