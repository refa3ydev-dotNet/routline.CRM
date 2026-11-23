"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar } from "@/components/crm/Avatar"
import { Deal, PipelineStage } from "@/lib/types/crm"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { Badge } from "@/components/ui/badge"
import { displayText, dealStageLabel, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"
import Link from "next/link"

const STAGE_CATEGORY_COLORS: Record<string, string> = {
  won: "hsl(var(--stage-emerald, 142 71% 45%))",
  lost: "hsl(var(--stage-red, 0 84% 60%))",
  open: "hsl(var(--stage-blue, 217 91% 60%))",
}

export function getDealColumns(
  pipelineStages: PipelineStage[] = [],
  display: CrmDisplayProps = {}
): ColumnDef<Deal>[] {
  const text = (value: string) => displayText(display, value)
  const language = display.language || "en"

  const stageOptions = pipelineStages.map(s => ({
    value: s.id,
    label: dealStageLabel(language, s.code, s.name),
    color: STAGE_CATEGORY_COLORS[s.category] || "hsl(var(--primary))",
  }))

  return [
    {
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
      accessorKey: "title",
      header: text("Deal name"),
      cell: ({ row }) => {
        return (
          <Link
            href={`/deals/${row.original.id}`}
            className="font-semibold text-primary hover:underline hover:text-primary/80 cursor-pointer flex-1 min-w-0"
            onClick={(e) => e.stopPropagation()}
          >
            {row.getValue("title")}
          </Link>
        )
      },
      size: 250,
      meta: { editable: true },
    },
    {
      id: "stage",
      accessorFn: deal => deal.stage_id ?? "",
      header: text("Deal stage"),
      cell: ({ row }) => {
        const deal = row.original
        const stage = pipelineStages.find(s => s.id === deal.stage_id) ?? deal.pipeline_stage
        const color = stage?.category
          ? STAGE_CATEGORY_COLORS[stage.category] || "hsl(var(--primary))"
          : "hsl(var(--muted-foreground))"

        return (
          <Badge
            className="font-bold rounded-full px-3 py-0.5 border-0 shadow-sm"
            style={{ backgroundColor: color, color: "#fff" }}
          >
            {stage?.code ? dealStageLabel(language, stage.code, stage.name) : stage?.name || deal.stage}
          </Badge>
        )
      },
      size: 200,
      meta: {
        editable: true,
        options: stageOptions,
      },
    },
    {
      id: "closeDate",
      accessorKey: "close_date",
      header: text("Close date"),
      cell: ({ row }) => {
        const val = (row.getValue("closeDate") ?? row.original.close_date) as string
        return <CrmDateCell date={val} useRelative={false} language={display.language} />
      },
      size: 150,
      meta: { editable: true },
    },
    {
      id: "owner",
      header: text("Deal owner"),
      cell: ({ row }) => {
        const owner = row.original.owner
        if (!owner) return <span className="text-muted-foreground">{text("Unassigned")}</span>

        const name = `${owner.first_name || ""} ${owner.last_name || ""}`.trim() || owner.id

        return (
          <div className="flex items-center gap-2">
            <Avatar firstName={owner.first_name} lastName={owner.last_name} avatarUrl={owner.avatar_url} size="sm" />
            <span className="text-foreground font-medium truncate max-w-[150px]">{name}</span>
          </div>
        )
      },
      size: 200,
    },
    {
      accessorKey: "amount",
      header: text("Amount"),
      cell: ({ row }) => {
        const amount = parseFloat(row.getValue("amount"))
        if (isNaN(amount)) return <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{text("No amount")}</span>

        const currency = row.original.currency || "USD"
        let formatted = ""
        try {
          formatted = new Intl.NumberFormat(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
            style: "currency",
            currency,
            maximumFractionDigits: 0,
          }).format(amount)
        } catch {
          formatted = `${currency} ${formatCount(language, amount)}`
        }

        return <div className="text-end font-medium text-foreground tabular-nums">{formatted}</div>
      },
      size: 150,
      meta: { editable: true },
    },
    {
      id: "createDate",
      accessorKey: "created_at",
      header: text("Create date"),
      cell: ({ row }) => {
        const val = row.getValue("createDate") as string
        return <CrmDateCell date={val} language={display.language} />
      },
      size: 150,
      meta: { editable: false },
    },
  ]
}

export const columns = getDealColumns()
