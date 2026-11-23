"use client"

import * as React from "react"
import Link from "next/link"
import { Clock, ChevronRight } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/hooks/use-auth"
import { formatDistanceToNow } from "date-fns"
import { DataTable } from "@/components/shared/DataTable"
import { getBadgeClasses } from "@/lib/badge-colors"
import type { ColumnDef, CellContext } from "@tanstack/react-table"

type ActivityRow = {
  type: string
  title: string
  description: string
  created_at: string
  lead?: string
}

const MOCK_ACTIVITIES: ActivityRow[] = [
  { type: "task", title: "Follow up with Bayan Al-Otaibi", description: "Follow up with Bayan Al-Otaibi", created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), lead: "Bayan Al-Otaibi" },
  { type: "call", title: "Call completed with Marwa Al-Othmani", description: "Call completed with Marwa Al-Othmani", created_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), lead: "Marwa Al-Othmani" },
  { type: "note", title: "Meeting notes added for Khalid Hassan", description: "Meeting notes added for Khalid Hassan", created_at: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), lead: "Khalid Hassan" },
  { type: "deal", title: "Deal stage updated for Tech Solutions", description: "Deal stage updated for Tech Solutions", created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), lead: "Tech Solutions" },
  { type: "contact", title: "New contact added: Sarah Ahmed", description: "New contact added: Sarah Ahmed", created_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(), lead: "Sarah Ahmed" },
  { type: "task", title: "Send proposal to Marwa Al-Othmani", description: "Send proposal to Marwa Al-Othmani", created_at: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(), lead: "Marwa Al-Othmani" },
]

export function RecentActivityCard() {
  const { workspaceId } = useAuth()

  const columns: ColumnDef<ActivityRow, any>[] = React.useMemo(() => [
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }: CellContext<ActivityRow, any>) => (
        <Badge variant="outline" className={`text-[11px] px-1.5 py-0 capitalize ${getBadgeClasses('activity_type', row.original.type, 'bordered')}`}>
          {row.original.type}
        </Badge>
      ),
    },
    {
      accessorKey: "title",
      header: "Activity",
      cell: ({ row }: CellContext<ActivityRow, any>) => (
        <span className="text-foreground text-[13px] font-medium">{row.original.title}</span>
      ),
    },
    {
      accessorKey: "lead",
      header: "Lead",
      cell: ({ row }: CellContext<ActivityRow, any>) => (
        <span className="text-muted-foreground text-[13px]">{row.original.lead || "—"}</span>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Time",
      cell: ({ row }: CellContext<ActivityRow, any>) => (
        <span className="text-muted-foreground text-[13px]">
          {formatDistanceToNow(new Date(row.original.created_at), { addSuffix: true })}
        </span>
      ),
    },
  ], [])

  return (
    <Card className="border border-border shadow-sm flex flex-col h-full">
      <CardHeader>
        <CardTitle className="text-[16px] font-bold text-foreground flex items-center gap-2">
          <Clock className="h-[16px] w-[16px] text-muted-foreground" />
          Recent activity
          <Badge variant="outline" className="text-[11px] px-1.5 py-0 text-muted-foreground border-border">
            {MOCK_ACTIVITIES.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto max-h-[350px]">
          <DataTable
            columns={columns}
            data={MOCK_ACTIVITIES}
            pagination={false}
            emptyTitle="No recent activity"
            emptyDescription="There is no recent activity to show right now."
          />
        </div>

        <div className="text-center mt-4">
          <Link
            href="/activity-feed"
            className="text-[13px] font-bold text-primary hover:text-primary transition-colors inline-flex items-center gap-1"
          >
            See all recent activity <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
