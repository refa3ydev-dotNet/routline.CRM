"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Avatar } from "@/components/crm/Avatar"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { cn } from "@/lib/utils"
import type { Product } from "@/lib/types/crm"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import { Folder, Link as LinkIcon } from "lucide-react"

export interface GetProductColumnsOptions extends CrmDisplayProps {
  defaultCurrency?: string
  onRowClick?: (product: Product) => void
}

function formatCurrency(amount: number | null | undefined, currency: string = "USD", language: string = "en") {
  if (amount == null) return "—"
  try {
    const locale = language === "ar" ? "ar-EG" : "en-US"
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toFixed(2)}`
  }
}

export function getProductColumns(options: GetProductColumnsOptions = {}): ColumnDef<Product>[] {
  const text = (value: string) => displayText(options, value)
  const language = options.language || "en"
  const defaultCurrency = options.defaultCurrency || "USD"

  const statusColors: Record<string, { bg: string; text: string }> = {
    active: { bg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30", text: text("Active") },
    Active: { bg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30", text: text("Active") },
    draft: { bg: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30", text: text("Draft") },
    Draft: { bg: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30", text: text("Draft") },
    archived: { bg: "bg-muted text-muted-foreground border-border", text: text("Archived") },
    Archived: { bg: "bg-muted text-muted-foreground border-border", text: text("Archived") },
  }

  const billingFrequencyLabels: Record<string, string> = {
    "One-time": text("One-time"),
    Monthly: text("Monthly"),
    Quarterly: text("Quarterly"),
    Annually: text("Annually"),
    one_time: text("One-time"),
    monthly: text("Monthly"),
    quarterly: text("Quarterly"),
    annually: text("Annually"),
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
      accessorKey: "name",
      header: text("Product name"),
      cell: ({ row }) => {
        const product = row.original
        return (
          <button
            type="button"
            className="font-semibold text-primary hover:underline hover:text-primary/80 cursor-pointer text-start truncate max-w-[280px]"
            onClick={(e) => {
              e.stopPropagation()
              options.onRowClick?.(product)
            }}
          >
            {product.name}
          </button>
        )
      },
      size: 240,
    },
    {
      accessorKey: "sku",
      header: text("SKU"),
      cell: ({ row }) => {
        const sku = row.getValue("sku") as string | null
        if (!sku) return <span className="text-muted-foreground">—</span>
        return (
          <bdi dir="ltr" className="text-[13px] font-mono text-foreground font-medium">
            {sku}
          </bdi>
        )
      },
      size: 140,
    },
    {
      accessorKey: "status",
      header: text("Status"),
      cell: ({ row }) => {
        const status = (row.getValue("status") as string) || "Draft"
        const meta = statusColors[status] || { bg: "bg-muted text-muted-foreground border-border", text: status }
        return (
          <Badge variant="outline" className={cn("font-medium text-xs px-2.5 py-0.5 border shadow-none", meta.bg)}>
            {meta.text}
          </Badge>
        )
      },
      size: 120,
    },
    {
      accessorKey: "unit_price",
      header: text("Unit price"),
      cell: ({ row }) => {
        const price = row.getValue("unit_price") as number
        const currency = row.original.currency || defaultCurrency
        return (
          <span className="text-[13px] text-foreground font-bold tabular-nums">
            {formatCurrency(price, currency, language)}
          </span>
        )
      },
      size: 130,
    },
    {
      accessorKey: "unit_cost",
      header: text("Unit cost"),
      cell: ({ row }) => {
        const cost = row.getValue("unit_cost") as number | null
        const currency = row.original.currency || defaultCurrency
        return (
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {formatCurrency(cost, currency, language)}
          </span>
        )
      },
      size: 130,
    },
    {
      accessorKey: "margin",
      header: text("Margin"),
      cell: ({ row }) => {
        const margin = row.getValue("margin") as number | null
        const currency = row.original.currency || defaultCurrency
        if (margin == null) return <span className="text-muted-foreground">—</span>
        const isPositive = margin >= 0
        return (
          <span
            className={cn(
              "text-[13px] font-semibold tabular-nums",
              isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
            )}
          >
            {formatCurrency(margin, currency, language)}
          </span>
        )
      },
      size: 130,
    },
    {
      accessorKey: "currency",
      header: text("Currency"),
      cell: ({ row }) => (
        <span className="text-[13px] font-mono text-muted-foreground font-medium">
          {row.getValue("currency") || defaultCurrency}
        </span>
      ),
      size: 100,
    },
    {
      accessorKey: "product_folder",
      header: text("Product folder"),
      cell: ({ row }) => {
        const folder = row.getValue("product_folder") as string | null
        if (!folder) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex items-center gap-1.5 text-[13px] text-foreground truncate max-w-[180px]">
            <Folder className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{text(folder)}</span>
          </div>
        )
      },
      size: 160,
    },
    {
      accessorKey: "product_type",
      header: text("Product type"),
      cell: ({ row }) => {
        const type = row.getValue("product_type") as string | null
        if (!type) return <span className="text-muted-foreground">—</span>
        return <span className="text-[13px] text-foreground">{text(type)}</span>
      },
      size: 150,
    },
    {
      accessorKey: "billing_frequency",
      header: text("Billing frequency"),
      cell: ({ row }) => {
        const freq = row.getValue("billing_frequency") as string | null
        if (!freq) return <span className="text-muted-foreground">—</span>
        return <span className="text-[13px] text-foreground">{billingFrequencyLabels[freq] || freq}</span>
      },
      size: 140,
    },
    {
      id: "owner",
      header: text("Owner"),
      cell: ({ row }) => {
        const owner = row.original.owner
        if (!owner) return <span className="text-muted-foreground">{text("Unassigned")}</span>
        const name = `${owner.first_name || ""} ${owner.last_name || ""}`.trim() || text("Unassigned")
        return (
          <div className="flex items-center gap-2">
            <Avatar firstName={owner.first_name} lastName={owner.last_name} avatarUrl={owner.avatar_url} size="sm" />
            <span className="text-[13px] text-foreground truncate max-w-[140px]">{name}</span>
          </div>
        )
      },
      size: 170,
    },
    {
      accessorKey: "url",
      header: text("URL"),
      cell: ({ row }) => {
        const url = row.getValue("url") as string | null
        if (!url) return <span className="text-muted-foreground">—</span>
        return (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-[13px] text-stage-blue hover:underline max-w-[180px] truncate"
          >
            <LinkIcon className="size-3 shrink-0" />
            <bdi dir="ltr" className="truncate">
              {url}
            </bdi>
          </a>
        )
      },
      size: 180,
    },
    {
      accessorKey: "created_at",
      header: text("Create Date"),
      cell: ({ row }) => {
        const date = row.getValue("created_at") as string
        if (!date) return null
        return <CrmDateCell date={date} useRelative={false} language={options.language} />
      },
      size: 140,
    },
    {
      accessorKey: "updated_at",
      header: text("Updated"),
      cell: ({ row }) => {
        const date = row.getValue("updated_at") as string
        if (!date) return null
        return <CrmDateCell date={date} useRelative={false} language={options.language} />
      },
      size: 140,
    },
  ]
}

export const columns = getProductColumns()
