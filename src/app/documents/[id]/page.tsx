"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { CrmDetailLayout, CrmDetailCenterPanel } from "@/components/crm/CrmDetailLayout"
import { RecordHeader } from "@/components/crm/RecordHeader"
import { RecordDetailRail } from "@/components/crm/detail/RecordDetailRail"
import { documentsService } from "@/services/documents"
import { activitiesService } from "@/services/activities"
import { notesService } from "@/services/notes"
import { Document as CrmDocument } from "@/lib/types/crm"
import { DetailPageSkeleton } from "@/components/shared/LoadingSkeleton"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  FileText, Mail, Phone, Calendar, Download, ExternalLink,
  ChevronLeft, ChevronDown, Settings, Copy,
  Search, Plus, RefreshCw, Users, MoreHorizontal, User,
  StickyNote, Zap, TrendingUp, Building2, Ticket
} from "lucide-react"
import { ActivityTaskCard } from "@/components/activity/ActivityTaskCard"
import { ActivityLogCard } from "@/components/activity/ActivityLogCard"
import { ActivityFilterPopover, ALL_ACTIVITY_TYPES } from "@/components/activity/ActivityFilterPopover"
import { ActivityFeedCenterPanel } from "@/components/crm/ActivityFeedCenterPanel"
const DynamicTiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then(mod => ({ default: mod.TiptapEditor })),
  { ssr: false }
)

import dynamic from "next/dynamic"
const NoteEditorSheet = dynamic(() => import("@/components/activities/NoteEditorSheet").then(m => ({ default: m.NoteEditorSheet })), { ssr: false })
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import DateTimePicker from "@/components/shared/date-time-picker"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { authService } from "@/services/auth"
import { Profile } from "@/lib/types/crm"
import { cn } from "@/lib/utils"
import { useRealtime } from "@/hooks/use-realtime"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText, formatCount } from "@/lib/application-i18n"
import { documentTypeLabel, formatDocumentSize } from "@/lib/field-configs/documents"
import { fromThrown, serviceErrorText } from "@/lib/service-error"
import type { FieldOption } from "@/components/crm/EditableField"
import { DeleteConfirmDialog } from "@/components/crm/detail/DeleteConfirmDialog"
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
  ProductListCard,
} from "@/components/crm/detail/RelatedListCards"
import { RelatedCard, RelatedListItem, RelatedMetaChip } from "@/components/crm/detail/RelatedCard"

export default function DocumentDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const { workspaceId, loading: authLoading } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params),
    [language]
  )
  const number = React.useCallback((value: number) => formatCount(language, value), [language])
  // Keeps fetchData free of a language dependency so switching UI language never re-fetches.
  const languageRef = React.useRef(language)
  React.useEffect(() => {
    languageRef.current = language
  }, [language])
  const { isEnabled, customLeftCards, customRightCards, leftAddedIds, ready } = usePanelCards('documents')

  const [document, setDocument] = React.useState<CrmDocument | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [currentUser, setCurrentUser] = React.useState<any>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [activities, setActivities] = React.useState<any[]>([])
  const [notes, setNotes] = React.useState<any[]>([])
  /** Associations and audit trail loaded for the Related rail. */
  const [relations, setRelations] = React.useState<RecordRelations>(EMPTY_RELATIONS)
  const [selectedFilters, setSelectedFilters] = React.useState<string[]>(ALL_ACTIVITY_TYPES)
  const [activeEditor, setActiveEditor] = React.useState<'note' | 'email' | 'task' | 'call' | 'meeting' | 'ticket' | null>(null)
  const [searchTerm, setSearchTerm] = React.useState('')
  const [timeFilter, setTimeFilter] = React.useState('all')
  const [assignedToFilter, setAssignedToFilter] = React.useState('all')
  const [isCollapsedAll, setIsCollapsedAll] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [isNoteSheetOpen, setIsNoteSheetOpen] = React.useState(false)

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  const fetchData = React.useCallback(async () => {
    if (!workspaceId) return
    setIsLoading(true)
    try {
      const { data: found, error } = await documentsService.getById(id)
      if (error) throw error

      if (found) {
        setDocument(found)

        const [userRes, profilesRes] = await Promise.all([
          authService.getUser(),
          authService.listProfiles(workspaceId),
        ])
        setCurrentUser(userRes)
        setProfiles(profilesRes.data || [])

        // The document hangs off one other record – everything the Related rail
        // and the History timeline show is resolved through that link.
        const relType = (found as any).related_type as string | undefined
        const relId = (found as any).related_id as string | undefined
        const fk =
          relType === "contact" ? "contact_id"
            : relType === "company" ? "company_id"
              : relType === "deal" ? "deal_id"
                : relType === "ticket" ? "ticket_id"
                  : null

        const noteFilters: Promise<{ data: any[] | null }> = fk && relId
          ? notesService.getAll({ workspace_id: workspaceId, limit: 200, [fk]: relId } as any)
          : Promise.resolve({ data: [] })
        const activityFilters: Promise<{ data: any[] | null }> = fk && relId
          ? activitiesService.getAll({ workspace_id: workspaceId, limit: 200, [fk]: relId } as any)
          : Promise.resolve({ data: [] })

        const [notesRes, activitiesRes, related] = await Promise.all([
          noteFilters,
          activityFilters,
          fetchRecordRelations({
            selfId: id,
            contactIds: relType === "contact" && relId ? [relId] : [],
            companyIds: relType === "company" && relId ? [relId] : [],
            dealIds: relType === "deal" && relId ? [relId] : [],
            orderIds: relType === "order" && relId ? [relId] : [],
            // A document hangs off a deal: mirror the deal page and pull that
            // deal's contact orders too, so both rails list the same records.
            includeContactOrders: relType === "contact" || relType === "deal",
            includeCompanyOrders: relType === "company",
            includeDealOrders: relType === "deal",
            includeCompanyContacts: relType === "company",
            includeContactTickets: true,
          }),
        ])
        setNotes(notesRes.data || [])
        setActivities(activitiesRes.data || [])
        setRelations(related)
      } else {
        const lang = languageRef.current
        toast.error(displayText({ language: lang }, "Document not found"))
      }
    } catch (err) {
      const lang = languageRef.current
      toast.error(
        serviceErrorText(lang, fromThrown(err, "Failed to load document details"))
          ?? displayText({ language: lang }, "Failed to load document details")
      )
    } finally {
      setIsLoading(false)
    }
  }, [id, workspaceId])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  useRealtime(React.useCallback((payload: any) => {
    const silentRefresh = async () => {
      try {
        const { data } = await documentsService.getById(id)

        if (data) setDocument(data)
      } catch (err) {
        console.error("Silent refresh failed:", err);
      }
    };
    silentRefresh();
  }, [id, workspaceId]))

  const handleDeleteDocument = React.useCallback(() => {
    if (!document) return
    setDeleteDialogOpen(true)
  }, [document])

  const execDeleteDocument = React.useCallback(async () => {
    if (!document) return
    try {
      const { error } = await documentsService.delete(document.id, {
        ifMatch: document.version ? `"${document.version}"` : undefined,
      })
      if (error) {
        toast.error(serviceErrorText(language, error) ?? text("Failed to delete document"))
        return
      }
      toast.success(text("Document deleted"))
      router.push("/documents")
    } catch (err: unknown) {
      toast.error(
        serviceErrorText(language, fromThrown(err, "Failed to delete document"))
          ?? text("Failed to delete document")
      )
    }
  }, [document, language, router, text])

  const handleDownload = React.useCallback(async () => {
    if (!document) return
    try {
      const { data, error } = await documentsService.getDownloadUrl(document.id)
      if (error || !data?.url) {
        toast.error(serviceErrorText(language, error) ?? text("Download URL not available"))
        return
      }
      window.open(data.url, "_blank")
    } catch {
      toast.error(text("Download failed"))
    }
  }, [document, language, text])

  const ownerOptions: FieldOption[] = React.useMemo(
    () => [
      { label: text("Unassigned"), value: "" },
      ...profiles.map((p: Profile) => ({
        label: `${p.first_name || ""} ${p.last_name || ""}`.trim() || text("Unknown"),
        value: p.clerk_user_id || p.id,
      })),
    ],
    [profiles, text]
  )

  const handleUpdateDocument = React.useCallback(
    async (data: Partial<CrmDocument>) => {
      if (!document) return
      try {
        const res = await documentsService.update(document.id, data, {
          ifMatch: document.version ? `"${document.version}"` : undefined,
        })
        if (res.error) {
          toast.error(serviceErrorText(language, res.error) ?? text("Failed to update document"))
          return
        }
        setDocument((d) => (d ? { ...d, ...(res.data || data) } : d))
        toast.success(text("Document updated"))
      } catch (err: unknown) {
        toast.error(
          serviceErrorText(language, fromThrown(err, "Failed to update document"))
            ?? text("Failed to update document")
        )
      }
    },
    [document, language, text]
  )

  const getFileIcon = (type: string) => {
    if (type.includes("pdf")) return "📄"
    if (type.includes("image")) return "🖼️"
    if (type.includes("spreadsheet") || type.includes("excel")) return "📊"
    if (type.includes("presentation")) return "📽️"
    if (type.includes("word") || type.includes("document")) return "📝"
    return "📁"
  }

  /**
   * When things happened to this document: the record it is attached to and
   * its orders / products, plus every audit entry.
   */
  const historyEvents = React.useMemo<HistoryEvent[]>(() => {
    if (!document) return []
    const sections: RelatedSection[] = [
      { type: "company", items: relations.companies.map((row: any) => ({ title: row.name || row.id, record: row })) },
      { type: "deal", items: relations.deals.map((row: any) => ({ title: row.title || row.id, record: row })) },
      { type: "order", items: relations.orders.map((order) => ({ title: order.order_number || order.title || order.id, record: order })) },
      { type: "product", items: relations.products.map(({ product, item }) => ({ title: product.name, record: item })) },
    ]
    return buildRelatedHistoryEvents(sections, relations.auditEntries, document.name || text("this document"))
  }, [document, relations, text])

  const combinedFeed = React.useMemo(() => {
    if (!document) return []
    const notesItems = notes.map(n => ({ ...n, feedType: 'note' as const }))
    const activitiesItems = activities.map(a => ({ ...a, feedType: 'activity' as const }))
    const ticketsItems = relations.tickets.map(t => ({ ...t, feedType: 'activity' as const, type: 'ticket' }))

    let all = [...notesItems, ...activitiesItems, ...ticketsItems, ...historyEvents].sort((a, b) => {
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
        if (activeTab === 'deals') return item.feedType === 'related' && item.type === 'deal'
        if (activeTab === 'orders') return item.feedType === 'related' && item.type === 'order'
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
  }, [document, notes, activities, relations, historyEvents, selectedFilters, searchTerm, timeFilter, assignedToFilter, activeTab])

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
    const groups: Record<string, any[]> = {}
    const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
    historyItems.forEach(item => {
      const date = new Date(item.created_at || (item as any).due_date)
      const monthYear = date.toLocaleString(locale, { month: 'long', year: 'numeric' })
      if (!groups[monthYear]) groups[monthYear] = []
      groups[monthYear].push(item)
    })
    return groups
  }, [historyItems, language])

  const getAssociations = React.useCallback(() => {
    if (!document) return []
    const assocs: { name: string; type: string }[] = [{ name: document.name, type: 'Document' }]
    relations.contacts.forEach((row: any) => {
      assocs.push({ name: `${row.first_name} ${row.last_name || ''}`.trim(), type: 'Contact' })
    })
    relations.companies.forEach((row: any) => {
      assocs.push({ name: row.name, type: 'Company' })
    })
    relations.deals.forEach((row: any) => {
      assocs.push({ name: row.title, type: 'Deal' })
    })
    return assocs
  }, [document, relations.contacts, relations.companies, relations.deals])

  /** Task / call slices of the feed – they get their own Related cards. */
  const taskItems = React.useMemo(
    () => activities.filter((a: any) => a.type === "task"),
    [activities]
  )
  const callItems = React.useMemo(
    () => activities.filter((a: any) => a.type === "call"),
    [activities]
  )

  /**
   * Header owner label. `owner_id` is the source of truth (the payload's
   * `owner` join is not always present), so resolve it against the workspace
   * profiles and fall back to the hydrated relation.
   */
  const activeOwner = document?.owner_id
    ? (profiles.find((p) => (p.clerk_user_id || p.id) === document.owner_id) || document.owner)
    : undefined
  const ownerName = activeOwner
    ? `${activeOwner.first_name || ""} ${activeOwner.last_name || ""}`.trim() || text("Unassigned")
    : text("Unassigned")

  /** Cards on the Related tab — the same count the contact rail shows. */
  const relatedCount =
    notes.length +
    relations.contacts.length +
    relations.companies.length +
    relations.deals.length +
    relations.orders.length +
    relations.tickets.length +
    taskItems.length +
    callItems.length +
    relations.products.length

  const lastActivityLabel = (() => {
    const first = combinedFeed[0] as unknown as { created_at?: string | null; due_date?: string | null } | undefined
    if (!first) return text("None")
    const stamp = new Date(first.created_at || first.due_date || 0).getTime()
    return stamp
      ? new Date(stamp).toLocaleDateString(language === "ar" ? "ar-EG-u-nu-latn" : undefined)
      : text("None")
  })()

  if (isLoading) {
    return <DetailPageSkeleton />
  }

  if (!document) {
    return (
      <CrmDetailLayout lang={language} dir={dir} backLine={text("Documents")} backHref="/documents">
        <div className="w-full flex flex-col items-center justify-center h-full text-muted-foreground">
          <h2 className="text-xl font-bold mb-2 text-foreground">{text("Document not found")}</h2>
          <p>{text("The document you are looking for does not exist or has been deleted.")}</p>
        </div>
      </CrmDetailLayout>
    )
  }

  return (
    <CrmDetailLayout
      lang={language}
      dir={dir}
      backLine={text("Documents")}
      backHref="/documents"
      header={
        <RecordHeader
          title={<bdi>{document.name}</bdi>}
          avatar={
            <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <span className="text-3xl leading-none">{getFileIcon(document.type || 'General')}</span>
            </div>
          }
          actions={
            <div className="flex items-center gap-2">
              {/* Document owner picker – one click to reassign the record */}
              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-2 px-2.5 text-[13px] font-semibold max-w-[240px]"
                    title={text("Document owner")}
                  >
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate"><bdi>{ownerName}</bdi></span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[230px] p-1 shadow-lg border-border z-[200]">
                  <div className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    {text("Document owner")}
                  </div>
                  {ownerOptions.map((option) => {
                    const isActive = (document.owner_id || "") === option.value
                    return (
                      <DropdownMenuItem
                        key={option.value || "unassigned"}
                        className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                        onClick={() =>
                          handleUpdateDocument({
                            owner_id: (option.value || null) as string | null,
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
                <DropdownMenuContent align="end" className="w-[260px] p-1 shadow-lg border-border z-[200]">
                  {true && (
                    <DropdownMenuItem
                      className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                      onClick={handleDownload}
                    >
                      {text("Open in new tab")}
                    </DropdownMenuItem>
                  )}
                  {true && (
                    <DropdownMenuItem
                      className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                      onClick={() => {
                        handleDownload()
                      }}
                    >
                      {text("Download")}
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator className="bg-border my-1" />

                  <DropdownMenuItem
                    className="text-[14px] text-destructive px-3 py-2 cursor-pointer hover:bg-destructive/10"
                    onClick={handleDeleteDocument}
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
          entityType="document"
          entityId={id}
          workspaceId={document?.workspace_id ?? undefined}
          profiles={profiles}
          currentUser={currentUser}
          showTabs={['notes', 'tasks', 'tickets']}
          showFilterTabs={['all', 'notes', 'tasks', 'tickets', 'calls', 'companies', 'deals', 'orders', 'products', 'changes']}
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
        />
      </CrmDetailCenterPanel>

      {/* RIGHT RAIL: Details / Related */}
      <RecordDetailRail
        objectType="document"
        record={document}
        ownerName={ownerName}
        ownerOptions={ownerOptions}
        onUpdate={handleUpdateDocument}
        settingsHref="/documents/settings/record-fields"
        relatedCount={relatedCount}
        language={language}
        dir={dir}
        segments={[
          { key: "notes", label: text("Notes"), count: feedCounts.notes, color: "hsl(var(--status-info))" },
          { key: "tasks", label: text("Tasks"), count: feedCounts.tasks, color: "hsl(var(--status-warning))" },
          { key: "tickets", label: text("Tickets"), count: feedCounts.tickets, color: "hsl(var(--status-danger))" },
          { key: "calls", label: text("Calls"), count: feedCounts.calls, color: "hsl(var(--status-success))" },
        ]}
        stats={[
          { key: "type", label: text("Type"), value: document.type ? documentTypeLabel(language, document.type) : undefined },
          {
            key: "size",
            label: text("Size"),
            value: document.size ? formatDocumentSize(document.size, language) : "--",
          },
          { key: "views", label: text("Views"), value: number(document.views_count ?? 0) },
          { key: "links", label: text("Links"), value: number(document.links_count ?? 0) },
          {
            key: "created",
            label: text("Created"),
            value: document.created_at
              ? new Date(document.created_at).toLocaleDateString(language === "ar" ? "ar-EG-u-nu-latn" : undefined)
              : "--",
          },
          { key: "last", label: text("Last activity"), value: lastActivityLabel },
          { key: "owner", label: text("Owner"), value: ownerName },
        ]}
      >
        {/* Notes Card */}
        <RelatedCard
          title={text("Notes")}
          count={notes.length}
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
            <span
              className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
              onClick={() => setIsNoteSheetOpen(true)}
            >
              <Plus className="w-3 h-3" /> {text("Add")}
            </span>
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
                  {new Date(note.created_at).toLocaleDateString(
                    language === "ar" ? "ar-EG-u-nu-latn" : "en-US",
                    { month: 'short', day: 'numeric', year: 'numeric' }
                  )}
                </span>
              }
            />
          ))}
        </RelatedCard>

        {/* Actions Card */}
        <RelatedCard
          title={text("Actions")}
          icon={<Zap className="w-4 h-4" />}
          tone="primary"
        >
          {true && (
            <Button
              variant="outline"
              className="w-full justify-start h-9 text-[13px]"
              onClick={handleDownload}
            >
              <ExternalLink className="h-4 w-4 me-2" /> {text("Open document")}
            </Button>
          )}
          {true && (
            <Button
              variant="outline"
              className="w-full justify-start h-9 text-[13px]"
              onClick={() => {
                handleDownload()
              }}
            >
              <Download className="h-4 w-4 me-2" /> {text("Download")}
            </Button>
          )}
        </RelatedCard>

        {/* Association cards resolved through the document's related record */}
        {relations.contacts.length > 0 && (
          <RelatedCard
            title={text("Contacts")}
            count={relations.contacts.length}
            icon={<Users className="w-4 h-4" />}
            tone="purple"
          >
            {relations.contacts.map((c: any) => (
              <RelatedListItem
                key={c.id}
                icon={<Users className="w-4 h-4" />}
                tone="purple"
                link
                onClick={() => router.push(`/contacts/${c.id}`)}
                title={`${c.first_name} ${c.last_name || ''}`}
              />
            ))}
          </RelatedCard>
        )}

        {relations.companies.length > 0 && (
          <RelatedCard
            title={text("Companies")}
            count={relations.companies.length}
            icon={<Building2 className="w-4 h-4" />}
            tone="warning"
          >
            {relations.companies.map((row: any) => (
              <RelatedListItem
                key={row.id}
                icon={<Building2 className="w-4 h-4" />}
                tone="warning"
                link
                onClick={() => router.push(`/companies/${row.id}`)}
                title={row.name}
              />
            ))}
          </RelatedCard>
        )}

        {relations.deals.length > 0 && (
          <RelatedCard
            title={text("Deals")}
            count={relations.deals.length}
            icon={<TrendingUp className="w-4 h-4" />}
            tone="success"
          >
            {relations.deals.map((d: any) => (
              <RelatedListItem
                key={d.id}
                icon={<TrendingUp className="w-4 h-4" />}
                tone="success"
                link
                onClick={() => router.push(`/deals/${d.id}`)}
                title={d.title}
                right={typeof d.amount === 'number' ? `$${number(d.amount)}` : undefined}
              />
            ))}
          </RelatedCard>
        )}

        {relations.tickets.length > 0 && (
          <RelatedCard
            title={text("Tickets")}
            count={relations.tickets.length}
            icon={<Ticket className="w-4 h-4" />}
            tone="danger"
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
                      {text((t.status || 'open').replace(/_/g, ' '))}
                    </RelatedMetaChip>
                    <span className="text-[11px] text-muted-foreground uppercase font-bold">
                      {text((t.priority || 'medium').replace(/_/g, ' '))}
                    </span>
                  </>
                }
              />
            ))}
          </RelatedCard>
        )}

        {/* Association cards shared with the contact detail page */}
        <TaskListCard tasks={taskItems} language={language} dir={dir} />
        <CallListCard calls={callItems} language={language} dir={dir} />
        <OrderListCard orders={relations.orders} onOpen={(order) => router.push(`/orders/${order}`)} language={language} dir={dir} />
        <ProductListCard products={relations.products} language={language} dir={dir} />

        <CustomCardsRenderer cards={customRightCards} addedIds={[]} basePath={`/documents/${id}/settings`} ready={ready} side="right" />
      </RecordDetailRail>

      {/* Activity Editor Sheets */}
      <NoteEditorSheet
        open={isNoteSheetOpen}
        onClose={() => setIsNoteSheetOpen(false)}
        onSaved={fetchData}
        entityType="document"
        entityId={id as string}
        workspaceId={document?.workspace_id ?? ""}
        language={language}
        dir={dir}
      />

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityLabel="document"
        entityDisplayName={document?.name || text('this document')}
        onConfirm={execDeleteDocument}
        language={language}
        dir={dir}
      />
    </CrmDetailLayout>
  )
}
