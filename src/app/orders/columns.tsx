'use client'

import * as React from 'react'
import Link from 'next/link'
import type { ColumnDef } from '@tanstack/react-table'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { CrmDateCell } from '@/components/crm/CrmDateCell'
import { codeLabel, displayText, formatCount } from '@/lib/application-i18n'
import { getBadgeClasses } from '@/lib/badge-colors'
import { formatOrderMoney } from '@/lib/order-format'
import type { Order } from '@/lib/types/crm'
import { cn } from '@/lib/utils'
import { Building2, Check, Edit2, ExternalLink, User, X } from 'lucide-react'

interface OrderTableMeta {
  editingCell?: { rowIndex: number; columnId: string; value: string } | null
  setEditingCell?: (cell: { rowIndex: number; columnId: string; value: string } | null) => void
  onUpdateCell?: (row: Order, columnId: string, value: string | number | boolean | null) => Promise<void>
  onRowClick?: (row: Order) => void
}

export interface CreateOrderColumnsOptions {
  language?: string
  dir?: 'ltr' | 'rtl'
  text?: (key: string, params?: Record<string, string | number>) => string
  canEdit?: boolean
  selectedIds?: Set<string>
  onToggleRow?: (id: string) => void
  onToggleAll?: (checked: boolean) => void
  onOpenOrder?: (order: Order) => void
  onOpenContact?: (contactId: string) => void
  onOpenCompany?: (companyId: string) => void
  onOpenDeal?: (dealId: string) => void
}

const ORDER_STATUS_ENGLISH: Record<string, string> = {
  draft: 'Draft',
  confirmed: 'Confirmed',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
}

const ORDER_STAGE_ENGLISH: Record<string, string> = {
  new: 'New',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

function statusBadgeClass(status?: string | null): string {
  const key = (status ?? 'draft').toLowerCase()
  return getBadgeClasses('order_status', key, 'tinted')
}

function stageBadgeClass(stage?: string | null): string {
  const key = (stage ?? 'new').toLowerCase()
  return getBadgeClasses('order_stage', key, 'tinted')
}

export function createOrderColumns(options: CreateOrderColumnsOptions = {}): ColumnDef<Order>[] {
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
      id: 'order_number',
      accessorKey: 'order_number',
      header: text('Order number'),
      enableSorting: true,
      size: 135,
      cell: ({ row }) => {
        const order = row.original
        return (
          <Link
            href={`/orders/${order.id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-[13px] font-semibold text-primary hover:underline tabular-nums"
          >
            <bdi>{order.order_number || `#${order.id.slice(0, 8)}`}</bdi>
          </Link>
        )
      },
    },
    {
      id: 'title',
      accessorKey: 'title',
      header: text('Order name'),
      enableSorting: true,
      size: 240,
      cell: ({ row, table }) => {
        const order = row.original
        const meta = table.options.meta as OrderTableMeta | undefined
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
                    if (nextVal && nextVal !== (order.title || '')) {
                      await meta.onUpdateCell?.(order, 'title', nextVal)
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
                  if (nextVal && nextVal !== (order.title || '')) {
                    await meta.onUpdateCell?.(order, 'title', nextVal)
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

        const displayTitle = order.title?.trim() || order.order_number || text('Order')
        return (
          <div className="flex items-center justify-between gap-2 group/cell min-w-[160px]">
            {options.onOpenOrder ? (
              <button
                type="button"
                dir="auto"
                onClick={(e) => {
                  e.stopPropagation()
                  options.onOpenOrder?.(order)
                }}
                className="text-start font-medium text-[13px] text-foreground hover:text-primary hover:underline truncate"
              >
                <bdi>{displayTitle}</bdi>
              </button>
            ) : (
              <Link
                href={`/orders/${order.id}`}
                dir="auto"
                onClick={(e) => e.stopPropagation()}
                className="font-medium text-[13px] text-foreground hover:text-primary hover:underline truncate"
              >
                <bdi>{displayTitle}</bdi>
              </Link>
            )}
            <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover/cell:opacity-100 transition-opacity">
              <Link
                href={`/orders/${order.id}`}
                aria-label={text('Open order')}
                onClick={(e) => e.stopPropagation()}
                className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-muted"
              >
                <ExternalLink className="h-3 w-3" />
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
                      value: order.title || '',
                    })
                  }}
                  className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted"
                >
                  <Edit2 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        )
      },
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: text('Status'),
      enableSorting: true,
      size: 130,
      cell: ({ row }) => {
        const status = (row.original.status || 'draft').toLowerCase()
        return (
          <Badge variant="secondary" className={cn('text-[11px] font-medium border-0', statusBadgeClass(status))}>
            {codeLabel(language, `order.status.${status}`, ORDER_STATUS_ENGLISH[status] ?? status)}
          </Badge>
        )
      },
    },
    {
      id: 'stage',
      accessorKey: 'stage',
      header: text('Stage'),
      enableSorting: true,
      size: 130,
      cell: ({ row }) => {
        const stage = (row.original.stage || 'new').toLowerCase()
        return (
          <Badge variant="secondary" className={cn('text-[11px] font-medium border-0', stageBadgeClass(stage))}>
            {codeLabel(language, `order.stage.${stage}`, ORDER_STAGE_ENGLISH[stage] ?? stage)}
          </Badge>
        )
      },
    },
    {
      id: 'total',
      accessorKey: 'total',
      header: text('Total'),
      enableSorting: true,
      size: 135,
      cell: ({ row }) => {
        const o = row.original
        return (
          <span className="text-[13px] font-semibold tabular-nums text-foreground">
            <bdi>{formatOrderMoney(o.total, o.currency, o.currency_minor_unit)}</bdi>
          </span>
        )
      },
    },
    {
      id: 'subtotal',
      accessorKey: 'subtotal',
      header: text('Subtotal'),
      enableSorting: true,
      size: 120,
      cell: ({ row }) => {
        const o = row.original
        return (
          <span className="text-[12.5px] tabular-nums text-muted-foreground">
            <bdi>{formatOrderMoney(o.subtotal, o.currency, o.currency_minor_unit)}</bdi>
          </span>
        )
      },
    },
    {
      id: 'currency',
      accessorKey: 'currency',
      header: text('Currency'),
      enableSorting: true,
      size: 95,
      cell: ({ row }) => (
        <span className="text-[12.5px] font-medium text-muted-foreground">
          <bdi>{row.original.currency || 'USD'}</bdi>
        </span>
      ),
    },
    {
      id: 'order_date',
      accessorKey: 'order_date',
      header: text('Order date'),
      enableSorting: true,
      size: 130,
      cell: ({ row }) =>
        row.original.order_date ? (
          <span className="text-[12.5px] tabular-nums text-muted-foreground">
            <bdi>{row.original.order_date}</bdi>
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        ),
    },
    {
      id: 'due_date',
      accessorKey: 'due_date',
      header: text('Due date'),
      enableSorting: true,
      size: 130,
      cell: ({ row }) =>
        row.original.due_date ? (
          <span className="text-[12.5px] tabular-nums text-muted-foreground">
            <bdi>{row.original.due_date}</bdi>
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        ),
    },
    {
      id: 'payment_terms',
      accessorKey: 'payment_terms',
      header: text('Payment terms'),
      enableSorting: true,
      size: 130,
      cell: ({ row }) =>
        row.original.payment_terms ? (
          <span dir="auto" className="text-[12.5px] text-foreground truncate block max-w-[140px]">
            {row.original.payment_terms}
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        ),
    },
    {
      id: 'source',
      accessorKey: 'source',
      header: text('Source'),
      enableSorting: true,
      size: 120,
      cell: ({ row }) =>
        row.original.source ? (
          <span dir="auto" className="text-[12.5px] text-muted-foreground truncate block max-w-[130px]">
            {row.original.source}
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        ),
    },
    {
      id: 'contact',
      accessorKey: 'contact_id',
      header: text('Contact'),
      enableSorting: true,
      size: 165,
      cell: ({ row }) => {
        const contact = row.original.contact
        if (!contact?.id) return <span className="text-muted-foreground/50">—</span>
        return options.onOpenContact ? (
          <button
            type="button"
            dir="auto"
            onClick={(e) => {
              e.stopPropagation()
              options.onOpenContact?.(contact.id)
            }}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-primary hover:underline truncate max-w-[160px]"
          >
            <User className="h-3 w-3 shrink-0" />
            <span className="truncate"><bdi>{contact.name}</bdi></span>
          </button>
        ) : (
          <Link
            href={`/contacts/${contact.id}`}
            dir="auto"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-primary hover:underline truncate max-w-[160px]"
          >
            <User className="h-3 w-3 shrink-0" />
            <span className="truncate"><bdi>{contact.name}</bdi></span>
          </Link>
        )
      },
    },
    {
      id: 'company',
      accessorKey: 'company_id',
      header: text('Company'),
      enableSorting: true,
      size: 165,
      cell: ({ row }) => {
        const company = row.original.company
        if (!company?.id) return <span className="text-muted-foreground/50">—</span>
        return options.onOpenCompany ? (
          <button
            type="button"
            dir="auto"
            onClick={(e) => {
              e.stopPropagation()
              options.onOpenCompany?.(company.id)
            }}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-primary hover:underline truncate max-w-[160px]"
          >
            <Building2 className="h-3 w-3 shrink-0" />
            <span className="truncate"><bdi>{company.name}</bdi></span>
          </button>
        ) : (
          <Link
            href={`/companies/${company.id}`}
            dir="auto"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-primary hover:underline truncate max-w-[160px]"
          >
            <Building2 className="h-3 w-3 shrink-0" />
            <span className="truncate"><bdi>{company.name}</bdi></span>
          </Link>
        )
      },
    },
    {
      id: 'deal',
      accessorKey: 'deal_id',
      header: text('Deal'),
      enableSorting: false,
      size: 155,
      cell: ({ row }) => {
        const deal = row.original.deal
        if (!deal?.id) return <span className="text-muted-foreground/50">—</span>
        return options.onOpenDeal ? (
          <button
            type="button"
            dir="auto"
            onClick={(e) => {
              e.stopPropagation()
              options.onOpenDeal?.(deal.id)
            }}
            className="text-[12.5px] text-primary hover:underline truncate block max-w-[150px]"
          >
            <bdi>{deal.name}</bdi>
          </button>
        ) : (
          <Link
            href={`/deals/${deal.id}`}
            dir="auto"
            onClick={(e) => e.stopPropagation()}
            className="text-[12.5px] text-primary hover:underline truncate block max-w-[150px]"
          >
            <bdi>{deal.name}</bdi>
          </Link>
        )
      },
    },
    {
      id: 'line_items_count',
      accessorFn: (row) => row.line_items?.length ?? 0,
      header: text('Line items'),
      enableSorting: false,
      size: 100,
      cell: ({ row }) => (
        <span className="text-[12.5px] tabular-nums text-muted-foreground">
          {formatCount(language, row.original.line_items?.length ?? 0)}
        </span>
      ),
    },
    {
      id: 'owner',
      accessorKey: 'owner_id',
      header: text('Owner'),
      enableSorting: true,
      size: 165,
      cell: ({ row }) => {
        const owner = row.original.owner
        const ownerName = owner
          ? `${owner.first_name ?? ''} ${owner.last_name ?? ''}`.trim() || owner.id
          : row.original.owner_name
        if (!ownerName) {
          return <span className="text-[12.5px] text-muted-foreground/60">{text('Unassigned')}</span>
        }
        return (
          <div className="flex items-center gap-2 min-w-0">
            <Avatar className="h-5 w-5 shrink-0">
              {owner?.avatar_url && <AvatarImage src={owner.avatar_url} alt={ownerName} />}
              <AvatarFallback className="text-[10px]">{ownerName.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <span dir="auto" className="text-[12.5px] text-foreground truncate">
              <bdi>{ownerName}</bdi>
            </span>
          </div>
        )
      },
    },
    {
      id: 'closed_at',
      accessorKey: 'closed_at',
      header: text('Closed At'),
      enableSorting: true,
      size: 150,
      cell: ({ row }) => <CrmDateCell date={row.original.closed_at} language={language} />,
    },
    {
      id: 'created_at',
      accessorKey: 'created_at',
      header: text('Create date'),
      enableSorting: true,
      size: 150,
      cell: ({ row }) => <CrmDateCell date={row.original.created_at} language={language} />,
    },
    {
      id: 'updated_at',
      accessorKey: 'updated_at',
      header: text('Last updated'),
      enableSorting: true,
      size: 150,
      cell: ({ row }) => <CrmDateCell date={row.original.updated_at} language={language} />,
    },
  ]
}
