"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Company } from "@/lib/types/crm"
import { Avatar } from "@/components/crm/Avatar"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { LifecycleBadge } from "@/components/crm/LifecycleBadge"
import type { LifecycleStageOption } from "@/hooks/use-lifecycle-stages"
import Link from "next/link"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

export function getCompanyColumns(lifecycleStages: LifecycleStageOption[], display: CrmDisplayProps = {}): ColumnDef<Company>[] {
  const text = (value: string) => displayText(display, value)
  return [{
    id: "select",
    header: ({ table }) => {
      return (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label={text("Select all")}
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
    accessorKey: "name",
    header: text("Company name"),
    cell: ({ row }) => {
      const company = row.original
      const domainUrl = company.domain ? `https://${company.domain}` : undefined

      return (
        <div className="flex items-center gap-3">
          <Avatar
             firstName={company.name}
             lastName=""
             size="sm"
          />
          <div className="flex flex-col flex-1 min-w-0">
            <Link
              href={`/companies/${company.id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              {company.name}
            </Link>
            {company.domain && (
               <a href={domainUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground/60 hover:underline hover:text-primary">
                  {company.domain}
               </a>
            )}
          </div>
        </div>
      )
    },
    size: 240,
    meta: { editable: true },
  },
  {
    accessorKey: "industry",
    header: text("Industry"),
    cell: ({ row }) => (
      <span className="text-foreground font-medium">
        {row.getValue("industry") || '--'}
      </span>
    ),
    size: 160,
    meta: { editable: true },
  },
  {
    accessorKey: "size",
    header: text("Size"),
    cell: ({ row }) => (
      <span className="text-foreground font-medium">
        {row.getValue("size") || '--'}
      </span>
    ),
    size: 140,
    meta: { editable: true },
    // Size lives in the stored fields blob, which has no SQL sort key yet.
    enableSorting: false,
  },
  {
    id: "owner",
    header: text("Company owner"),
    cell: ({ row }) => {
      const owner = row.original.owner
      if (!owner) return <span className="text-muted-foreground">{text("Unassigned")}</span>
      
      return (
         <div className="flex items-center gap-2">
            <Avatar firstName={owner.first_name} lastName={owner.last_name} avatarUrl={owner.avatar_url} size="sm" />
            <span className="text-foreground font-medium">
               {`${owner.first_name} ${owner.last_name || ''}`}
            </span>
         </div>
      )
    },
    size: 200,
    // Owner is a joined record; the list endpoint has no owner-name sort key.
    enableSorting: false,
  },
  {
    accessorKey: "phone",
    header: text("Phone Number"),
    cell: ({ row }) => (
      <span className="text-foreground font-medium">
        {row.getValue("phone") || '--'}
      </span>
    ),
    size: 160,
    meta: { editable: true },
  },
  {
    accessorKey: "lifecycle_stage",
    header: text("Lifecycle Stage"),
    cell: ({ row }) => {
      const stageValue = row.getValue("lifecycle_stage") as string
      return <LifecycleBadge stageId={stageValue} objectType="company" language={display.language} />
    },
    size: 150,
    meta: { 
      editable: true,
      options: lifecycleStages.map(s => ({
        value: s.id,
        label: s.name,
        color: s.color,
      }))
    },
    // Stage ids are not part of the list sort allowlist yet.
    enableSorting: false,
  },
  {
    id: "createDate",
    accessorKey: "created_at",
    header: text("Create Date"),
    cell: ({ row }) => (
      <CrmDateCell date={row.getValue("createDate")} language={display.language} />
    ),
    size: 160,
    meta: { editable: false },
  },
]
}

export const columns = getCompanyColumns([])

