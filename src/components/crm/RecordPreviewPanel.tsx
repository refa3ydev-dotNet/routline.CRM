"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import {
  X,
  Mail,
  Phone,
  Calendar,
  TicketCheck,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  FileText,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Search,
  StickyNote,
  PhoneCall,
  ListTodo,
  MoreHorizontal,
  Copy,
  Check,
  Trash2,
  Pencil,
  Plus,
  Hash,
  Building2,
  TrendingUp,
  Ticket,
  Users,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { LifecycleBadge } from "@/components/crm/LifecycleBadge"
import { LifecycleDropdown } from "@/components/crm/LifecycleDropdown"
import { ActivityTaskCard } from "@/components/activity/ActivityTaskCard"
import { ActivityLogCard } from "@/components/activity/ActivityLogCard"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { format } from "date-fns"
import { toast } from "sonner"

import { companiesService } from "@/services/companies"
import { contactsService } from "@/services/contacts"
import { dealsService } from "@/services/deals"
import { activitiesService } from "@/services/activities"
import { ticketsService } from "@/services/tickets"
import { productsService } from "@/services/products"
import { tasksService } from "@/services/tasks"
import { notesService } from "@/services/notes"
import { callsService } from "@/services/calls"
import { ordersService, type OrderWithLineItems } from "@/lib/services/orders-service"
import { useAuth } from "@/hooks/use-auth"
import { AddTicketSheet } from "@/app/contacts/[id]/add-ticket-sheet"
import { RefusedWrite, draftOf, reportRecordWriteError } from "@/lib/record-write-error"
import { canCompareCompany, companyFieldCaption, openCompanyCompare } from "@/app/companies/company-conflict-compare"
import { ordersService as canonicalOrdersService } from "@/services/orders"
import type { ServiceError } from "@/lib/types/crm"
import { useRealtime } from "@/hooks/use-realtime"
import { activityCommentsService } from "@/services/activity-comments"
import { authService } from "@/services/auth"
import { RichTextEditor } from "@/components/RichTextEditor"
import Image from "next/image"
import DOMPurify from "dompurify"
import {
  Bold,
  Italic,
  Underline,
  Type,
  Link2,
  Image as ImageIcon,
  Quote,
} from "lucide-react"

import { EditableField, type FieldOption } from "@/components/crm/EditableField"
import { CollapsibleSection } from "@/components/crm/detail/CollapsibleSection"
import { codeLabel, dealStageLabel, displayDir, displayText, type CrmDisplayProps, type TranslationParams } from "@/lib/application-i18n"
import {
  RelatedCard,
  RelatedListItem,
  type RelatedTone,
} from "@/components/crm/detail/RelatedCard"

import { CONTACT_FIELD_CONFIG } from "@/lib/field-configs/contacts"
import { COMPANY_FIELD_CONFIG } from "@/lib/field-configs/companies"
import { DEAL_FIELD_CONFIG } from "@/lib/field-configs/deals"
import { getTicketFieldConfig, TICKET_FIELD_CONFIG } from "@/lib/field-configs/tickets"
import { ORDER_FIELD_CONFIG } from "@/lib/field-configs/orders"
import { PRODUCT_FIELD_CONFIG, getProductFieldConfig } from "@/lib/field-configs/products"
import { getCallFieldConfig } from "@/lib/field-configs/calls"
import { TASK_FIELD_CONFIG, getTaskFieldConfig } from "@/lib/field-configs/tasks"
import { ALL_ACTIVITY_TYPES } from "@/components/activity/ActivityFilterPopover"
import { AssociationBadge } from "@/components/activity/AssociationBadge"

import type { Company, Contact, Deal, Activity, Product, Note } from "@/lib/types/crm"
import type { ActivityComment, Profile } from "@/lib/types/crm"

import dynamic from "next/dynamic"
import { TiptapEditorSkeleton } from "@/components/shared/LoadingSkeleton"

type TextFn = (value: string, params?: TranslationParams) => string

const TiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then((m) => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton className="min-h-[100px]" /> }
)

import { sanitizeRichText } from "@/components/editor/tiptap-editor"

export interface KeyField {
  label: string
  displayValue: React.ReactNode
  value: string | number | null
  key: string
  type: "text" | "email" | "phone" | "select" | "number" | "date" | "textarea" | "owner" | "lifecycle" | "toggle" | "richtext"
  editable: boolean
  options?: FieldOption[]
  renderReadonly?: () => React.ReactNode
  lifecycleObjectType?: "contact" | "company" | "deal" | "ticket"
  /** Icon chip shown beside the row, matching the Summary rail on detail pages. */
  icon?: LucideIcon
}

export type RecordType =
  | "company"
  | "contact"
  | "deal"
  | "task"
  | "ticket"
  | "note"
  | "call"
  | "order"
  | "product"

interface RecordPreviewPanelProps extends CrmDisplayProps {
  recordType: RecordType
  recordId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  refreshSignal?: number
  /**
   * Companies only: whether the member may edit this record. Fields of a record it refuses are shown
   * read-only. Every record is editable when omitted.
   */
  canEditRecord?: (record: { owner_id?: string | null }) => boolean
}

const ROUTE_MAP: Record<RecordType, string> = {
  company: "/companies",
  contact: "/contacts",
  deal: "/deals",
  task: "/tasks",
  ticket: "/tickets",
  note: "/notes",
  call: "/calls",
  order: "/orders",
  product: "/products",
}

const ENTITIES_WITH_FULL_PAGE: Set<RecordType> = new Set([
  "contact", "company", "deal", "ticket", "order", "note", "call",
])

export function RecordPreviewPanel({
  recordType,
  recordId,
  open,
  onOpenChange,
  onSuccess,
  language,
  dir,
  refreshSignal,
  canEditRecord,
}: RecordPreviewPanelProps) {
  // Only the contacts and companies lists pass a language today, so every other list that mounts
  // this panel keeps exactly the English copy it rendered before.
  const text = React.useCallback(
    (value: string, params?: TranslationParams) => displayText({ language }, value, params),
    [language]
  )
  const direction = displayDir({ language, dir })
  const { workspaceId } = useAuth()
  const [data, setData] = React.useState<any>(null)
  const [isLoading, setIsLoading] = React.useState(false)
  const prevKeyRef = React.useRef<string>("")
  const [keyInfoOpen, setKeyInfoOpen] = React.useState(true)
  const [activitiesOpen, setActivitiesOpen] = React.useState(true)

  // Activity editors state
  const [noteEditorOpen, setNoteEditorOpen] = React.useState(false)
  const [taskEditorOpen, setTaskEditorOpen] = React.useState(false)
  const [callEditorOpen, setCallEditorOpen] = React.useState(false)
  const [ticketSheetOpen, setTicketSheetOpen] = React.useState(false)

  // Note comments state
  const [commentsOpen, setCommentsOpen] = React.useState(false)

  React.useEffect(() => {
    if (!open || !recordId) {
      if (!open) {
        setData(null)
        setKeyInfoOpen(true)
        setActivitiesOpen(true)
      }
      return
    }

    const key = `${recordType}:${recordId}`
    if (prevKeyRef.current === key && data) return
    prevKeyRef.current = key

    let cancelled = false
    setIsLoading(true)
    setData(null)

    async function fetchRecord() {
      try {
        let result: any = null
        switch (recordType) {
          case "company":
            result = await companiesService.getById(recordId!, workspaceId!)
            break
          case "contact":
            result = await contactsService.getById(recordId!, workspaceId!)
            break
          case "deal":
            result = await dealsService.getById(recordId!, workspaceId!)
            break
          case "task":
            result = await tasksService.getById(recordId!)
            break
          case "note":
            result = await notesService.getById(recordId!, workspaceId!)
            break
          case "call":
            result = await callsService.getById(recordId!, workspaceId!)
            break
          case "ticket":
            result = await ticketsService.getById(recordId!, workspaceId!)
            break
          case "product":
            result = await productsService.getById(recordId!)
            break
          case "order":
            result = await ordersService.get(recordId!, workspaceId!)
            break
        }
        if (!cancelled) {
          setData(result?.data ?? null)
          setIsLoading(false)
        }
      } catch {
        if (!cancelled) setIsLoading(false)
      }
    }

    fetchRecord()
    return () => { cancelled = true }
  }, [open, recordId, recordType, workspaceId])

  const prevSignalRef = React.useRef(refreshSignal)
  React.useEffect(() => {
    if (prevSignalRef.current === refreshSignal) return
    prevSignalRef.current = refreshSignal
    if (!open || !recordId || !workspaceId || !data) return
    if (noteEditorOpen || taskEditorOpen || callEditorOpen || ticketSheetOpen) return
    let cancelled = false
    ;(async () => {
      try {
        const result = recordType === "deal"
          ? await dealsService.getById(recordId, workspaceId)
          : recordType === "contact"
            ? await contactsService.getById(recordId, workspaceId)
            : recordType === "company"
              ? await companiesService.getById(recordId, workspaceId)
              : recordType === "product"
                ? await productsService.getById(recordId)
                : recordType === "task"
                  ? await tasksService.getById(recordId)
                  : recordType === "note"
                    ? await notesService.getById(recordId, workspaceId)
                    : recordType === "ticket"
                      ? await ticketsService.getById(recordId, workspaceId)
                      : recordType === "call"
                        ? await callsService.getById(recordId, workspaceId)
                      : null
        if (cancelled || !result) return
        if (result.error || !result.data) {
          toast.error(text(
            recordType === "deal" ? "This deal is no longer available to you."
              : recordType === "contact" ? "This contact is no longer available to you."
              : "This record is no longer available to you."
          ))
          prevKeyRef.current = ""
          onOpenChange(false)
          return
        }
        setData(result.data)
      } catch {
        // Keep current preview state on transient errors.
      }
    })()
    return () => { cancelled = true }
  }, [refreshSignal, open, recordId, recordType, workspaceId, data, noteEditorOpen, taskEditorOpen, callEditorOpen, ticketSheetOpen, text, onOpenChange])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      prevKeyRef.current = ""
    }
    onOpenChange(nextOpen)
  }

  const detailHref = recordId
    ? `${ROUTE_MAP[recordType]}/${recordId}`
    : ROUTE_MAP[recordType]

  // Get entity type for activity editors
  const getEntityType = (): "contact" | "company" | "deal" | "ticket" => {
    if (recordType === "contact") return "contact"
    if (recordType === "company") return "company"
    if (recordType === "deal") return "deal"
    if (recordType === "ticket") return "ticket"
    return "contact"
  }

  if (!open) return null

  return (
    <div
      dir={direction}
      className={cn(
        "h-full border-s border-border bg-background flex flex-col overflow-hidden shrink-0",
        "transition-all duration-300 ease-in-out shadow-[-8px_0_24px_-12px_rgba(0,0,0,0.12)]",
        // The rail sits on the inline-end edge, so its cast shadow has to swap sides with it.
        "rtl:shadow-[8px_0_24px_-12px_rgba(0,0,0,0.12)]"
      )}
      style={{ width: open ? "min(400px, 100vw)" : 0 }}
    >
      {isLoading || !data ? (
        <PanelSkeleton />
      ) : (
        <>
          {/* Section A: Header */}
          <PreviewHeader
              language={language}
            recordType={recordType}
            data={data}
            detailHref={detailHref}
            hasFullPage={ENTITIES_WITH_FULL_PAGE.has(recordType)}
            onClose={() => handleOpenChange(false)}
            text={text}
          />

          {/* Scrollable content — stacked cards, same rhythm as the detail rail */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {/* Section B: Quick Actions */}
            <PreviewQuickActions
              recordType={recordType}
              entityId={recordId!}
              entityType={getEntityType()}
              workspaceId={workspaceId}
              onNoteOpen={() => setNoteEditorOpen(true)}
              onTaskOpen={() => setTaskEditorOpen(true)}
              onCallOpen={() => setCallEditorOpen(true)}
              onTicketOpen={() => setTicketSheetOpen(true)}
              onCommentOpen={() => setCommentsOpen(true)}
              text={text}
            />

            {/* Section C: Key Information */}
            <PreviewKeyInformation
              language={language}
              dir={direction}
              recordType={recordType}
              data={data}
              isOpen={keyInfoOpen}
              onToggle={() => setKeyInfoOpen(!keyInfoOpen)}
              onEdit={() => setNoteEditorOpen(true)}
              recordId={recordId!}
              workspaceId={workspaceId}
              setData={setData}
              text={text}
              canEditRecord={canEditRecord}
            />

            {/* Section C2: Note Comments (only for notes) */}
            {recordType === "note" && (
              <PreviewNoteComments
                noteId={recordId!}
                workspaceId={workspaceId}
                isOpen={commentsOpen}
                onToggle={() => setCommentsOpen(!commentsOpen)}
                onSuccess={onSuccess}
                text={text}
              />
            )}

            {/* Section D: Associations */}
            <PreviewAssociations
              recordType={recordType}
              data={data}
              text={text}
            />

            {/* Section E: Recent History */}
            <PreviewRecentActivities
              recordType={recordType}
              recordId={recordId!}
              data={data}
              workspaceId={workspaceId}
              isOpen={activitiesOpen}
              onToggle={() => setActivitiesOpen(!activitiesOpen)}
              onEditNote={() => setNoteEditorOpen(true)}
              text={text}
              language={language}
            />
          </div>

          {/* Activity Editors (lazy loaded) */}
          {noteEditorOpen && (
            <React.Suspense fallback={null}>
              <NoteEditorLazy
                open={noteEditorOpen}
                onClose={() => setNoteEditorOpen(false)}
                entityType={getEntityType()}
                entityId={recordId!}
                workspaceId={workspaceId}
                onSaved={() => { setNoteEditorOpen(false); onSuccess?.() }}
              />
            </React.Suspense>
          )}
          {taskEditorOpen && (
            <React.Suspense fallback={null}>
              <TaskEditorLazy
                open={taskEditorOpen}
                onClose={() => setTaskEditorOpen(false)}
                entityType={getEntityType()}
                entityId={recordId!}
                workspaceId={workspaceId}
                onSaved={() => { setTaskEditorOpen(false); onSuccess?.() }}
              />
            </React.Suspense>
          )}
          {callEditorOpen && (
            <React.Suspense fallback={null}>
              <CallEditorLazy
                open={callEditorOpen}
                onClose={() => setCallEditorOpen(false)}
                entityType={getEntityType()}
                entityId={recordId!}
                workspaceId={workspaceId}
                onSaved={() => { setCallEditorOpen(false); onSuccess?.() }}
              />
            </React.Suspense>
          )}
          {ticketSheetOpen && recordType !== "ticket" && (
            <AddTicketSheet
              open={ticketSheetOpen}
              onClose={() => setTicketSheetOpen(false)}
              contactId={recordType === "contact" ? recordId! : data?.contact?.id ?? data?.contacts?.[0]?.id ?? ""}
              contactName={recordType === "contact" ? (data?.first_name || "") + " " + (data?.last_name || "") : data?.contact ? `${data.contact.first_name || ""} ${data.contact.last_name || ""}` : data?.contacts?.[0] ? `${data.contacts[0].first_name || ""} ${data.contacts[0].last_name || ""}` : undefined}
              companyId={recordType === "company" ? recordId! : data?.company?.id ?? data?.company_id ?? undefined}
              workspaceId={workspaceId ?? undefined}
              language={language}
              dir={direction}
              onSuccess={() => { setTicketSheetOpen(false); onSuccess?.() }}
            />
          )}
        </>
      )}
    </div>
  )
}

/* ── Lazy Activity Editors ──────────────────────────────── */

const NoteEditorLazy = React.lazy(() =>
  import("@/components/activities/NoteEditorSheet").then(m => ({ default: m.NoteEditorSheet }))
)
const TaskEditorLazy = React.lazy(() =>
  import("@/components/activities/TaskEditorSheet").then(m => ({ default: m.TaskEditorSheet }))
)
const CallEditorLazy = React.lazy(() =>
  import("@/components/activities/CallEditorSheet").then(m => ({ default: m.CallEditorSheet }))
)

/* ── Section A: Header ──────────────────────────────────── */

function PreviewHeader({
  recordType,
  data,
  detailHref,
  hasFullPage,
  onClose,
  text,
  language = 'en',
}: {
  recordType: RecordType
  data: any
  detailHref: string
  hasFullPage: boolean
  onClose: () => void
  text: TextFn
} & CrmDisplayProps) {
  const { initials, name, subtitle, email } = getRecordIdentity(recordType, data, text, language)

  return (
    <div className="px-4 pt-4 pb-3 border-b border-border shrink-0">
      {/* Top row: Close + Title + View record */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-foreground">{text("Preview")}</span>
        <div className="flex items-center gap-1">
          {hasFullPage && (
            <Link
              href={detailHref}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded hover:bg-muted"
            >
              {text("View record")}
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground"
            aria-label={text('Close preview')}
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Avatar + Name + Subtitle + Email */}
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-sm font-semibold text-primary">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div dir="auto" className="text-[16px] font-bold text-foreground truncate leading-tight">{name}</div>
          {subtitle && (
            <div dir="auto" className="text-[12.5px] text-muted-foreground truncate mt-0.5">{subtitle}</div>
          )}
          {email && (
            <a
              href={`mailto:${email}`}
              className="text-[12.5px] text-primary hover:underline truncate block mt-0.5"
            >
              {email}
            </a>
          )}
          {recordType === "contact" && data?.lifecycle_stage && (
            <div className="mt-1.5">
              <LifecycleBadge stageId={data.lifecycle_stage} objectType="contact" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function getRecordIdentity(recordType: RecordType, data: any, text: TextFn, language = 'en') {
  switch (recordType) {
    case "company":
      return {
        initials: (data.name || "??").substring(0, 2).toUpperCase(),
        name: data.name || "--",
        subtitle: data.industry || data.domain || null,
        email: data.email || null,
      }
    case "contact": {
      const fn = data.first_name || ""
      const ln = data.last_name || ""
      return {
        initials: `${fn.charAt(0)}${ln.charAt(0)}`.toUpperCase() || "?",
        name: `${fn} ${ln}`.trim() || "--",
        subtitle: data.company?.name || null,
        email: data.email || null,
      }
    }
    case "deal":
      return {
        initials: (data.title || "??").substring(0, 2).toUpperCase(),
        name: data.title || "--",
        subtitle: data.amount
          ? new Intl.NumberFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { style: 'currency', currency: data.currency || 'USD', maximumFractionDigits: 0 }).format(data.amount)
          : null,
        email: null,
      }
    case "task":
      return {
        initials: "TK",
        name: data.title || "--",
        subtitle: data.type || text("Task"),
        email: null,
      }
    case "note":
      return {
        initials: "NT",
        name: data.title || data.content?.substring(0, 30) || text("Untitled note"),
        subtitle: data.created_at ? format(new Date(data.created_at), "MMM d, yyyy") : null,
        email: null,
      }
    case "call":
      return {
        initials: "CL",
        name: data.title || text("Call"),
        subtitle: [data.call_direction ? text(String(data.call_direction).toLowerCase()) : null, data.call_duration].filter(Boolean).join(" · ") || null,
        email: null,
      }
    case "ticket": {
      const statusLabel = data.status
        ? (getTicketFieldConfig(language).find((f) => f.key === "status")?.options?.find((o) => o.value === data.status)?.label || text(data.status))
        : null
      return {
        initials: "TK",
        name: data.subject || "--",
        subtitle: statusLabel,
        email: null,
      }
    }
    case "product":
      return {
        initials: (data.name || "??").substring(0, 2).toUpperCase(),
        name: data.name || "--",
        subtitle: data.sku || null,
        email: null,
      }
    case "order":
      return {
        initials: "OR",
        name: data.title || data.order_number || "--",
        subtitle: data.order_number || null,
        email: null,
      }
    default:
      return { initials: "??", name: "--", subtitle: null, email: null }
  }
}

/* ── Section B: Quick Actions ───────────────────────────── */

function PreviewQuickActions({
  recordType,
  entityId,
  entityType,
  workspaceId,
  onNoteOpen,
  onTaskOpen,
  onCallOpen,
  onTicketOpen,
  onCommentOpen,
  text,
}: {
  recordType: RecordType
  entityId: string
  entityType: "contact" | "company" | "deal" | "ticket"
  workspaceId: string | null
  onNoteOpen: () => void
  onTaskOpen: () => void
  onCallOpen: () => void
  onTicketOpen?: () => void
  onCommentOpen?: () => void
  text: TextFn
}) {
  const handlerMap: Record<string, () => void> = {
    note: onNoteOpen,
    task: onTaskOpen,
    call: onCallOpen,
    ticket: onTicketOpen || (() => {}),
    comment: onCommentOpen || (() => {}),
  }
  const actions = getActionsForType(recordType)

  return (
    <div className="bg-background border border-border rounded-lg shadow-sm px-3 py-2.5">
      <div className="flex items-center gap-1">
        {actions.map((action) => (
          <button
            key={action.label}
            onClick={handlerMap[action.key] || (() => {})}
            className="flex flex-col items-center gap-1.5 p-2 rounded-lg hover:bg-muted transition-colors min-w-[56px]"
          >
            <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors">
              <action.icon className="h-4 w-4 text-muted-foreground hover:text-primary transition-colors" />
            </div>
            <span className="text-[10px] text-muted-foreground font-medium">{text(action.label)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function getActionsForType(recordType: RecordType): { label: string; icon: React.ElementType; key: string }[] {
  switch (recordType) {
    case "company":
      return [
        { label: "Note", icon: StickyNote, key: "note" },
        { label: "Call", icon: Phone, key: "call" },
        { label: "Ticket", icon: TicketCheck, key: "ticket" },
        { label: "Task", icon: ListTodo, key: "task" },
      ]
    case "contact":
    case "deal":
    case "ticket":
      return [
        { label: "Note", icon: StickyNote, key: "note" },
        { label: "Ticket", icon: TicketCheck, key: "ticket" },
        { label: "Task", icon: ListTodo, key: "task" },
      ]
    case "task":
      return [
        { label: "Note", icon: StickyNote, key: "note" },
        { label: "Comment", icon: MessageSquare, key: "note" },
      ]
    case "note":
      return [
        { label: "Comment", icon: MessageSquare, key: "comment" },
        { label: "More", icon: MoreHorizontal, key: "more" },
      ]
    case "call":
      return [
        { label: "Email", icon: Mail, key: "email" },
        { label: "More", icon: MoreHorizontal, key: "more" },
      ]
    case "order":
    case "product":
      return [
        { label: "Duplicate", icon: Copy, key: "duplicate" },
        { label: "More", icon: MoreHorizontal, key: "more" },
      ]
    default:
      return []
  }
}

/* ── Section C: Key Information ─────────────────────────── */

/** The sentence shown when a save fails without a reason of its own. */
const SAVE_FAILED_KEY: Record<RecordType, string> = {
  company: "Failed to update company",
  contact: "Failed to update contact",
  deal: "Failed to update deal",
  task: "Failed to update task",
  ticket: "Failed to update ticket",
  note: "Failed to update note",
  call: "Failed to update call",
  order: "Failed to update order",
  product: "Failed to update product",
}

type PanelWriteResult = { data: Record<string, unknown> | null; error: ServiceError | null }

/** Reads the panel's record the same way the panel first loaded it. */
async function readPanelRecord(recordType: RecordType, id: string, workspaceId: string): Promise<{ data: unknown; error: unknown } | null> {
  switch (recordType) {
    case "company": return companiesService.getById(id, workspaceId)
    case "contact": return contactsService.getById(id, workspaceId)
    case "deal": return dealsService.getById(id, workspaceId)
    case "task": return tasksService.getById(id)
    case "note": return notesService.getById(id, workspaceId)
    case "call": return callsService.getById(id, workspaceId)
    case "ticket": return ticketsService.getById(id, workspaceId)
    case "product": return productsService.getById(id)
    case "order": return ordersService.get(id, workspaceId)
  }
}

/**
 * Writes a patch to the panel's record with the version the panel shows. Every service answers with
 * its ServiceError, so a version conflict (412) is told apart from any other refusal.
 */
async function writePanelRecord(
  recordType: RecordType,
  id: string,
  patch: Record<string, unknown>,
  workspaceId: string,
  record: { version?: string | null } | null | undefined,
): Promise<PanelWriteResult> {
  const version = record?.version ?? undefined
  const ifMatch = { ifMatch: version ? `"${version}"` : undefined }
  const result = await (async () => {
    switch (recordType) {
      case "company": return companiesService.update(id, patch as Partial<Company>, workspaceId, ifMatch)
      case "contact": return contactsService.update(id, patch as Partial<Contact>, workspaceId, ifMatch)
      case "deal": return dealsService.update(id, patch as Partial<Deal>, workspaceId, ifMatch)
      case "ticket": return ticketsService.update(id, patch, workspaceId, version)
      case "call": return callsService.update(id, patch, workspaceId, version)
      case "note": return notesService.update(id, patch, workspaceId, version)
      case "task": return tasksService.update(id, patch, version)
      case "product": return productsService.update(id, patch as Partial<Product>, version)
      case "order": return canonicalOrdersService.update(id, patch, workspaceId, version)
    }
  })()
  return { data: (result.data as Record<string, unknown> | null) ?? null, error: result.error ?? null }
}

function PreviewKeyInformation({
  recordType,
  data,
  isOpen,
  onToggle,
  onEdit,
  recordId,
  workspaceId,
  setData,
  text,
  language = 'en',
  dir,
  canEditRecord,
}: {
  recordType: RecordType
  data: any
  isOpen: boolean
  onToggle: () => void
  onEdit?: () => void
  recordId?: string
  workspaceId?: string | null
  setData?: (updater: (prev: any) => any) => void
  text: TextFn
  canEditRecord?: (record: { owner_id?: string | null }) => boolean
} & CrmDisplayProps) {
  const [ownerOptions, setOwnerOptions] = React.useState<FieldOption[]>([])

  // Note richtext editing state
  const [noteExpanded, setNoteExpanded] = React.useState(false)
  const [noteContent, setNoteContent] = React.useState("")
  const [noteSaving, setNoteSaving] = React.useState(false)

  const hasOwnerField = ["company", "contact", "deal", "ticket", "call", "order", "task", "note"].includes(recordType)

  React.useEffect(() => {
    if (hasOwnerField && workspaceId) {
      authService.listProfiles(workspaceId).then(({ data: profiles }) => {
        if (profiles) {
          setOwnerOptions([
            { label: text("Unassigned"), value: "" },
            ...profiles.map((p: Profile) => ({
              label: `${p.first_name} ${p.last_name}`,
              value: (recordType === "task" || recordType === "note" || recordType === "ticket" || recordType === "call") ? p.id : (p.clerk_user_id || p.id),
            })),
          ])
        }
      }).catch(() => {})
    }
  }, [recordType, workspaceId, hasOwnerField])

  // A record the member may not edit shows every field read-only; the server still checks each write.
  const recordEditable = recordType !== "company" || !canEditRecord || canEditRecord(data)
  const fields = getKeyFields(recordType, data, text, ownerOptions, language)
    .map(field => recordEditable ? field : { ...field, editable: false })

  // Reads the record again after a refused save, without the loading skeleton: an open editor and its
  // draft stay on screen and show the newer saved value beside it.
  const reloadRecordQuietly = React.useCallback(async () => {
    if (!recordId || !workspaceId || !setData) return
    const res = await readPanelRecord(recordType, recordId, workspaceId)
    if (res && !res.error && res.data) setData(() => res.data)
  }, [recordType, recordId, workspaceId, setData])

  /**
   * Saves one or more fields of the panel's record with the version on screen, so a newer change by
   * someone else answers 412 instead of being overwritten. A refusal is reported in the user's
   * language (a version conflict keeps its notice with the unsaved value and a Reload action) and then
   * thrown as RefusedWrite, so a typed field keeps the refused value beside its reason.
   */
  const saveRecordField = React.useCallback(async (patch: Record<string, unknown>, label?: string) => {
    if (!recordId || !workspaceId || !setData) return
    const fallback = text(SAVE_FAILED_KEY[recordType])
    if (recordType === "company" && canEditRecord && !canEditRecord(data)) {
      const denied = text("You don't have permission to edit companies")
      toast.error(denied)
      throw new RefusedWrite(denied)
    }
    let res: PanelWriteResult
    try {
      res = await writePanelRecord(recordType, recordId, patch, workspaceId, data)
    } catch (failure: unknown) {
      const message = failure instanceof Error && failure.message ? failure.message : fallback
      toast.error(message)
      throw new RefusedWrite(message)
    }
    if (res.error) {
      const [field, value] = Object.entries(patch)[0] ?? []
      const draft = draftOf(value)
      const reload = () => void reloadRecordQuietly()
      // A company page mounts the comparison (C3); other records keep Reload alone.
      const compare = recordType === "company" && field && canCompareCompany()
        ? () => openCompanyCompare({ companyId: recordId, workspaceId, field, draft, onReload: reload,
            label: label || companyFieldCaption(text, field) })
        : undefined
      throw new RefusedWrite(reportRecordWriteError({ error: res.error, language, text, fallback,
        draft, onReload: reload, onCompare: compare }))
    }
    // Adopt the saved row and its new version, so the next edit is not refused as stale. Fields the
    // panel read with the record (an order's line items) stay when the write answers without them.
    const saved = res.data
    setData((prev: Record<string, unknown> | null) => saved ? { ...(prev ?? {}), ...saved } : prev ? { ...prev, ...patch } : prev)
    toast.success(text("Field updated"))
  }, [recordId, workspaceId, setData, recordType, canEditRecord, data, text, language, reloadRecordQuietly])

  const handleFieldSave = React.useCallback(
    async (fieldKey: string, newValue: string | number | null, label?: string) => {
      const val = newValue === "" ? null : newValue
      // For the toggle (completed) field, convert to boolean for the API
      const apiVal = fieldKey === "completed" || fieldKey === "repeat" ? (val === 1 || val === "true") : val
      await saveRecordField({ [fieldKey]: apiVal }, label)
    },
    [saveRecordField]
  )

  const handleLifecycleSave = React.useCallback(
    async (newStage: string) => {
      if (!["company", "contact", "deal", "ticket"].includes(recordType)) return
      // The dropdown shows the saved stage again by itself; the refusal was already reported.
      await saveRecordField({ lifecycle_stage: newStage }).catch(() => undefined)
    },
    [recordType, saveRecordField]
  )

  // Reset note expansion when record changes
  React.useEffect(() => {
    setNoteExpanded(false)
    setNoteContent("")
  }, [recordId, recordType])

  const handleNoteSave = React.useCallback(async () => {
    if (!recordId || !workspaceId || !setData || recordType !== "note") return
    setNoteSaving(true)
    try {
      const html = sanitizeRichText(noteContent)
      const res = await notesService.update(recordId, { content: html } as any, workspaceId, (data as any)?.version)
      if (res.error) throw res.error
      setData((prev: any) => res.data ?? (prev ? { ...prev, content: html } : prev))
      setNoteExpanded(false)
      toast.success(text("Note updated"))
    } catch (err: any) {
      toast.error(err.message || text("Failed to update note"))
    } finally {
      setNoteSaving(false)
    }
  }, [recordId, workspaceId, setData, recordType, noteContent, text, data])

  const handleNoteCancel = React.useCallback(() => {
    setNoteExpanded(false)
    setNoteContent("")
  }, [])

  return (
    <CollapsibleSection
      title={text("Key information")}
      variant="plain"
      open={isOpen}
      onOpenChange={() => onToggle()}
      bodyClassName="flex flex-col gap-1"
    >
      {fields.map((field) => {
        const Icon = field.icon ?? Hash
        const copyValue = getCopyableValue(field)
        return (
          <div key={field.label} className="group relative flex items-start gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-muted/40 transition-colors">
            <Icon
              className="w-[17px] h-[17px] shrink-0 mt-[2px] text-muted-foreground"
              strokeWidth={1.75}
              aria-label={text(field.label)}
            />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-medium text-muted-foreground truncate">{text(field.label)}</div>
              <div className="mt-1">
                {field.type === "lifecycle" && field.editable ? (
                  <div className="w-full">
                    <LifecycleDropdown
                      value={field.value as string | null}
                      onChange={(v) => handleLifecycleSave(v)}
                      size="sm"
                      pillStyle="tinted"
                      objectType={field.lifecycleObjectType || "contact"}
                      triggerClassName="rounded-lg border-border/70 bg-background px-3 shadow-none"
                    />
                  </div>
                ) : field.type === "richtext" && field.editable ? (
                  <div className="w-full">
                    {noteExpanded ? (
                      <div className="flex flex-col gap-2">
                        <TiptapEditor
                          content={noteContent}
                          onChange={setNoteContent}
                          placeholder={text("Start typing your note...")}
                          minHeight="100px"
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            className="h-7 text-[12px]"
                            onClick={handleNoteSave}
                            disabled={noteSaving}
                          >
                            {noteSaving ? text("Saving...") : text("Save")}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-[12px]"
                            onClick={handleNoteCancel}
                            disabled={noteSaving}
                          >
                            {text("Cancel")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNoteContent(field.value ? String(field.value) : "")
                          setNoteExpanded(true)
                        }}
                        className="text-[13px] text-foreground font-medium text-start w-full hover:bg-muted/50 rounded px-1 -mx-1 py-0.5 -my-0.5 transition-colors cursor-text outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        {field.renderReadonly ? field.renderReadonly() : (
                          <span className="line-clamp-3">{field.value ? String(field.value) : "--"}</span>
                        )}
                      </button>
                    )}
                  </div>
                ) : (
                  <EditableField
                    language={language}
                    dir={dir}
                    value={field.value}
                    type={field.type as any}
                    options={field.options}
                    editable={field.editable}
                    selectWidth="full"
                    pillStyle="tinted"
                    keepDraftOnError
                    triggerClassName="rounded-lg border-border/70 bg-background px-2.5 shadow-none"
                    trailingAction={copyValue ? <CopyValueButton value={copyValue} text={text} /> : undefined}
                    renderReadonly={
                      field.renderReadonly
                        ? () => field.renderReadonly!()
                        : !field.editable
                          ? () => field.displayValue
                          : undefined
                    }
                    onSave={async (newValue) => {
                      await handleFieldSave(field.key, newValue, field.label)
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        )
      })}
    </CollapsibleSection>
  )
}

/**
 * Values the preview row lets you copy verbatim — the two you routinely paste
 * somewhere else (a dialer, a mail client). Everything else stays plain text.
 */
function getCopyableValue(field: KeyField): string | null {
  if (field.type !== "email" && field.type !== "phone") return null
  if (field.value === null || field.value === undefined) return null
  const text = String(field.value).trim()
  return text.length > 0 ? text : null
}

/** Copy-to-clipboard affordance shown beside a readable value. */
function CopyValueButton({ value, text }: { value: string; text: TextFn }) {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error(text("Failed to copy to clipboard"))
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={text("Copy")}
      aria-label={text('Copy {value}', { value })}
      className="h-7 w-7 shrink-0 rounded-md flex items-center justify-center text-muted-foreground/70 hover:text-foreground hover:bg-muted transition-colors"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-status-success" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

function getKeyFields(recordType: RecordType, data: any, text: TextFn, ownerOptions?: FieldOption[], language = 'en'): KeyField[] {
  const fmt = (v: any) => v ?? "--"
  // The empty option clears the owner; its value must stay empty so the API contract is unchanged.
  const ownerChoices = ownerOptions?.map((option) =>
    option.value === "" ? { ...option, label: text("Unassigned") } : option
  )
  const fmtDate = (v: any) => v ? new Date(v).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  }) : "--"
  const fmtMoney = (v: any, cur = "USD") => v != null && v !== ""
    ? new Intl.NumberFormat(language === 'ar' ? 'ar-EG' : 'en-US', { style: "currency", currency: cur || "USD", maximumFractionDigits: 2 }).format(Number(v) || 0)
    : "--"

  switch (recordType) {
    case "company":
      return COMPANY_FIELD_CONFIG
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          const val = f.key === "owner_id" ? (data.owner_id || null) : (data[f.key] ?? null)
          const display = f.key === "created_at"
            ? fmtDate(data.created_at)
            : f.key === "owner_id"
              ? (data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned"))
              : f.type === "lifecycle"
                ? <LifecycleBadge stageId={data.lifecycle_stage} objectType="company" />
                : f.key === "domain" && data.domain
                  ? <a href={data.domain} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{data.domain}</a>
                  : fmt(val)
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options,
            lifecycleObjectType: f.lifecycleObjectType,
            ...(f.key === "owner_id" ? { options: ownerChoices, renderReadonly: () => data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned") } : {}),
          }
        })
    case "contact": {
      const rows = CONTACT_FIELD_CONFIG
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          const val = f.key === "owner_id" ? (data.owner_id || null) : (data[f.key] ?? null)
          const display = f.key === "created_at"
            ? fmtDate(data.created_at)
            : f.key === "owner_id"
              ? (data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned"))
              : f.type === "lifecycle"
                ? <LifecycleBadge stageId={data.lifecycle_stage} objectType="contact" />
                : fmt(val)
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options,
            lifecycleObjectType: f.lifecycleObjectType,
            ...(f.key === "owner_id" ? { options: ownerChoices, renderReadonly: () => data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned") } : {}),
          }
        })
      // Match the reference structure: Phone, Email, Owner, Lifecycle Stage,
      // Lead Status, then the remaining properties (Source, Created…).
      const order = ["phone", "email", "owner_id", "lifecycle_stage", "lead_status"]
      return rows
        .map((row, i) => [row, i] as const)
        .sort(([ra, ia], [rb, ib]) => {
          const a = order.indexOf(ra.key)
          const b = order.indexOf(rb.key)
          if (a !== -1 && b !== -1) return a - b
          if (a !== -1) return -1
          if (b !== -1) return 1
          return ia - ib
        })
        .map(([row]) => row)
    }
    case "deal":
      return DEAL_FIELD_CONFIG
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          const val = f.key === "owner_id" ? (data.owner_id || null) : (data[f.key] ?? null)
          const display = f.key === "created_at"
            ? fmtDate(data.created_at)
            : f.key === "owner_id"
              ? (data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned"))
              : f.key === "amount"
                ? new Intl.NumberFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
                    style: 'currency', currency: data.currency || 'USD', maximumFractionDigits: 0,
                  }).format(data.amount ?? 0)
                : fmt(val)
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options?.map(option => ({ ...option, label:
              f.key === 'stage'
                ? dealStageLabel(language, option.value, data.pipeline_stage?.code === option.value ? data.pipeline_stage.name : option.label)
                : f.key === 'priority'
                  ? codeLabel(language, `priority.${option.value.toLowerCase()}`, option.label)
                  : text(option.label),
            })),
            lifecycleObjectType: f.lifecycleObjectType,
            ...(f.key === 'amount' ? { renderReadonly: () => display } : {}),
            ...(f.key === "owner_id" ? { options: ownerChoices, renderReadonly: () => data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned") } : {}),
          }
        })
    case "task":
      return getTaskFieldConfig(language)
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          if (f.key === "completed") {
            return { label: f.label, icon: f.icon ?? CheckCircle2, displayValue: data.completed ? text("Completed") : text("Pending"), value: data.completed ? 1 : 0, key: f.key, type: f.type, editable: f.editable }
          }
          if (f.key === "description") {
            return { label: f.label, icon: f.icon ?? FileText, displayValue: <span className="line-clamp-3">{fmt(data.description)}</span>, value: data.description || null, key: f.key, type: f.type, editable: f.editable, renderReadonly: () => <span className="line-clamp-3 text-[13px]">{data.description || "--"}</span> }
          }
          if (f.key === "repeat") {
            const rep = Boolean(data.repeat ?? data.set_repeat ?? data.task_repeat)
            return { label: f.label, icon: f.icon ?? Copy, displayValue: rep ? text("Yes") : text("No"), value: rep ? 1 : 0, key: f.key, type: f.type, editable: f.editable }
          }
          const val =
            f.key === "owner_id" ? (data.owner_id || null)
              : f.key === "task_type" ? (data.task_type || data.task_subtype || "to_do")
              : f.key === "priority" ? (data.priority || data.task_priority || "none")
              : f.key === "queue" ? (data.queue || data.task_queue || "none")
              : f.key === "reminder" ? (data.reminder || data.task_reminder || "none")
              : (data[f.key] ?? null)
          const display = f.key === "created_at"
            ? fmtDate(data.created_at)
            : f.key === "owner_id"
              ? (data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned"))
              : (typeof val === "string" ? text(val) : fmt(val))
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options,
            ...(f.key === "owner_id" ? { options: ownerChoices, renderReadonly: () => data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : text("Unassigned") } : {}),
          }
        })
    case "note": {
      const fields: KeyField[] = [
        {
          label: text("Title"),
          icon: FileText,
          displayValue: fmt(data.title),
          value: data.title || "",
          key: "title",
          type: "text",
          editable: true,
        },
        {
          label: text("Content"),
          icon: StickyNote,
          displayValue: <span className="line-clamp-3">{fmt(data.plain_text || data.content)}</span>,
          value: data.content || null,
          key: "content",
          type: "richtext",
          editable: true,
          renderReadonly: () => (
            <span className="line-clamp-3 text-[13px]">{data.plain_text || data.content || "--"}</span>
          ),
        },
        {
          label: text("Owner"),
          icon: Users,
          displayValue: data.owner ? `${data.owner.first_name} ${data.owner.last_name}`.trim() : text("Unassigned"),
          value: data.owner_id || null,
          key: "owner_id",
          type: "owner",
          editable: true,
          options: ownerChoices,
          renderReadonly: () => data.owner ? `${data.owner.first_name} ${data.owner.last_name}`.trim() : text("Unassigned"),
        },
      ]
      if (data.author) {
        fields.push({
          label: text("Author"),
          icon: Users,
          displayValue: `${data.author.first_name} ${data.author.last_name}`.trim() || "--",
          value: null,
          key: "author",
          type: "text",
          editable: false,
        })
      }
      if (data.contact?.name) {
        fields.push({
          label: text("Contact"),
          icon: Users,
          displayValue: data.contact.name,
          value: data.contact_id || null,
          key: "contact",
          type: "text",
          editable: false,
        })
      }
      if (data.company?.name) {
        fields.push({
          label: text("Company"),
          icon: Building2,
          displayValue: data.company.name,
          value: data.company_id || null,
          key: "company",
          type: "text",
          editable: false,
        })
      }
      if (data.deal?.name) {
        fields.push({
          label: text("Deal"),
          icon: TrendingUp,
          displayValue: data.deal.name,
          value: data.deal_id || null,
          key: "deal",
          type: "text",
          editable: false,
        })
      }
      fields.push({
        label: text("Created"),
        icon: Calendar,
        displayValue: fmtDate(data.created_at),
        value: null,
        key: "created_at",
        type: "text",
        editable: false,
      })
      return fields
    }
    case "call":
      return getCallFieldConfig(language)
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          const val = f.key === "owner_id" ? (data.owner_id || null) : (data[f.key] ?? null)
          const normalizedVal =
            typeof val === "string" ? val.trim().toLowerCase().replace(/[\s-]+/g, "_") : null
          const matchedOption =
            normalizedVal && f.options
              ? f.options.find((opt) => opt.value.toLowerCase() === normalizedVal)
              : undefined
          const display = f.key === "created_at"
            ? fmtDate(data.created_at)
            : f.key === "owner_id"
              ? (data.owner ? `${data.owner.first_name} ${data.owner.last_name}`.trim() : text("Unassigned"))
              : matchedOption
                ? matchedOption.label
                : f.key === "call_direction" && normalizedVal
                  ? text(normalizedVal)
                  : f.key === "call_outcome" && normalizedVal
                    ? text(normalizedVal)
                    : fmt(val)
          const safeRecording =
            f.key === "recording_url" &&
            typeof val === "string" &&
            (val.startsWith("http://") || val.startsWith("https://"))
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: f.key === "call_direction" || f.key === "call_outcome" ? (normalizedVal ?? val) : val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options,
            ...(f.key === "phone_number" && val
              ? { renderReadonly: () => <bdi dir="ltr">{String(val)}</bdi> }
              : {}),
            ...(safeRecording
              ? {
                  renderReadonly: () => (
                    <a
                      href={String(val)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-primary hover:underline truncate inline-block max-w-full"
                    >
                      {text("Listen to recording")}
                    </a>
                  ),
                }
              : {}),
            ...(f.key === "owner_id"
              ? {
                  options: ownerChoices,
                  renderReadonly: () =>
                    data.owner ? `${data.owner.first_name} ${data.owner.last_name}`.trim() : text("Unassigned"),
                }
              : {}),
          }
        })
    case "ticket":
      return getTicketFieldConfig(language)
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          const val = f.key === "owner_id" ? (data.owner_id || null) : (data[f.key] ?? null)
          const display = f.key === "created_at"
            ? fmtDate(data.created_at)
            : f.key === "owner_id"
              ? data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : (data as any).assigned_to || text("Unassigned")
              : fmt(val)
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options,
            ...(f.key === "owner_id" ? { options: ownerChoices, renderReadonly: () => data.owner ? `${data.owner.first_name} ${data.owner.last_name}` : (data as any).assigned_to || text("Unassigned") } : {}),
          }
        })
    case "product":
      return getProductFieldConfig(language as any)
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          const val = data[f.key] ?? null
          const currency = data.currency || (data as any).currency || "USD"
          const display = (f.key === "unit_price" || f.key === "price")
            ? fmtMoney(data.unit_price ?? data.price, currency)
            : f.key === "unit_cost"
              ? fmtMoney(data.unit_cost, currency)
              : f.key === "margin"
                ? fmtMoney(data.margin, currency)
                : f.key === "sku"
                  ? (val ? <bdi dir="ltr">{String(val)}</bdi> : fmt(val))
                  : f.key === "product_description"
                    ? <span className="line-clamp-3">{fmt(data.product_description || data.description)}</span>
                    : f.key === "product_type"
                      ? fmt(text(data.product_type || data.type || ""))
                      : fmt(val)
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options,
            ...(f.key === "owner_id" ? { options: ownerChoices, renderReadonly: () => data.owner ? `${data.owner.firstName || data.owner.first_name || ''} ${data.owner.lastName || data.owner.last_name || ''}`.trim() : (data as any).assigned_to || text("Unassigned") } : {}),
          }
        })
    case "order":
      return ORDER_FIELD_CONFIG
        .filter((f) => f.showInSidebar !== false)
        .map((f) => {
          const val = data[f.key] ?? null
          const display = f.key === "created_at"
            ? fmtDate(data.created_at)
            : f.key === "total"
              ? fmtMoney(data.total || data.amount)
              : fmt(val)
          return {
            label: f.label,
            icon: f.icon,
            displayValue: display,
            value: val,
            key: f.key,
            type: f.type,
            editable: f.editable,
            options: f.options,
          }
        })
    default:
      return []
  }
}

/* ── Section D: Recent Activities ───────────────────────── */

function PreviewRecentActivities({
  recordType,
  recordId,
  data,
  workspaceId,
  isOpen,
  onToggle,
  onEditNote,
  text,
  language,
}: {
  recordType: RecordType
  recordId: string
  data: any
  workspaceId: string | null
  isOpen: boolean
  onToggle: () => void
  onEditNote?: () => void
  text: TextFn
  language?: string
}) {
  const [activities, setActivities] = React.useState<any[]>([])
  const [notes, setNotes] = React.useState<any[]>([])
  const [tickets, setTickets] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isCollapsedAll, setIsCollapsedAll] = React.useState(false)
  const [activeFilter, setActiveFilter] = React.useState("all")

  const fetchActivities = React.useCallback(async () => {
    if (!recordId || !workspaceId) return
    setIsLoading(true)
    try {
      const fkField = getForeignKeyField(recordType)
      const baseFilter = fkField ? { [fkField]: recordId } : getRecordScopeFilter(recordType, data)
      const scopeFilter = Object.keys(baseFilter).length > 0 ? baseFilter : {}
      const [actRes, noteRes, ticketRes] = await Promise.all([
        activitiesService.getAll({ workspace_id: workspaceId!, ...scopeFilter }),
        recordType !== "note" ? notesService.getAll({ ...scopeFilter, workspace_id: workspaceId! }) : Promise.resolve({ data: [] }),
        recordType !== "ticket" ? ticketsService.getAll({ ...scopeFilter, workspace_id: workspaceId! }) : Promise.resolve({ data: [] }),
      ])
      const isSelfActivity = recordType === "task" || recordType === "call"
      const allActivities = actRes.data || []
      setActivities(isSelfActivity ? allActivities.filter((a: any) => a.id !== recordId) : allActivities)
      setNotes(noteRes.data || [])
      setTickets(ticketRes.data || [])
    } catch {
      // ignore
    } finally {
      setIsLoading(false)
    }
  }, [recordId, recordType, workspaceId, data])

  React.useEffect(() => {
    if (!isOpen || !recordId || !workspaceId) return
    fetchActivities()
  }, [isOpen, recordId, workspaceId, fetchActivities])

  // Merge and sort all activities
  const allItems = React.useMemo(() => {
    const items: any[] = [
      ...activities.map((a) => ({ ...a, _type: "activity" })),
      ...notes.map((n) => ({ ...n, _type: "note" })),
      ...tickets.map((t) => ({ ...t, _type: "ticket" })),
    ]
    items.sort((a, b) => {
      const da = new Date(a.created_at || 0).getTime()
      const db = new Date(b.created_at || 0).getTime()
      return db - da
    })
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      return items.filter((item) =>
        (item.title || item.subject || item.content || "").toLowerCase().includes(q)
      )
    }
    return items
  }, [activities, notes, tickets, searchQuery])

  // Compute feed counts from unfiltered items
  const feedCounts = React.useMemo(() => {
    const all = allItems
    const notesCount = all.filter(i => i._type === "note" || i.type === "note").length
    const tasksCount = all.filter(i => i.type === "task").length
    const ticketsCount = all.filter(i => i._type === "ticket" || i.type === "ticket").length
    const callsCount = all.filter(i => i.type === "call").length
    return {
      all: all.length,
      notes: notesCount,
      tasks: tasksCount,
      tickets: ticketsCount,
      calls: callsCount,
    }
  }, [allItems])

  // Filter items by active filter
  const filteredItems = React.useMemo(() => {
    if (activeFilter === "all") return allItems
    return allItems.filter((item) => {
      switch (activeFilter) {
        case "notes": return item._type === "note" || item.type === "note"
        case "tasks": return item.type === "task"
        case "tickets": return item._type === "ticket" || item.type === "ticket"
        case "calls": return item.type === "call"
        default: return true
      }
    })
  }, [allItems, activeFilter])

  // Group filtered items by month
  const groupedHistory = React.useMemo(() => {
    const groups: Record<string, any[]> = {}
    filteredItems.forEach(item => {
      const date = new Date(item.created_at || (item as any).due_date)
      const monthYear = date.toLocaleString('en-US', { month: 'long', year: 'numeric' })
      if (!groups[monthYear]) groups[monthYear] = []
      groups[monthYear].push(item)
    })
    return groups
  }, [filteredItems])

  // Build associations from record data
  const associations = React.useMemo(() => {
    if (!data) return []
    const assocs: { name: string; type: string }[] = []
    switch (recordType) {
      case "contact": {
        const name = `${data.first_name || ""} ${data.last_name || ""}`.trim()
        if (name) assocs.push({ name, type: "Contact" })
        if (data.company?.name) assocs.push({ name: data.company.name, type: "Company" })
        if (data.deals?.length) data.deals.forEach((d: any) => assocs.push({ name: d.title, type: "Deal" }))
        break
      }
      case "company":
        if (data.name) assocs.push({ name: data.name, type: "Company" })
        break
      case "deal":
        if (data.title) assocs.push({ name: data.title, type: "Deal" })
        break
      case "ticket":
        if (data.subject || data.title) assocs.push({ name: data.subject || data.title, type: "Ticket" })
        break
      default:
        break
    }
    return assocs
  }, [data, recordType])

  const fkField = getForeignKeyField(recordType)
  const hasActivities = fkField !== null

  return (
    <CollapsibleSection
      title={text("Recent history")}
      open={isOpen}
      onOpenChange={() => onToggle()}
      bodyClassName="pb-4"
      actions={
        isOpen ? (
          <>
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute start-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder={text("Search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-6 ps-7 pe-2 text-[11px] bg-muted border border-border rounded w-24 focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <button
              onClick={() => setIsCollapsedAll(!isCollapsedAll)}
              className="text-[11px] font-medium text-muted-foreground hover:text-foreground whitespace-nowrap"
            >
              {isCollapsedAll ? text('Expand all items') : text('Collapse all items')}
            </button>
          </>
        ) : null
      }
    >
      <div>
        {!hasActivities ? (
            <div className="text-[12px] text-muted-foreground text-center py-4">
              {text("No history for this record type")}
            </div>
          ) : isLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-start gap-3 p-2">
                  <Skeleton className="h-6 w-6 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-2.5 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : allItems.length === 0 ? (
            <div className="text-[12px] text-muted-foreground text-center py-4">
              {text("No history yet")}
            </div>
          ) : (
            <>
              {/* Filter Tabs */}
              <div className="flex items-center gap-1 mb-3 overflow-x-auto no-scrollbar">
                {[
                  { id: "all", label: "All", count: feedCounts.all },
                  { id: "notes", label: "Notes", count: feedCounts.notes },
                  { id: "tasks", label: "Tasks", count: feedCounts.tasks },
                  { id: "tickets", label: "Tickets", count: feedCounts.tickets },
                  { id: "calls", label: "Calls", count: feedCounts.calls },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={(e) => {
                      e.stopPropagation()
                      setActiveFilter(tab.id)
                    }}
                    className={cn(
                      "px-2.5 py-1 text-[11px] font-medium rounded-full whitespace-nowrap transition-colors shrink-0",
                      activeFilter === tab.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  >
                    {text(tab.label)} ({tab.count})
                  </button>
                ))}
              </div>

              {/* Month-grouped items */}
              {filteredItems.length === 0 ? (
                <div className="text-[12px] text-muted-foreground text-center py-4">
                  {text("No activity matches your filters.")}
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {Object.entries(groupedHistory).map(([monthYear, items]) => (
                    <div key={monthYear} className="flex flex-col gap-3">
                      <div className="flex items-center gap-3">
                        <h4 className="text-[12px] text-foreground font-bold whitespace-nowrap">{monthYear}</h4>
                        <div className="h-[1px] w-full bg-border" />
                      </div>

                      <div className="relative ps-8">
                        <div className="flex flex-col gap-3">
                          {items.map((item: any, idx: number) => {
                            const isNote = item._type === "note" || item.type === "note"
                            const isTicket = item._type === "ticket"
                            const isTask = item.type === "task"
                            const tlIcon = isNote ? FileText : isTicket ? TicketCheck : getActivityIcon(item.type)
                            const tlIconColor = isNote ? "text-status-warning" : isTicket ? "text-destructive" : "text-primary"
                            const tlIconBg = isNote ? "bg-status-warning/10" : isTicket ? "bg-destructive/10" : "bg-primary/10"
                            return (
                              <div key={`${item._type}-${item.id}`} className="relative">
                                {/* Timeline connector line */}
                                {idx < items.length - 1 && (
                                  <div className="absolute start-[-25px] top-8 bottom-[-12px] w-px bg-border z-0" />
                                )}
                                {/* Timeline icon */}
                                <div className={cn("absolute -start-[37px] top-2 h-6 w-6 rounded-full flex items-center justify-center z-10", tlIconBg)}>
                                  {React.createElement(tlIcon, { className: cn("h-3 w-3", tlIconColor) })}
                                </div>
                                {isNote ? (
                                  <div>
                                    <ActivityLogCard
                                      id={item.id}
                                      version={item.version}
                                      feedType={item._type === "note" ? "note" : "activity"}
                                      type="Note"
                                      author={item.author?.first_name ? `${item.author.first_name} ${item.author.last_name || ""}` : text("System")}
                                      date={item.created_at ? format(new Date(item.created_at), "MMM d, yyyy 'at' h:mm a") + " GMT+2" : ""}
                                      content={item.content || item.description || ""}
                                      isExpanded={!isCollapsedAll}
                                      compact
                                      associations={associations}
                                      onSuccess={fetchActivities}
                                      language={language}
                                    />
                                  </div>
                                ) : isTask ? (
                                  <div>
                                    <ActivityTaskCard
                                      id={item.id}
                                      version={item.version}
                                      ownerId={item.owner_id}
                                      title={item.title || ""}
                                      description={item.description || ""}
                                      assignedTo={item.owner?.first_name ? `${item.owner.first_name} ${item.owner.last_name || ""}`.trim() : text("Unassigned")}
                                      dueDate={item.due_date || new Date().toISOString()}
                                      dueTime={item.due_time || (item.due_date ? format(new Date(item.due_date), "HH:mm") : "09:00")}
                                      isExpanded={!isCollapsedAll}
                                      initialTaskSubtype={item.task_type || item.task_subtype || "to_do"}
                                      initialPriority={item.priority || item.task_priority || "none"}
                                      initialQueue={item.queue || item.task_queue || "general"}
                                      initialReminder={item.reminder || item.task_reminder || "none"}
                                      initialRepeat={Boolean(item.repeat ?? item.task_repeat)}
                                      initialCompleted={item.completed || false}
                                      compact
                                      associations={associations}
                                      onSuccess={fetchActivities}
                                      language={language}
                                    />
                                  </div>
                                ) : (
                                  <div>
                                    <ActivityTimelineItem
                                      item={item}
                                      isExpanded={!isCollapsedAll}
                                      onEdit={onEditNote}
                                      text={text}
                                    />
                                    {associations.length > 0 && (
                                      <div className="mt-1 ms-1">
                                        <AssociationBadge associations={associations} />
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
      </div>
    </CollapsibleSection>
  )
}

function getForeignKeyField(recordType: RecordType): string | null {
  switch (recordType) {
    case "contact": return "contact_id"
    case "company": return "company_id"
    case "deal": return "deal_id"
    case "ticket": return "ticket_id"
    case "task":
    case "note":
    case "call": return null // These use their own FK fields via getRecordScopeFilter
    default: return null
  }
}

const ASSOC_FK_FIELDS = ["contact_id", "company_id", "deal_id", "ticket_id"] as const

function getRecordScopeFilter(recordType: RecordType, data: any): Record<string, string> {
  if (recordType === "task" || recordType === "note" || recordType === "call") {
    for (const fk of ASSOC_FK_FIELDS) {
      const val = data?.[fk]
      if (val) return { [fk]: val }
    }
    return {}
  }
  return {}
}

function ActivityTimelineItem({ item, isExpanded: initialExpanded = false, onEdit, text }: { item: any; isExpanded?: boolean; onEdit?: () => void; text: TextFn }) {
  const isNote = item._type === "note" || item.type === "note"
  const isTicket = item._type === "ticket"
  const isTask = item.type === "task"
  const isCall = item.type === "call"
  const [isExpanded, setIsExpanded] = React.useState(initialExpanded)

  React.useEffect(() => {
    setIsExpanded(initialExpanded)
  }, [initialExpanded])

  const icon = isNote ? FileText : isTicket ? TicketCheck : getActivityIcon(item.type)
  const iconColor = isNote ? "text-status-warning" : isTicket ? "text-destructive" : "text-primary"
  const iconBg = isNote ? "bg-status-warning/10" : isTicket ? "bg-destructive/10" : "bg-primary/10"

  // Only the type word is translated; the record's own title, body and author name stay as stored.
  const typeLabel = text(isNote ? "Note" : isTicket ? "Ticket" : capitalizeFirst(item.type || "Activity"))
  const author = item.author?.first_name ? `${item.author.first_name} ${item.author.last_name || ""}`.trim() : text("System")
  const date = item.created_at ? format(new Date(item.created_at), "MMM d, yyyy 'at' h:mm a") + " GMT+2" : ""
  const title = isNote ? null : isTicket ? item.subject : item.title

  return (
    <div className="relative">
      {/* Card */}
      <div className="bg-background border border-border rounded-lg shadow-sm overflow-hidden">
        {/* Header */}
        <div className="px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-0.5 hover:bg-accent rounded transition-colors"
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-foreground" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-foreground" />
              )}
            </button>
            <div className="flex items-center gap-1 text-[12px] min-w-0">
            <span className="font-bold text-foreground">{typeLabel}</span>
            <span className="text-muted-foreground">{text("by")}</span>
            <span className="font-bold text-foreground truncate">{author}</span>
            {isNote && item.comments_count > 0 && (
              <span className="flex items-center gap-0.5 text-muted-foreground ms-1">
                <MessageSquare className="h-3 w-3" />
                {item.comments_count}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 ms-2">
          {isNote && onEdit && (
            <button
              onClick={onEdit}
              className="p-1 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
              title={text("Edit note")}
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
          <span className="text-[11px] text-muted-foreground">{date}</span>
        </div>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="px-3 pb-3 pt-0 ms-7">
          {isNote && item.content && (
            <div className="text-[12px] text-foreground leading-relaxed line-clamp-4 whitespace-pre-wrap">{item.content}</div>
          )}
          {isNote && item.comments_count > 0 && (
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground mt-2">
              <MessageSquare className="h-3 w-3" />
              {item.comments_count} {text(item.comments_count === 1 ? "comment" : "comments")}
            </div>
          )}
          {isTask && (
            <div className="flex flex-col gap-2 mt-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className={cn("h-4 w-4 shrink-0 cursor-pointer", item.completed ? "text-status-success" : "text-muted-foreground")} />
                <span className="text-[13px] text-foreground font-medium">{item.title}</span>
              </div>
              {item.due_date && (
                <div className="flex items-center gap-2 text-[12px] text-muted-foreground ms-6">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{format(new Date(item.due_date), "MMM d, yyyy 'at' h:mm a")}</span>
                  {new Date(item.due_date) < new Date() && !item.completed && (
                    <span className="text-status-danger font-medium">{text("Overdue")}</span>
                  )}
                </div>
              )}
              {item.description && (
                <div className="ms-6 text-[12px] text-muted-foreground line-clamp-2">{item.description}</div>
              )}
              <div className="flex items-center gap-3 ms-6 flex-wrap">
                {item.task_subtype && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{item.task_subtype}</span>
                )}
                {item.task_priority && item.task_priority !== "None" && (
                  <span className={cn(
                    "text-[11px] px-1.5 py-0.5 rounded font-medium",
                    item.task_priority === "high" ? "bg-status-danger/10 text-status-danger" :
                    item.task_priority === "medium" ? "bg-status-warning/10 text-status-warning" :
                    "bg-muted text-muted-foreground"
                  )}>{item.task_priority}</span>
                )}
              </div>
            </div>
          )}
          {isCall && (
            <div className="flex flex-col gap-1 ms-7 text-[12px] text-muted-foreground">
              {item.call_direction && <span>{text("Direction:")} {item.call_direction}</span>}
              {item.call_duration && <span>{text("Duration:")} {item.call_duration}</span>}
              {item.call_outcome && <span>{text("Outcome:")} {item.call_outcome}</span>}
            </div>
          )}
          {isTicket && (
            <div className="flex items-center gap-2 flex-wrap ms-7">
              {item.status && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{item.status}</span>
              )}
              {item.priority && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{item.priority}</span>
              )}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  )
}

function getActivityIcon(type: string) {
  switch (type) {
    case "call": return Phone
    case "email": return Mail
    case "meeting": return Calendar
    case "task": return ListTodo
    case "note": return FileText
    default: return AlertCircle
  }
}

function capitalizeFirst(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/* ── Section E: Associations ────────────────────────────── */

/** Icon + colour per association kind, mirroring the Related rail on detail pages. */
const ASSOCIATION_STYLE: Record<string, { icon: LucideIcon; tone: RelatedTone }> = {
  notes: { icon: StickyNote, tone: "info" },
  note: { icon: StickyNote, tone: "info" },
  companies: { icon: Building2, tone: "warning" },
  company: { icon: Building2, tone: "warning" },
  deals: { icon: TrendingUp, tone: "success" },
  deal: { icon: TrendingUp, tone: "success" },
  tickets: { icon: Ticket, tone: "danger" },
  ticket: { icon: Ticket, tone: "danger" },
  contacts: { icon: Users, tone: "purple" },
  contact: { icon: Users, tone: "purple" },
}

function PreviewAssociations({
  recordType,
  data,
  text,
}: {
  recordType: RecordType
  data: any
  text: TextFn
}) {
  const router = useRouter()

  if (recordType !== "contact" && recordType !== "company" && recordType !== "deal" && recordType !== "ticket") {
    return null
  }

  const associations = getAssociationCards(recordType, data, text)
  if (associations.length === 0) return null

  return (
    <>
      {associations.map((assoc) => {
        const style = ASSOCIATION_STYLE[assoc.key] ?? { icon: Hash, tone: "primary" as RelatedTone }
        const Icon = style.icon
        return (
          <RelatedCard
            key={assoc.key}
            title={text(assoc.label)}
            count={assoc.count}
            icon={<Icon className="w-4 h-4" />}
            tone={style.tone}
            empty={text(assoc.emptyText)}
            actions={
              <button
                onClick={(e) => e.stopPropagation()}
                className="text-[13px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
              >
                <Plus className="h-3 w-3" /> {text("Add")}
              </button>
            }
          >
            {assoc.items.map((item) => (
              <RelatedListItem
                key={item.id}
                icon={<Icon className="w-4 h-4" />}
                tone={style.tone}
                link
                title={item.title}
                subtitle={item.subtitle}
                onClick={() => router.push(item.href)}
              />
            ))}
          </RelatedCard>
        )
      })}
    </>
  )
}

function getAssociationCards(recordType: RecordType, data: any, text: TextFn) {
  const cards: { key: string; label: string; count: number; items: { id: string; title: string; subtitle?: string; href: string }[]; emptyText: string }[] = []

  if (recordType === "contact") {
    cards.push({
      key: "notes",
      label: "Notes",
      count: data.notes?.length || 0,
      items: (data.notes || []).slice(0, 3).map((n: any) => ({
        id: n.id,
        title: n.content?.substring(0, 60) || text("Note"),
        subtitle: n.created_at ? format(new Date(n.created_at), "MMM d, yyyy") : undefined,
        href: `/notes/${n.id}`,
      })),
      emptyText: "No notes",
    })
    cards.push({
      key: "companies",
      label: "Companies",
      count: data.company ? 1 : 0,
      items: data.company ? [{
        id: data.company.id,
        title: data.company.name,
        subtitle: data.company.domain,
        href: `/companies/${data.company.id}`,
      }] : [],
      emptyText: "No company associated",
    })
    cards.push({
      key: "deals",
      label: "Deals",
      count: data.deals?.length || 0,
      items: (data.deals || []).slice(0, 3).map((d: any) => ({
        id: d.id,
        title: d.title,
        subtitle: d.amount ? `$${d.amount.toLocaleString()} • ${d.stage?.replace(/_/g, " ")}` : d.stage?.replace(/_/g, " "),
        href: `/deals/${d.id}`,
      })),
      emptyText: "No deals associated",
    })
    cards.push({
      key: "tickets",
      label: "Tickets",
      count: data.tickets?.length || 0,
      items: (data.tickets || []).slice(0, 3).map((t: any) => ({
        id: t.id,
        title: t.subject,
        subtitle: t.status,
        href: `/tickets/${t.id}`,
      })),
      emptyText: "No tickets found",
    })
  } else if (recordType === "company") {
    cards.push({
      key: "contacts",
      label: "Contacts",
      count: data.contacts?.length || 0,
      items: (data.contacts || []).slice(0, 3).map((c: any) => ({
        id: c.id,
        title: `${c.first_name} ${c.last_name || ""}`.trim(),
        subtitle: c.email,
        href: `/contacts/${c.id}`,
      })),
      emptyText: "No contacts",
    })
    cards.push({
      key: "deals",
      label: "Deals",
      count: data.deals?.length || 0,
      items: (data.deals || []).slice(0, 3).map((d: any) => ({
        id: d.id,
        title: d.title,
        subtitle: d.amount ? `$${d.amount.toLocaleString()}` : undefined,
        href: `/deals/${d.id}`,
      })),
      emptyText: "No deals",
    })
    cards.push({
      key: "tickets",
      label: "Tickets",
      count: data.tickets?.length || 0,
      items: (data.tickets || []).slice(0, 3).map((t: any) => ({
        id: t.id,
        title: t.subject,
        subtitle: t.status,
        href: `/tickets/${t.id}`,
      })),
      emptyText: "No tickets",
    })
  } else if (recordType === "deal") {
    cards.push({
      key: "contacts",
      label: "Contacts",
      count: data.contacts?.length || 0,
      items: (data.contacts || []).slice(0, 3).map((c: any) => ({
        id: c.id,
        title: `${c.first_name} ${c.last_name || ""}`.trim(),
        subtitle: c.email,
        href: `/contacts/${c.id}`,
      })),
      emptyText: "No contacts",
    })
    if (data.company) {
      cards.push({
        key: "company",
        label: "Company",
        count: 1,
        items: [{
          id: data.company.id,
          title: data.company.name,
          subtitle: data.company.domain,
          href: `/companies/${data.company.id}`,
        }],
        emptyText: "No company",
      })
    }
  } else if (recordType === "ticket") {
    if (data.contact) {
      cards.push({
        key: "contact",
        label: text("Contact"),
        count: 1,
        items: [{
          id: data.contact.id,
          title: data.contact.name || `${data.contact.first_name || ""} ${data.contact.last_name || ""}`.trim() || text("Contact"),
          subtitle: data.contact.subtitle || data.contact.email,
          href: `/contacts/${data.contact.id}`,
        }],
        emptyText: text("No contact"),
      })
    }
    if (data.company) {
      cards.push({
        key: "company",
        label: text("Company"),
        count: 1,
        items: [{
          id: data.company.id,
          title: data.company.name,
          subtitle: data.company.subtitle || data.company.domain,
          href: `/companies/${data.company.id}`,
        }],
        emptyText: text("No company"),
      })
    }
    if (data.deal) {
      cards.push({
        key: "deal",
        label: text("Deal"),
        count: 1,
        items: [{
          id: data.deal.id,
          title: data.deal.name || data.deal.title || text("Deal"),
          subtitle: data.deal.subtitle,
          href: `/deals/${data.deal.id}`,
        }],
        emptyText: text("No deal"),
      })
    }
  }

  return cards
}

/* ── Note Comments Section ──────────────────────────────── */

function PreviewNoteComments({
  noteId,
  workspaceId,
  isOpen,
  onToggle,
  onSuccess,
  text,
}: {
  noteId: string
  workspaceId: string | null
  isOpen: boolean
  onToggle: () => void
  onSuccess?: () => void
  refreshSignal?: number
  text: TextFn
}) {
  const [comments, setComments] = React.useState<ActivityComment[]>([])
  const [newComment, setNewComment] = React.useState("")
  const [isSaving, setIsSaving] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [currentUser, setCurrentUser] = React.useState<Profile | null>(null)
  const commentEditorRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const loadUser = async () => {
      const { data } = await authService.getCurrentUser()
      if (data) setCurrentUser(data)
    }
    loadUser()
  }, [])

  const fetchComments = React.useCallback(async () => {
    if (!noteId || !workspaceId) return
    setIsLoading(true)
    const { data, error } = await activityCommentsService.getByTarget(noteId, "note", workspaceId)
    if (!error && data) setComments(data)
    setIsLoading(false)
  }, [noteId, workspaceId])

  React.useEffect(() => {
    if (isOpen) fetchComments()
  }, [isOpen, fetchComments])

  useRealtime(
    React.useCallback(
      (payload: any) => {
        if (payload.type === "comment" && payload.new && payload.new.target_id === noteId) {
          fetchComments()
        }
      },
      [noteId, fetchComments]
    ),
    ["activity_comments"],
    workspaceId
  )

  const handleSubmit = async () => {
    if (!newComment.trim() || isSaving || !currentUser?.id || !workspaceId) return
    setIsSaving(true)
    try {
      const { data, error } = await activityCommentsService.create(
        {
          content: newComment,
          target_id: noteId,
          target_type: "note",
          author_id: currentUser.id,
        },
        workspaceId
      )
      if (error) throw error
      if (data) {
        setComments((prev) => [...prev, { ...data, author: currentUser }])
        setNewComment("")
        onSuccess?.()
      }
    } catch (err) {
      console.error("Failed to save comment:", err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <CollapsibleSection
      title={text("Comments")}
      meta={`(${comments.length})`}
      open={isOpen}
      onOpenChange={() => onToggle()}
      bodyClassName="pb-4"
    >
      <div className="space-y-4">
        {/* Existing comments */}
        {isLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-7 w-7 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length > 0 ? (
            <div className="space-y-3">
              {comments.map((comment) => (
                <div key={comment.id} className="flex gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0 overflow-hidden">
                    {comment.author?.avatar_url ? (
                      <Image
                        src={comment.author.avatar_url}
                        alt=""
                        width={28}
                        height={28}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      `${comment.author?.first_name?.[0] || "U"}${comment.author?.last_name?.[0] || ""}`
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-[12px] font-semibold text-foreground">
                        {comment.author?.first_name} {comment.author?.last_name}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(comment.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div
                      className="text-[12px] text-foreground bg-background p-2.5 rounded-md border border-border rich-text-content"
                      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(comment.content) }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[12px] text-muted-foreground text-center py-2">
              {text("No comments yet")}
            </div>
          )}

          {/* New comment input */}
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-border flex items-center justify-center text-[10px] font-bold text-primary-foreground shrink-0 overflow-hidden">
              {currentUser?.avatar_url ? (
                <Image
                  src={currentUser.avatar_url}
                  alt=""
                  width={28}
                  height={28}
                  className="w-full h-full rounded-full"
                />
              ) : (
                `${currentUser?.first_name?.[0] || "U"}${currentUser?.last_name?.[0] || ""}`
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div className="bg-background border border-border rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
                <RichTextEditor
                  ref={commentEditorRef}
                  initialValue={newComment}
                  onChange={setNewComment}
                  placeholder={text("Add a comment...")}
                  className="w-full p-3 text-[12px] min-h-[50px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSubmit}
                  disabled={!newComment.trim() || isSaving}
                  className={cn(
                    "px-3 py-1 text-[12px] font-semibold rounded transition-colors",
                    newComment.trim() && !isSaving
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "bg-border/40 text-muted-foreground cursor-not-allowed"
                  )}
                >
                  {isSaving ? text("Saving...") : text("Comment")}
                </button>
                <button
                  onClick={() => setNewComment("")}
                  className="text-[12px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  {text("Cancel")}
                </button>
              </div>
            </div>
          </div>
      </div>
    </CollapsibleSection>
  )
}

/* ── Skeleton ───────────────────────────────────────────── */

function PanelSkeleton() {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-4 pb-3 border-b border-border shrink-0">
        <div className="flex items-center justify-between mb-3">
          <Skeleton className="h-4 w-16" />
          <div className="flex gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-7 rounded" />
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
      </div>
      <div className="flex-1 p-4 space-y-3">
        <div className="bg-background border border-border rounded-lg shadow-sm px-3 py-2.5">
          <div className="flex gap-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <Skeleton className="h-9 w-9 rounded-full" />
                <Skeleton className="h-2.5 w-8" />
              </div>
            ))}
          </div>
        </div>
        <div className="bg-background border border-border rounded-lg shadow-sm px-4 py-4 space-y-3">
          <Skeleton className="h-4 w-28" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="grid grid-cols-[92px_1fr] gap-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
        <div className="bg-background border border-border rounded-lg shadow-sm px-4 py-4 space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
    </div>
  )
}
