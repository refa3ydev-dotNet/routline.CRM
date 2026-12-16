"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { CrmDetailLayout, CrmDetailCenterPanel } from "@/components/crm/CrmDetailLayout"
import { RecordHeader } from "@/components/crm/RecordHeader"
import { RecordDetailRail } from "@/components/crm/detail/RecordDetailRail"
import { Avatar } from "@/components/crm/Avatar"
import { companiesService, companyVersion } from "@/services/companies"
import { useCompanyPermissions } from "@/hooks/use-company-permissions"
import { RefusedWrite, draftOf, reportCompanyWriteError } from "../company-write-error"
import { CompanyConflictCompareHost, canCompareCompany, companyCompareTarget, companyFieldCaption, openCompanyCompare } from "../company-conflict-compare"
import { serviceErrorText } from "@/lib/service-error"
import { contactsService } from "@/services/contacts"
import { dealsService } from "@/services/deals"
import { ticketsService } from "@/services/tickets"
import { activitiesService } from "@/services/activities"
import { Company, Contact, Deal } from "@/lib/types/crm"
import { api } from "@/lib/api"
import { logAudit } from "@/lib/audit"
import { exportToCSV, formatCurrency } from "@/lib/utils"
import { notesService } from "@/services/notes"
import { mockDb } from "@/mock"
import { isMockMode } from "@/lib/api-mode"
import { DetailPageSkeleton } from "@/components/shared/LoadingSkeleton"
import { Button } from "@/components/ui/button"

import {
  Building2, Mail, Phone, Calendar,
  ChevronLeft, ChevronDown, Settings,
  Search, Plus, ExternalLink,
  RefreshCw, Ticket, Copy, Users, FileText,
  MoreHorizontal, User, StickyNote, TrendingUp
} from "lucide-react"
import { ActivityFeedCenterPanel } from "@/components/crm/ActivityFeedCenterPanel"
import { ALL_ACTIVITY_TYPES } from "@/components/activity/ActivityFilterPopover"

import dynamic from "next/dynamic"
const NoteEditorSheet = dynamic(() => import("@/components/activities/NoteEditorSheet").then(m => ({ default: m.NoteEditorSheet })), { ssr: false })
const CallEditorSheet = dynamic(() => import("@/components/activities/CallEditorSheet").then(m => ({ default: m.CallEditorSheet })), { ssr: false })
const AddDealSheet = dynamic(
  () => import("@/app/contacts/[id]/add-deal-sheet").then(mod => ({ default: mod.AddDealSheet })),
  { ssr: false }
)
import { AddTicketSheet } from "@/app/contacts/[id]/add-ticket-sheet"
const AddCompanySheet = dynamic(
  () => import("@/app/contacts/[id]/add-company-sheet").then(mod => ({ default: mod.AddCompanySheet })),
  { ssr: false }
)
const AddContactSheet = dynamic(
  () => import("@/app/companies/[id]/add-contact-sheet").then(mod => ({ default: mod.AddContactSheet })),
  { ssr: false }
)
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
import { toast } from "sonner"
import { authService } from "@/services/auth"
import { Profile } from "@/lib/types/crm"
import { cn } from "@/lib/utils"
import { useRealtime } from "@/hooks/use-realtime"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { applicationText, formatCount } from "@/lib/application-i18n"
import { normalizePhoneDigits, parseLocaleNumber } from "@/lib/locale-number"
import { useCompanyLinkCandidates, useCompanyOpenDeals, useCompanyRelated } from "./use-company-related"
import type { FieldOption } from "@/components/crm/EditableField"
import { PropertyHistoryDialog } from "@/components/crm/detail/PropertyHistoryDialog"
import { DeleteConfirmDialog } from "@/components/crm/detail/DeleteConfirmDialog"
import { RecordAccessDialog } from "@/components/crm/detail/RecordAccessDialog"
import { CustomCardsRenderer } from "@/components/crm/detail/CustomCardsRenderer"
import { LayoutRailCards } from "@/components/crm/LayoutDrivenCards"
import { useRecordPageLayout } from "@/hooks/use-record-page-layout"
import { buildCombinedFeed, buildFeedCounts, buildGroupedHistory, buildUpcomingTasks } from "@/components/crm/detail/feed-utils"
import {
  EMPTY_RELATIONS,
  buildRelatedHistoryEvents,
  countHistorySections,
  fetchRecordRelations,
  type HistoryEvent,
  type RecordRelations,
} from "@/components/crm/detail/record-relations"
import {
  TaskListCard,
  CallListCard,
  OrderListCard,
  DocumentListCard,
  ProductListCard,
} from "@/components/crm/detail/RelatedListCards"
import { RelatedCard, RelatedListItem, RelatedMetaChip } from "@/components/crm/detail/RelatedCard"

/** Adapter: the fixed JSX order of the Related tab maps to these catalog card ids. */
const RELATED_CARD_IDS = [
  "notes", "contacts", "deals", "tickets",
  "tasks", "calls", "orders", "documents", "products",
]

export default function CompanyDetailPage() {
  // The shell keeps `<main dir="ltr">`, so this page declares its own root and passes the same
  // language/direction to every portal and shared card that renders outside it.
  const { language, dir } = useSettingsLanguage()
  // From the server's evaluated matrix and this company's owner; the server still decides each write.
  const { canEditRow, canDeleteRow } = useCompanyPermissions()
  const layout = useRecordPageLayout("company")
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => applicationText(language, value, params),
    [language]
  )
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  // Legacy panel config still owns custom cards; system-card order/visibility now comes from the server layout.
  const { customRightCards, ready } = usePanelCards('companies')
  const { workspaceId, loading: authLoading } = useAuth()
  const [company, setCompany] = React.useState<Company | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [currentUser, setCurrentUser] = React.useState<any>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [selectedFilters, setSelectedFilters] = React.useState<string[]>(ALL_ACTIVITY_TYPES)
  const [activeEditor, setActiveEditor] = React.useState<'note' | 'email' | 'task' | 'call' | 'meeting' | 'ticket' | null>(null)

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  React.useEffect(() => {
    if (workspaceId) {
      authService.listProfiles(workspaceId).then(({ data: profiles }) => {
        if (profiles) {
          setOwnerOptions([
            { label: text("Unassigned"), value: "" },
            ...profiles.map((p: Profile) => ({
              label: `${p.first_name} ${p.last_name}`,
              value: p.clerk_user_id || p.id,
            })),
          ])
        }
      }).catch(() => {})
    }
  }, [workspaceId, text])

  const [isCollapsedAll, setIsCollapsedAll] = React.useState(false)
  const [isDealSheetOpen, setIsDealSheetOpen] = React.useState(false)
  const [isTicketSheetOpen, setIsTicketSheetOpen] = React.useState(false)
  const [isContactSheetOpen, setIsContactSheetOpen] = React.useState(false)

  // Actions dropdown modals / dialogs
  const [propertyHistoryOpen, setPropertyHistoryOpen] = React.useState(false)
  const [associationHistoryOpen, setAssociationHistoryOpen] = React.useState(false)
  const [reviewAssociationsOpen, setReviewAssociationsOpen] = React.useState(false)
  const [summarizeOpen, setSummarizeOpen] = React.useState(false)
  const [recordAccessOpen, setRecordAccessOpen] = React.useState(false)
  const [mergeOpen, setMergeOpen] = React.useState(false)
  const [mergeTargetId, setMergeTargetId] = React.useState<string>('')
  const [candidateCompanies, setCandidateCompanies] = React.useState<Company[]>([])
  const [mergeConfirmOpen, setMergeConfirmOpen] = React.useState(false)
  const [mergeSearch, setMergeSearch] = React.useState('')
  const [propertyChangeLog, setPropertyChangeLog] = React.useState<any[]>([])
  // Server history is read a page at a time; a failed read is shown as a failure, never as "no changes".
  const [historyCursor, setHistoryCursor] = React.useState<string | null>(null)
  const [historyLoading, setHistoryLoading] = React.useState(false)
  const [historyLoadingMore, setHistoryLoadingMore] = React.useState(false)
  const [historyError, setHistoryError] = React.useState<string | null>(null)
  const [associationChangeLog, setAssociationChangeLog] = React.useState<any[]>([])
  const [associationSearch, setAssociationSearch] = React.useState('')
  const [dealSearch, setDealSearch] = React.useState('')
  // Records linked or unlinked in the dialog since its candidates were searched.
  const [linkedNow, setLinkedNow] = React.useState<Set<string>>(() => new Set())
  const [ownerOptions, setOwnerOptions] = React.useState<FieldOption[]>([])
  const [notes, setNotes] = React.useState<any[]>([])
  const [activities, setActivities] = React.useState<any[]>([])
  const [isNoteSheetOpen, setIsNoteSheetOpen] = React.useState(false)
  const [isCallSheetOpen, setIsCallSheetOpen] = React.useState(false)
  /** History pill – mirrors the cards of the Related rail. */
  const [activeTab, setActiveTab] = React.useState('all')
  /** Associations and audit trail loaded for the Related rail. */
  const [relations, setRelations] = React.useState<RecordRelations>(EMPTY_RELATIONS)

  // `quiet` re-reads without the page skeleton, so the rail stays mounted and an open field keeps its draft.
  const loadCompany = React.useCallback(async (quiet: boolean) => {
    if (!workspaceId) {
      setIsLoading(false)
      return
    }
    if (!quiet) setIsLoading(true)
    try {
      const companyRes = await companiesService.getById(id, workspaceId!)
      if (companyRes.error) throw companyRes.error
      setCompany(companyRes.data as Company ?? null)

      const companyWorkspaceId = (companyRes.data as Company)?.workspace_id
      const [userRes, profilesRes] = await Promise.all([
        authService.getUser(),
        companyWorkspaceId ? authService.listProfiles(companyWorkspaceId) : Promise.resolve({ data: [] as Profile[] | null, error: null })
      ])

      setCurrentUser(userRes)
      setProfiles(profilesRes.data || [])

      if (companyWorkspaceId) {
        const [notesRes, activitiesRes, related] = await Promise.all([
          notesService.getAll({ workspace_id: companyWorkspaceId, company_id: id, limit: 200 }),
          activitiesService.getAll({ workspace_id: companyWorkspaceId, company_id: id, limit: 200 }),
          fetchRecordRelations({
            selfId: id,
            recordType: "company",
            companyIds: [id],
            includeCompanyContacts: true,
            includeCompanyDeals: true,
            includeCompanyOrders: true,
            includeContactTickets: true,
          }),
        ])
        setNotes(notesRes.data || [])
        setActivities(activitiesRes.data || [])
        setRelations(related)
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to load company data"))
    } finally {
      setIsLoading(false)
    }
  }, [id, workspaceId, text])
  const fetchData = React.useCallback(() => loadCompany(false), [loadCompany])
  const reloadQuietly = React.useCallback(() => loadCompany(true), [loadCompany])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  // C6: the company's contacts and deals come from the server by company_id, paged and counted
  // under the member's read scope; link candidates are searched on the server too.
  const companyWorkspace = company?.workspace_id ?? null
  const relatedContacts = useCompanyRelated("contacts", company ? id : null, companyWorkspace, relations)
  const relatedDeals = useCompanyRelated("deals", company ? id : null, companyWorkspace, relations)
  const relatedTickets = useCompanyRelated("tickets", company ? id : null, companyWorkspace, relations)
  const relatedOrders = useCompanyRelated("orders", company ? id : null, companyWorkspace, relations)
  const openDeals = useCompanyOpenDeals(company ? id : null, companyWorkspace, relations)
  // Count · amount per currency of the open deals, from the server's own totals.
  const openDealsLabel = `${formatCount(language, openDeals.count)} · ${
    openDeals.totals.length ? openDeals.totals.map(total => formatCurrency(total.amount, total.currency)).join(" + ") : formatCurrency(0)}`
  const contactCandidates = useCompanyLinkCandidates("contacts", company ? id : null, companyWorkspace,
    associationSearch, reviewAssociationsOpen)
  const dealCandidates = useCompanyLinkCandidates("deals", company ? id : null, companyWorkspace,
    dealSearch, reviewAssociationsOpen)
  const contactName = (c: Contact) => `${c.first_name}${c.last_name ? ' ' + c.last_name : ''}`
  // Link or unlink through the record's own versioned PATCH; the lists are read again afterwards.
  const changeLink = async (kind: "contact" | "deal", row: Contact | Deal, link: boolean) => {
    const name = kind === "contact" ? contactName(row as Contact) : (row as Deal).title
    const result = kind === "contact"
      ? await contactsService.update(row.id, { company_id: link ? id : null }, workspaceId!)
      : await dealsService.update(row.id, { company_id: link ? id : null }, workspaceId!)
    if (result.error) {
      toast.error(serviceErrorText(language, result.error) ?? text(link ? "Failed to link {name}" : "Failed to unlink {name}", { name }))
      return
    }
    setLinkedNow(prev => new Set(prev).add(row.id))
    toast.success(text(link ? 'Linked {name}' : 'Unlinked {name}', { name }))
    reloadQuietly()
  }

  React.useEffect(() => {
    if (mergeOpen) {
      setMergeSearch('')
      setMergeTargetId('')
      companiesService.getAll({ workspace_id: company?.workspace_id ?? '' }).then((res) => {
        const all = (res.data || []) as Company[]
        setCandidateCompanies(all.filter((c) => c.id !== id))
      })
    }
  }, [mergeOpen, id])

  // Real-time synchronization
  useRealtime(React.useCallback((payload: any) => {
    const silentRefresh = async () => {
      try {
        const [companyRes] = await Promise.all([
          companiesService.getById(id, workspaceId!)
        ])
        if (companyRes.data) {
          setCompany(companyRes.data as Company)
        }
      } catch (err) {
        console.error("Silent refresh failed:", err);
      }
    };
    silentRefresh();
  }, [id]))

  const handleUpdateCompany = React.useCallback(async (data: Partial<Company>) => {
    if (!company) return
    if (!canEditRow(company)) {
      const denied = text("You don't have permission to edit companies")
      toast.error(denied)
      throw new RefusedWrite(denied)
    }
    const normalizedData: Partial<Company> = { ...data }
    if (typeof normalizedData.phone === "string") {
      normalizedData.phone = normalizePhoneDigits(normalizedData.phone)
    }
    if (typeof (normalizedData as Record<string, unknown>).employee_count === "string") {
      const raw = String((normalizedData as Record<string, unknown>).employee_count).trim()
      if (!raw) {
        normalizedData.employee_count = null
      } else {
        const parsed = parseLocaleNumber(raw, { allowNegative: false })
        if (!parsed.ok) {
          const message = text("Enter a non-negative number")
          toast.error(message)
          throw new RefusedWrite(message)
        }
        normalizedData.employee_count = parsed.value
      }
    }
    if (typeof (normalizedData as Record<string, unknown>).annual_revenue === "string") {
      const raw = String((normalizedData as Record<string, unknown>).annual_revenue).trim()
      if (!raw) {
        normalizedData.annual_revenue = null
      } else {
        const parsed = parseLocaleNumber(raw, { allowNegative: false })
        if (!parsed.ok) {
          const message = text("Enter a non-negative number")
          toast.error(message)
          throw new RefusedWrite(message)
        }
        normalizedData.annual_revenue = parsed.value
      }
    }
    try {
      // The version shown on this page: a newer change by someone else answers 412, never an overwrite.
      const res = await companiesService.update(company.id, normalizedData, company.workspace_id!, companyVersion(company))
      if (res.error) {
        // Thrown after reporting: a typed field keeps the refused value with this reason, a choice
        // returns to the saved value; neither shows the refused value as saved.
        const target = companyCompareTarget(normalizedData as Record<string, unknown>, company as unknown as Record<string, unknown>)
        const reload = () => void reloadQuietly()
        throw new RefusedWrite(reportCompanyWriteError({ error: res.error, language, text, fallback: text("Failed to update company"),
          draft: target ? target.draft : draftOf(Object.values(normalizedData)[0]), onReload: reload,
          onCompare: target && canCompareCompany() ? () => openCompanyCompare({
            companyId: company.id, workspaceId: company.workspace_id!, field: target.field, draft: target.draft,
            label: companyFieldCaption(text, target.field), onReload: reload,
          }) : undefined }))
      }
      setCompany(res.data)
      toast.success(text("Company updated"))
    } catch (err: unknown) {
      if (err instanceof RefusedWrite) throw err
      const message = err instanceof Error && err.message ? err.message : text("Failed to update company")
      toast.error(message)
      throw new RefusedWrite(message)
    }
  }, [canEditRow, company, reloadQuietly, language, text])

  const handleDeleteCompany = React.useCallback(async () => {
    if (!company) return
    if (!confirm(text("Are you sure you want to delete this company?"))) return
    try {
      const { error } = await companiesService.delete(company.id, company.workspace_id!, companyVersion(company))
      if (error) {
        reportCompanyWriteError({ error, language, text, fallback: text("Failed to delete company"),
          onReload: () => void fetchData() })
        return
      }
      toast.success(text("Company deleted"))
      router.push("/companies")
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to delete company"))
    }
  }, [company, fetchData, language, router, text])

  /** Reads one history page: the first (cursor null) replaces the list, later ones append older changes. */
  const loadHistoryPage = React.useCallback(async (cursor: string | null) => {
    if (cursor === null) setHistoryLoading(true)
    else setHistoryLoadingMore(true)
    setHistoryError(null)
    try {
      const { data, error } = await companiesService.history(id, { cursor, limit: 50 })
      if (error || !data) {
        setHistoryError(serviceErrorText(language, error, text("Could not load history")) ?? text("Could not load history"))
        return
      }
      const page = data.entries.map(entry => ({
        modified_by_name: entry.changed_by, date_of_change: entry.changed_at,
        changes: `${entry.property_label}: ${entry.changed_to_display}`,
      }))
      setPropertyChangeLog(previous => cursor === null ? page : [...previous, ...page])
      setHistoryCursor(data.next_cursor)
    } catch {
      setHistoryError(text("Could not load history"))
    } finally {
      setHistoryLoading(false)
      setHistoryLoadingMore(false)
    }
  }, [id, language, text])

  const handleExportCompany = React.useCallback(() => {
    if (!company) return
    const flat: Record<string, unknown> = {
      id: company.id,
      name: company.name,
      domain: company.domain,
      industry: company.industry,
      lifecycle_stage: company.lifecycle_stage,
      owner_id: company.owner_id,
      created_at: company.created_at,
      updated_at: company.updated_at,
    }
    if (company.custom_fields) {
      for (const [k, v] of Object.entries(company.custom_fields)) flat[`cf_${k}`] = v as unknown
    }
    exportToCSV([flat], `company_${company.id}`)
    if (workspaceId) {
      logAudit({ workspace_id: workspaceId, action: 'Export', category: 'Company', subcategory: 'Company Exported', source: 'web', modifiedBy: currentUser })
    }
    toast.success(text("Company data exported"))
  }, [company, workspaceId, currentUser, text])

  /**
   * When things happened to this company: linked records contribute their own
   * created / updated stamps and the audit log contributes every edit.
   */
  const historyEvents = React.useMemo<HistoryEvent[]>(() => {
    if (!company) return []
    return buildRelatedHistoryEvents(
      [
        { type: "deal", items: relations.deals.map((deal: any) => ({ title: deal.title || deal.id, record: deal })) },
        { type: "order", items: relations.orders.map((order) => ({ title: order.order_number || order.title || order.id, record: order })) },
        { type: "document", items: relations.documents.map((doc) => ({ title: doc.name || doc.id, record: doc })) },
        { type: "product", items: relations.products.map(({ product, item }) => ({ title: product.name, record: item })) },
      ],
      relations.auditEntries,
      company.name || text("this company")
    )
  }, [company, relations, text])

  const combinedFeed = React.useMemo(() => {
    if (!company) return []
    const notesItems = notes.map(n => ({ ...n, feedType: 'note' as const }))
    const activityItems = activities.map(a => ({ ...a, feedType: 'activity' as const }))
    const ticketItems = relations.tickets.map(t => ({ ...t, feedType: 'activity' as const, type: 'ticket' }))

    let all = [...notesItems, ...activityItems, ...ticketItems, ...historyEvents].sort((a, b) => {
      const dateA = new Date(a.created_at || (a as any).due_date).getTime()
      const dateB = new Date(b.created_at || (b as any).due_date).getTime()
      return dateB - dateA
    })

    // The History pills mirror the cards of the Related rail.
    if (activeTab !== 'all') {
      all = all.filter(item => {
        if (activeTab === 'notes') return item.feedType === 'note'
        if (activeTab === 'tasks') return item.feedType === 'activity' && item.type === 'task'
        if (activeTab === 'tickets') return item.feedType === 'activity' && item.type === 'ticket'
        if (activeTab === 'calls') return item.feedType === 'activity' && item.type === 'call'
        if (activeTab === 'deals') return item.feedType === 'related' && item.type === 'deal'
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

    return all
  }, [company, notes, relations, historyEvents, selectedFilters, activeTab])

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
      const monthYear = date.toLocaleString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { month: 'long', year: 'numeric' })
      if (!groups[monthYear]) groups[monthYear] = []
      groups[monthYear].push(item)
    })
    return groups
  }, [historyItems, language])

  const feedCounts = React.useMemo(() => {
    if (!company) {
      return {
        all: 0, notes: 0, tasks: 0, tickets: 0, calls: 0,
        companies: 0, deals: 0, orders: 0, documents: 0, products: 0, changes: 0,
      }
    }
    return buildFeedCounts(notes, activities, relations.tickets, historyEvents)
  }, [company, notes, relations, historyEvents])

  const getAssociations = React.useCallback(() => {
    if (!company) return []
    const assocs: { name: string; type: string }[] = []
    assocs.push({ name: company.name, type: 'Company' })
    relations.contacts.forEach((contact: any) => {
      assocs.push({ name: `${contact.first_name} ${contact.last_name || ''}`.trim(), type: 'Contact' })
    })
    relations.deals.forEach((deal: any) => {
      assocs.push({ name: deal.title, type: 'Deal' })
    })
    return assocs
  }, [company, relations.contacts, relations.deals])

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

  if (!company) {
    return (
      <CrmDetailLayout backLine={text("Companies")} backHref="/companies" lang={language} dir={dir}>
        <div className="w-full flex flex-col items-center justify-center h-full text-muted-foreground">
          <h2 className="text-xl font-bold mb-2 text-foreground">{text("Company not found")}</h2>
          <p>{text("The company you are looking for does not exist or has been deleted.")}</p>
        </div>
      </CrmDetailLayout>
    )
  }

  const companyName = company.name || text("Unnamed Company")
  /**
   * Header owner label. `owner_id` is the source of truth (the payload's
   * `owner` join is not always present), so resolve it against the workspace
   * profiles and fall back to the hydrated relation.
   */
  const activeOwner = company.owner_id
    ? (profiles.find((p) => (p.clerk_user_id || p.id) === company.owner_id) || company.owner)
    : undefined
  const ownerName = activeOwner
    ? `${activeOwner.first_name || ""} ${activeOwner.last_name || ""}`.trim() || text("Unassigned")
    : text("Unassigned")

  /** Cards on the Related tab — the same count the contact rail shows. */
  const relatedCount =
    notes.length +
    // Contacts and deals are the server totals (C6), not the rows loaded so far.
    relatedContacts.total +
    relatedDeals.total +
    relatedTickets.total +
    taskItems.length +
    callItems.length +
    relatedOrders.total +
    relations.documents.length +
    relations.products.length

  const lastActivityLabel = (() => {
    const first = combinedFeed[0] as unknown as { created_at?: string | null; due_date?: string | null } | undefined
    if (!first) return text("None")
    const stamp = new Date(first.created_at || first.due_date || 0).getTime()
    return stamp
      ? new Date(stamp).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : undefined)
      : text("None")
  })()

  return (
    <CrmDetailLayout
      backLine={text("Companies")}
      backHref="/companies"
      lang={language}
      dir={dir}
      header={
        <RecordHeader
          title={companyName}
          avatar={
            <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Building2 className="w-7 h-7" />
            </div>
          }
          actions={
            <div className="flex items-center gap-2">
              {/* Company owner picker – one click to reassign the record */}
              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-2 px-2.5 text-[13px] font-semibold max-w-[240px]"
                    title={text("Company owner")}
                  >
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ownerName}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[230px] p-1 shadow-lg border-border z-[200]">
                  <div className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    {text("Company owner")}
                  </div>
                  {ownerOptions.map((option) => {
                    const isActive = (company.owner_id || "") === option.value
                    return (
                      <DropdownMenuItem
                        key={option.value || "unassigned"}
                        className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                        onClick={() =>
                          handleUpdateCompany({
                            owner_id: (option.value || null) as unknown as Company["owner_id"],
                          }).catch(() => { /* already reported */ })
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

              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 w-8 p-0" title={text("More actions")}>
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[260px] p-1 shadow-lg border-border z-[200]">
                  {canEditRow(company) && <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={async () => {
                      const next = !company?.isFollowing
                      const result = await companiesService.update(id as string, { isFollowing: next }, workspaceId!, companyVersion(company))
                      if (result.error) { toast.error(serviceErrorText(language, result.error, text("Failed to update company"))); return }
                      // Adopt the saved row and its new version, so the next edit is not refused as stale.
                      setCompany((c) => (result.data ?? (c ? { ...c, isFollowing: next } : c)) as Company)
                      toast.success(next ? text("Now following company") : text("Unfollowed company"))
                    }}
                  >
                    {company?.isFollowing ? text("Unfollow") : text("Follow")}
                  </DropdownMenuItem>}

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={async () => {
                      if (!isMockMode) {
                        setPropertyChangeLog([])
                        setHistoryCursor(null)
                        setPropertyHistoryOpen(true)
                        void loadHistoryPage(null)
                        return
                      }
                      const logs = (mockDb.getAll("audit-log") ?? []) as any[]
                      const mine = logs.filter(
                        (l) =>
                          l.action !== undefined &&
                          (l.entity_id === id ||
                            (l.details && JSON.stringify(l.details).includes(String(id))))
                      )
                      setPropertyChangeLog(mine)
                      setPropertyHistoryOpen(true)
                    }}
                  >
                    {text("View property history")}
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                    onClick={handleExportCompany}
                  >
                    {text("Export to CSV")}
                  </DropdownMenuItem>

                  {canDeleteRow(company) && <>
                    <DropdownMenuSeparator className="bg-border my-1" />

                    <DropdownMenuItem
                      className="text-[14px] text-destructive px-3 py-2 cursor-pointer hover:bg-destructive/10"
                      onClick={handleDeleteCompany}
                    >
                      {text("Delete")}
                    </DropdownMenuItem>
                  </>}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        />
      }
    >

      {/* CENTER PANEL: Activity & Feed */}
      <CrmDetailCenterPanel>
        {relations.auditFailed && (
          <div role="alert" className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[13px] text-destructive">
            <span>{text("Changes could not be loaded. The list below may be missing them.")}</span>
            <Button variant="outline" size="sm" onClick={() => void reloadQuietly()}>{text("Retry")}</Button>
          </div>
        )}
        <ActivityFeedCenterPanel
          entityType="company"
          entityId={id}
          workspaceId={company?.workspace_id ?? undefined}
          profiles={profiles}
          currentUser={currentUser}
          showTabs={['notes', 'tasks', 'tickets']}
          showFilterTabs={['all', 'notes', 'tasks', 'tickets', 'calls', 'deals', 'orders', 'documents', 'products', 'changes']}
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
        objectType="company"
        record={company}
        ownerName={ownerName}
        ownerOptions={ownerOptions}
        onUpdate={handleUpdateCompany}
        keepDraftOnError
        settingsHref="/companies/settings/record-fields"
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
            key: "created",
            label: text("Created"),
            value: company.created_at
              ? new Date(company.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US')
              : "--",
          },
          { key: "last", label: text("Last activity"), value: lastActivityLabel },
          {
            key: "deals",
            label: text("Open deals"),
            value: openDeals.ready ? openDealsLabel : "—",
          },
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
                  onClick={() => router.push(`/companies/${id}/settings`)}
                  className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-[color:var(--color-slate-50)] text-muted-foreground transition-colors shrink-0"
                  title={text("Customize right panel")}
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
                    {new Date(note.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                }
              />
            ))}
          </RelatedCard>

          <RelatedCard
            title={text("Contacts")}
            count={relatedContacts.total}
            icon={<Users className="w-4 h-4" />}
            tone="purple"
            empty={text("No contacts associated.")}
            emptyIcon={
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4 relative">
                <Search className="w-8 h-8 text-border" />
                <div className="absolute top-0 right-0 w-6 h-6 bg-background border border-border rounded flex items-center justify-center">
                  <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              </div>
            }
            emptyAction={
              <button
                onClick={() => setIsContactSheetOpen(true)}
                className="text-[13px] font-bold text-primary hover:underline"
              >
                {text("+ Add contact")}
              </button>
            }
            actions={
              <>
                <button
                  onClick={() => setIsContactSheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {text("Add")}
                </button>
                <button
                  onClick={() => router.push(`/companies/${id}/settings`)}
                  className="w-8 h-8 rounded border border-input flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shrink-0"
                  title={text("Customize right panel")}
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {relatedContacts.items.map((contact: Contact) => (
              <RelatedListItem
                key={contact.id}
                icon={<Users className="w-4 h-4" />}
                tone="purple"
                link
                onClick={() => router.push(`/contacts/${contact.id}`)}
                title={`${contact.first_name} ${contact.last_name || ''}`}
                subtitle={contact.email || text("No email")}
              />
            ))}
            {relatedContacts.hasMore && (
              <button type="button" onClick={() => { void relatedContacts.loadMore() }} disabled={relatedContacts.loading}
                className="w-full py-2 text-[13px] font-medium text-primary hover:underline disabled:opacity-50">
                {text("Show {count} more", { count: formatCount(language, relatedContacts.total - relatedContacts.items.length) })}
              </button>
            )}
          </RelatedCard>

          <RelatedCard
            title={text("Deals")}
            count={relatedDeals.total}
            icon={<TrendingUp className="w-4 h-4" />}
            tone="success"
            empty={text("No deals associated.")}
            emptyIcon={
              <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mb-3">
                <FileText className="w-6 h-6 text-border" />
              </div>
            }
            emptyAction={
              <button
                onClick={() => setIsDealSheetOpen(true)}
                className="text-[13px] font-bold text-primary hover:underline"
              >
                {text("+ Create a deal")}
              </button>
            }
            actions={
              <>
                <button
                  onClick={() => setIsDealSheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {text("Add")}
                </button>
                <button
                  onClick={() => router.push(`/companies/${id}/settings`)}
                  className="w-8 h-8 rounded border border-input flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shrink-0"
                  title={text("Customize right panel")}
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {relatedDeals.items.map((deal: any) => (
              <RelatedListItem
                key={deal.id}
                icon={<TrendingUp className="w-4 h-4" />}
                tone="success"
                link
                onClick={() => router.push(`/deals/${deal.id}`)}
                title={deal.title}
                right={`$${(deal.amount ?? deal.value ?? 0).toLocaleString()}`}
                meta={
                  <RelatedMetaChip tone={(deal.stage || '').toLowerCase() === 'won' ? 'success' : 'info'}>
                    {(deal.stage || '').replace(/_/g, ' ')}
                  </RelatedMetaChip>
                }
              />
            ))}
            {relatedDeals.hasMore && (
              <button type="button" onClick={() => { void relatedDeals.loadMore() }} disabled={relatedDeals.loading}
                className="w-full py-2 text-[13px] font-medium text-primary hover:underline disabled:opacity-50">
                {text("Show {count} more", { count: formatCount(language, relatedDeals.total - relatedDeals.items.length) })}
              </button>
            )}
          </RelatedCard>

          <RelatedCard
            title={text("Tickets")}
            count={relatedTickets.total}
            icon={<Ticket className="w-4 h-4" />}
            tone="danger"
            empty={text("No tickets found.")}
            actions={
              <>
                <span className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1">
                  <Plus className="w-3 h-3" /> {text("Add")}
                </span>
                <button
                  onClick={() => router.push(`/companies/${id}/settings`)}
                  className="w-8 h-8 rounded border border-input flex items-center justify-center hover:bg-muted text-muted-foreground transition-colors shrink-0"
                  title={text("Customize right panel")}
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {relatedTickets.items.map((t: any) => (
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
            {relatedTickets.hasMore && (
              <button type="button" onClick={() => { void relatedTickets.loadMore() }} disabled={relatedTickets.loading}
                className="w-full py-2 text-[13px] font-medium text-primary hover:underline disabled:opacity-50">
                {text("Show {count} more", { count: formatCount(language, relatedTickets.total - relatedTickets.items.length) })}
              </button>
            )}
          </RelatedCard>

        {/* Association cards shared with the contact detail page */}
        <TaskListCard tasks={taskItems} language={language} dir={dir} />
        <CallListCard calls={callItems} onLogCall={() => setIsCallSheetOpen(true)} language={language} dir={dir} />
        {/* Orders linked to this company, paged from the server with their whole count (C6). */}
        <OrderListCard
          orders={relatedOrders.items.map(order => ({ id: order.id, order_number: order.order_number, title: order.title,
            status: order.status, amount: order.total ?? order.amount, company_id: order.company_id ?? null }))}
          count={relatedOrders.total}
          footer={relatedOrders.hasMore ? (
            <button type="button" onClick={() => { void relatedOrders.loadMore() }} disabled={relatedOrders.loading}
              className="w-full py-2 text-[13px] font-medium text-primary hover:underline disabled:opacity-50">
              {text("Show {count} more", { count: formatCount(language, relatedOrders.total - relatedOrders.items.length) })}
            </button>
          ) : undefined}
          onOpen={(order) => router.push(`/orders/${order}`)} language={language} dir={dir} />
        <DocumentListCard documents={relations.documents} onOpen={(doc) => router.push(`/documents/${doc}`)} language={language} dir={dir} />
        <ProductListCard products={relations.products} language={language} dir={dir} />
        </LayoutRailCards>

        {/* Custom Right Cards — still owned by the legacy panel config, outside the system-card layout. */}
        <CustomCardsRenderer cards={customRightCards} addedIds={[]} basePath={`/companies/${id}/settings`} ready={ready} side="right" />
      </RecordDetailRail>

      {/* Add Deal Sheet */}
      <AddDealSheet
        open={isDealSheetOpen}
        onClose={() => setIsDealSheetOpen(false)}
        companyId={id}
        companyName={companyName}
        workspaceId={company?.workspace_id ?? undefined}
        language={language}
        dir={dir}
        onSuccess={() => { fetchData(); setIsDealSheetOpen(false) }}
      />

      {/* Add Ticket Sheet */}
      <AddTicketSheet
        open={isTicketSheetOpen}
        onClose={() => setIsTicketSheetOpen(false)}
        companyId={id}
        contactId={undefined as any}
        workspaceId={company?.workspace_id ?? undefined}
        language={language}
        dir={dir}
        onSuccess={() => { fetchData(); setIsTicketSheetOpen(false) }}
      />

      {/* Add Contact Sheet */}
      <AddContactSheet
        open={isContactSheetOpen}
        onClose={() => setIsContactSheetOpen(false)}
        companyId={id}
        companyName={companyName}
        workspaceId={company?.workspace_id ?? undefined}
        language={language}
        dir={dir}
        onSuccess={() => { fetchData(); setIsContactSheetOpen(false) }}
      />

      <NoteEditorSheet
        open={isNoteSheetOpen}
        onClose={() => setIsNoteSheetOpen(false)}
        onSaved={fetchData}
        entityType="company"
        entityId={id as string}
        workspaceId={company?.workspace_id ?? ""}
        language={language}
        dir={dir}
      />

      {isCallSheetOpen && (
        <CallEditorSheet
          open={isCallSheetOpen}
          onClose={() => setIsCallSheetOpen(false)}
          onSaved={() => { setIsCallSheetOpen(false); fetchData() }}
          entityType="company"
          entityId={id as string}
          workspaceId={company?.workspace_id ?? ""}
          language={language}
          dir={dir}
        />
      )}

      <PropertyHistoryDialog
        open={propertyHistoryOpen}
        onOpenChange={setPropertyHistoryOpen}
        logs={propertyChangeLog}
        loading={historyLoading}
        error={historyError}
        onRetry={() => void loadHistoryPage(propertyChangeLog.length === 0 ? null : historyCursor)}
        hasMore={historyCursor !== null}
        onLoadMore={() => void loadHistoryPage(historyCursor)}
        loadingMore={historyLoadingMore}
        entityLabel="company"
        language={language}
        dir={dir}
      />

      {/* View association history */}
      <Dialog open={associationHistoryOpen} onOpenChange={setAssociationHistoryOpen}>
        <DialogContent className="max-w-2xl" dir={dir}>
          <DialogHeader>
            <DialogTitle>{text("Association history")}</DialogTitle>
            <DialogDescription>{text("Changes to this company's associations.")}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto">
            {associationChangeLog.length === 0 ? (
              <p className="text-[13px] text-muted-foreground py-8 text-center">{text("No association history found.")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {associationChangeLog.map((log, i) => (
                  <li key={i} className="py-3 text-[13px]">
                    <div className="font-medium text-foreground">{log.action}</div>
                    <div className="text-muted-foreground mt-1">{JSON.stringify(log.details)}</div>
                    <div className="text-muted-foreground/70 text-[12px] mt-1">
                      {new Date(log.date_of_change || log.created_at).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <DialogFooter>
            <button onClick={() => setAssociationHistoryOpen(false)} className="px-4 py-2 rounded border border-input hover:bg-muted text-[14px]">{text("Close")}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review and manage associations */}
      <Dialog open={reviewAssociationsOpen} onOpenChange={(open) => { setLinkedNow(new Set()); setReviewAssociationsOpen(open) }}>
        <DialogContent className="max-w-3xl" dir={dir}>
          <DialogHeader>
            <DialogTitle>{text("Review and manage associations")}</DialogTitle>
            <DialogDescription>{text("Link or unlink contacts and deals for this company.")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold text-[13px] mb-2 text-foreground">{text("Contacts")} ({formatCount(language, relatedContacts.total)})</h4>
              <input
                value={associationSearch}
                onChange={(e) => setAssociationSearch(e.target.value)}
                placeholder={text("Search contacts...")}
                className="w-full mb-2 px-3 py-1.5 text-[13px] rounded border border-input"
              />
              <div className="max-h-48 overflow-y-auto border border-border rounded divide-y divide-border">
                {relatedContacts.items.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                    <span>{contactName(c)}</span>
                    <button className="text-destructive hover:underline" onClick={() => { void changeLink("contact", c, false) }}>
                      {text("Unlink")}
                    </button>
                  </div>
                ))}
                {relatedContacts.hasMore && (
                  <button type="button" className="w-full px-3 py-2 text-[13px] text-primary hover:underline"
                    onClick={() => { void relatedContacts.loadMore() }}>
                    {text("Show {count} more", { count: formatCount(language, relatedContacts.total - relatedContacts.items.length) })}
                  </button>
                )}
                {/* Server search over the readable contacts, without the ones linked here. */}
                {contactCandidates.items.filter((c) => !linkedNow.has(c.id)).map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                    <span>{contactName(c)}</span>
                    <button className="text-primary hover:underline" onClick={() => { void changeLink("contact", c, true) }}>
                      {text("Link")}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-[13px] mb-2 text-foreground">{text("Deals")} ({formatCount(language, relatedDeals.total)})</h4>
              <input
                value={dealSearch}
                onChange={(e) => setDealSearch(e.target.value)}
                placeholder={text("Search deals...")}
                className="w-full mb-2 px-3 py-1.5 text-[13px] rounded border border-input"
              />
              <div className="max-h-48 overflow-y-auto border border-border rounded divide-y divide-border">
                {relatedDeals.items.map((d) => (
                  <div key={d.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                    <span>{d.title}</span>
                    <button className="text-destructive hover:underline" onClick={() => { void changeLink("deal", d, false) }}>
                      {text("Unlink")}
                    </button>
                  </div>
                ))}
                {relatedDeals.hasMore && (
                  <button type="button" className="w-full px-3 py-2 text-[13px] text-primary hover:underline"
                    onClick={() => { void relatedDeals.loadMore() }}>
                    {text("Show {count} more", { count: formatCount(language, relatedDeals.total - relatedDeals.items.length) })}
                  </button>
                )}
                {dealCandidates.items.filter((d) => !linkedNow.has(d.id)).map((d) => (
                  <div key={d.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                    <span>{d.title}</span>
                    <button className="text-primary hover:underline" onClick={() => { void changeLink("deal", d, true) }}>
                      {text("Link")}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <button onClick={() => setReviewAssociationsOpen(false)} className="px-4 py-2 rounded border border-input hover:bg-muted text-[14px]">{text("Done")}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Summarize record */}
      <Dialog open={summarizeOpen} onOpenChange={setSummarizeOpen}>
        <DialogContent className="max-w-xl" dir={dir}>
          <DialogHeader>
            <DialogTitle>{text("Company summary")}</DialogTitle>
            <DialogDescription>{text("Auto-generated summary based on stored data.")}</DialogDescription>
          </DialogHeader>
          <div className="text-[14px] text-foreground leading-relaxed space-y-2">
            {!company ? (
              <p className="text-muted-foreground">{text("No data available.")}</p>
            ) : (
              (() => {
                const lastActivity = activities.length
                  ? new Date(Math.max(...activities.map((a: any) => new Date(a.created_at || 0).getTime()))).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US')
                  : text('None')
                const created = company.created_at ? new Date(company.created_at).getFullYear() : null
                const tenure = created
                  ? text('{years} year(s)', { years: new Date().getFullYear() - created })
                  : text('Unknown')
                return (
                  <ul className="list-disc ps-5 space-y-1">
                    <li><strong>{company.name}</strong> ({company.industry || text('No industry')}).</li>
                    <li>{text('{count} associated contacts.', { count: formatCount(language, relatedContacts.total) })}</li>
                    <li>{text('{count} open deals worth {value}.', { count: formatCount(language, openDeals.count),
                      value: openDeals.totals.length ? openDeals.totals.map(total => formatCurrency(total.amount, total.currency)).join(" + ") : formatCurrency(0) })}</li>
                    <li>{text('Last activity: {value}.', { value: lastActivity })}</li>
                    <li>{text('Customer for: {tenure}.', { tenure })}</li>
                  </ul>
                )
              })()
            )}
          </div>
          <DialogFooter>
            <button onClick={() => setSummarizeOpen(false)} className="px-4 py-2 rounded border border-input hover:bg-muted text-[14px]">{text("Close")}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RecordAccessDialog
        open={recordAccessOpen}
        onOpenChange={setRecordAccessOpen}
        entityLabel="company"
        workspaceName={company?.workspace_id ?? undefined}
        memberCount={profiles.length}
        language={language}
        dir={dir}
      />

      {/* Merge – select target */}
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="max-w-lg" dir={dir}>
          <DialogHeader>
            <DialogTitle>{text("Merge company")}</DialogTitle>
            <DialogDescription>{text("Select another company to merge into this one.")}</DialogDescription>
          </DialogHeader>
          <input
            value={mergeSearch}
            onChange={(e) => setMergeSearch(e.target.value)}
            placeholder={text("Search companies...")}
            className="w-full px-3 py-2 text-[14px] rounded border border-input"
          />
          <div className="max-h-60 overflow-y-auto divide-y divide-border border border-border rounded">
            {candidateCompanies
              .filter((c) => c.name?.toLowerCase().includes(mergeSearch.toLowerCase()))
              .map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setMergeTargetId(c.id as string); setMergeConfirmOpen(true) }}
                  className="w-full text-start px-3 py-2 text-[14px] hover:bg-muted flex items-center justify-between"
                >
                  <span>{c.name}</span>
                  {mergeTargetId === c.id && <span className="text-primary text-[12px]">{text("Selected")}</span>}
                </button>
              ))}
            {candidateCompanies.filter((c) => c.name?.toLowerCase().includes(mergeSearch.toLowerCase())).length === 0 && (
              <p className="text-[13px] text-muted-foreground py-6 text-center">{text("No companies found.")}</p>
            )}
          </div>
          <DialogFooter>
            <button onClick={() => setMergeOpen(false)} className="px-4 py-2 rounded border border-input hover:bg-muted text-[14px]">{text("Cancel")}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={mergeConfirmOpen} onOpenChange={setMergeConfirmOpen}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{text("Merge companies?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {text("This will move associations from the selected company into this one and then delete the selected company. This cannot be undone.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setMergeConfirmOpen(false)}>{text("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!isMockMode) { toast.info(text('Company merging is not available yet.')); return }
                if (!mergeTargetId) return
                try {
                  const target = (await companiesService.getById(mergeTargetId, company?.workspace_id!)).data as Company | undefined
                  const targetContacts = (target?.contacts || []) as Contact[]
                  for (const c of targetContacts) {
                    await contactsService.update(c.id as string, { company_id: id as string })
                  }
                  const targetDeals = (target?.deals || []) as Deal[]
                  for (const d of targetDeals) {
                    await dealsService.update(d.id as string, { company_id: id as string })
                  }
                  await companiesService.delete(mergeTargetId)
                  toast.success(text('Companies merged'))
                  setMergeConfirmOpen(false)
                  setMergeOpen(false)
                  fetchData()
                } catch (e) {
                  toast.error(text('Merge failed'))
                }
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {text("Merge")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <CompanyConflictCompareHost language={language} dir={dir} />
    </CrmDetailLayout>
  )
}
