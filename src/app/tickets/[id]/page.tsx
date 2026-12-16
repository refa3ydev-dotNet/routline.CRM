"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { CrmDetailLayout, CrmDetailCenterPanel } from "@/components/crm/CrmDetailLayout"
import { RecordHeader } from "@/components/crm/RecordHeader"
import { RecordDetailRail } from "@/components/crm/detail/RecordDetailRail"
import { ticketsService } from "@/services/tickets"
import { activitiesService } from "@/services/activities"
import { notesService } from "@/services/notes"
import type { Activity, Company, Contact, Deal, Note, Profile, Ticket, TicketLinkedRecord } from "@/lib/types/crm"
import { logAudit } from "@/lib/audit"
import { isMockMode } from "@/lib/api-mode"
import { exportToCSV, formatCurrency } from "@/lib/utils"
import { DetailPageSkeleton } from "@/components/shared/LoadingSkeleton"
import { Button } from "@/components/ui/button"
import {
  LifeBuoy, Users,
  ChevronDown, Settings,
  Search, Plus,
  Building2, MoreHorizontal, User,
  StickyNote, TrendingUp
} from "lucide-react"
import { ALL_ACTIVITY_TYPES } from "@/components/activity/ActivityFilterPopover"
import { ActivityFeedCenterPanel } from "@/components/crm/ActivityFeedCenterPanel"

import dynamic from "next/dynamic"
const NoteEditorSheet = dynamic(() => import("@/components/activities/NoteEditorSheet").then(m => ({ default: m.NoteEditorSheet })), { ssr: false })
const PropertyHistoryPanel = dynamic(
  () => import("@/components/crm/PropertyHistoryPanel").then(m => ({ default: m.PropertyHistoryPanel })),
  { ssr: false }
)
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { authService } from "@/services/auth"
import { useRealtime } from "@/hooks/use-realtime"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { useAuth } from "@/hooks/use-auth"
import type { FieldOption } from "@/components/crm/EditableField"
import { DeleteConfirmDialog } from "@/components/crm/detail/DeleteConfirmDialog"
import { RecordAccessDialog } from "@/components/crm/detail/RecordAccessDialog"
import { CustomCardsRenderer } from "@/components/crm/detail/CustomCardsRenderer"
import { LayoutRailCards } from "@/components/crm/LayoutDrivenCards"
import { useRecordPageLayout } from "@/hooks/use-record-page-layout"
import { buildFeedCounts } from "@/components/crm/detail/feed-utils"
import {
  EMPTY_RELATIONS,
  buildRelatedHistoryEvents,
  fetchRecordRelations,
  type HistoryEvent,
  type RecordRelations,
  type RelatedSection,
} from "@/components/crm/detail/record-relations"
import {
  TaskListCard,
  CallListCard,
  OrderListCard,
  DocumentListCard,
  ProductListCard,
} from "@/components/crm/detail/RelatedListCards"
import { RelatedCard, RelatedListItem, RelatedMetaChip } from "@/components/crm/detail/RelatedCard"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { dealStageLabel, displayText, type TranslationParams } from "@/lib/application-i18n"
import { getTicketFieldConfig } from "@/lib/field-configs/tickets"
import { fromThrown, serviceErrorText } from "@/lib/service-error"

function linkedContactDisplayName(
  contact: { name?: string | null; first_name?: string | null; last_name?: string | null } | null | undefined,
  fallback: string
): string {
  if (!contact) return fallback
  return (
    contact.name ||
    `${contact.first_name || ""} ${contact.last_name || ""}`.trim() ||
    fallback
  )
}

function itemTimestamp(item: { created_at?: string | null; due_date?: string | null }): number {
  return new Date(item.created_at || item.due_date || 0).getTime()
}

function mergeLinkedRecords<T extends { id: string }>(
  relationItems: T[],
  embedded?: (Partial<TicketLinkedRecord> & Partial<T> & { id: string }) | null
): Array<Partial<T> & Partial<TicketLinkedRecord> & { id: string }> {
  const map = new Map<string, Partial<T> & Partial<TicketLinkedRecord> & { id: string }>()
  for (const item of relationItems) {
    if (item?.id) map.set(item.id, item)
  }
  if (embedded?.id && !map.has(embedded.id)) {
    map.set(embedded.id, embedded as Partial<T> & Partial<TicketLinkedRecord> & { id: string })
  }
  return Array.from(map.values())
}

/** Adapter: the fixed JSX order of the Related tab maps to these catalog card ids. */
const RELATED_CARD_IDS = [
  "notes", "contacts", "deals", "companies",
  "tasks", "calls", "orders", "documents", "products",
]

export default function TicketDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const { workspaceId, loading: authLoading, activeWorkspace } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, p?: TranslationParams) => displayText({ language }, value, p),
    [language]
  )
  const dateLocale = language === "ar" ? "ar-EG-u-nu-latn" : undefined
  const monthLocale = language === "ar" ? "ar-EG-u-nu-latn" : "en-US"
  const ticketFieldConfig = React.useMemo(() => getTicketFieldConfig(language), [language])
  const resolveOptionLabel = React.useCallback(
    (key: string, val?: string | null) => {
      if (!val) return "--"
      return (
        ticketFieldConfig.find((f) => f.key === key)?.options?.find((o) => o.value === val)?.label ||
        text(val)
      )
    },
    [ticketFieldConfig, text]
  )

  // Legacy panel config still owns custom cards; system-card order/visibility now comes from the server layout.
  const { customRightCards, ready } = usePanelCards("tickets")
  const layout = useRecordPageLayout("ticket")

  const [ticket, setTicket] = React.useState<Ticket | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [currentUser, setCurrentUser] = React.useState<Awaited<ReturnType<typeof authService.getUser>>>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [activities, setActivities] = React.useState<Activity[]>([])
  const [notes, setNotes] = React.useState<Note[]>([])
  const [selectedFilters, setSelectedFilters] = React.useState<string[]>(ALL_ACTIVITY_TYPES)
  const [activeEditor, setActiveEditor] = React.useState<'note' | 'email' | 'task' | 'call' | 'meeting' | 'ticket' | null>(null)
  const [searchTerm] = React.useState('')
  const [timeFilter] = React.useState('all')
  const [assignedToFilter] = React.useState('all')
  const [isCollapsedAll, setIsCollapsedAll] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [propertyHistoryOpen, setPropertyHistoryOpen] = React.useState(false)
  const [historyRefreshSignal, setHistoryRefreshSignal] = React.useState(0)
  /** Associations and audit trail loaded for the Related rail. */
  const [relations, setRelations] = React.useState<RecordRelations>(EMPTY_RELATIONS)
  const [summarizeOpen, setSummarizeOpen] = React.useState(false)
  const [recordAccessOpen, setRecordAccessOpen] = React.useState(false)
  const [isNoteSheetOpen, setIsNoteSheetOpen] = React.useState(false)

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  const ownerOptions: FieldOption[] = React.useMemo(() => [
    { label: text("Unassigned"), value: "" },
    ...profiles.map((p: Profile) => ({
      label: `${p.first_name} ${p.last_name}`.trim() || p.id,
      value: p.id,
    })),
  ], [profiles, text])

  const fetchData = React.useCallback(async () => {
    if (!workspaceId) return
    setIsLoading(true)
    try {
      const [ticketRes, userRes, profilesRes, activitiesRes, notesRes] = await Promise.all([
        ticketsService.getById(id, workspaceId),
        authService.getUser(),
        authService.listProfiles(workspaceId),
        activitiesService.getAll({ workspace_id: workspaceId, ticket_id: id }),
        notesService.getAll({ workspace_id: workspaceId, ticket_id: id }),
      ])

      if (ticketRes.error) {
        if (ticketRes.error.status === 404) {
          setTicket(null)
          return
        }
        throw ticketRes.error
      }

      const ticketData = ticketRes.data as unknown as Ticket
      setTicket(ticketData)
      setCurrentUser(userRes)
      setProfiles(profilesRes.data || [])
      setActivities(activitiesRes.data || [])
      setNotes(notesRes.data || [])

      const fetchedRelations = await fetchRecordRelations({
        selfId: id,
        recordType: "ticket",
        ticketIds: [id],
        contactIds: ticketData?.contact_id ? [ticketData.contact_id] : [],
        includeContactDeals: true,
        includeContactOrders: true,
      }).catch(() => EMPTY_RELATIONS)
      setRelations(fetchedRelations)
    } catch (err: unknown) {
      toast.error(serviceErrorText(language, fromThrown(err, text("Failed to load ticket data")), text("Failed to load ticket data")))
    } finally {
      setIsLoading(false)
    }
  }, [id, workspaceId, text, language])

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load ticket details when id or workspace changes
    fetchData()
  }, [fetchData])

  const silentRefresh = React.useCallback(async () => {
    if (!workspaceId) return
    try {
      const ticketRes = await ticketsService.getById(id, workspaceId)
      if (ticketRes.data) {
        setTicket(ticketRes.data as unknown as Ticket)
        setHistoryRefreshSignal((s) => s + 1)
      }
    } catch (err) {
      console.error("Silent refresh failed:", err)
    }
  }, [id, workspaceId])

  useRealtimeRecords({
    workspaceId,
    resources: ["tickets"],
    enabled: !isMockMode && Boolean(workspaceId),
    onChange: () => {
      void silentRefresh()
    },
  })

  useRealtime(
    React.useCallback(() => {
      if (isMockMode) {
        void silentRefresh()
      }
    }, [silentRefresh]),
    ["tickets"],
    workspaceId
  )

  const handleUpdateTicket = React.useCallback(async (data: Partial<Ticket>) => {
    if (!ticket || !workspaceId) return
    try {
      const res = await ticketsService.update(
        ticket.id,
        data as Parameters<typeof ticketsService.update>[1],
        workspaceId,
        ticket.version ?? undefined
      )
      if (res.error) throw res.error
      setTicket((prev) =>
        res.data ? (res.data as unknown as Ticket) : prev ? { ...prev, ...data } : null
      )
      setHistoryRefreshSignal((s) => s + 1)
      if (isMockMode && workspaceId) {
        await logAudit({
          workspace_id: workspaceId,
          action: 'Update',
          category: 'Ticket',
          subcategory: 'Ticket Updated',
          source: 'web',
          modifiedBy: currentUser,
        })
      }
      toast.success(text("Ticket updated"))
    } catch (err: unknown) {
      toast.error(serviceErrorText(language, fromThrown(err, text("Failed to update ticket")), text("Failed to update ticket")))
    }
  }, [ticket, workspaceId, currentUser, text, language])

  const handleDeleteTicket = React.useCallback(() => {
    if (!ticket) return
    setDeleteDialogOpen(true)
  }, [ticket])

  const execDeleteTicket = React.useCallback(async () => {
    if (!ticket || !workspaceId) return
    try {
      const { error } = await ticketsService.delete(
        ticket.id,
        workspaceId,
        ticket.version ?? undefined
      )
      if (error) throw error
      toast.success(text("Ticket deleted"))
      router.push("/tickets")
    } catch (err: unknown) {
      toast.error(serviceErrorText(language, fromThrown(err, text("Failed to delete ticket")), text("Failed to delete ticket")))
    }
  }, [ticket, router, workspaceId, text, language])

  const handleExportTicket = React.useCallback(() => {
    if (!ticket) return
    const flat: Record<string, unknown> = {
      id: ticket.id,
      subject: ticket.subject,
      status: ticket.status,
      priority: ticket.priority,
      pipeline: ticket.pipeline,
      source: ticket.source,
      category: ticket.category,
      resolution: ticket.resolution,
      owner_id: ticket.owner_id,
      contact_id: ticket.contact_id,
      company_id: ticket.company_id,
      deal_id: ticket.deal_id,
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
    }
    exportToCSV([flat], `ticket_${ticket.id}`)
    if (isMockMode && workspaceId) {
      logAudit({
        workspace_id: workspaceId,
        action: 'Export',
        category: 'Ticket',
        subcategory: 'Ticket Exported',
        source: 'web',
        modifiedBy: currentUser,
      })
    }
    toast.success(text("Ticket data exported"))
  }, [ticket, workspaceId, currentUser, text])

  const loadPropertyHistory = React.useCallback(() => {
    if (!ticket) return
    setHistoryRefreshSignal((s) => s + 1)
    setPropertyHistoryOpen(true)
  }, [ticket])

  const linkedContacts = React.useMemo(
    () => mergeLinkedRecords<Contact>(relations.contacts, ticket?.contact),
    [relations.contacts, ticket?.contact]
  )
  const linkedCompanies = React.useMemo(
    () => mergeLinkedRecords<Company>(relations.companies, ticket?.company),
    [relations.companies, ticket?.company]
  )
  const linkedDeals = React.useMemo(
    () => mergeLinkedRecords<Deal>(relations.deals, ticket?.deal),
    [relations.deals, ticket?.deal]
  )

  /**
   * When things happened to this ticket: the company / deals / orders /
   * documents / products behind it plus every audit entry.
   */
  const historyEvents = React.useMemo<HistoryEvent[]>(() => {
    if (!ticket) return []
    const sections: RelatedSection[] = [
      { type: "company", items: linkedCompanies.map((row) => ({ title: row.name || row.id, record: row })) },
      { type: "deal", items: linkedDeals.map((row) => ({ title: row.name || row.title || row.id, record: row })) },
      { type: "order", items: relations.orders.map((order) => ({ title: order.order_number || order.title || order.id, record: order })) },
      { type: "document", items: relations.documents.map((doc) => ({ title: doc.name || doc.id, record: doc })) },
      { type: "product", items: relations.products.map(({ product, item }) => ({ title: product.name, record: item })) },
    ]
    return buildRelatedHistoryEvents(sections, relations.auditEntries, ticket.subject || text("Ticket"))
  }, [ticket, linkedCompanies, linkedDeals, relations.orders, relations.documents, relations.products, relations.auditEntries, text])

  const combinedFeed = React.useMemo(() => {
    if (!ticket) return []
    const notesItems = notes.map(n => ({ ...n, feedType: 'note' as const }))
    const activitiesItems = activities.map(a => ({ ...a, feedType: 'activity' as const }))
    const ticketsItems = relations.tickets.map(t => ({ ...t, feedType: 'activity' as const, type: 'ticket' }))

    let all = [...notesItems, ...activitiesItems, ...ticketsItems, ...historyEvents].sort((a, b) => {
      return itemTimestamp(b) - itemTimestamp(a)
    })

    if (activeTab !== 'all') {
      all = all.filter(item => {
        if (activeTab === 'notes') return item.feedType === 'note'
        if (activeTab === 'tasks') return item.feedType === 'activity' && item.type === 'task'
        if (activeTab === 'emails') return item.feedType === 'activity' && item.type === 'email'
        if (activeTab === 'calls') return item.feedType === 'activity' && item.type === 'call'
        if (activeTab === 'meetings') return item.feedType === 'activity' && item.type === 'meeting'
        if (activeTab === 'tickets') return item.feedType === 'activity' && item.type === 'ticket'
        if (activeTab === 'companies') return item.feedType === 'related' && item.type === 'company'
        if (activeTab === 'deals') return item.feedType === 'related' && item.type === 'deal'
        if (activeTab === 'orders') return item.feedType === 'related' && item.type === 'order'
        if (activeTab === 'documents') return item.feedType === 'related' && item.type === 'document'
        if (activeTab === 'products') return item.feedType === 'related' && item.type === 'product'
        if (activeTab === 'changes') return item.feedType === 'change'
        return true
      })
    }

    all = all.filter(item => {
      if (item.feedType === 'related' || item.feedType === 'change') return true
      if (item.feedType === 'note') {
        return selectedFilters.includes("Notes")
      }
      const typeMap: Record<string, string> = {
        'call': 'Calls',
        'email': 'Emails',
        'meeting': 'Meetings',
        'task': 'Tasks',
        'ticket': 'Tickets',
        'lifecycle_change': 'Lifecycle changes',
        'ticket_activity': 'Ticket activity'
      }
      const label = typeMap[item.type]
      if (label) return selectedFilters.includes(label)
      return false
    })

    if (searchTerm) {
      const lower = searchTerm.toLowerCase()
      all = all.filter(item => {
        const content = ('content' in item ? item.content : '') || ''
        const title = ('title' in item ? item.title : '') || ''
        const description = ('description' in item ? item.description : '') || ''
        return content.toLowerCase().includes(lower) ||
          title.toLowerCase().includes(lower) ||
          description.toLowerCase().includes(lower)
      })
    }

    if (timeFilter !== 'all') {
      const now = new Date()
      all = all.filter(item => {
        const itemDate = new Date(itemTimestamp(item))
        if (timeFilter === 'today') return itemDate.toDateString() === now.toDateString()
        if (timeFilter === 'yesterday') {
          const y = new Date(now); y.setDate(now.getDate() - 1)
          return itemDate.toDateString() === y.toDateString()
        }
        if (timeFilter === 'this-week') {
          const w = new Date(now); w.setDate(now.getDate() - 7)
          return itemDate >= w
        }
        if (timeFilter === 'this-month') {
          return itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear()
        }
        return true
      })
    }

    if (assignedToFilter !== 'all') {
      all = all.filter(item => {
        const ownerId = ('owner_id' in item ? item.owner_id : null)
        const createdBy = ('created_by' in item ? item.created_by : null)
        return ownerId === assignedToFilter || createdBy === assignedToFilter
      })
    }

    return all
  }, [ticket, notes, activities, relations.tickets, historyEvents, selectedFilters, searchTerm, timeFilter, assignedToFilter, activeTab])

  const feedCounts = React.useMemo(
    () => buildFeedCounts(notes, activities, relations.tickets, historyEvents),
    [notes, activities, relations.tickets, historyEvents]
  )

  const upcomingTasks = combinedFeed.filter(item =>
    item.feedType === 'activity' && item.type === 'task' && !item.completed
  )

  const historyItems = combinedFeed.filter(item =>
    !(item.feedType === 'activity' && item.type === 'task' && !item.completed)
  )

  const groupedHistory = React.useMemo(() => {
    const groups: Record<string, typeof historyItems> = {}
    historyItems.forEach(item => {
      const date = new Date(itemTimestamp(item))
      const monthYear = date.toLocaleString(monthLocale, { month: 'long', year: 'numeric' })
      if (!groups[monthYear]) groups[monthYear] = []
      groups[monthYear].push(item)
    })
    return groups
  }, [historyItems, monthLocale])

  const getAssociations = React.useCallback(() => {
    if (!ticket) return []
    const assocs: { name: string; type: string }[] = []
    assocs.push({ name: ticket.subject, type: 'Ticket' })
    linkedContacts.forEach((row) => {
      assocs.push({ name: linkedContactDisplayName(row, text("Contact")), type: 'Contact' })
    })
    linkedCompanies.forEach((row) => {
      assocs.push({ name: row.name || row.id, type: 'Company' })
    })
    linkedDeals.forEach((row) => {
      assocs.push({ name: row.name || row.title || text("Deal"), type: 'Deal' })
    })
    return assocs
  }, [ticket, linkedContacts, linkedCompanies, linkedDeals, text])

  /** Task / call slices of the feed – they get their own Related cards. */
  const taskItems = React.useMemo(
    () => activities.filter((a) => a.type === "task"),
    [activities]
  )
  const callItems = React.useMemo(
    () => activities.filter((a) => a.type === "call"),
    [activities]
  )

  if (isLoading) {
    return <DetailPageSkeleton />
  }

  if (!ticket) {
    return (
      <CrmDetailLayout backLine={text("Tickets")} backHref="/tickets" lang={language} dir={dir}>
        <div className="w-full flex flex-col items-center justify-center h-full text-muted-foreground">
          <h2 className="text-xl font-bold mb-2 text-foreground">{text("Ticket not found")}</h2>
          <p>{text("The ticket you are looking for does not exist or has been deleted.")}</p>
        </div>
      </CrmDetailLayout>
    )
  }

  /**
   * Header owner label. `owner_id` is the source of truth (the payload's
   * `owner` join is not always present), so resolve it against the workspace
   * profiles and fall back to the hydrated relation / owner_name.
   */
  const activeOwner = ticket.owner_id
    ? (profiles.find((p) => p.id === ticket.owner_id || p.clerk_user_id === ticket.owner_id) || ticket.owner)
    : undefined
  const ownerName = activeOwner
    ? `${activeOwner.first_name || ""} ${activeOwner.last_name || ""}`.trim() || ticket.owner_name || text("Unassigned")
    : ticket.owner_name || text("Unassigned")

  const relatedCount =
    notes.length +
    linkedContacts.length +
    linkedDeals.length +
    linkedCompanies.length +
    taskItems.length +
    callItems.length +
    relations.orders.length +
    relations.documents.length +
    relations.products.length

  const lastActivityLabel = (() => {
    const first = combinedFeed[0] as unknown as { created_at?: string | null; due_date?: string | null } | undefined
    if (!first) return text("None")
    const stamp = new Date(first.created_at || first.due_date || 0).getTime()
    return stamp ? new Date(stamp).toLocaleDateString(dateLocale) : text("None")
  })()

  return (
    <CrmDetailLayout
      backLine={text("Tickets")}
      backHref="/tickets"
      lang={language}
      dir={dir}
      header={
        <RecordHeader
          title={ticket.subject}
          avatar={
            <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <LifeBuoy className="w-7 h-7" />
            </div>
          }
          actions={
            <div className="flex items-center gap-2">
              {/* Ticket owner picker – one click to reassign the record */}
              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-2 px-2.5 text-[13px] font-semibold max-w-[240px]"
                    title={text("Ticket owner")}
                  >
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ownerName}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={dir === "rtl" ? "start" : "end"} className="w-[230px] p-1 shadow-lg border-border z-[200]">
                  <div className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    {text("Ticket owner")}
                  </div>
                  {ownerOptions.map((option) => {
                    const isActive = (ticket.owner_id || "") === option.value
                    return (
                      <DropdownMenuItem
                        key={option.value || "unassigned"}
                        className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                        onClick={() =>
                          handleUpdateTicket({
                            owner_id: (option.value || null) as unknown as Ticket["owner_id"],
                          })
                        }
                      >
                        <User className="w-4 h-4 me-2 shrink-0" />
                        <span className="truncate">{option.label}</span>
                        {isActive ? (
                          <span className="ms-auto ps-2 text-[13px] font-bold text-primary">✓</span>
                        ) : null}
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 w-8 p-0" title={text("More actions")}>
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={dir === "rtl" ? "start" : "end"} className="w-[280px] p-1 shadow-lg border-border z-[200]">
                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={loadPropertyHistory}
                  >
                    {text("View property history")}
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={() => setSummarizeOpen(true)}
                  >
                    {text("Summarize record")}
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={() => setRecordAccessOpen(true)}
                  >
                    {text("Record access")}
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={handleExportTicket}
                  >
                    {text("Export to CSV")}
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuItem
                    className="text-[14px] text-destructive px-3 py-2 cursor-pointer hover:bg-destructive/10"
                    onClick={handleDeleteTicket}
                  >
                    {text("Delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        />
      }
    >

      {/* CENTER PANEL: Activity & Feed */}
      <CrmDetailCenterPanel>
        <ActivityFeedCenterPanel
          entityType="ticket"
          entityId={id}
          workspaceId={ticket?.workspace_id ?? undefined}
          profiles={profiles}
          currentUser={currentUser}
          showTabs={['notes', 'tasks', 'tickets']}
          showFilterTabs={['all', 'notes', 'tasks', 'tickets', 'calls', 'companies', 'deals', 'orders', 'documents', 'products', 'changes']}
          feedItems={combinedFeed}
          feedCounts={feedCounts}
          upcomingTasks={upcomingTasks}
          groupedHistory={groupedHistory}
          activeEditor={activeEditor}
          setActiveEditor={setActiveEditor}
          isCollapsedAll={isCollapsedAll}
          setIsCollapsedAll={setIsCollapsedAll}
          selectedFilters={selectedFilters}
          setSelectedFilters={setSelectedFilters}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onRefresh={fetchData}
          getAssociations={getAssociations}
          language={language}
          dir={dir}
        />
      </CrmDetailCenterPanel>

      {/* RIGHT RAIL: Details / Related */}
      <RecordDetailRail
        objectType="ticket"
        record={ticket}
        ownerName={ownerName}
        ownerOptions={ownerOptions}
        onUpdate={handleUpdateTicket}
        settingsHref="/tickets/settings/record-fields"
        relatedCount={relatedCount}
        language={language}
        dir={dir}
        layoutRegions={layout.draft}
        layoutStatus={layout.status}
        onLayoutRetry={layout.retry}
        onEditingChange={(dirty) => layout.setRecordDraftDirty("details", dirty)}
        segments={[
          { key: "notes", label: text("Notes"), count: feedCounts.notes, color: "hsl(var(--status-info))" },
          { key: "tasks", label: text("Tasks"), count: feedCounts.tasks, color: "hsl(var(--status-warning))" },
          { key: "tickets", label: text("Tickets"), count: feedCounts.tickets, color: "hsl(var(--status-danger))" },
          { key: "calls", label: text("Calls"), count: feedCounts.calls, color: "hsl(var(--status-success))" },
        ]}
        stats={[
          {
            key: "status",
            label: text("Status"),
            value: resolveOptionLabel("status", ticket.status || "open"),
          },
          {
            key: "priority",
            label: text("Priority"),
            value: resolveOptionLabel("priority", ticket.priority || "medium"),
          },
          {
            key: "created",
            label: text("Created"),
            value: ticket.created_at ? new Date(ticket.created_at).toLocaleDateString(dateLocale) : "--",
          },
          { key: "last", label: text("Last activity"), value: lastActivityLabel },
          { key: "owner", label: text("Owner"), value: ownerName },
        ]}
      >
        <LayoutRailCards regions={layout.draft} regionId="related" cardIds={RELATED_CARD_IDS}
          status={layout.status} onEditingChange={(dirty) => layout.setRecordDraftDirty("related", dirty)}>
          <RelatedCard
            title={text("Notes")}
            count={notes.length || 0}
            icon={<StickyNote className="w-4 h-4" />}
            tone="info"
            empty={text("No notes found.")}
            emptyAction={
              <button
                onClick={() => setIsNoteSheetOpen(true)}
                className="text-[13px] font-bold text-primary hover:underline"
              >
                {text("+ Create a note")}
              </button>
            }
            actions={
              <>
                <button
                  onClick={() => setIsNoteSheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {text("Add")}
                </button>
                <button
                  onClick={() => router.push(`/tickets/${id}/settings`)}
                  className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-[color:var(--color-slate-50)] text-muted-foreground transition-colors shrink-0"
                  title={text("Customize right panel")}
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {notes.slice(0, 10).map((note) => (
              <RelatedListItem
                key={note.id}
                icon={<StickyNote className="w-4 h-4" />}
                tone="info"
                title={<span className="line-clamp-2">{note.content}</span>}
                meta={
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(note.created_at).toLocaleDateString(monthLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                }
              />
            ))}
          </RelatedCard>

          <RelatedCard
            title={text("Contacts")}
            count={linkedContacts.length}
            icon={<Users className="w-4 h-4" />}
            tone="purple"
            empty={text("No contacts associated.")}
            emptyIcon={
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4 relative">
                <Search className="w-8 h-8 text-border" />
                <div className="absolute top-0 end-0 w-6 h-6 bg-background border border-border rounded flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              </div>
            }
            actions={
              <button
                onClick={() => router.push(`/tickets/${id}/settings`)}
                className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-[color:var(--color-slate-50)] text-muted-foreground transition-colors shrink-0"
                title={text("Customize right panel")}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            }
          >
            {linkedContacts.map((c) => (
              <RelatedListItem
                key={c.id}
                icon={<Users className="w-4 h-4" />}
                tone="purple"
                link
                onClick={() => router.push(`/contacts/${c.id}`)}
                title={linkedContactDisplayName(c, text("Contact"))}
                subtitle={c.subtitle || c.email || text("No email")}
              />
            ))}
          </RelatedCard>

          <RelatedCard
            title={text("Deals")}
            count={linkedDeals.length}
            icon={<TrendingUp className="w-4 h-4" />}
            tone="success"
            empty={text("No deals associated.")}
            actions={
              <button
                onClick={() => router.push(`/tickets/${id}/settings`)}
                className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-[color:var(--color-slate-50)] text-muted-foreground transition-colors shrink-0"
                title={text("Customize right panel")}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            }
          >
            {linkedDeals.map((deal) => (
              <RelatedListItem
                key={deal.id}
                icon={<TrendingUp className="w-4 h-4" />}
                tone="success"
                link
                onClick={() => router.push(`/deals/${deal.id}`)}
                title={deal.name || deal.title || text("Deal")}
                right={
                  deal.amount != null
                    ? formatCurrency(Number(deal.amount))
                    : undefined
                }
                meta={
                  deal.stage ? (
                    <RelatedMetaChip tone={(deal.stage || '').toLowerCase() === 'won' ? 'success' : 'info'}>
                      {dealStageLabel(language, deal.stage, deal.stage)}
                    </RelatedMetaChip>
                  ) : deal.subtitle ? (
                    <RelatedMetaChip tone="info">{deal.subtitle}</RelatedMetaChip>
                  ) : undefined
                }
              />
            ))}
          </RelatedCard>

          <RelatedCard
            title={text("Companies")}
            count={linkedCompanies.length}
            icon={<Building2 className="w-4 h-4" />}
            tone="warning"
            empty={text("No companies associated.")}
            actions={
              <button
                onClick={() => router.push(`/tickets/${id}/settings`)}
                className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-[color:var(--color-slate-50)] text-muted-foreground transition-colors shrink-0"
                title={text("Customize right panel")}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            }
          >
            {linkedCompanies.map((company) => (
              <RelatedListItem
                key={company.id}
                icon={<Building2 className="w-4 h-4" />}
                tone="warning"
                link
                onClick={() => router.push(`/companies/${company.id}`)}
                title={company.name || company.id}
                subtitle={company.subtitle || company.domain || text("No domain")}
              />
            ))}
          </RelatedCard>

        {/* Association cards shared with the contact detail page */}
        <TaskListCard tasks={taskItems} language={language} dir={dir} />
        <CallListCard calls={callItems} language={language} dir={dir} />
        <OrderListCard orders={relations.orders} onOpen={(order) => router.push(`/orders/${order}`)} language={language} dir={dir} />
        <DocumentListCard documents={relations.documents} onOpen={(doc) => router.push(`/documents/${doc}`)} language={language} dir={dir} />
        <ProductListCard products={relations.products} language={language} dir={dir} />
        </LayoutRailCards>

        <CustomCardsRenderer cards={customRightCards} addedIds={[]} basePath={`/tickets/${id}/settings`} ready={ready} side="right" />
      </RecordDetailRail>

      {/* Activity Editor Sheets */}
      <NoteEditorSheet
        open={isNoteSheetOpen}
        onClose={() => setIsNoteSheetOpen(false)}
        onSaved={fetchData}
        entityType="ticket"
        entityId={id}
        workspaceId={workspaceId}
      />

      {propertyHistoryOpen && (
        <PropertyHistoryPanel
          open={propertyHistoryOpen}
          onOpenChange={setPropertyHistoryOpen}
          entityType="ticket"
          entityId={ticket.id}
          entityTitle={ticket.subject || text("Ticket")}
          refreshSignal={historyRefreshSignal}
          language={language}
          dir={dir}
        />
      )}

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityLabel="ticket"
        entityDisplayName={ticket?.subject || text("Untitled ticket")}
        onConfirm={execDeleteTicket}
        language={language}
        dir={dir}
      />

      {/* Summarize dialog */}
      <Dialog open={summarizeOpen} onOpenChange={setSummarizeOpen}>
        <DialogContent className="max-w-[560px]" dir={dir}>
          <DialogHeader>
            <DialogTitle>{text("Ticket summary")}</DialogTitle>
            <DialogDescription>{text("Auto-generated from this ticket's current data.")}</DialogDescription>
          </DialogHeader>
          {ticket && (
            <div className="space-y-3 text-[14px]">
              <p className="font-medium text-foreground">{ticket.subject}</p>
              <ul className="list-disc ps-5 space-y-1 text-muted-foreground">
                <li>{text("Status")}: {resolveOptionLabel("status", ticket.status || 'open')}</li>
                <li>{text("Priority")}: {resolveOptionLabel("priority", ticket.priority || 'medium')}</li>
                {ticket.contact && (
                  <li>
                    {text("Contact")}: {linkedContactDisplayName(ticket.contact, text("Contact"))}
                  </li>
                )}
                {ticket.company && (
                  <li>{text("Company")}: {ticket.company.name}</li>
                )}
                <li>{text("Created")}: {new Date(ticket.created_at).toLocaleDateString(dateLocale)}</li>
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSummarizeOpen(false)}>{text("Close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RecordAccessDialog
        open={recordAccessOpen}
        onOpenChange={setRecordAccessOpen}
        entityLabel="ticket"
        workspaceName={activeWorkspace?.name}
        memberCount={profiles.length}
        language={language}
        dir={dir}
      />
    </CrmDetailLayout>
  )
}
