"use client"

import * as React from "react"
import {
  AlignLeft, CheckSquare, Mail, Phone, Calendar,
  ChevronDown, FileText, RefreshCw, Repeat, Ticket, Search,
  Building2, Target, ShoppingCart, Package, History
} from "lucide-react"
import { cn } from "@/lib/utils"
import { SMART_DATE_OPTIONS, resolveSmartDate } from "@/components/shared/smart-date"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import DateTimePicker from "@/components/shared/date-time-picker"
import { DatePicker } from "@/components/shared/date-picker"
import { ar as arabicLocale } from "date-fns/locale"
import { ActivityTaskCard } from "@/components/activity/ActivityTaskCard"
import { ActivityLogCard } from "@/components/activity/ActivityLogCard"
import { ActivityTicketCard } from "@/components/activity/ActivityTicketCard"
import { ALL_ACTIVITY_TYPES } from "@/components/activity/ActivityFilterPopover"
import { activitiesService } from "@/services/activities"
import { notesService } from "@/services/notes"
import { ticketsService } from "@/services/tickets"
import { toast } from "sonner"
import type { Profile } from "@/lib/types/crm"
import { displayDir, displayLanguage, displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"

const DynamicTiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then(mod => ({ default: mod.TiptapEditor })),
  { ssr: false }
)
import dynamic from "next/dynamic"

export type EditorType = 'note' | 'email' | 'task' | 'call' | 'meeting' | 'ticket' | null

/**
 * Draft of the inline ticket editor. It lives in component state rather than
 * `window.__ticket*` globals so Cancel → reopen always starts empty instead of
 * silently resurrecting the previous draft on Create.
 */
interface TicketDraft {
  title: string
  description: string
  pipeline: string
  status: string
  priority: string
  source: string
  assignee: string
  category: string
  createDate: string
  closeDate: string
  lastClosedDate: string
  assignedTeams: string
  resolution: string
}

const EMPTY_TICKET_DRAFT: TicketDraft = {
  title: "",
  description: "",
  pipeline: "Support Pipeline",
  status: "open",
  priority: "medium",
  source: "",
  assignee: "",
  category: "",
  createDate: "",
  closeDate: "",
  lastClosedDate: "",
  assignedTeams: "",
  resolution: "",
}

/** One History section per card of the Related rail. */
const SECTION_META: Record<string, { label: string; icon: typeof FileText }> = {
  company: { label: 'Company', icon: Building2 },
  deal: { label: 'Deal', icon: Target },
  order: { label: 'Order', icon: ShoppingCart },
  document: { label: 'Document', icon: FileText },
  product: { label: 'Product', icon: Package },
  change: { label: 'Change', icon: History },
}

/** Display name for the record a feed editor writes against. */
const ENTITY_LABEL: Record<string, string> = {
  contact: "Contact",
  company: "Company",
  deal: "Deal",
  ticket: "Ticket",
  document: "Document",
  order: "Order",
}

/** Rounded label used by the note editor's "For" / "Associated with" rows. */
function RecordChip({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-muted text-xs font-medium text-foreground border border-border">
      {label}
    </span>
  )
}

const EVENT_BADGE: Record<string, string> = {
  added: 'bg-status-success/10 text-status-success border-status-success/20',
  updated: 'bg-status-warning/10 text-status-warning border-status-warning/20',
  removed: 'bg-status-danger/10 text-status-danger border-status-danger/20',
}

export interface FeedItem {
  id: string
  feedType: 'note' | 'activity' | 'related' | 'change'
  type?: string | null
  /** What happened to the record behind a `related` / `change` row. */
  event?: 'added' | 'updated' | 'removed' | null
  /** Plain-text author for generated history rows (audit entries). */
  author_name?: string | null
  content?: string | null
  title?: string | null
  description?: string | null
  created_at?: string | null
  due_date?: string | null
  completed?: boolean | null
  author?: { first_name?: string; last_name?: string }
  owner?: { first_name?: string; last_name?: string }
  task_subtype?: string
  task_priority?: string
  task_queue?: string
  task_reminder?: string
  task_repeat?: boolean
  call_direction?: string
  call_duration?: string
  call_outcome?: string
  assigned_to?: string
  status?: string
  priority?: string
  category?: string
  subject?: string
  version?: string | null
  workspace_id?: string | null
  contact_id?: string | null
  company_id?: string | null
  deal_id?: string | null
  ticket_id?: string | null
  created_by?: string | null
}

export interface FeedCounts {
  all: number
  notes: number
  tasks: number
  tickets?: number
  calls: number
  /** Sections that mirror the Related rail cards */
  companies?: number
  deals?: number
  orders?: number
  documents?: number
  products?: number
  changes?: number
}

export interface ActivityFeedCenterPanelProps extends CrmDisplayProps {
  /** Entity type for creating activities */
  entityType: 'contact' | 'company' | 'ticket' | 'deal' | 'document' | 'order'
  /** Entity ID */
  entityId: string
  /** Entity workspace_id */
  workspaceId?: string
  /** Profiles list for assignee selection */
  profiles: Profile[]
  /** Current user for default assignee */
  currentUser?: any
  /** Which tabs to show in the tab bar */
  showTabs?: Array<'notes' | 'tasks' | 'tickets'>
  /** Which filter tabs to show in history */
  showFilterTabs?: Array<
    'all' | 'notes' | 'tasks' | 'tickets' | 'calls' |
    'companies' | 'deals' | 'orders' | 'documents' | 'products' | 'changes'
  >
  /**
   * When provided the History pills drive this value instead of
   * `selectedFilters`, so the timeline can be filtered per Related section
   * while the activity-type popover keeps working on its own.
   */
  activeTab?: string
  /** Setter for {@link activeTab} */
  onTabChange?: (tabId: string) => void
  /** Feed data */
  feedItems: FeedItem[]
  /** Feed counts for filter tabs */
  feedCounts: FeedCounts
  /** Upcoming tasks for Focus section */
  upcomingTasks: FeedItem[]
  /** Grouped history items */
  groupedHistory: Record<string, FeedItem[]>
  /** Active editor state */
  activeEditor: EditorType
  /** Set active editor state */
  setActiveEditor: (editor: EditorType) => void
  /** Collapse all state */
  isCollapsedAll: boolean
  /** Set collapse all state */
  setIsCollapsedAll: (v: boolean | ((prev: boolean) => boolean)) => void
  /** Selected filters state */
  selectedFilters: string[]
  /** Set selected filters state */
  setSelectedFilters: (filters: string[]) => void
  /** Callback to refresh data after creating an activity */
  onRefresh: () => void
  /** Callback to get associations for activity cards */
  getAssociations: () => any[]
}

/**
 * Read-only row for generated History entries: a related record that was added
 * or edited, or an audit entry (link / unlink / edit / merge).
 */
function HistoryEventCard({
  item,
  isExpanded,
  language,
}: {
  item: FeedItem
  isExpanded: boolean
  language?: string
}) {
  const display: CrmDisplayProps = { language }
  const text = (value: string) => displayText(display, value)
  const meta = SECTION_META[item.type || 'change'] || SECTION_META.change
  const event = item.event || 'updated'
  const date = item.created_at
    ? new Date(item.created_at).toLocaleString(
        displayLanguage(display) === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US',
        {
          month: 'short', day: 'numeric', year: 'numeric',
          hour: '2-digit', minute: '2-digit', hour12: true
        }
      ) + " GMT+2"
    : ''

  return (
    <div className="bg-background border border-border rounded-md shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn(
            "shrink-0 rounded-full border px-2 py-px text-[11px] font-bold uppercase tracking-wide",
            EVENT_BADGE[event]
          )}>
            {text(event)}
          </span>
          <div className="flex items-center gap-1.5 text-[14px] min-w-0">
            <span className="font-bold text-foreground shrink-0">{text(meta.label)}</span>
            <span className="text-foreground shrink-0">{text("by")}</span>
            <span className="font-bold text-foreground truncate">{item.author_name || text("System")}</span>
          </div>
        </div>
        <span className="text-[13px] text-muted-foreground shrink-0">{date}</span>
      </div>
      {isExpanded && item.title ? (
        <div className="px-4 pb-3 flex items-baseline gap-1.5 min-w-0">
          <span className="text-[14px] font-semibold text-foreground truncate">{item.title}</span>
          {item.description ? (
            <span className="text-[13px] text-muted-foreground truncate">· {item.description}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function ActivityFeedCenterPanel({
  entityType,
  entityId,
  workspaceId,
  profiles,
  currentUser,
  showTabs = ['notes', 'tasks', 'tickets'],
  showFilterTabs = ['all', 'notes', 'tasks', 'tickets', 'calls'],
  activeTab,
  onTabChange,
  feedItems,
  feedCounts,
  upcomingTasks,
  groupedHistory,
  activeEditor,
  setActiveEditor,
  isCollapsedAll,
  setIsCollapsedAll,
  selectedFilters,
  setSelectedFilters,
  onRefresh,
  getAssociations,
  language,
}: ActivityFeedCenterPanelProps) {
  const entityIdKey = `${entityType}_id`
  const dir = displayDir({ language })
  const pickerLocale = displayLanguage({ language }) === 'ar' ? arabicLocale : undefined
  const text = (value: string, params?: TranslationParams) => displayText({ language }, value, params)
  /** Arabic keeps Latin digits, the same as every other localized date on this page. */
  const locale = displayLanguage({ language }) === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'

  /**
   * Which due-date preset the inline task editor highlights. The value is
   * re-derived from the draft date every time the picker reports one, so a
   * cancelled draft reopens on `custom` while a fresh editor lands back on
   * the same default as the Create Task sheet.
   */
  const [taskSmartDate, setTaskSmartDate] = React.useState("in_3_days")

  /** "Create a … task to follow up" row of the inline note editor. */
  const [noteTodo, setNoteTodo] = React.useState(false)
  const [noteTodoType, setNoteTodoType] = React.useState("todo")

  React.useEffect(() => {
    if (activeEditor !== "note") {
      setNoteTodo(false)
      setNoteTodoType("todo")
    }
  }, [activeEditor])

  /** Draft + in-flight flag for the inline ticket editor (see `TicketDraft`). */
  const [ticketDraft, setTicketDraft] = React.useState<TicketDraft>(EMPTY_TICKET_DRAFT)
  const [ticketCreating, setTicketCreating] = React.useState(false)

  React.useEffect(() => {
    if (activeEditor !== "ticket") {
      setTicketDraft(EMPTY_TICKET_DRAFT)
      setTicketCreating(false)
    }
  }, [activeEditor])

  /** One-line patch helper for the ticket draft. */
  const patchTicketDraft = (patch: Partial<TicketDraft>) =>
    setTicketDraft((prev) => ({ ...prev, ...patch }))

  const TAB_CONFIG = {
    notes: { id: 'note', label: text('Notes'), icon: AlignLeft },
    tasks: { id: 'task', label: text('Tasks'), icon: CheckSquare },
    tickets: { id: 'ticket', label: text('Tickets'), icon: Ticket },
  }

  const FILTER_TAB_CONFIG = {
    all: { id: 'all', label: `${text('All')} (${feedCounts.all})` },
    notes: { id: 'notes', label: `${text('Notes')} (${feedCounts.notes})` },
    tasks: { id: 'tasks', label: `${text('Tasks')} (${feedCounts.tasks})` },
    tickets: { id: 'tickets', label: `${text('Tickets')} (${feedCounts.tickets || 0})` },
    calls: { id: 'calls', label: `${text('Calls')} (${feedCounts.calls})` },
    companies: { id: 'companies', label: `${text('Companies')} (${feedCounts.companies || 0})` },
    deals: { id: 'deals', label: `${text('Deals')} (${feedCounts.deals || 0})` },
    orders: { id: 'orders', label: `${text('Orders')} (${feedCounts.orders || 0})` },
    documents: { id: 'documents', label: `${text('Documents')} (${feedCounts.documents || 0})` },
    products: { id: 'products', label: `${text('Products')} (${feedCounts.products || 0})` },
    changes: { id: 'changes', label: `${text('Changes')} (${feedCounts.changes || 0})` },
  }

  /** Activity-type label each legacy pill selects in the type popover. */
  const FILTER_TAB_LABEL: Record<string, string> = {
    notes: 'Notes',
    tasks: 'Tasks',
    tickets: 'Tickets',
    calls: 'Calls',
  }

  const handleFilterTabClick = (tabId: string) => {
    // The record page owns its own section state so the pills can filter
    // Related sections (companies, deals, …) that are not activity types.
    if (onTabChange) {
      onTabChange(tabId)
      return
    }
    if (tabId === 'all') {
      setSelectedFilters(ALL_ACTIVITY_TYPES)
      return
    }
    const label = FILTER_TAB_LABEL[tabId]
    if (label) setSelectedFilters([label])
  }

  const isFilterTabActive = (tabId: string) => {
    if (activeTab !== undefined) return activeTab === tabId
    if (tabId === 'all') return selectedFilters.length === ALL_ACTIVITY_TYPES.length
    const label = FILTER_TAB_LABEL[tabId]
    return !!label && selectedFilters.length === 1 && selectedFilters[0] === label
  }

  const historyItems = feedItems.filter(item =>
    !(item.feedType === 'activity' && item.type === 'task' && !item.completed)
  )

  /** Promise date of the note editor's follow-up row, kept in sync with reality. */
  const followUpDate = resolveSmartDate("in_3_days")
  const followUpWeekday = new Date(`${followUpDate}T00:00:00`).toLocaleDateString(locale, { weekday: "long" })

  return (
    <>
      {/* Tab Bar */}
      <div className="bg-background border-b border-border">
        <div className="px-6 flex items-center gap-1">
          {showTabs.map((tabId) => {
            const tab = TAB_CONFIG[tabId]
            if (!tab) return null
            return (
              <button
                key={tab.id}
                onClick={() => setActiveEditor(tab.id as EditorType)}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-3 text-[14px] font-medium transition-all relative border-b-2",
                  activeEditor === tab.id
                    ? "text-foreground border-primary"
                    : "text-muted-foreground border-transparent hover:text-foreground hover:border-border"
                )}
              >
                <tab.icon className="w-4 h-4" strokeWidth={1.5} />
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Activity Input / Inline Editor */}
      <div className="bg-background border-b border-border px-6 py-3">
        {activeEditor ? (
          <div className="bg-background border border-border rounded-lg shadow-sm overflow-hidden">
            {/* Inline Note Editor */}
            {activeEditor === 'note' && (
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlignLeft className="w-4 h-4 text-muted-foreground" />
                    <span className="text-[14px] font-semibold text-foreground">{text('New Note')}</span>
                  </div>
                  <button onClick={() => setActiveEditor(null)} className="text-[13px] text-muted-foreground hover:text-foreground">{text('Cancel')}</button>
                </div>
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="text-muted-foreground">{text('For')}</span>
                  <RecordChip label={text(ENTITY_LABEL[entityType] ?? entityType)} />
                </div>
                <DynamicTiptapEditor
                  content=""
                  onChange={(html) => (window as any).__noteContent = html}
                  placeholder={text('Write your note...')}
                  toolbarVariant="note"
                  minHeight="120px"
                />
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <Checkbox
                    id="feed-note-todo"
                    checked={noteTodo}
                    onCheckedChange={(v) => setNoteTodo(v === true)}
                  />
                  <Label htmlFor="feed-note-todo" className="text-muted-foreground cursor-pointer">
                    {text('Create a')}
                  </Label>
                  <Select dir={dir} value={noteTodoType} onValueChange={setNoteTodoType}>
                    <SelectTrigger className="h-8 w-24 text-xs border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent dir={dir} position="popper" sideOffset={4}>
                      <SelectItem value="todo">{text('todo')}</SelectItem>
                      <SelectItem value="call">{text('call')}</SelectItem>
                      <SelectItem value="email">{text('email')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-muted-foreground">{text('task to follow up')}</span>
                  <span className="font-semibold text-foreground">{text('In 3 business days ({weekday})', { weekday: followUpWeekday })}</span>
                </div>
                <div className="flex items-center gap-2 text-[13px] text-muted-foreground pt-3 border-t border-border">
                  <span>{text('Associated with 1 record')}</span>
                  <span className="text-border">—</span>
                  <RecordChip label={text(ENTITY_LABEL[entityType] ?? entityType)} />
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-muted-foreground">{text('{date} at {time}', { date: new Date().toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" }), time: new Date().toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }) })}</span>
                  <button
                    onClick={async () => {
                      const content = (window as any).__noteContent
                      if (!content?.trim()) return
                      try {
                        const { sanitizeRichText } = await import("@/components/editor/tiptap-editor")
                        const html = sanitizeRichText(content)
                        const plain = html.replace(/<[^>]*>/g, "").trim()
                        const useNotesApi =
                          entityType === "contact" || entityType === "company" || entityType === "deal"
                        if (useNotesApi) {
                          const { error: noteError } = await notesService.create({
                            title: plain.substring(0, 120),
                            content: html,
                            [entityIdKey]: entityId,
                          })
                          if (noteError) throw noteError
                        } else {
                          const { error: actError } = await activitiesService.create({
                            type: "note" as any,
                            title: plain.substring(0, 50),
                            description: html,
                            [entityIdKey]: entityId,
                            workspace_id: workspaceId,
                          } as any)
                          if (actError) throw actError
                        }
                        if (noteTodo) {
                          await activitiesService.create({
                            type: "task" as any,
                            title: `Follow up: ${plain.slice(0, 80)}`,
                            description: html,
                            task_subtype: noteTodoType === "todo" ? "to_do" : noteTodoType,
                            [entityIdKey]: entityId,
                            workspace_id: workspaceId,
                            completed: false,
                            due_date: followUpDate,
                            due_time: "08:00 AM",
                          } as any)
                        }
                        ;(window as any).__noteContent = ""
                        setNoteTodo(false)
                        setNoteTodoType("todo")
                        setActiveEditor(null)
                        onRefresh()
                        toast.success(noteTodo ? text("Note and follow-up task created") : text("Note created"))
                      } catch (err: unknown) {
                        toast.error(err instanceof Error ? err.message : text("Failed to create note"))
                      }
                    }}
                    className="px-4 py-1.5 text-[13px] font-semibold bg-primary text-primary-foreground rounded hover:bg-primary/90 transition-colors"
                  >
                    {text('Create note')}
                  </button>
                </div>
              </div>
            )}

            {/* Inline Task Editor */}
            {activeEditor === 'task' && (
              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-muted-foreground" />
                    <span className="text-[14px] font-semibold text-foreground">{text('New Task')}</span>
                  </div>
                  <button onClick={() => setActiveEditor(null)} className="text-[13px] text-muted-foreground hover:text-foreground">{text('Cancel')}</button>
                </div>
                <input
                  type="text"
                  placeholder={text('Task title')}
                  className="w-full px-3 py-2 text-[14px] border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary bg-background text-foreground"
                  onChange={(e) => (window as any).__taskTitle = e.target.value}
                />
                <div className="grid grid-cols-3 gap-6 mb-6 pb-4 border-b border-border">
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-muted-foreground block">{text('Task type')}</label>
                    <Select dir={dir} defaultValue="to_do" onValueChange={(v) => (window as any).__taskType = v}>
                      <SelectTrigger className="h-10 w-full bg-muted/50">
                        <SelectValue placeholder={text('Select type')} />
                      </SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="to_do">{text('To-do')}</SelectItem>
                        <SelectItem value="call">{text('Call')}</SelectItem>
                        <SelectItem value="follow_up">{text('Follow up')}</SelectItem>
                        <SelectItem value="follow_up_after_meeting">{text('Follow up after meeting')}</SelectItem>
                        <SelectItem value="email">{text('Email')}</SelectItem>
                        <SelectItem value="message">{text('Message')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-muted-foreground block">{text('Priority')}</label>
                    <Select dir={dir} defaultValue="none" onValueChange={(v) => (window as any).__taskPriority = v}>
                      <SelectTrigger className="h-10 w-full bg-muted/50">
                        <SelectValue placeholder={text('Select priority')} />
                      </SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="none">{text('None')}</SelectItem>
                        <SelectItem value="low">{text('Low')}</SelectItem>
                        <SelectItem value="medium">{text('Medium')}</SelectItem>
                        <SelectItem value="high">{text('High')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-muted-foreground block">{text('Associate with records')}</label>
                    <Select dir={dir} defaultValue="0" onValueChange={(v) => (window as any).__taskAssociate = v}>
                      <SelectTrigger className="h-10 w-full bg-muted/50">
                        <SelectValue placeholder={text('Associated with 0 records')} />
                      </SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="0">{text('Associated with 0 records')}</SelectItem>
                        <SelectItem value="1">{text('Associated with 1 record')}</SelectItem>
                        <SelectItem value="2">{text('Associated with 2 records')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-muted-foreground block">{text('Assigned to')}</label>
                    <Select dir={dir} defaultValue="" onValueChange={(v) => (window as any).__taskAssignee = v}>
                      <SelectTrigger className="h-10 w-full bg-muted/50">
                        <SelectValue placeholder={text('Unassigned')} />
                      </SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="unassigned">{text('Unassigned')}</SelectItem>
                        {profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.first_name} {p.last_name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-muted-foreground block">{text('Queue')}</label>
                    <Select dir={dir} defaultValue="none" onValueChange={(v) => (window as any).__taskQueue = v}>
                      <SelectTrigger className="h-10 w-full bg-muted/50">
                        <SelectValue placeholder={text('Select queue')} />
                      </SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="none">{text('None')}</SelectItem>
                        <SelectItem value="general">{text('General')}</SelectItem>
                        <SelectItem value="support">{text('Support')}</SelectItem>
                        <SelectItem value="sales">{text('Sales')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-6 mb-6 pb-4 border-b border-border">
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-muted-foreground block">{text('Due date')}</label>
                    <DateTimePicker
                      dir={dir}
                      locale={pickerLocale}
                      dateLabel={text('Due date')}
                      timeLabel={text('Time')}
                      value={(window as any).__taskDueDate || resolveSmartDate("in_3_days") + " 08:00 AM"}
                      onChange={(val) => {
                        const parts = val.split(" ")
                        const dateStr = parts[0]
                        const timeStr = parts.slice(1).join(" ")
                        ;(window as any).__taskDueDate = dateStr
                        ;(window as any).__taskDueTime = timeStr
                        // Keep the matching preset lit, or fall back to a
                        // hand-picked date the way the Create Task sheet does.
                        setTaskSmartDate(
                          SMART_DATE_OPTIONS.find((o) => resolveSmartDate(o.value) === dateStr)?.value ?? "custom"
                        )
                      }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {SMART_DATE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            const datePart = resolveSmartDate(opt.value)
                            const timePart = (window as any).__taskDueTime || "08:00 AM"
                            ;(window as any).__taskDueDate = datePart
                            ;(window as any).__taskDueTime = timePart
                            setTaskSmartDate(opt.value)
                          }}
                          className={cn(
                            "px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors",
                            taskSmartDate === opt.value
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
                          )}
                        >
                          {text(opt.label)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12px] font-medium text-muted-foreground block">{text('Reminder')}</label>
                    <DateTimePicker
                      dir={dir}
                      locale={pickerLocale}
                      dateLabel={text('Reminder')}
                      timeLabel={text('Time')}
                      value={(window as any).__taskReminder || ""}
                      onChange={(val) => (window as any).__taskReminder = val}
                      placeholder={text('No reminder')}
                    />
                  </div>
                </div>
                <div className="space-y-1.5 mb-6">
                  <label className="text-[12px] font-medium text-muted-foreground block">{text('Task notes')}</label>
                  <div className="border border-border focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all rounded-lg overflow-hidden bg-background shadow-sm">
                    <DynamicTiptapEditor
                      content=""
                      onChange={(html) => (window as any).__taskNotes = html}
                      placeholder={text('Start typing to add notes...')}
                      toolbarVariant="task"
                      minHeight="120px"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    onClick={async () => {
                      const title = (window as any).__taskTitle
                      if (!title?.trim()) return
                      const dueDate = (window as any).__taskDueDate
                      const dueTime = (window as any).__taskDueTime || "08:00 AM"
                      const dueDateStr = dueDate || resolveSmartDate("in_3_days")
                      await activitiesService.create({
                        type: "task" as any,
                        title,
                        description: (window as any).__taskNotes || "",
                        task_subtype: (window as any).__taskType || "to_do",
                        task_priority: (window as any).__taskPriority || "none",
                        queue: (window as any).__taskQueue || "none",
                        assignee_id: (window as any).__taskAssignee || currentUser?.id,
                        [entityIdKey]: entityId,
                        workspace_id: workspaceId,
                        completed: false,
                        due_date: dueDateStr,
                        due_time: dueTime,
                        reminder: (window as any).__taskReminder || undefined,
                      } as any)
                      setActiveEditor(null)
                      ;(window as any).__taskTitle = ""
                      ;(window as any).__taskNotes = ""
                      ;(window as any).__taskDueDate = ""
                      ;(window as any).__taskDueTime = ""
                      ;(window as any).__taskReminder = ""
                      onRefresh()
                      toast.success(text("Task created"))
                    }}
                    className="h-8 px-4 text-[13px] bg-primary hover:bg-primary text-primary-foreground rounded"
                  >
                    {text('Save')}
                  </Button>
                  <button
                    onClick={() => setActiveEditor(null)}
                    className="text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {text('Cancel')}
                  </button>
                </div>
              </div>
            )}

            {/* Inline Ticket Editor */}
            {activeEditor === 'ticket' && (
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-muted-foreground" />
                    <span className="text-[14px] font-semibold text-foreground">{text('New Ticket')}</span>
                  </div>
                  <button onClick={() => setActiveEditor(null)} className="text-[13px] text-muted-foreground hover:text-foreground">{text('Cancel')}</button>
                </div>
                <input
                  type="text"
                  placeholder={text('Ticket title')}
                  className="w-full px-3 py-2 text-[14px] border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary bg-background text-foreground"
                  value={ticketDraft.title}
                  onChange={(e) => patchTicketDraft({ title: e.target.value })}
                />
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Pipeline')}</span>
                    <Select dir={dir} value={ticketDraft.pipeline} onValueChange={(v) => patchTicketDraft({ pipeline: v })}>
                      <SelectTrigger className="h-10"><SelectValue placeholder={text('Pipeline')} /></SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="Support Pipeline">{text('Support Pipeline')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Status')}</span>
                    <Select dir={dir} value={ticketDraft.status} onValueChange={(v) => patchTicketDraft({ status: v })}>
                      <SelectTrigger className="h-10"><SelectValue placeholder={text('Status')} /></SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="open">{text('Open')}</SelectItem>
                        <SelectItem value="in_progress">{text('In Progress')}</SelectItem>
                        <SelectItem value="pending">{text('Pending')}</SelectItem>
                        <SelectItem value="resolved">{text('Resolved')}</SelectItem>
                        <SelectItem value="closed">{text('Closed')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Priority')}</span>
                    <Select dir={dir} value={ticketDraft.priority} onValueChange={(v) => patchTicketDraft({ priority: v })}>
                      <SelectTrigger className="h-10"><SelectValue placeholder={text('Priority')} /></SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="low">{text('Low')}</SelectItem>
                        <SelectItem value="medium">{text('Medium')}</SelectItem>
                        <SelectItem value="high">{text('High')}</SelectItem>
                        <SelectItem value="urgent">{text('Urgent')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DynamicTiptapEditor
                  content=""
                  onChange={(html) => patchTicketDraft({ description: html })}
                  placeholder={text('Description...')}
                  toolbarVariant="note"
                  minHeight="80px"
                />
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Source')}</span>
                    <Select dir={dir} value={ticketDraft.source} onValueChange={(v) => patchTicketDraft({ source: v })}>
                      <SelectTrigger className="h-10"><SelectValue placeholder={text('Select source...')} /></SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        {["email", "phone", "chat", "web", "other"].map((s) => (
                          <SelectItem key={s} value={s}>{text(s.charAt(0).toUpperCase() + s.slice(1))}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Ticket owner')}</span>
                    <Select dir={dir} value={ticketDraft.assignee} onValueChange={(v) => patchTicketDraft({ assignee: v })}>
                      <SelectTrigger className="h-10"><SelectValue placeholder={text('Assignee')} /></SelectTrigger>
                      <SelectContent dir={dir} position="popper" sideOffset={4}>
                        <SelectItem value="unassigned">{text('Unassigned')}</SelectItem>
                        {profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.first_name} {p.last_name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Category')}</span>
                    <input
                      type="text"
                      placeholder={text('Category')}
                      className="h-10 w-full px-3 text-[13px] border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary bg-background text-foreground"
                      value={ticketDraft.category}
                      onChange={(e) => patchTicketDraft({ category: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Create date')}</span>
                    <DatePicker dir={dir} locale={pickerLocale} aria-label={text('Create date')} value={ticketDraft.createDate} onChange={(v) => patchTicketDraft({ createDate: v })} />
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Close date')}</span>
                    <DatePicker dir={dir} locale={pickerLocale} aria-label={text('Close date')} value={ticketDraft.closeDate} onChange={(v) => patchTicketDraft({ closeDate: v })} />
                  </div>
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Last Closed Date')}</span>
                    <DatePicker dir={dir} locale={pickerLocale} aria-label={text('Last Closed Date')} value={ticketDraft.lastClosedDate} onChange={(v) => patchTicketDraft({ lastClosedDate: v })} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Assigned Teams')}</span>
                    <input
                      type="text"
                      placeholder={text('e.g. Support Team')}
                      className="h-10 w-full px-3 text-[13px] border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary bg-background text-foreground"
                      value={ticketDraft.assignedTeams}
                      onChange={(e) => patchTicketDraft({ assignedTeams: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <span className="text-[11px] text-muted-foreground mb-1.5 block">{text('Resolution')}</span>
                    <textarea
                      placeholder={text('How was this ticket resolved?')}
                      className="w-full px-3 py-2 text-[13px] min-h-[74px] border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary bg-background text-foreground resize-y"
                      value={ticketDraft.resolution}
                      onChange={(e) => patchTicketDraft({ resolution: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-muted-foreground">{new Date().toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}</span>
                  <button
                    disabled={ticketCreating}
                    onClick={async () => {
                      const title = ticketDraft.title.trim()
                      if (!title) {
                        toast.error(text("Ticket title is required"))
                        return
                      }
                      setTicketCreating(true)
                      try {
                        const { error } = await ticketsService.create({
                          // The ticket name column/detail/card all read `subject`.
                          subject: title,
                          description: ticketDraft.description || "",
                          priority: ticketDraft.priority,
                          status: ticketDraft.status,
                          pipeline: ticketDraft.pipeline,
                          source: ticketDraft.source || null,
                          category: ticketDraft.category || null,
                          create_date: ticketDraft.createDate || null,
                          close_date: ticketDraft.closeDate || null,
                          last_closed_date: ticketDraft.lastClosedDate || null,
                          assigned_teams: ticketDraft.assignedTeams || null,
                          resolution: ticketDraft.resolution || null,
                          owner_id: ticketDraft.assignee || currentUser?.id,
                          [entityIdKey]: entityId,
                          workspace_id: workspaceId,
                        } as any)
                        if (error) throw new Error(error.message)
                        setTicketDraft(EMPTY_TICKET_DRAFT)
                        setActiveEditor(null)
                        onRefresh()
                        toast.success(text("Ticket \"{title}\" created", { title }))
                      } catch (err: unknown) {
                        toast.error(err instanceof Error ? err.message : text("Failed to create ticket"))
                      } finally {
                        setTicketCreating(false)
                      }
                    }}
                    className="px-4 py-1.5 text-[13px] font-semibold bg-primary text-primary-foreground rounded hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {ticketCreating ? text('Creating…') : text('Create ticket')}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div
            className="w-full px-4 py-2.5 text-[14px] text-muted-foreground bg-muted/50 border border-border rounded-md cursor-pointer hover:bg-muted transition-colors"
            onClick={() => setActiveEditor('note')}
          >
            {text('Click here to add an activity...')}
          </div>
        )}
      </div>

      <div className="bg-muted/50 p-5 min-h-full">
        {/* Focus Section */}
        {upcomingTasks.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ChevronDown className="w-4 h-4 text-foreground" />
                <h3 className="text-[16px] font-bold text-foreground">{text('Focus')}</h3>
              </div>
              <button
                onClick={() => setIsCollapsedAll(prev => !prev)}
                className="flex items-center gap-2 text-[14px] text-muted-foreground"
              >
                <span>{text('Expand all items')}</span>
                <div className={cn(
                  "w-9 h-5 rounded-full transition-colors relative",
                  isCollapsedAll ? "bg-border" : "bg-primary"
                )}>
                  <div className={cn(
                    "w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform",
                    isCollapsedAll ? "start-0.5" : "start-[18px]"
                  )} />
                </div>
              </button>
            </div>
            <div className="flex flex-col gap-3">
              {upcomingTasks.map((task: any) => (
                <ActivityTaskCard
                  key={task.id}
                  id={task.id}
                  title={task.title}
                  description={task.description || ''}
                  assignedTo={task.owner?.first_name ? `${task.owner.first_name} ${task.owner.last_name || ""}` : text("Unassigned")}
                  dueDate={task.due_date}
                  dueTime={new Date(task.due_date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                  isExpanded={!isCollapsedAll}
                  associations={getAssociations()}
                  onSuccess={onRefresh}
                  initialTaskSubtype={task.task_subtype || 'To-do'}
                  initialPriority={task.task_priority || 'None'}
                  initialQueue={task.task_queue || 'None'}
                  initialReminder={task.task_reminder || ''}
                  initialRepeat={task.task_repeat || false}
                  initialCompleted={task.completed || false}
                  language={language}
                />
              ))}
            </div>
          </div>
        )}

        {/* History Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ChevronDown className="w-4 h-4 text-foreground" />
              <h3 className="text-[16px] font-bold text-foreground">{text('History')}</h3>
            </div>
            <div className="flex items-center gap-2">
              {isCollapsedAll ? text('Expand all items') : text('Collapse all items')}
            </div>
          </div>

          {/* History Filter Tabs */}
          <div className="flex items-center gap-1 mb-4 bg-background border border-border rounded-lg p-1">
            {showFilterTabs.map((tabId) => {
              const tab = FILTER_TAB_CONFIG[tabId]
              if (!tab) return null
              return (
                <button
                  key={tab.id}
                  onClick={() => handleFilterTabClick(tab.id)}
                  className={cn(
                    "px-3 py-1.5 text-[13px] font-medium rounded-md transition-colors",
                    isFilterTabActive(tab.id)
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Activity Feed - Timeline */}
          <div className="flex flex-col gap-4 relative">
            {historyItems.length > 0 ? (
              Object.keys(groupedHistory).length > 0 ? (
                <div className="flex flex-col gap-8">
                  {Object.entries(groupedHistory).map(([monthYear, items]) => (
                    <div key={monthYear} className="flex flex-col gap-4">
                      <div className="flex items-center gap-4">
                        <h4 className="text-[14px] text-foreground font-bold whitespace-nowrap">{monthYear}</h4>
                        <div className="h-[1px] w-full bg-border" />
                      </div>

                      <div className="relative ps-8">
                        <div className="flex flex-col gap-3">
                          {items.map((item: any, idx: number) => {
                            const isNote = item.feedType === 'note'
                            const isHistoryEvent = item.feedType === 'related' || item.feedType === 'change'
                            const eventMeta = isHistoryEvent ? SECTION_META[item.type || 'change'] : null
                            const isTask = item.type === 'task'
                            const isTicket = item.type === 'ticket' || item.type === 'ticket_activity'
                            const isCall = item.type === 'call'
                            const isEmail = item.type === 'email'
                            const isMeeting = item.type === 'meeting'
                            const isLifecycle = item.type === 'lifecycle_change'

                            const tlIcon = isNote ? FileText
                              : isTicket ? Ticket
                              : isTask ? CheckSquare
                              : isCall ? Phone
                              : isEmail ? Mail
                              : isMeeting ? Calendar
                              : isLifecycle ? RefreshCw
                              : eventMeta ? eventMeta.icon
                              : Repeat
                            const tlIconColor = isNote ? "text-status-warning"
                              : isTicket ? "text-status-warning"
                              : isTask ? "text-status-success"
                              : isLifecycle ? "text-status-purple"
                              : item.feedType === 'change' ? "text-status-purple"
                              : "text-primary"
                            const tlIconBg = isNote ? "bg-status-warning/10"
                              : isTicket ? "bg-status-warning/10"
                              : isTask ? "bg-status-success/10"
                              : isLifecycle ? "bg-status-purple/10"
                              : item.feedType === 'change' ? "bg-status-purple/10"
                              : "bg-primary/10"

                            return (
                              <div key={item.id} className="relative">
                                {idx < items.length - 1 && (
                                  <div className="absolute start-[-25px] top-8 bottom-[-12px] w-px bg-border z-0" />
                                )}
                                <div className={cn("absolute -start-[37px] top-2 h-6 w-6 rounded-full flex items-center justify-center z-10", tlIconBg)}>
                                  {React.createElement(tlIcon, { className: cn("h-3 w-3", tlIconColor) })}
                                </div>

                                {isHistoryEvent ? (
                                  <HistoryEventCard item={item} isExpanded={!isCollapsedAll} language={language} />
                                ) : isNote ? (
                                  <ActivityLogCard
                                    id={item.id}
                                    version={(item as any).version}
                                    feedType="note"
                                    type="Note"
                                    author={item.author?.first_name ? `${item.author.first_name} ${item.author.last_name || ""}` : text("System")}
                                    date={new Date(item.created_at).toLocaleString(locale, {
                                      month: 'short', day: 'numeric', year: 'numeric',
                                      hour: '2-digit', minute: '2-digit', hour12: true
                                    }) + " GMT+2"}
                                    content={item.content}
                                    isExpanded={!isCollapsedAll}
                                    associations={getAssociations()}
                                    onSuccess={onRefresh}
                                    language={language}
                                  />
                                ) : isTask ? (
                                  <ActivityTaskCard
                                    id={item.id}
                                    title={item.title || ""}
                                    description={item.description || ""}
                                    assignedTo={item.owner?.first_name ? `${item.owner.first_name} ${item.owner.last_name || ""}` : text("Unassigned")}
                                    dueDate={item.due_date || new Date().toISOString()}
                                    dueTime={new Date(item.due_date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                                    isExpanded={!isCollapsedAll}
                                    initialTaskSubtype={item.task_subtype || 'To-do'}
                                    initialPriority={item.task_priority || 'None'}
                                    initialQueue={item.task_queue || 'General'}
                                    initialReminder={item.task_reminder || ''}
                                    initialRepeat={item.task_repeat || false}
                                    initialCompleted={item.completed || false}
                                    associations={getAssociations()}
                                    onSuccess={onRefresh}
                                    language={language}
                                  />
                                ) : isTicket ? (
                                  <ActivityTicketCard
                                    id={item.id}
                                    version={item.version}
                                    subject={item.subject || item.title || ""}
                                    description={item.description || ""}
                                    assignedTo={item.assigned_to || text("Unassigned")}
                                    status={item.status || "open"}
                                    priority={item.priority || "None"}
                                    category={item.category || "general"}
                                    createdAt={item.created_at}
                                    isExpanded={!isCollapsedAll}
                                    associations={getAssociations()}
                                    onSuccess={onRefresh}
                                    language={language}
                                  />
                                ) : (
                                  <ActivityLogCard
                                    id={item.id}
                                    feedType="activity"
                                    type={item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                                    author={item.owner?.first_name ? `${item.owner.first_name} ${item.owner.last_name || ""}` : text("System")}
                                    date={new Date(item.created_at || item.due_date).toLocaleString(locale, {
                                      month: 'short', day: 'numeric', year: 'numeric',
                                      hour: '2-digit', minute: '2-digit', hour12: true
                                    }) + " GMT+2"}
                                    icon={
                                      isCall ? <Phone className="w-5 h-5" /> :
                                        isEmail ? <Mail className="w-5 h-5" /> :
                                          isMeeting ? <Calendar className="w-5 h-5" /> :
                                            isLifecycle ? <RefreshCw className="w-5 h-5 text-status-purple" /> :
                                              <Repeat className="w-5 h-5" />
                                    }
                                    content={item.description || item.title}
                                    isExpanded={!isCollapsedAll}
                                    associations={getAssociations()}
                                    callDirection={isCall ? item.call_direction : undefined}
                                    callDuration={isCall ? item.call_duration : undefined}
                                    callOutcome={isCall ? item.call_outcome : undefined}
                                    language={language}
                                  />
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <p>{text('No activity matches your filters.')} <button className="text-primary font-bold hover:underline" onClick={() => setSelectedFilters(ALL_ACTIVITY_TYPES)}>{text('Clear all filters')}</button></p>
                </div>
              )
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <p>{text('No activity matches your filters.')} <button className="text-primary font-bold hover:underline" onClick={() => setSelectedFilters(ALL_ACTIVITY_TYPES)}>{text('Clear all filters')}</button></p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
