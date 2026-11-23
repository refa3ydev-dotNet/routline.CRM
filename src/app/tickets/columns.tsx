"use client"

import * as React from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Eye, ExternalLink, Copy, Trash2, MoreHorizontal } from "lucide-react"
import { toast } from "sonner"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar } from "@/components/crm/Avatar"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { cn } from "@/lib/utils"
import type { Ticket } from "@/lib/types/crm"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import {
  TICKET_CATEGORY_OPTIONS,
  TICKET_PIPELINE_OPTIONS,
  TICKET_PRIORITY_OPTIONS,
  TICKET_RESOLUTION_OPTIONS,
  TICKET_SOURCE_OPTIONS,
  TICKET_STATUS_OPTIONS,
} from "@/lib/field-configs/tickets"

export interface BuildTicketColumnsOptions extends CrmDisplayProps {
  onPreview?: (ticket: Ticket) => void
  onInlineUpdate?: (ticket: Ticket, field: string, value: unknown) => Promise<void> | void
  onDelete?: (ticket: Ticket) => void
  canEdit?: boolean
  canDelete?: boolean
}

const STATUS_BADGE_MAP: Record<string, string> = {
  open: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  in_progress: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  waiting: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  pending: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  resolved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  closed: "bg-muted text-muted-foreground border-border",
}

const PRIORITY_TONE_MAP: Record<string, string> = {
  urgent: "bg-destructive/15 text-destructive border-destructive/30",
  high: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  low: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  none: "bg-muted text-muted-foreground border-border",
}

const PRIORITY_DOT_MAP: Record<string, string> = {
  urgent: "bg-destructive",
  high: "bg-orange-500",
  medium: "bg-amber-500",
  low: "bg-emerald-500",
  none: "bg-muted-foreground/50",
}

function optionLabel(
  options: readonly { value: string; label: string; labelAr: string }[],
  value: string | null | undefined,
  language: string,
  text: (key: string) => string
): string {
  if (!value) return "—"
  const matched = options.find((opt) => opt.value.toLowerCase() === value.toLowerCase())
  if (matched) return language === "ar" ? matched.labelAr : matched.label
  return text(value)
}

function formatDayValue(value: string | null | undefined, language: string): string {
  if (!value) return "—"
  const datePart = value.length >= 10 ? value.slice(0, 10) : value
  const parsed = new Date(`${datePart}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return value
  const locale = language === "ar" ? "ar-EG-u-nu-latn" : "en-US"
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed)
}

export function buildTicketColumns(options: BuildTicketColumnsOptions = {}): ColumnDef<Ticket>[] {
  const language = options.language || "en"
  const text = (value: string) => displayText({ language }, value)
  const canEdit = options.canEdit !== false
  const canDelete = options.canDelete === true

  const localizeOpts = <T extends readonly { value: string; label: string; labelAr: string }[]>(opts: T) =>
    opts.map((o) => ({ value: o.value, label: language === "ar" ? o.labelAr : o.label }))

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id)
      toast.success(text("Ticket ID copied"))
    } catch {
      toast.error(text("Failed to copy"))
    }
  }

  return [
    {
      id: "select",
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label={text("Select all")}
            className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue data-indeterminate:bg-stage-blue data-indeterminate:border-stage-blue data-indeterminate:text-white"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
            aria-label={text("Select row")}
            className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue"
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
      size: 28,
    },
    {
      accessorKey: "subject",
      header: text("Ticket subject"),
      cell: ({ row }) => {
        const ticket = row.original
        const linkedLabel =
          ticket.contact?.name ||
          ticket.contact_name ||
          ticket.company?.name ||
          ticket.company_name ||
          ticket.deal?.name ||
          ticket.deal_name ||
          ""
        return (
          <div className="flex flex-col min-w-0">
            <Link
              href={`/tickets/${ticket.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[13px] font-semibold text-[var(--color-hs-blue)] hover:underline truncate text-start"
            >
              {ticket.subject || text("Untitled ticket")}
            </Link>
            {linkedLabel && (
              <span className="text-[11px] text-muted-foreground truncate text-start">
                {linkedLabel}
              </span>
            )}
          </div>
        )
      },
      meta: { editable: canEdit },
    },
    {
      accessorKey: "status",
      header: text("Ticket status"),
      cell: ({ row }) => {
        const raw = (row.original.status || "open").toLowerCase()
        const cls = STATUS_BADGE_MAP[raw] ?? STATUS_BADGE_MAP.open
        return (
          <span
            className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap",
              cls
            )}
          >
            {optionLabel(TICKET_STATUS_OPTIONS, raw, language, text)}
          </span>
        )
      },
      meta: {
        editable: canEdit,
        options: localizeOpts(TICKET_STATUS_OPTIONS),
      },
    },
    {
      accessorKey: "priority",
      header: text("Priority"),
      cell: ({ row }) => {
        const raw = (row.original.priority || "none").toLowerCase()
        return (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap",
              PRIORITY_TONE_MAP[raw] ?? PRIORITY_TONE_MAP.none
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", PRIORITY_DOT_MAP[raw] ?? PRIORITY_DOT_MAP.none)} />
            {optionLabel(TICKET_PRIORITY_OPTIONS, raw, language, text)}
          </span>
        )
      },
      meta: {
        editable: canEdit,
        options: localizeOpts(TICKET_PRIORITY_OPTIONS),
      },
    },
    {
      accessorKey: "pipeline",
      header: text("Pipeline"),
      cell: ({ row }) => (
        <span className="text-[13px] text-muted-foreground truncate">
          {optionLabel(TICKET_PIPELINE_OPTIONS, row.original.pipeline, language, text)}
        </span>
      ),
      meta: {
        editable: canEdit,
        options: localizeOpts(TICKET_PIPELINE_OPTIONS),
      },
    },
    {
      accessorKey: "source",
      header: text("Source"),
      cell: ({ row }) => (
        <span className="text-[13px] text-muted-foreground">
          {optionLabel(TICKET_SOURCE_OPTIONS, row.original.source, language, text)}
        </span>
      ),
      meta: {
        editable: canEdit,
        options: localizeOpts(TICKET_SOURCE_OPTIONS),
      },
    },
    {
      accessorKey: "category",
      header: text("Category"),
      cell: ({ row }) => (
        <span className="text-[13px] text-muted-foreground">
          {optionLabel(TICKET_CATEGORY_OPTIONS, row.original.category, language, text)}
        </span>
      ),
      meta: {
        editable: canEdit,
        options: localizeOpts(TICKET_CATEGORY_OPTIONS),
      },
    },
    {
      accessorKey: "resolution",
      header: text("Resolution"),
      cell: ({ row }) => (
        <span className="text-[13px] text-muted-foreground">
          {optionLabel(TICKET_RESOLUTION_OPTIONS, row.original.resolution, language, text)}
        </span>
      ),
      meta: {
        editable: canEdit,
        options: localizeOpts(TICKET_RESOLUTION_OPTIONS),
      },
    },
    {
      id: "owner",
      accessorKey: "owner_id",
      header: text("Ticket owner"),
      cell: ({ row }) => {
        const ticket = row.original
        const owner = ticket.owner
        const ownerName =
          owner
            ? `${owner.first_name || ""} ${owner.last_name || ""}`.trim()
            : ticket.owner_name || ""
        if (!owner && !ownerName) {
          return <span className="text-[13px] text-muted-foreground">{text("Unassigned")}</span>
        }
        return (
          <div className="flex items-center gap-2 min-w-0">
            <Avatar
              firstName={owner?.first_name || ownerName}
              lastName={owner?.last_name}
              avatarUrl={owner?.avatar_url}
              size="sm"
            />
            <span className="text-[13px] text-muted-foreground truncate">
              {ownerName || text("Unassigned")}
            </span>
          </div>
        )
      },
    },
    {
      id: "contact",
      accessorKey: "contact_id",
      header: text("Contact"),
      cell: ({ row }) => {
        const ticket = row.original
        const id = ticket.contact?.id || ticket.contact_id
        const label =
          ticket.contact?.name ||
          ticket.contact_name ||
          (ticket.contact?.first_name
            ? `${ticket.contact.first_name} ${ticket.contact.last_name || ""}`.trim()
            : "")
        if (!id || !label) return <span className="text-[13px] text-muted-foreground">—</span>
        return (
          <Link
            href={`/contacts/${id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-[13px] text-[var(--color-hs-blue)] hover:underline truncate block"
          >
            {label}
          </Link>
        )
      },
      enableSorting: false,
    },
    {
      id: "company",
      accessorKey: "company_id",
      header: text("Company"),
      cell: ({ row }) => {
        const ticket = row.original
        const id = ticket.company?.id || ticket.company_id
        const label = ticket.company?.name || ticket.company_name || ""
        if (!id || !label) return <span className="text-[13px] text-muted-foreground">—</span>
        return (
          <Link
            href={`/companies/${id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-[13px] text-[var(--color-hs-blue)] hover:underline truncate block"
          >
            {label}
          </Link>
        )
      },
      enableSorting: false,
    },
    {
      id: "deal",
      accessorKey: "deal_id",
      header: text("Deal"),
      cell: ({ row }) => {
        const ticket = row.original
        const id = ticket.deal?.id || ticket.deal_id
        const label = ticket.deal?.name || ticket.deal_name || ticket.deal?.title || ""
        if (!id || !label) return <span className="text-[13px] text-muted-foreground">—</span>
        return (
          <Link
            href={`/deals/${id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-[13px] text-[var(--color-hs-blue)] hover:underline truncate block"
          >
            {label}
          </Link>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: "close_date",
      header: text("Close date"),
      cell: ({ row }) => (
        <span className="text-[13px] text-muted-foreground whitespace-nowrap">
          {formatDayValue(row.original.close_date, language)}
        </span>
      ),
      meta: { editable: canEdit },
    },
    {
      accessorKey: "last_closed_date",
      header: text("Last Closed Date"),
      cell: ({ row }) => (
        <span className="text-[13px] text-muted-foreground whitespace-nowrap">
          {formatDayValue(row.original.last_closed_date, language)}
        </span>
      ),
    },
    {
      accessorKey: "created_at",
      header: text("Create date"),
      cell: ({ row }) => <CrmDateCell date={row.original.created_at} language={language} />,
    },
    {
      accessorKey: "updated_at",
      header: text("Last Modified Date"),
      cell: ({ row }) => <CrmDateCell date={row.original.updated_at} language={language} />,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{text("Actions")}</span>,
      cell: ({ row }) => {
        const ticket = row.original
        return (
          <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={text("Actions")}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {options.onPreview && (
                  <DropdownMenuItem onClick={() => options.onPreview?.(ticket)}>
                    <Eye className="h-4 w-4 me-2" />
                    {text("Preview ticket")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href={`/tickets/${ticket.id}`}>
                    <ExternalLink className="h-4 w-4 me-2" />
                    {text("Open ticket details")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void copyId(ticket.id)}>
                  <Copy className="h-4 w-4 me-2" />
                  {text("Copy ticket ID")}
                </DropdownMenuItem>
                {canDelete && options.onDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => options.onDelete?.(ticket)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-4 w-4 me-2" />
                      {text("Delete")}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      },
      enableSorting: false,
      enableHiding: false,
      size: 48,
    },
  ]
}

export const getTicketColumns = buildTicketColumns
export const columns: ColumnDef<Ticket>[] = buildTicketColumns()
