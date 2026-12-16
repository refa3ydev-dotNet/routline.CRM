"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { CrmDetailLayout, CrmDetailCenterPanel } from "@/components/crm/CrmDetailLayout"
import { RecordHeader } from "@/components/crm/RecordHeader"
import { RecordDetailRail } from "@/components/crm/detail/RecordDetailRail"
import { Avatar } from "@/components/crm/Avatar"
import { dealsService } from "@/services/deals"
import { isMockMode } from "@/lib/api-mode"
import { propertyHistoryService } from "@/services/propertyHistory"
import { contactsService } from "@/services/contacts"
import { companiesService } from "@/services/companies"
import { ticketsService } from "@/services/tickets"
import { activitiesService } from "@/services/activities"
import { notesService } from "@/services/notes"
import { Deal, Contact, Company } from "@/lib/types/crm"
import { api } from "@/lib/api"
import { logAudit } from "@/lib/audit"
import { DetailPageSkeleton } from "@/components/shared/LoadingSkeleton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DollarSign, Mail, Phone, Calendar, Users, Building2,
  ChevronLeft, ChevronDown, Settings,
  Search, Plus, Pencil, ExternalLink,
  FileText, Sparkles, Copy, ChevronRight, Columns,
  RefreshCw, MoreHorizontal, User,
  StickyNote, Ticket
} from "lucide-react"
import { ActivityTaskCard } from "@/components/activity/ActivityTaskCard"
import { ActivityLogCard } from "@/components/activity/ActivityLogCard"
import { ActivityFilterPopover, ALL_ACTIVITY_TYPES } from "@/components/activity/ActivityFilterPopover"
import { ActivityFeedCenterPanel } from "@/components/crm/ActivityFeedCenterPanel"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { exportToCSV, formatCurrency } from "@/lib/utils"

import dynamic from "next/dynamic"
const NoteEditorSheet = dynamic(() => import("@/components/activities/NoteEditorSheet").then(m => ({ default: m.NoteEditorSheet })), { ssr: false })
import { AddContactToDealSheet } from "./add-contact-to-deal-sheet"
import { AddCompanyToDealSheet } from "./add-company-to-deal-sheet"
import { AddTicketSheet } from "@/app/contacts/[id]/add-ticket-sheet"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { authService } from "@/services/auth"
import { Profile } from "@/lib/types/crm"
import { cn } from "@/lib/utils"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { useAuth } from "@/hooks/use-auth"
import type { FieldOption } from "@/components/crm/EditableField"
import { PropertyHistoryDialog } from "@/components/crm/detail/PropertyHistoryDialog"
import { DeleteConfirmDialog } from "@/components/crm/detail/DeleteConfirmDialog"
import { RecordAccessDialog } from "@/components/crm/detail/RecordAccessDialog"
import { CustomCardsRenderer } from "@/components/crm/detail/CustomCardsRenderer"
import { buildCombinedFeed, buildFeedCounts, buildGroupedHistory, buildUpcomingTasks } from "@/components/crm/detail/feed-utils"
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
import { LayoutRailCards } from "@/components/crm/LayoutDrivenCards"
import { useRecordPageLayout } from "@/hooks/use-record-page-layout"
import { RelatedCard, RelatedListItem, RelatedMetaChip } from "@/components/crm/detail/RelatedCard"

/** Adapter: the fixed JSX order of the Related tab maps to these catalog card ids. */
const RELATED_CARD_IDS = [
  "notes", "contacts", "companies", "tickets",
  "tasks", "calls", "orders", "documents", "products",
]

export default function DealDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  // Legacy panel config still owns custom cards; system-card order/visibility now comes from the server layout.
  const { customRightCards, ready } = usePanelCards('deals')
  const layout = useRecordPageLayout("deal")
  const { workspaceId, loading: authLoading } = useAuth()
  const activeWorkspace = useAuth().activeWorkspace
  const [deal, setDeal] = React.useState<Deal | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [currentUser, setCurrentUser] = React.useState<any>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [selectedFilters, setSelectedFilters] = React.useState<string[]>(ALL_ACTIVITY_TYPES)
  const [activeEditor, setActiveEditor] = React.useState<'note' | 'email' | 'task' | 'call' | 'meeting' | 'ticket' | null>(null)
  const [searchTerm, setSearchTerm] = React.useState('')
  const [timeFilter, setTimeFilter] = React.useState('all')

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])
  const [assignedToFilter, setAssignedToFilter] = React.useState('all')
  const [isCollapsedAll, setIsCollapsedAll] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState('all')
  const [showAddContact, setShowAddContact] = React.useState(false)
  const [showAddCompany, setShowAddCompany] = React.useState(false)
  const [isTicketSheetOpen, setIsTicketSheetOpen] = React.useState(false)
  const [isNoteSheetOpen, setIsNoteSheetOpen] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)

  // Actions dropdown modals / dialogs
  const [propertyHistoryOpen, setPropertyHistoryOpen] = React.useState(false)
  const [associationHistoryOpen, setAssociationHistoryOpen] = React.useState(false)
  const [reviewAssociationsOpen, setReviewAssociationsOpen] = React.useState(false)
  const [summarizeOpen, setSummarizeOpen] = React.useState(false)
  const [recordAccessOpen, setRecordAccessOpen] = React.useState(false)
  const [mergeOpen, setMergeOpen] = React.useState(false)
  const [mergeTargetId, setMergeTargetId] = React.useState<string>('')
  const [mergeConfirmOpen, setMergeConfirmOpen] = React.useState(false)
  const [mergeSearch, setMergeSearch] = React.useState('')
  const [propertyChangeLog, setPropertyChangeLog] = React.useState<any[]>([])
  const [associationChangeLog, setAssociationChangeLog] = React.useState<any[]>([])
  const [associationSearch, setAssociationSearch] = React.useState('')
  const [candidateDeals, setCandidateDeals] = React.useState<Deal[]>([])
  const [linkedContactsList, setLinkedContactsList] = React.useState<Contact[]>([])
  const [linkedCompaniesList, setLinkedCompaniesList] = React.useState<Company[]>([])
  const [notes, setNotes] = React.useState<any[]>([])
  const [activities, setActivities] = React.useState<any[]>([])
  /** Associations and audit trail loaded for the Related rail. */
  const [relations, setRelations] = React.useState<RecordRelations>(EMPTY_RELATIONS)

  const ownerOptions: FieldOption[] = React.useMemo(() => [
    { label: "Unassigned", value: "" },
    ...profiles.map((p: Profile) => ({
      label: `${p.first_name} ${p.last_name}`,
      value: p.clerk_user_id || p.id,
    })),
  ], [profiles])

  const fetchData = React.useCallback(async () => {
    if (!workspaceId) {
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    try {
      const dealRes = await dealsService.getById(id, workspaceId!)
      if (dealRes.error) throw dealRes.error
      setDeal(dealRes.data as unknown as Deal)

      const dealWorkspaceId = (dealRes.data as unknown as Deal)?.workspace_id
      const [userRes, profilesRes] = await Promise.all([
        authService.getUser(),
        dealWorkspaceId ? authService.listProfiles(dealWorkspaceId) : Promise.resolve({ data: [] as Profile[] | null, error: null })
      ])

      setCurrentUser(userRes)
      setProfiles(profilesRes.data || [])

      if (dealWorkspaceId) {
        const dealData = dealRes.data as unknown as Deal
        const [notesRes, activitiesRes, related] = await Promise.all([
          notesService.getAll({ workspace_id: dealWorkspaceId, deal_id: id, limit: 200 }),
          activitiesService.getAll({ workspace_id: dealWorkspaceId, deal_id: id, limit: 200 }),
          fetchRecordRelations({
            selfId: id,
            recordType: "deal",
            contactIds: dealData?.contact_id ? [dealData.contact_id] : [],
            companyIds: dealData?.company_id ? [dealData.company_id] : [],
            dealIds: [id],
            includeContactTickets: true,
            includeContactOrders: true,
            includeDealOrders: true,
          }),
        ])
        setNotes(notesRes.data || [])
        setActivities(activitiesRes.data || [])
        setRelations(related)
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load deal data")
    } finally {
      setIsLoading(false)
    }
  }, [id, workspaceId])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  React.useEffect(() => {
    if (mergeOpen && workspaceId) {
      setMergeSearch('')
      setMergeTargetId('')
      dealsService.getAll({}, { workspace_id: workspaceId }).then((res) => {
        const all = (res.data || []) as Deal[]
        setCandidateDeals(all.filter((d) => d.id !== id))
      })
    }
  }, [mergeOpen, id, workspaceId])

  // Real-time synchronization
  const silentRefresh = React.useCallback(async () => {
    if (!workspaceId) return
    try {
      const dealRes = await dealsService.getById(id, workspaceId)
      if (dealRes.error || !dealRes.data) {
        setDeal(null)
        toast.error("This deal is no longer available to you.")
        router.replace("/deals")
        return
      }
      setDeal(dealRes.data as unknown as Deal)
      if (propertyHistoryOpen && !isMockMode) {
        const history = await propertyHistoryService.loadByEntity('deal', id)
        setPropertyChangeLog(history.map(entry => ({
          modified_by_name: entry.changed_by, date_of_change: entry.changed_at,
          changes: `${entry.property_label}: ${entry.changed_to_display}`,
        })))
      }
    } catch (err) {
      console.error("Silent refresh failed:", err)
    }
  }, [id, workspaceId, propertyHistoryOpen, router])

  useRealtimeRecords({
    workspaceId,
    resources: ["deals"],
    enabled: !isMockMode,
    onStatus: (status) => {
      if (status === "revoked") {
        setDeal(null)
        toast.error("This deal is no longer available to you.")
        router.replace("/deals")
      }
    },
    onChange: ({ resources, resync }) => {
      if (!resync && !resources.includes("deals")) return
      void silentRefresh()
    },
  })

  const handleUpdateDeal = React.useCallback(async (data: Partial<Deal>) => {
    if (!deal) return
    try {
      const res = await dealsService.update(deal.id, data, workspaceId!)
      if (res.error) throw res.error
      setDeal(res.data)
      toast.success("Deal updated")
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update deal")
    }
  }, [deal])

  const handleDeleteDeal = React.useCallback(async () => {
    if (!deal) return
    setDeleteDialogOpen(true)
  }, [deal])

  const execDeleteDeal = React.useCallback(async () => {
    if (!deal) return
    try {
      const { error } = await dealsService.delete(deal.id, deal.workspace_id!)
      if (error) throw error
      toast.success("Deal deleted")
      router.push("/deals")
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete deal")
    }
  }, [deal, router])

  const handleExportDeal = React.useCallback(() => {
    if (!deal) return
    const flat: Record<string, unknown> = {
      id: deal.id,
      title: deal.title,
      stage: deal.stage,
      amount: deal.amount,
      probability: deal.probability,
      owner_id: deal.owner_id,
      contact_id: deal.contact_id,
      company_id: deal.company_id,
      created_at: deal.created_at,
      updated_at: deal.updated_at,
    }
    exportToCSV([flat], `deal_${deal.id}`)
    if (workspaceId) {
      logAudit({ workspace_id: workspaceId, action: 'Export', category: 'Deal', subcategory: 'Deal Exported', source: 'web', modifiedBy: currentUser })
    }
    toast.success("Deal data exported")
  }, [deal, workspaceId, currentUser])

  const loadPropertyHistory = React.useCallback(async () => {
    if (!deal || !workspaceId) return
    setPropertyHistoryOpen(true)
    try {
      if (!isMockMode) {
        const history = await propertyHistoryService.loadByEntity('deal', deal.id)
        setPropertyChangeLog(history.map(entry => ({
          modified_by_name: entry.changed_by, date_of_change: entry.changed_at,
          changes: `${entry.property_label}: ${entry.changed_to_display}`,
        })))
        return
      }
      const { data } = await api.get<any[]>(`/audit-log?workspace_id=${workspaceId}&category=Deal&subcategory=Deal%20Updated`)
      const entries = (data || []).filter((e: any) => e.record_id === deal.id)
      setPropertyChangeLog(entries)
    } catch {
      setPropertyChangeLog([])
    }
  }, [deal, workspaceId])

  const loadAssociationHistory = React.useCallback(async () => {
    if (!deal || !workspaceId) return
    setAssociationHistoryOpen(true)
    try {
      const { data } = await api.get<any[]>(`/audit-log?workspace_id=${workspaceId}&category=Deal&subcategory=Association%20Changed`)
      const entries = (data || []).filter((e: any) => e.record_id === deal.id)
      setAssociationChangeLog(entries)
    } catch {
      setAssociationChangeLog([])
    }
  }, [deal, workspaceId])

  /**
   * When things happened to this deal: its company, orders, documents and
   * products contribute their own stamps, the audit log every edit.
   */
  const historyEvents = React.useMemo<HistoryEvent[]>(() => {
    if (!deal) return []
    const sections: RelatedSection[] = [
      { type: "company", items: relations.companies.map((row: any) => ({ title: row.name || row.id, record: row })) },
      { type: "order", items: relations.orders.map((order) => ({ title: order.order_number || order.title || order.id, record: order })) },
      { type: "document", items: relations.documents.map((doc) => ({ title: doc.name || doc.id, record: doc })) },
      { type: "product", items: relations.products.map(({ product, item }) => ({ title: product.name, record: item })) },
    ]
    return buildRelatedHistoryEvents(sections, relations.auditEntries, deal.title || "this deal")
  }, [deal, relations])

  const combinedFeed = React.useMemo(() => {
    if (!deal) return []
    const notesItems = notes.map((n: any) => ({ ...n, feedType: 'note' as const }))
    const activityItems = activities.map((a: any) => ({ ...a, feedType: 'activity' as const }))
    const ticketItems = relations.tickets.map((t: any) => ({ ...t, feedType: 'activity' as const, type: 'ticket' }))

    let all = [...notesItems, ...activityItems, ...ticketItems, ...historyEvents].sort((a, b) => {
      const dateA = new Date(a.created_at || (a as any).due_date).getTime()
      const dateB = new Date(b.created_at || (b as any).due_date).getTime()
      return dateB - dateA
    })

    if (activeTab !== 'all') {
      all = all.filter(item => {
        if (activeTab === 'notes') return item.feedType === 'note'
        if (activeTab === 'tasks') return item.feedType === 'activity' && item.type === 'task'
        if (activeTab === 'tickets') return item.feedType === 'activity' && item.type === 'ticket'
        if (activeTab === 'emails') return item.feedType === 'activity' && item.type === 'email'
        if (activeTab === 'calls') return item.feedType === 'activity' && item.type === 'call'
        if (activeTab === 'meetings') return item.feedType === 'activity' && item.type === 'meeting'
        // Section pills mirror the cards of the Related rail.
        if (activeTab === 'companies') return item.feedType === 'related' && item.type === 'company'
        if (activeTab === 'orders') return item.feedType === 'related' && item.type === 'order'
        if (activeTab === 'documents') return item.feedType === 'related' && item.type === 'document'
        if (activeTab === 'products') return item.feedType === 'related' && item.type === 'product'
        if (activeTab === 'changes') return item.feedType === 'change'
        return true
      })
    }

    all = all.filter(item => {
      // Association and audit entries are not activity types.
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
      return true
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
        const itemDate = new Date(item.created_at || (item as any).due_date)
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
  }, [deal, notes, activities, relations, historyEvents, selectedFilters, searchTerm, timeFilter, assignedToFilter, activeTab])

  const upcomingTasks = combinedFeed.filter(item =>
    item.feedType === 'activity' && item.type === 'task' && !item.completed
  )

  const historyItems = combinedFeed.filter(item =>
    !(item.feedType === 'activity' && item.type === 'task' && !item.completed)
  )

  const groupedHistory = React.useMemo(() => {
    const groups: Record<string, any[]> = {}
    historyItems.forEach(item => {
      const date = new Date(item.created_at || (item as any).due_date)
      const monthYear = date.toLocaleString('en-US', { month: 'long', year: 'numeric' })
      if (!groups[monthYear]) groups[monthYear] = []
      groups[monthYear].push(item)
    })
    return groups
  }, [historyItems])

  const feedCounts = React.useMemo(
    () => buildFeedCounts(notes, activities, relations.tickets, historyEvents),
    [notes, activities, relations.tickets, historyEvents]
  )

  const getAssociations = React.useCallback(() => {
    if (!deal) return []
    const assocs: { name: string; type: string }[] = []
    assocs.push({ name: deal.title, type: 'Deal' })
    relations.contacts.forEach((row: any) => {
      assocs.push({ name: `${row.first_name} ${row.last_name || ''}`.trim(), type: 'Contact' })
    })
    relations.companies.forEach((row: any) => {
      assocs.push({ name: row.name, type: 'Company' })
    })
    return assocs
  }, [deal, relations.contacts, relations.companies])

  /** Task / call slices of the feed – they get their own Related cards. */
  const taskItems = React.useMemo(
    () => activities.filter((a: any) => a.type === "task"),
    [activities]
  )
  const callItems = React.useMemo(
    () => activities.filter((a: any) => a.type === "call"),
    [activities]
  )

  if (isLoading) {
    return <DetailPageSkeleton />
  }

  if (!deal) {
    return (
      <CrmDetailLayout backLine="Deals" backHref="/deals">
        <div className="w-full flex flex-col items-center justify-center h-full text-muted-foreground">
          <h2 className="text-xl font-bold mb-2 text-foreground">Deal not found</h2>
          <p>The deal you are looking for does not exist or has been deleted.</p>
        </div>
      </CrmDetailLayout>
    )
  }

  /**
   * Header owner label. `owner_id` is the source of truth (the payload's
   * `owner` join is not always present), so resolve it against the workspace
   * profiles and fall back to the hydrated relation.
   */
  const activeOwner = deal.owner_id
    ? (profiles.find((p) => (p.clerk_user_id || p.id) === deal.owner_id) || deal.owner)
    : undefined
  const ownerName = activeOwner
    ? `${activeOwner.first_name || ""} ${activeOwner.last_name || ""}`.trim() || "Unassigned"
    : "Unassigned"

  /** Cards on the Related tab — the same count the contact rail shows. */
  const relatedCount =
    notes.length +
    relations.contacts.length +
    relations.companies.length +
    relations.tickets.length +
    taskItems.length +
    callItems.length +
    relations.orders.length +
    relations.documents.length +
    relations.products.length

  const lastActivityLabel = (() => {
    const first = combinedFeed[0] as unknown as { created_at?: string | null; due_date?: string | null } | undefined
    if (!first) return "None"
    const stamp = new Date(first.created_at || first.due_date || 0).getTime()
    return stamp ? new Date(stamp).toLocaleDateString() : "None"
  })()
  return (
    <CrmDetailLayout
      backLine="Deals"
      backHref="/deals"
      header={
        <RecordHeader
          title={deal.title}
          avatar={
            <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <DollarSign className="w-7 h-7" />
            </div>
          }
          actions={
            <div className="flex items-center gap-2">
              {/* Deal owner picker – one click to reassign the record */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-2 px-2.5 text-[13px] font-semibold max-w-[240px]"
                    title="Deal owner"
                  >
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ownerName}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[230px] p-1 shadow-lg border-border z-[200]">
                  <div className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    Deal owner
                  </div>
                  {ownerOptions.map((option) => {
                    const isActive = (deal.owner_id || "") === option.value
                    return (
                      <DropdownMenuItem
                        key={option.value || "unassigned"}
                        className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                        onClick={() =>
                          handleUpdateDeal({
                            owner_id: (option.value || null) as unknown as Deal["owner_id"],
                          })
                        }
                      >
                        <User className="w-4 h-4 mr-2 shrink-0" />
                        <span className="truncate">{option.label}</span>
                        {isActive ? (
                          <span className="ml-auto pl-2 text-[13px] font-bold text-primary">✓</span>
                        ) : null}
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 w-8 p-0" title="More actions">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[280px] p-1 shadow-lg border-border z-[200]">
                  <DropdownMenuItem className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent">
                    Unfollow
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={loadPropertyHistory}
                  >
                    View property history
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={loadAssociationHistory}
                  >
                    View association history
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={() => {
                      setLinkedContactsList(relations.contacts as unknown as Contact[])
                      setLinkedCompaniesList(relations.companies as unknown as Company[])
                      setReviewAssociationsOpen(true)
                    }}
                  >
                    Review associations
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={() => setSummarizeOpen(true)}
                  >
                    Summarize record
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={() => setRecordAccessOpen(true)}
                  >
                    Record access
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={handleExportDeal}
                  >
                    Export to CSV
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={() => {
                      setMergeSearch('')
                      setMergeTargetId('')
                      if (!isMockMode) { toast.info('Deal merging is not available yet.'); return }
                      setMergeOpen(true)
                    }}
                  >
                    Merge deal
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuItem
                    className="text-[14px] text-destructive px-3 py-2 cursor-pointer hover:bg-destructive/10"
                    onClick={handleDeleteDeal}
                  >
                    Delete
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
          entityType="deal"
          entityId={id}
          workspaceId={deal?.workspace_id ?? undefined}
          profiles={profiles}
          currentUser={currentUser}
          showTabs={['notes', 'tasks', 'tickets']}
          showFilterTabs={['all', 'notes', 'tasks', 'tickets', 'calls', 'companies', 'orders', 'documents', 'products', 'changes']}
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
        />
      </CrmDetailCenterPanel>

      {/* RIGHT RAIL: Details / Related */}
      <RecordDetailRail
        objectType="deal"
        record={deal}
        ownerName={ownerName}
        ownerOptions={ownerOptions}
        onUpdate={handleUpdateDeal}
        settingsHref="/deals/settings/record-fields"
        relatedCount={relatedCount}
        layoutRegions={layout.draft}
        layoutStatus={layout.status}
        onLayoutRetry={layout.retry}
        onEditingChange={(dirty) => layout.setRecordDraftDirty("details", dirty)}
        segments={[
          { key: "notes", label: "Notes", count: feedCounts.notes, color: "hsl(var(--status-info))" },
          { key: "tasks", label: "Tasks", count: feedCounts.tasks, color: "hsl(var(--status-warning))" },
          { key: "tickets", label: "Tickets", count: feedCounts.tickets, color: "hsl(var(--status-danger))" },
          { key: "calls", label: "Calls", count: feedCounts.calls, color: "hsl(var(--status-success))" },
        ]}
        stats={[
          { key: "amount", label: "Amount", value: formatCurrency(deal.amount || 0) },
          {
            key: "stage",
            label: "Stage",
            value: (deal.stage ?? "new").replace(/_/g, " "),
          },
          {
            key: "created",
            label: "Created",
            value: deal.created_at ? new Date(deal.created_at).toLocaleDateString() : "--",
          },
          { key: "last", label: "Last activity", value: lastActivityLabel },
          { key: "owner", label: "Owner", value: ownerName },
        ]}
      >
        <LayoutRailCards regions={layout.draft} regionId="related" cardIds={RELATED_CARD_IDS}
          status={layout.status} onEditingChange={(dirty) => layout.setRecordDraftDirty("related", dirty)}>
          <RelatedCard
            title="Notes"
            count={notes.length || 0}
            icon={<StickyNote className="w-4 h-4" />}
            tone="info"
            empty="No notes found."
            emptyAction={
              <button
                onClick={() => setIsNoteSheetOpen(true)}
                className="text-[13px] font-bold text-primary hover:underline"
              >
                + Create a note
              </button>
            }
            actions={
              <>
                <button
                  onClick={() => setIsNoteSheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
                <button
                  onClick={() => router.push(`/deals/${id}/settings`)}
                  className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-[color:var(--color-slate-50)] text-muted-foreground transition-colors shrink-0"
                  title="Customize right panel"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {notes.slice(0, 10).map((note: any) => (
              <RelatedListItem
                key={note.id}
                icon={<StickyNote className="w-4 h-4" />}
                tone="info"
                title={<span className="line-clamp-2">{note.content}</span>}
                meta={
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(note.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                }
              />
            ))}
          </RelatedCard>

          <RelatedCard
            title="Contacts"
            count={relations.contacts.length}
            icon={<Users className="w-4 h-4" />}
            tone="purple"
            empty="No contacts associated."
            emptyIcon={
              <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center mb-4 relative">
                <Search className="w-8 h-8 text-border" />
                <div className="absolute top-0 right-0 w-6 h-6 bg-background border border-border rounded flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              </div>
            }
            emptyAction={
              <button
                onClick={() => setShowAddContact(true)}
                className="text-[13px] font-bold text-primary hover:underline"
              >
                + Add contact
              </button>
            }
            actions={
              <>
                <button
                  onClick={() => setShowAddContact(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
                <button
                  onClick={() => router.push(`/deals/${id}/settings`)}
                  className="w-8 h-8 rounded border border-border flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shrink-0"
                  title="Customize right panel"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {relations.contacts.map((c: any) => (
              <RelatedListItem
                key={c.id}
                icon={<Users className="w-4 h-4" />}
                tone="purple"
                link
                onClick={() => router.push(`/contacts/${c.id}`)}
                title={`${c.first_name} ${c.last_name || ''}`}
                subtitle={c.email || "No email"}
              />
            ))}
          </RelatedCard>

          <RelatedCard
            title="Companies"
            count={relations.companies.length}
            icon={<Building2 className="w-4 h-4" />}
            tone="warning"
            empty="No companies associated."
            emptyIcon={
              <div className="w-14 h-14 bg-secondary rounded-full flex items-center justify-center mb-3">
                <Building2 className="w-6 h-6 text-border" />
              </div>
            }
            emptyAction={
              <button
                onClick={() => setShowAddCompany(true)}
                className="text-[13px] font-bold text-primary hover:underline"
              >
                + Add company
              </button>
            }
            actions={
              <>
                <button
                  onClick={() => setShowAddCompany(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
                <button
                  onClick={() => router.push(`/deals/${id}/settings`)}
                  className="w-8 h-8 rounded border border-border flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shrink-0"
                  title="Customize right panel"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {relations.companies.map((row: any) => (
              <RelatedListItem
                key={row.id}
                icon={<Building2 className="w-4 h-4" />}
                tone="warning"
                link
                onClick={() => router.push(`/companies/${row.id}`)}
                title={row.name}
                subtitle={row.domain || "No domain"}
              />
            ))}
          </RelatedCard>

        {/* Tickets Card */}
          <RelatedCard
            title="Tickets"
            count={relations.tickets.length}
            icon={<Ticket className="w-4 h-4" />}
            tone="danger"
            empty="No tickets found."
            actions={
              <>
                <span className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Add
                </span>
                <button
                  onClick={() => router.push(`/deals/${id}/settings`)}
                  className="w-8 h-8 rounded border border-border flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shrink-0"
                  title="Customize right panel"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {relations.tickets.map((t: any) => (
              <RelatedListItem
                key={t.id}
                icon={<Ticket className="w-4 h-4" />}
                tone="danger"
                link
                onClick={() => router.push(`/tickets/${t.id}`)}
                title={t.subject || t.id}
                meta={
                  <>
                    <RelatedMetaChip tone={(t.status || 'open') === 'open' ? 'warning' : 'success'}>
                      {(t.status || 'open').replace(/_/g, ' ')}
                    </RelatedMetaChip>
                    <span className="text-[11px] text-muted-foreground uppercase font-bold">
                      {(t.priority || 'medium').replace(/_/g, ' ')}
                    </span>
                  </>
                }
              />
            ))}
          </RelatedCard>

        {/* Association cards shared with the contact detail page */}
        <TaskListCard tasks={taskItems} />
        <CallListCard calls={callItems} />
        <OrderListCard orders={relations.orders} onOpen={(order) => router.push(`/orders/${order}`)} />
        <DocumentListCard documents={relations.documents} onOpen={(doc) => router.push(`/documents/${doc}`)} />
        <ProductListCard products={relations.products} />
        </LayoutRailCards>

        <CustomCardsRenderer cards={customRightCards} addedIds={[]} basePath={`/deals/${id}/settings`} ready={ready} side="right" />
      </RecordDetailRail>

      {/* Add Contact Sheet */}
      <AddContactToDealSheet
        dealId={deal.id}
        open={showAddContact}
        onClose={() => setShowAddContact(false)}
        onSuccess={() => {
          fetchData()
          setShowAddContact(false)
        }}
      />

      {/* Add Company Sheet */}
      <AddCompanyToDealSheet
        dealId={deal.id}
        open={showAddCompany}
        onClose={() => setShowAddCompany(false)}
        onSuccess={() => {
          fetchData()
          setShowAddCompany(false)
        }}
      />

      <NoteEditorSheet
        open={isNoteSheetOpen}
        onClose={() => setIsNoteSheetOpen(false)}
        onSaved={fetchData}
        entityType="deal"
        entityId={id as string}
        workspaceId={deal?.workspace_id ?? ""}
      />
      <AddTicketSheet
        open={isTicketSheetOpen}
        onClose={() => setIsTicketSheetOpen(false)}
        contactId={deal?.contact?.id ?? ""}
        contactName={relations.contacts[0] ? `${relations.contacts[0].first_name ?? ''} ${relations.contacts[0].last_name ?? ''}`.trim() : undefined}
        companyId={deal?.company?.id}
        workspaceId={deal?.workspace_id ?? ""}
        onSuccess={() => { fetchData(); setIsTicketSheetOpen(false) }}
      />

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityLabel="deal"
        entityDisplayName={deal?.title || 'this deal'}
        onConfirm={execDeleteDeal}
      />

      <PropertyHistoryDialog
        open={propertyHistoryOpen}
        onOpenChange={setPropertyHistoryOpen}
        logs={propertyChangeLog}
        entityLabel="deal"
      />

      {/* Association history dialog */}
      <Dialog open={associationHistoryOpen} onOpenChange={setAssociationHistoryOpen}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Association history</DialogTitle>
            <DialogDescription>Changes to this deal&apos;s linked contacts and companies.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[420px] overflow-y-auto">
            {associationChangeLog.length === 0 ? (
              <p className="text-[13px] text-muted-foreground py-6 text-center">No association changes recorded yet.</p>
            ) : (
              <ul className="space-y-2">
                {associationChangeLog.map((e, i) => (
                  <li key={i} className="text-[13px] border border-border rounded p-3">
                    <div className="font-medium text-foreground">{e.modified_by_name || "System"}</div>
                    <div className="text-muted-foreground">{new Date(e.date_of_change).toLocaleString()}</div>
                    {e.changes && <pre className="mt-1 text-[12px] whitespace-pre-wrap">{JSON.stringify(e.changes, null, 2)}</pre>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssociationHistoryOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review associations dialog */}
      <Dialog open={reviewAssociationsOpen} onOpenChange={setReviewAssociationsOpen}>
        <DialogContent className="max-w-[640px]">
          <DialogHeader>
            <DialogTitle>Review associations</DialogTitle>
            <DialogDescription>Linked contacts and companies for this deal.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 max-h-[460px] overflow-y-auto">
            <div>
              <h4 className="text-[13px] font-semibold mb-2 text-foreground">Contacts</h4>
              {linkedContactsList.length > 0 ? (
                <div className="space-y-2">
                  {linkedContactsList.map(c => (
                    <div key={c.id} className="flex items-center justify-between border border-border rounded p-2">
                      <span className="text-[13px]">{c.first_name} {c.last_name || ''}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-muted-foreground">No contacts linked.</p>
              )}
            </div>
            <div>
              <h4 className="text-[13px] font-semibold mb-2 text-foreground">Companies</h4>
              {linkedCompaniesList.length > 0 ? (
                <div className="space-y-2">
                  {linkedCompaniesList.map(c => (
                    <div key={c.id} className="flex items-center justify-between border border-border rounded p-2">
                      <span className="text-[13px]">{c.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-muted-foreground">No companies linked.</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewAssociationsOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Summarize dialog */}
      <Dialog open={summarizeOpen} onOpenChange={setSummarizeOpen}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Deal summary</DialogTitle>
            <DialogDescription>Auto-generated from this deal&apos;s current data.</DialogDescription>
          </DialogHeader>
          {deal && (
            <div className="space-y-3 text-[14px]">
              <p className="font-medium text-foreground">{deal.title}</p>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                <li>Stage: {deal.stage?.replace(/_/g, ' ') || 'Unknown'}</li>
                <li>Amount: ${deal.amount?.toLocaleString() ?? '0'}</li>
                <li>Probability: {deal.probability ? `${deal.probability}%` : 'Not set'}</li>
                {relations.contacts.map((row: any) => <li key={row.id}>Contact: {row.first_name} {row.last_name || ''}</li>)}
                {relations.companies.map((row: any) => <li key={row.id}>Company: {row.name}</li>)}
                <li>Created: {new Date(deal.created_at).toLocaleDateString()}</li>
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSummarizeOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RecordAccessDialog
        open={recordAccessOpen}
        onOpenChange={setRecordAccessOpen}
        entityLabel="deal"
        workspaceName={activeWorkspace?.name}
        memberCount={profiles.length}
      />

      {/* Merge select target dialog */}
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="max-w-[560px]">
          <DialogHeader>
            <DialogTitle>Merge deal</DialogTitle>
            <DialogDescription>Select another deal to merge into {deal?.title}. The primary record is kept and the duplicate is deleted.</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={mergeSearch}
              onChange={e => setMergeSearch(e.target.value)}
              placeholder="Search other deals..."
              className="pl-9"
            />
          </div>
          <div className="max-h-[300px] overflow-y-auto space-y-1">
            {candidateDeals
              .filter(d => d.title?.toLowerCase().includes(mergeSearch.toLowerCase()))
              .slice(0, 20)
              .map(d => (
                <button
                  key={d.id}
                  onClick={() => { setMergeTargetId(d.id); setMergeConfirmOpen(true) }}
                  className="w-full text-left text-[13px] px-3 py-2 rounded hover:bg-accent flex items-center justify-between"
                >
                  <span>{d.title}</span>
                  <span className="text-muted-foreground text-[12px]">${d.amount?.toLocaleString() ?? '0'}</span>
                </button>
              ))}
            {candidateDeals.filter(d => d.title?.toLowerCase().includes(mergeSearch.toLowerCase())).length === 0 && (
              <p className="text-[12px] text-muted-foreground text-center py-4">No other deals available to merge.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeOpen(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Merge confirmation dialog */}
      <AlertDialog open={mergeConfirmOpen} onOpenChange={setMergeConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Merge deals?</AlertDialogTitle>
            <AlertDialogDescription>
              This will merge the selected deal into {deal?.title}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!isMockMode) { toast.info('Deal merging is not available yet.'); return }
                if (!mergeTargetId) return
                try {
                  await dealsService.delete(mergeTargetId)
                  toast.success('Deals merged')
                  setMergeConfirmOpen(false)
                  setMergeOpen(false)
                  fetchData()
                } catch {
                  toast.error('Merge failed')
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Merge &amp; delete duplicate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CrmDetailLayout>
  )
}
