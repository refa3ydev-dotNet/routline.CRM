"use client"

import * as React from "react"
import { ColumnDef } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar } from "@/components/crm/Avatar"
import { ExternalLink, ChevronDown, Search, Check } from "lucide-react"
import Link from "next/link"
import { Contact } from "@/lib/types/crm"
import { LEAD_STATUS_OPTIONS } from "@/lib/crm-constants"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { LifecycleBadge } from "@/components/crm/LifecycleBadge"
import type { LifecycleStageOption } from "@/hooks/use-lifecycle-stages"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { PropertyFromDB } from "@/hooks/use-properties"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

/** A selectable contact owner (workspace member) shown in the owner dropdown. */
export interface OwnerOption {
  value: string
  label: string
  first_name?: string
  last_name?: string
  avatar_url?: string | null
}

const UNASSIGNED_OWNER: OwnerOption = { value: "", label: "Unassigned" }

/**
 * Contact Owner cell: the current owner (or the "Unassigned" pill) is the
 * trigger of a dropdown that lists every workspace member, so the owner can be
 * changed straight from the table without opening the record.
 */
function ContactOwnerCell({
  contact,
  options,
  onAssign,
  language,
  dir,
}: {
  contact: Contact
  options: OwnerOption[]
  onAssign?: (contact: Contact, value: string) => void | Promise<void>
  language?: string
  dir?: 'ltr' | 'rtl'
}) {
  const text = (value: string) => displayText({ language }, value)
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)

  const allOptions = React.useMemo(
    () => [{ ...UNASSIGNED_OWNER, label: displayText({ language }, 'Unassigned') }, ...options],
    [options, language]
  )

  const selected = React.useMemo<OwnerOption | null>(() => {
    const owner = contact.owner
    if (owner) {
      return {
        value: contact.owner_id || owner.id || "",
        label: `${owner.first_name} ${owner.last_name || ""}`.trim(),
        first_name: owner.first_name,
        last_name: owner.last_name,
        avatar_url: owner.avatar_url,
      }
    }
    const match = allOptions.find(opt => opt.value === (contact.owner_id ?? ""))
    // An empty owner id is "no owner yet", which keeps the plain Unassigned pill.
    return match && match.value !== "" ? match : null
  }, [contact.owner, contact.owner_id, allOptions])

  const filteredOptions = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return allOptions
    return allOptions.filter(opt => opt.label.toLowerCase().includes(query))
  }, [allOptions, search])

  const handleSelect = async (value: string) => {
    if (value === (selected?.value ?? "")) {
      setOpen(false)
      return
    }
    setIsSaving(true)
    try {
      await onAssign?.(contact, value)
    } finally {
      setIsSaving(false)
      setOpen(false)
    }
  }

  return (
    <DropdownMenu
      dir={dir}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className="flex w-full min-w-0 items-center gap-2 rounded-md py-1 text-left transition-colors hover:bg-muted/60"
          title={text('Change contact owner')}
        >
          {selected ? (
            <>
              <Avatar
                firstName={selected.first_name}
                lastName={selected.last_name}
                avatarUrl={selected.avatar_url}
                size="sm"
              />
              <span className="truncate text-[13px] font-medium text-foreground">
                {selected.label}
              </span>
            </>
          ) : (
            <span className="rounded-full border border-border bg-muted px-2.5 py-[3px] text-[11px] font-medium text-muted-foreground">
              {text('Unassigned')}
            </span>
          )}
          <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[200px] p-1 shadow-lg">
        {allOptions.length > 7 && (
          <div className="mb-1 flex items-center gap-2 border-b border-border px-2 py-1.5">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              className="h-6 flex-1 border-none bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
              placeholder={text('Search owners...')}
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
          </div>
        )}
        <div className="max-h-[250px] overflow-y-auto">
          {filteredOptions.map(opt => {
            const isSelected = opt.value === (selected?.value ?? "")
            return (
              <DropdownMenuItem
                key={opt.value || "unassigned"}
                disabled={isSaving}
                className="cursor-pointer gap-2 py-2 px-2 font-medium transition-colors"
                onSelect={() => { void handleSelect(opt.value) }}
              >
                <Avatar
                  firstName={opt.first_name}
                  lastName={opt.last_name}
                  avatarUrl={opt.avatar_url}
                  size="sm"
                />
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-primary" />}
              </DropdownMenuItem>
            )
          })}
          {filteredOptions.length === 0 && (
            <div className="py-4 text-center text-[12px] text-muted-foreground">
              {text('No owners found')}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A colored option offered by a badge-style dropdown cell. */
interface BadgeSelectOption {
  value: string
  label: string
  color?: string
}

/**
 * Colored badge cell (lifecycle stage / lead status) that doubles as the trigger
 * of a dropdown listing every option, so the value can be changed straight from
 * the table row without opening the record — the same interaction the Contact
 * Owner column already uses.
 */
function BadgeSelectCell({
  options,
  value,
  triggerTitle,
  renderBadge,
  onSelect,
  language,
  dir,
}: {
  options: BadgeSelectOption[]
  value?: string | null
  triggerTitle: string
  renderBadge: () => React.ReactNode
  onSelect: (value: string) => void | Promise<void>
  language?: string
  dir?: 'ltr' | 'rtl'
}) {
  const text = (value: string) => displayText({ language }, value)
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)

  const normalized = (candidate?: string | null) => (candidate ?? "").trim().toLowerCase()

  const filteredOptions = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return options
    return options.filter(opt => opt.label.toLowerCase().includes(query))
  }, [options, search])

  const handleSelect = async (next: string) => {
    if (normalized(next) === normalized(value)) {
      setOpen(false)
      return
    }
    setIsSaving(true)
    try {
      await onSelect(next)
    } finally {
      setIsSaving(false)
      setOpen(false)
    }
  }

  return (
    <DropdownMenu
      dir={dir}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setSearch("")
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className="flex w-full min-w-0 items-center gap-1.5 rounded-md py-1 text-left transition-colors hover:bg-muted/60"
          title={triggerTitle}
        >
          {renderBadge()}
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[220px] p-1 shadow-lg">
        {options.length > 7 && (
          <div className="mb-1 flex items-center gap-2 border-b border-border px-2 py-1.5">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              className="h-6 flex-1 border-none bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
              placeholder={text('Search options...')}
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
          </div>
        )}
        <div className="max-h-[250px] overflow-y-auto">
          {filteredOptions.map(opt => {
            const isSelected = normalized(opt.value) === normalized(value)
            return (
              <DropdownMenuItem
                key={opt.value}
                disabled={isSaving}
                className="cursor-pointer gap-2 py-2 px-2 font-medium transition-colors"
                onSelect={() => { void handleSelect(opt.value) }}
              >
                {opt.color ? (
                  <StatusBadge color={opt.color} label={opt.label} />
                ) : (
                  <span className="truncate">{opt.label}</span>
                )}
                {isSelected && <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-primary" />}
              </DropdownMenuItem>
            )
          })}
          {filteredOptions.length === 0 && (
            <div className="py-4 text-center text-[12px] text-muted-foreground">
              {text('No options found')}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function getCoreColumns(
  lifecycleStages: LifecycleStageOption[],
  properties?: PropertyFromDB[],
  ownerOptions?: OwnerOption[],
  display: CrmDisplayProps = {}
): ColumnDef<Contact>[] {
  const text = (value: string) => displayText(display, value)
  // The CRM lookup already drops inactive stages, so these are the stages the picker offers.
  const lifecycleOptions: BadgeSelectOption[] = lifecycleStages
    .map(s => ({ value: s.id, label: s.name, color: s.color }))
  const leadStatusProp = properties?.find(p => p.name === 'lead_status' && p.options?.some(o => o.color))
  const leadStatusOptions = leadStatusProp?.options
    ? leadStatusProp.options.map(o => ({ value: o.value, label: o.label, color: o.color || '#94a3b8', badgeColor: LEAD_STATUS_OPTIONS.find(l => l.value.toLowerCase() === o.value.toLowerCase())?.badgeColor }))
    : LEAD_STATUS_OPTIONS
  return [{
    id: "select",
    header: ({ table }) => {
      return (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label={text('Select all')}
            className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue data-indeterminate:bg-stage-blue data-indeterminate:border-stage-blue data-indeterminate:text-white"
          />
        </div>
      )
    },
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={text('Select row')}
          className="size-4 rounded-[4px] data-checked:bg-stage-blue data-checked:border-stage-blue data-checked:text-white dark:data-checked:bg-stage-blue"
        />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
    size: 28,
  },
  {
    id: "full_name",
    header: text("Full Name"),
    cell: ({ row }) => {
      const contact = row.original
      const fullName = `${contact.first_name} ${contact.last_name || ''}`.trim()

      return (
        <div className="flex items-center gap-3 py-1 text-foreground">
          <Avatar firstName={contact.first_name} lastName={contact.last_name || undefined} size="md" />
          <div className="flex flex-col min-w-0 flex-1">
            <Link
              href={`/contacts/${contact.id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-primary hover:underline cursor-pointer truncate"
              dir="auto"
            >
              {fullName || '--'}
            </Link>
          </div>
        </div>
      )
    },
    size: 200,
    minSize: 150,
    // Full name spans two columns, so it has no single server sort key.
    enableSorting: false,
  },
  {
    accessorKey: "first_name",
    header: text("First Name"),
    cell: ({ row }) => {
      const contact = row.original
      const firstName = row.getValue("first_name") as string
      return (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar firstName={contact.first_name} lastName={contact.last_name || undefined} size="sm" />
          <span dir="auto" className="text-foreground font-semibold truncate">{firstName || '--'}</span>
        </div>
      )
    },
    size: 150,
    minSize: 100,
    meta: { editable: true },
  },
  {
    accessorKey: "last_name",
    header: text("Last Name"),
    cell: ({ row }) => {
      const contact = row.original
      return <span dir="auto" className="text-foreground font-semibold truncate">{contact.last_name || '--'}</span>
    },
    size: 150,
    minSize: 100,
    meta: { editable: true },
  },
  {
    accessorKey: "email",
    header: text("Email"),
    cell: ({ row }) => {
      const email = row.getValue("email") as string;
      if (!email) return <span className="text-[11px] font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full border border-border">{text('No email')}</span>;
      return (
        <div className="flex items-center gap-1.5 overflow-hidden" onClick={(e) => e.stopPropagation()}>
          <a href={`mailto:${email}`} className="text-foreground hover:text-primary hover:underline font-medium truncate transition-colors" title={email}>
            {email}
          </a>
          <ExternalLink className="h-3 w-3 text-muted-foreground/70 shrink-0" />
        </div>
      )
    },
    size: 220,
    minSize: 150,
    meta: { editable: true },
  },
  {
    accessorKey: "phone",
    header: text("Phone Number"),
    cell: ({ row }) => <span dir="ltr" className="text-foreground font-medium tabular-nums">{row.getValue("phone") || '--'}</span>,
    size: 150,
    minSize: 100,
    meta: { editable: true },
  },
  {
    id: "company",
    header: text("Company"),
    cell: ({ row }) => {
      const name = row.original.company?.name || '--'
      return <span dir="auto" className="text-foreground font-medium truncate block" title={name}>{name}</span>
    },
    size: 150,
    minSize: 120,
    // Company is a joined record; the list endpoint has no company sort key.
    enableSorting: false,
  },
  {
    accessorKey: "lifecycle_stage",
    header: text("Lifecycle Stage"),
    cell: ({ row, table }) => {
      const stageValue = row.getValue("lifecycle_stage") as string
      return (
        <BadgeSelectCell
          options={lifecycleOptions}
          value={stageValue}
          triggerTitle={text('Change lifecycle stage')}
          renderBadge={() => <LifecycleBadge stageId={stageValue} objectType="contact" language={display.language} />}
          onSelect={(next) =>
            table.options.meta?.onUpdateCell?.(row.original, "lifecycle_stage", next)
          }
          language={display.language}
          dir={display.dir}
        />
      )
    },
    size: 150,
    minSize: 120,
    meta: { editable: false },
    // Not a sortable column on the server; sorting it here would only reorder one page.
    enableSorting: false,
  },
  {
    accessorKey: "lead_status",
    header: text("Lead Status"),
    cell: ({ row, table }) => {
      const value = row.getValue("lead_status") as string
      const option = leadStatusOptions.find(o => o.value.toLowerCase() === value?.toLowerCase())
      return (
        <BadgeSelectCell
          options={leadStatusOptions}
          value={value}
          triggerTitle={text('Change lead status')}
          renderBadge={() => (
            <StatusBadge
              statusType="lead_status"
              statusValue={value}
              label={option?.label || value || '--'}
            />
          )}
          onSelect={(next) =>
            table.options.meta?.onUpdateCell?.(row.original, "lead_status", next)
          }
          language={display.language}
          dir={display.dir}
        />
      )
    },
    size: 150,
    minSize: 100,
    meta: { editable: false },
    enableSorting: false,
  },
  {
    id: "owner",
    header: text("Contact Owner"),
    cell: ({ row, table }) => (
      <ContactOwnerCell
        contact={row.original}
        options={ownerOptions ?? []}
        onAssign={(contact, value) =>
          table.options.meta?.onUpdateCell?.(contact, "owner", value)
        }
        language={display.language}
        dir={display.dir}
      />
    ),
    size: 180,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "createDate",
    accessorKey: "created_at",
    header: text("Create Date"),
    cell: ({ row }) => <CrmDateCell date={row.getValue("createDate")} language={display.language} />,
    size: 150,
    minSize: 100,
    meta: { editable: false },
  },
  {
    id: "updated_at",
    accessorKey: "updated_at",
    header: text("Last Modified"),
    cell: ({ row }) => <CrmDateCell date={row.getValue("updated_at")} language={display.language} />,
    size: 150,
    minSize: 100,
    meta: { editable: false },
  },
]
}

export function createDynamicColumn(field: {
  id: string,
  label: string,
  type?: string
}, language?: string): ColumnDef<Contact> {
  // Map property IDs to actual object keys if they differ
  const systemMappings: Record<string, string> = {
    'createDate': 'created_at',
    'created_at': 'created_at',
    'updated_at': 'updated_at',
    'lastActivity': 'last_activity_at',
    'last_activity_at': 'last_activity_at',
    'last_contacted_at': 'last_contacted_at',
  }

  const actualKey = systemMappings[field.id] || field.id

  return {
    id: field.id,
    header: field.label,
    accessorFn: (row) => {
      // First check root property (for system fields)
      if (actualKey in row) return row[actualKey as keyof Contact]
      // Then check custom fields
      return row.custom_fields?.[field.id]
    },
    cell: ({ getValue }) => {
      const value = getValue()
      if (value === null || value === undefined || value === "") return <span className="text-[11px] font-medium text-muted-foreground bg-muted px-2.5 py-[3px] rounded-full border border-border">{displayText({ language }, 'Empty')}</span>

      // Use Badge for lifecycle type
      if (field.type === "lifecycle") {
        return <LifecycleBadge stageId={String(value)} objectType="contact" language={language} />
      }

      // Use CrmDateCell for date types or things that look like dates
      if (field.type === 'date' || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value))) {
        return <CrmDateCell date={value as string} language={language} />
      }

      return <span className="text-muted-foreground font-medium truncate inline-block max-w-full">{String(value)}</span>
    },
    size: 180,
    meta: {
      editable: !['created_at', 'updated_at', 'createDate', 'lastActivity', 'last_activity_at', 'last_contacted_at'].includes(field.id) && field.type !== 'date'
    },
    // Custom properties have no server sort key either.
    enableSorting: false,
  }
}

export const CORE_COLUMNS = getCoreColumns([])

export const columns = CORE_COLUMNS
