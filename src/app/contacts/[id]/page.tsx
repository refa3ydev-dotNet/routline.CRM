"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { CrmDetailLayout, CrmDetailCenterPanel } from "@/components/crm/CrmDetailLayout"
import { RecordDetailRail } from "@/components/crm/detail/RecordDetailRail"
import { RelatedCard, RelatedListItem, RelatedMetaChip } from "@/components/crm/detail/RelatedCard"
import {
  TaskListCard,
  CallListCard,
  OrderListCard,
  DocumentListCard,
  ProductListCard,
} from "@/components/crm/detail/RelatedListCards"
import { RecordHeader } from "@/components/crm/RecordHeader"
import { contactsService } from "@/services/contacts"
import { companiesService } from "@/services/companies"
import { dealsService } from "@/services/deals"
import { ticketsService } from "@/services/tickets"
import { activitiesService } from "@/services/activities"
import { notesService } from "@/services/notes"
import { documentsService } from "@/services/documents"
import { productsService } from "@/services/products"
import { Contact, Company, Deal } from "@/lib/types/crm"
import { api } from "@/lib/api"
import { logAudit } from "@/lib/audit"
import { DetailPageSkeleton } from "@/components/shared/LoadingSkeleton"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Building2,
  ChevronDown,
  User, Search, Plus,
  FileText, MoreHorizontal,
  StickyNote, TrendingUp, Ticket
} from "lucide-react"
import { ALL_ACTIVITY_TYPES } from "@/components/activity/ActivityFilterPopover"
import { ActivityFeedCenterPanel } from "@/components/crm/ActivityFeedCenterPanel"
import { LayoutRailCards } from "@/components/crm/LayoutDrivenCards"
import { useRecordPageLayout } from "@/hooks/use-record-page-layout"

import dynamic from "next/dynamic"
const NoteEditorSheet = dynamic(() => import("@/components/activities/NoteEditorSheet").then(m => ({ default: m.NoteEditorSheet })), { ssr: false })
const AddDealSheet = dynamic(
  () => import("@/app/contacts/[id]/add-deal-sheet").then(mod => ({ default: mod.AddDealSheet })),
  { ssr: false }
)
import { AddTicketSheet } from "@/app/contacts/[id]/add-ticket-sheet"
const AddCompanySheet = dynamic(
  () => import("@/app/contacts/[id]/add-company-sheet").then(mod => ({ default: mod.AddCompanySheet })),
  { ssr: false }
)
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
import { exportToCSV, formatCurrency } from "@/lib/utils"
import { mockAuth, mockDb } from "@/mock"
import { isMockMode } from "@/lib/api-mode"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import { useAuth } from "@/hooks/use-auth"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { applicationText } from "@/lib/application-i18n"
import { EditableField, type FieldOption } from "@/components/crm/EditableField"
import { DeleteConfirmDialog } from "@/components/crm/detail/DeleteConfirmDialog"
import { buildCombinedFeed, buildFeedCounts, buildGroupedHistory, buildUpcomingTasks } from "@/components/crm/detail/feed-utils"

/** Shapes of the association collections the Related rail reads directly. */
type RelatedOrder = {
  id: string
  order_number?: string | null
  title?: string | null
  status?: string | null
  amount?: number | null
  created_at?: string | null
  updated_at?: string | null
}

type RelatedDocument = {
  id: string
  name: string
  type?: string | null
  related_type?: string | null
  related_id?: string | null
  created_at?: string | null
  updated_at?: string | null
}

type RelatedProduct = {
  id: string
  name: string
  sku?: string | null
  unit_price?: number | null
  created_at?: string | null
}

type RelatedLineItem = {
  id: string
  deal_id?: string | null
  product_id?: string | null
  quantity?: number | null
  unit_price?: number | null
  total_price?: number | null
  created_at?: string | null
  updated_at?: string | null
}

/** Shape of a row in the `audit-log` collection. */
type AuditEntry = {
  id: string
  action?: string | null
  subcategory?: string | null
  change_type?: 'added' | 'updated' | 'removed' | null
  target_name?: string | null
  modified_by_name?: string | null
  date_of_change?: string | null
  created_at?: string | null
}

/**
 * One row of the History timeline that is *not* a note / task / ticket: either
 * a related record that was added or edited, or an audit entry recording a
 * link, unlink, edit or merge.
 */
type HistoryEvent = {
  id: string
  feedType: 'related' | 'change'
  /** Section the row belongs to – mirrors the cards of the Related rail. */
  type: 'company' | 'deal' | 'order' | 'document' | 'product' | 'change'
  event: 'added' | 'updated' | 'removed'
  title: string
  description?: string | null
  created_at: string
  author_name?: string | null
}

/** Adapter: the fixed JSX order of the Related tab maps to these catalog card ids. */
const RELATED_CARD_IDS = [
  "notes", "companies", "deals", "tickets",
  "tasks", "calls", "orders", "documents", "products",
]

export default function ContactDetailPage() {
  // The shell keeps `<main dir="ltr">`, so this page declares its own root and passes the same
  // language/direction to every portal and shared card that renders outside it.
  const { language, dir } = useSettingsLanguage()
  const layout = useRecordPageLayout("contact")
  const text = React.useCallback(
    (value: string, params?: Record<string, string | number>) => applicationText(language, value, params),
    [language]
  )
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const { workspaceId, loading: authLoading } = useAuth()

  React.useEffect(() => {
    if (!authLoading && !workspaceId) {
      router.replace("/login")
    }
  }, [authLoading, workspaceId, router])

  const [contact, setContact] = React.useState<Contact | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [currentUser, setCurrentUser] = React.useState<any>(null)
  const [profiles, setProfiles] = React.useState<Profile[]>([])
  const [activities, setActivities] = React.useState<any[]>([])
  const [notes, setNotes] = React.useState<any[]>([])
  const [tickets, setTickets] = React.useState<any[]>([])
  const [deals, setDeals] = React.useState<Deal[]>([])
  const [orders, setOrders] = React.useState<RelatedOrder[]>([])
  const [documents, setDocuments] = React.useState<RelatedDocument[]>([])
  const [products, setProducts] = React.useState<RelatedProduct[]>([])
  const [lineItems, setLineItems] = React.useState<RelatedLineItem[]>([])
  const [selectedFilters, setSelectedFilters] = React.useState<string[]>(ALL_ACTIVITY_TYPES)
  const [activeEditor, setActiveEditor] = React.useState<'note' | 'email' | 'task' | 'call' | 'meeting' | 'ticket' | null>(null)
  const [searchTerm, setSearchTerm] = React.useState('')
  const [timeFilter, setTimeFilter] = React.useState('all')
  const [assignedToFilter, setAssignedToFilter] = React.useState('all')
  const [isCollapsedAll, setIsCollapsedAll] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState('all')
  const [isDealSheetOpen, setIsDealSheetOpen] = React.useState(false)
  const [isTicketSheetOpen, setIsTicketSheetOpen] = React.useState(false)
  const [isCompanySheetOpen, setIsCompanySheetOpen] = React.useState(false)
  const [isNoteSheetOpen, setIsNoteSheetOpen] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [documentsError, setDocumentsError] = React.useState<string | null>(null)

  // Actions dropdown modals / dialogs
  const [mergeOpen, setMergeOpen] = React.useState(false)
  const [mergeTargetId, setMergeTargetId] = React.useState<string>('')
  const [mergeConfirmOpen, setMergeConfirmOpen] = React.useState(false)
  const [mergeSearch, setMergeSearch] = React.useState('')
  /** Audit entries for this record: additions, deletions and edits with dates. */
  const [auditEntries, setAuditEntries] = React.useState<AuditEntry[]>([])

  const ownerOptions: FieldOption[] = React.useMemo(() => [
    { label: text("Unassigned"), value: "" },
    ...profiles.map((p: Profile) => ({
      label: `${p.first_name} ${p.last_name}`,
      value: p.clerk_user_id || p.id,
    })),
  ], [profiles, text])

  /**
   * The contact API returns `company_id` without the relation, which made the
   * Related tab claim one company while the card said "no business".
   * Results are memoised so the 5s realtime poll does not refetch every tick.
   */
  const companyCache = React.useRef<Map<string, Company>>(new Map())
  const hydrateContact = React.useCallback(
    async (record: Contact | null): Promise<Contact | null> => {
      if (!record?.company_id || record.company || !workspaceId) return record
      const cached = companyCache.current.get(record.company_id)
      if (cached) return { ...record, company: cached }
      try {
        const linked = await companiesService.getById(record.company_id, workspaceId)
        if (linked.data) {
          companyCache.current.set(record.company_id, linked.data)
          return { ...record, company: linked.data }
        }
      } catch {
        // Keep the record renderable without its company.
      }
      return record
    },
    [workspaceId]
  )

  /** Re-read this record's audit trail so History updates right after an action. */
  const refreshAudit = React.useCallback(async () => {
    if (!workspaceId) return
    try {
      const { data } = await api.get<{ data: AuditEntry[] }>('/audit-log', { record_id: id, record_type: 'contact', limit: 200 })
      setAuditEntries(data?.data || [])
    } catch {
      // Keep whatever History is already showing.
    }
  }, [id, workspaceId])

    const fetchContactDocuments = React.useCallback(
    async (contactId: string, wsId?: string | null): Promise<RelatedDocument[]> => {
      setDocumentsError(null)
      const result: RelatedDocument[] = []
      let page = 1
      let total = Infinity

      while (result.length < total) {
        const res = await documentsService.getAll({
          workspace_id: wsId || undefined,
          limit: 100,
          page,
          contact_id: contactId,
        })

        if (res.error) {
          throw new Error(res.error.message || text("Failed to load documents"))
        }

        const items = res.data || []
        if (items.length === 0) break

        for (const d of items) {
          if (!result.some((existing) => existing.id === d.id)) {
            result.push(d)
          }
        }

        total = res.meta?.total ?? items.length
        page++
      }

      return result
    },
    [text]
  )

  const fetchData = React.useCallback(async () => {
    if (!workspaceId) return
    setIsLoading(true)
    try {
      let docsList: RelatedDocument[] = []
      const docsLoadPromise = fetchContactDocuments(id, workspaceId || undefined)
        .then((docs) => {
          docsList = docs
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : text("Failed to load documents")
          setDocumentsError(msg)
        })

      const [
        contactRes, userRes, profilesRes, activitiesRes, notesRes, ticketsRes,
        dealsRes, ordersRes, _, lineItemsRes, productsRes, auditRes,
      ] = await Promise.all([
        contactsService.getById(id, workspaceId),
        authService.getUser(),
        authService.listProfiles(workspaceId),
        activitiesService.getAll({ workspace_id: workspaceId, contact_id: id }),
        notesService.getAll({ workspace_id: workspaceId, contact_id: id }),
        ticketsService.getAll({ workspace_id: workspaceId, contact_id: id }),
        api.get<{ data: Deal[] }>('/deals', { contact_id: id, limit: 100 }),
        api.get<{ data: RelatedOrder[] }>('/orders', { contact_id: id, limit: 100 }),
        docsLoadPromise,
        api.get<{ data: RelatedLineItem[] }>('/line-items', { limit: 500 }),
        productsService.getAll({}, { limit: 100 }),
        api.get<{ data: AuditEntry[] }>('/audit-log', { record_id: id, record_type: 'contact', limit: 200 }),
      ])

      if (contactRes.error) throw contactRes.error
      setContact(await hydrateContact((contactRes.data || null) as unknown as Contact))
      // `authService.getUser` is a stub; fall back to the signed-in mock user
      // so audit entries in History carry a real author.
      setCurrentUser(userRes || (isMockMode ? mockAuth.getUser() : null))
      setProfiles(profilesRes.data || [])
      setActivities(activitiesRes.data || [])
      setNotes(notesRes.data || [])
      setTickets(ticketsRes.data || [])
      setDeals(dealsRes.data?.data || [])
      setOrders(ordersRes.data?.data || [])
      setDocuments(docsList)
      setLineItems(lineItemsRes.data?.data || [])
      setProducts(productsRes.data || [])
      setAuditEntries(auditRes.data?.data || [])
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to load contact data"))
    } finally {
      setIsLoading(false)
    }
  }, [id, workspaceId, hydrateContact, fetchContactDocuments, text])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const silentRefresh = React.useCallback(async () => {
    if (!workspaceId) return
    try {
      const { data, error } = await contactsService.getById(id, workspaceId)
      // A deleted record, or one whose visibility this member just lost, leaves the page.
      if (error || !data) {
        setContact(null)
        toast.error(text("This contact is no longer available to you."))
        router.replace("/contacts")
        return
      }
      setContact(await hydrateContact(data as unknown as Contact))
      refreshAudit()
    } catch (err) {
      console.error("Silent refresh failed:", err)
    }
  }, [id, workspaceId, hydrateContact, refreshAudit, router, text])

  // Reconcile after Subscribe as well as after later changes: a commit can land between the initial
  // HTTP read and the connection joining. Reads stay silent and go through the authorized API.
  useRealtimeRecords({
    workspaceId,
    resources: ["contacts"],
    onChange: ({ resources, resync }) => {
      if (!resync && !resources.includes("contacts")) return
      void silentRefresh()
    },
  })

  const handleUpdateContact = React.useCallback(async (data: Partial<Contact>) => {
    if (!contact || !workspaceId) return
    try {
      const res = await contactsService.update(contact.id, data as any, workspaceId)
      if (res.error) throw res.error
      setContact(prev => prev ? { ...prev, ...data } : null)
      if (workspaceId) {
        await logAudit({
          workspace_id: workspaceId,
          action: 'Update',
          category: 'Contact',
          subcategory: 'Contact Updated',
          source: 'web',
          record_id: contact.id,
          change_type: 'updated',
          modifiedBy: currentUser,
        })
        refreshAudit()
      }
      toast.success(text("Contact updated"))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to update contact"))
    }
  }, [contact, workspaceId, currentUser, refreshAudit, text])

  const handleDeleteContact = React.useCallback(() => {
    if (!contact) return
    setDeleteDialogOpen(true)
  }, [contact])

  const execDeleteContact = React.useCallback(async () => {
    if (!contact || !workspaceId) return
    try {
      const { error } = await contactsService.delete(contact.id, workspaceId)
      if (error) throw error
      toast.success(text("Contact deleted"))
      router.push("/contacts")
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to delete contact"))
    }
  }, [contact, router, workspaceId, text])

  const handleToggleFollow = React.useCallback(async () => {
    if (!contact || !workspaceId) return
    const next = !contact.isFollowing
    try {
      const res = await contactsService.update(contact.id, { isFollowing: next } as any, workspaceId)
      if (res.error) throw res.error
      setContact(prev => prev ? { ...prev, isFollowing: next } : null)
      toast.success(next ? text("Now following this contact") : text("Unfollowed this contact"))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to update follow state"))
    }
  }, [contact, workspaceId, text])

  const handleToggleEmailOptOut = React.useCallback(async () => {
    if (!contact || !workspaceId) return
    const next = !contact.emailOptOut
    try {
      const res = await contactsService.update(contact.id, { emailOptOut: next } as any, workspaceId)
      if (res.error) throw res.error
      setContact(prev => prev ? { ...prev, emailOptOut: next } : null)
      toast.success(next ? text("Contact opted out of email") : text("Contact opted back into email"))
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to update email opt-out"))
    }
  }, [contact, workspaceId, text])

  const handleClone = React.useCallback(async () => {
    if (!contact || !workspaceId) return
    try {
      const clone: Partial<Contact> = {
        ...Object.fromEntries(Object.entries(contact).filter(([key]) =>
          !['id', 'created_at', 'updated_at', 'version', 'owner', 'company', 'deals', 'activities', 'notes', 'tickets', 'orders', 'analytics'].includes(key))),
        first_name: `${contact.first_name} (Copy)`,
        email: contact.email ? `copy_${contact.email}` : undefined,
        isFollowing: false,
        emailOptOut: contact.emailOptOut ?? false,
      }
      const { data, error } = await contactsService.create(clone as any)
      if (error) throw error
      toast.success(text("Contact cloned"))
      if (data?.id) router.push(`/contacts/${data.id}`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to clone contact"))
    }
  }, [contact, workspaceId, router, text])

  const openMerge = React.useCallback(async () => {
    if (!isMockMode) { toast.info(text('Contact merging is not available yet.')); return }
    if (!contact || !workspaceId) return
    setMergeTargetId('')
    setMergeSearch('')
    setMergeOpen(true)
  }, [contact, workspaceId, text])

  const execMerge = React.useCallback(async () => {
    if (!contact || !workspaceId || !mergeTargetId) return
    try {
      const dup = await contactsService.getById(mergeTargetId, workspaceId)
      if (!dup.data) throw new Error(text("Selected contact not found"))
      const primary = contact
      // Merge non-conflicting (empty-on-primary) field values from duplicate
      const merged: Record<string, unknown> = { ...primary }
      for (const key of Object.keys(dup.data)) {
        const pv = (primary as any)[key]
        const dv = (dup.data as any)[key]
        if ((pv === undefined || pv === null || pv === '') && dv !== undefined && dv !== null && dv !== '') {
          merged[key] = dv
        }
      }
      const { error: updateErr } = await contactsService.update(primary.id, merged as any, workspaceId)
      if (updateErr) throw updateErr
      // Reassign duplicate's associations to primary
      const [companies, deals, tickets] = await Promise.all([
        companiesService.getAll({ workspace_id: workspaceId, limit: 100 }),
        dealsService.getAll({}, { workspace_id: workspaceId, limit: 100 }),
        ticketsService.getAll({} as any),
      ])
      const dupDeals = (deals.data || []).filter(d => d.contact_id === dup.data!.id)
      await Promise.all(dupDeals.map(d => dealsService.update(d.id, { contact_id: primary.id } as any, workspaceId)))
      const dupTickets = (tickets.data || []).filter(t => t.contact_id === dup.data!.id)
      await Promise.all(dupTickets.map(t => ticketsService.update(t.id, { contact_id: primary.id } as any, workspaceId)))
      // Duplicate's company linkage: only adopt if primary has none
      if (!primary.company_id && dup.data!.company_id) {
        await contactsService.update(primary.id, { company_id: dup.data!.company_id } as any, workspaceId)
      }
      const { error: delErr } = await contactsService.delete(dup.data!.id, workspaceId)
      if (delErr) throw delErr
      await logAudit({ workspace_id: workspaceId, action: 'Merge', category: 'Contact', subcategory: 'Contacts Merged', source: 'web', record_id: contact.id, change_type: 'removed', target_name: `${dup.data.first_name} ${dup.data.last_name || ''}`.trim(), modifiedBy: currentUser })
      toast.success(text("Contacts merged"))
      setMergeOpen(false)
      setMergeConfirmOpen(false)
      fetchData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to merge contacts"))
    }
  }, [contact, workspaceId, mergeTargetId, currentUser, fetchData, text])

  const handleExportContact = React.useCallback(() => {
    if (!contact) return
    const flat: Record<string, unknown> = {
      id: contact.id,
      first_name: contact.first_name,
      last_name: contact.last_name,
      email: contact.email,
      phone: contact.phone,
      company_id: contact.company_id,
      owner_id: contact.owner_id,
      lifecycle_stage: contact.lifecycle_stage,
      source: contact.source,
      is_following: contact.isFollowing ?? false,
      email_opt_out: contact.emailOptOut ?? false,
      created_at: contact.created_at,
      updated_at: contact.updated_at,
    }
    if (contact.custom_fields) {
      for (const [k, v] of Object.entries(contact.custom_fields)) flat[`cf_${k}`] = v as unknown
    }
    exportToCSV([flat], `contact_${contact.id}`)
    if (workspaceId) {
      logAudit({ workspace_id: workspaceId, action: 'Export', category: 'Contact', subcategory: 'Contact Exported', source: 'web', record_id: contact.id, modifiedBy: currentUser })
    }
    toast.success(text("Contact data exported"))
  }, [contact, workspaceId, currentUser, text])

  /**
   * Related-rail lists. The contact payload ships empty `deals` / `tickets` /
   * `notes` arrays, so every card reads the collection filtered by `contact_id`
   * instead of the embedded (always empty) relation.
   * Declared before `combinedFeed` because the History timeline is built from them.
   */
  const dealIds = React.useMemo(() => deals.map((deal) => deal.id), [deals])
  const companyId = contact?.company_id

  const relatedDocuments = React.useMemo(() => {
    const linkableIds = new Set<string>([id, ...dealIds])
    if (companyId) linkableIds.add(companyId)
    return documents.filter((doc) => {
      if (!doc) return false
      if (doc.related_id != null) return linkableIds.has(doc.related_id)
      return true
    })
  }, [documents, companyId, dealIds, id])

  const relatedProducts = React.useMemo(() => {
    const itemByProduct = new Map<string, RelatedLineItem>()
    for (const item of lineItems) {
      if (item.product_id && item.deal_id != null && dealIds.includes(item.deal_id)) {
        itemByProduct.set(item.product_id, item)
      }
    }
    return products
      .filter((product) => itemByProduct.has(product.id))
      .map((product) => ({ product, item: itemByProduct.get(product.id) as RelatedLineItem }))
  }, [lineItems, products, dealIds])

  const taskItems = React.useMemo(() => activities.filter((a) => a.type === "task"), [activities])
  const callItems = React.useMemo(() => activities.filter((a) => a.type === "call"), [activities])

  /** Companies for History: the contact's hydrated company relation. */
  const historyCompanies = React.useMemo<Company[]>(
    () => (contact?.company ? [contact.company] : []),
    [contact],
  )

  /**
   * When things happened to this record: related records contribute their own
   * created / updated stamps, the audit log contributes link / unlink / edit /
   * merge actions. Exports are deliberately left out – they change nothing.
   */
  const historyEvents = React.useMemo<HistoryEvent[]>(() => {
    if (!contact) return []
    const events: HistoryEvent[] = []
    let seq = 0

    const validStamp = (at?: string | null): string | null => {
      if (!at) return null
      return Number.isNaN(new Date(at).getTime()) ? null : at
    }

    const pushRecord = (
      type: HistoryEvent['type'],
      title: string,
      rec: { created_at?: string | null; updated_at?: string | null }
    ) => {
      const created = validStamp(rec.created_at)
      if (created) {
        events.push({ id: `hist_${seq++}`, feedType: 'related', type, event: 'added', title, created_at: created })
      }
      const updated = validStamp(rec.updated_at)
      if (updated && updated !== created) {
        events.push({ id: `hist_${seq++}`, feedType: 'related', type, event: 'updated', title, created_at: updated })
      }
    }

    historyCompanies.forEach((company) => pushRecord('company', company.name, company))
    deals.forEach((deal) => pushRecord('deal', deal.title, deal))
    orders.forEach((order) => pushRecord('order', order.order_number || order.id, order))
    relatedDocuments.forEach((doc) => pushRecord('document', doc.name || doc.id, doc))
    relatedProducts.forEach(({ product, item }) => pushRecord('product', product.name, item))

    const contactName = `${contact.first_name} ${contact.last_name || ''}`.trim()
    auditEntries
      .filter((entry) => entry.action !== 'Export')
      .forEach((entry) => {
        const at = validStamp(entry.date_of_change || entry.created_at)
        if (!at) return
        events.push({
          id: `hist_${seq++}`,
          feedType: 'change',
          type: 'change',
          event:
            entry.change_type === 'added' || entry.change_type === 'removed'
              ? entry.change_type
              : 'updated',
          title: entry.subcategory || entry.action || 'Change',
          description: entry.target_name || contactName,
          created_at: at,
          author_name: entry.modified_by_name || null,
        })
      })

    return events
  }, [contact, historyCompanies, deals, orders, relatedDocuments, relatedProducts, auditEntries])

  const combinedFeed = React.useMemo(() => {
    if (!contact) return []
    const notesItems = notes.map(n => ({ ...n, feedType: 'note' as const }))
    const activitiesItems = activities.map(a => ({ ...a, feedType: 'activity' as const }))
    const ticketsItems = tickets.map(t => ({ ...t, feedType: 'activity' as const, type: 'ticket' }))

    // Sort all items by date
    let all = [...notesItems, ...activitiesItems, ...ticketsItems, ...historyEvents].sort((a, b) => {
      const dateA = new Date(a.created_at || (a as any).due_date).getTime()
      const dateB = new Date(b.created_at || (b as any).due_date).getTime()
      return dateB - dateA
    })

    // Tab filter – the History tabs mirror the cards of the Related rail
    if (activeTab !== 'all') {
      all = all.filter(item => {
        if (activeTab === 'notes') return item.feedType === 'note'
        if (activeTab === 'tasks') return item.feedType === 'activity' && item.type === 'task'
        if (activeTab === 'tickets') return item.feedType === 'activity' && item.type === 'ticket'
        if (activeTab === 'activities') return item.feedType === 'activity' && item.type !== 'task' && item.type !== 'ticket'
        if (activeTab === 'emails') return item.feedType === 'activity' && item.type === 'email'
        if (activeTab === 'calls') return item.feedType === 'activity' && item.type === 'call'
        if (activeTab === 'meetings') return item.feedType === 'activity' && item.type === 'meeting'
        if (activeTab === 'companies') return item.feedType === 'related' && item.type === 'company'
        if (activeTab === 'deals') return item.feedType === 'related' && item.type === 'deal'
        if (activeTab === 'orders') return item.feedType === 'related' && item.type === 'order'
        if (activeTab === 'documents') return item.feedType === 'related' && item.type === 'document'
        if (activeTab === 'products') return item.feedType === 'related' && item.type === 'product'
        if (activeTab === 'changes') return item.feedType === 'change'
        return true
      })
    }

    // Filter based on selectedFilters (type popover). History events are not
    // activity types, so the popover never hides them.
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
        'ticket': 'Tickets'
      }
      const label = typeMap[item.type]
      if (label) return selectedFilters.includes(label)
      return false
    })

    // Search filter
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

    // Time filter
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

    // Assigned-to filter
    if (assignedToFilter !== 'all') {
      all = all.filter(item => {
        const ownerId = ('owner_id' in item ? item.owner_id : null)
        const createdBy = ('created_by' in item ? item.created_by : null)
        return ownerId === assignedToFilter || createdBy === assignedToFilter
      })
    }

    return all
  }, [contact, selectedFilters, searchTerm, timeFilter, assignedToFilter, activeTab, historyEvents])

  const feedCounts = React.useMemo(() => {
    const empty = {
      all: 0, notes: 0, tasks: 0, tickets: 0, calls: 0,
      companies: 0, deals: 0, orders: 0, documents: 0, products: 0, changes: 0,
    }
    if (!contact) return empty
    const notesItems = notes.map(n => ({ ...n, feedType: 'note' as const }))
    const activitiesItems = activities.map(a => ({ ...a, feedType: 'activity' as const }))
    const ticketsItems = tickets.map(t => ({ ...t, feedType: 'activity' as const, type: 'ticket' }))
    const all = [...notesItems, ...activitiesItems, ...ticketsItems]
    const notesCount = all.filter(i => i.feedType === 'note').length
    const tasksCount = all.filter(i => i.feedType === 'activity' && i.type === 'task').length
    const ticketsCount = all.filter(i => i.feedType === 'activity' && i.type === 'ticket').length
    const callsCount = all.filter(i => i.feedType === 'activity' && i.type === 'call').length
    const countSection = (type: HistoryEvent['type']) =>
      historyEvents.filter(e => e.type === type).length
    const companiesCount = countSection('company')
    const dealsCount = countSection('deal')
    const ordersCount = countSection('order')
    const documentsCount = countSection('document')
    const productsCount = countSection('product')
    const changesCount = historyEvents.filter(e => e.feedType === 'change').length
    const activityCount = notesCount + tasksCount + ticketsCount + callsCount
    const relatedCount = companiesCount + dealsCount + ordersCount + documentsCount + productsCount + changesCount
    return {
      all: activityCount + relatedCount,
      notes: notesCount,
      tasks: tasksCount,
      tickets: ticketsCount,
      calls: callsCount,
      companies: companiesCount,
      deals: dealsCount,
      orders: ordersCount,
      documents: documentsCount,
      products: productsCount,
      changes: changesCount,
    }
  }, [contact, notes, activities, tickets, historyEvents])

  const upcomingTasks = combinedFeed.filter(item =>
    item.feedType === 'activity' && item.type === 'task' && !item.completed
  )

  const lastActivityLabel = React.useMemo(() => {
    const stamps = [...notes, ...activities, ...tickets]
      .map((i) => i.created_at || (i as { due_date?: string }).due_date)
      .filter(Boolean) as string[]
    if (stamps.length === 0) return text("No activity yet")
    const latest = stamps.reduce((max, s) => {
      const t = new Date(s).getTime()
      return Number.isNaN(t) ? max : Math.max(max, t)
    }, 0)
    if (latest === 0) return text("No activity yet")
    return new Date(latest).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }, [notes, activities, tickets, language, text])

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

  const getAssociations = React.useCallback(() => {
    if (!contact) return []
    const assocs: { name: string; type: string }[] = []
    assocs.push({ name: `${contact.first_name} ${contact.last_name || ''}`.trim(), type: 'Contact' })
    if (contact.company) {
      assocs.push({ name: contact.company.name, type: 'Company' })
    }
    deals.forEach(deal => {
      assocs.push({ name: deal.title, type: 'Deal' })
    })
    return assocs
  }, [contact, deals])

  const relatedCount =
    (companyId ? 1 : 0) + deals.length + tickets.length + notes.length +
    taskItems.length + callItems.length + orders.length + relatedDocuments.length + relatedProducts.length

  if (isLoading) {
    return <DetailPageSkeleton />
  }

  if (!contact) {
    return (
      <CrmDetailLayout lang={language} dir={dir}>
        <div className="w-full flex flex-col items-center justify-center h-full text-muted-foreground">
          <h2 className="text-xl font-bold mb-2 text-foreground">{text("Contact not found")}</h2>
          <p>{text("The contact you are looking for does not exist or has been deleted.")}</p>
        </div>
      </CrmDetailLayout>
    )
  }

  const fullName = `${contact.first_name} ${contact.last_name || ''}`.trim()
  /**
   * Header owner label. `owner_id` is the source of truth (the payload's
   * `owner` join is not always present), so resolve it against the workspace
   * profiles and fall back to the hydrated relation.
   */
  const activeOwner = contact.owner_id
    ? (profiles.find((p) => (p.clerk_user_id || p.id) === contact.owner_id) || contact.owner)
    : undefined
  const ownerName = activeOwner
    ? `${activeOwner.first_name || ""} ${activeOwner.last_name || ""}`.trim() || text("Unassigned")
    : text("Unassigned")

  return (
    <CrmDetailLayout
      lang={language}
      dir={dir}
      header={
        <RecordHeader
          title={fullName}
          avatar={
            <div className="w-14 h-14 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <User className="w-7 h-7" />
            </div>
          }
          actions={
            <div className="flex items-center gap-2">
              {/* Contact owner picker – one click to reassign the record */}
              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-2 px-2.5 text-[13px] font-semibold max-w-[240px]"
                    title={text("Contact owner")}
                  >
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ownerName}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[230px] p-1 shadow-lg border-border z-[200]">
                  <div className="px-3 pt-2 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    {text("Contact owner")}
                  </div>
                  {ownerOptions.map((option) => {
                    const isActive = (contact.owner_id || "") === option.value
                    return (
                      <DropdownMenuItem
                        key={option.value || "unassigned"}
                        className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent"
                        onClick={() =>
                          handleUpdateContact({
                            owner_id: (option.value || null) as unknown as Contact["owner_id"],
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

              <DropdownMenu dir={dir}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 w-8 p-0" title={text("More actions")}>
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[260px] p-1 shadow-lg border-border z-[200]">
                  <DropdownMenuItem className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent" onClick={handleToggleFollow}>
                    {contact?.isFollowing ? text("Unfollow") : text("Follow")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-border my-1" />
                  <DropdownMenuItem className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent" onClick={handleClone}>
                    {text("Clone")}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent" onClick={handleExportContact}>
                    {text("Export to CSV")}
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-[14px] text-foreground px-3 py-2 cursor-pointer hover:bg-accent" onClick={openMerge}>
                    {text("Merge")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-border my-1" />
                  <DropdownMenuItem className="text-[14px] text-destructive hover:bg-destructive/10 px-3 py-2" onClick={handleDeleteContact}>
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
          entityType="contact"
          entityId={id}
          workspaceId={contact?.workspace_id ?? undefined}
          profiles={profiles}
          currentUser={currentUser}
          showTabs={['notes', 'tasks', 'tickets']}
          showFilterTabs={['all', 'notes', 'tasks', 'tickets', 'calls', 'companies', 'deals', 'orders', 'documents', 'products', 'changes']}
          activeTab={activeTab}
          onTabChange={setActiveTab}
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
          onRefresh={fetchData}
          getAssociations={getAssociations}
          language={language}
        />
      </CrmDetailCenterPanel>

      {/* RIGHT RAIL: Details / Related */}
      <RecordDetailRail
        objectType="contact"
        record={contact}
        ownerName={ownerName}
        ownerOptions={ownerOptions}
        onUpdate={handleUpdateContact}
        settingsHref="/contacts/settings/record-fields"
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
            value: contact.created_at
              ? new Date(contact.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG-u-nu-latn' : undefined)
              : "--",
          },
          { key: "last", label: text("Last activity"), value: lastActivityLabel },
          {
            key: "deals",
            label: text("Open deals"),
            value: `${deals.length} · ${formatCurrency(deals.reduce((s, d) => s + (d.amount || 0), 0))}`,
          },
          { key: "owner", label: text("Owner"), value: ownerName },
        ]}
      >
        <LayoutRailCards regions={layout.draft} regionId="related" cardIds={RELATED_CARD_IDS}
          status={layout.status} onEditingChange={(dirty) => layout.setRecordDraftDirty("related", dirty)}>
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
                <button
                  onClick={() => setIsNoteSheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {text("Add")}
                </button>
              }
            >
              {notes.map((note) => (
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
              title={text("Companies")}
              count={contact.company ? 1 : 0}
              icon={<Building2 className="w-4 h-4" />}
              tone="warning"
              empty={text("No business associated.")}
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
                  onClick={() => setIsCompanySheetOpen(true)}
                  className="text-[13px] font-bold text-primary hover:underline"
                >
                  {text("+ Add company")}
                </button>
              }
              actions={
                <button
                  onClick={() => setIsCompanySheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {text("Add")}
                </button>
              }
            >
              {contact.company ? (
                <RelatedListItem
                  icon={<Building2 className="w-4 h-4" />}
                  tone="warning"
                  title={contact.company.name}
                  subtitle={contact.company.domain || text("No domain")}
                />
              ) : null}
            </RelatedCard>
            <RelatedCard
              title={text("Deals")}
              count={deals.length}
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
                <button
                  onClick={() => setIsDealSheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {text("Add")}
                </button>
              }
            >
              {deals.map((deal) => (
                <RelatedListItem
                  key={deal.id}
                  icon={<TrendingUp className="w-4 h-4" />}
                  tone="success"
                  link
                  onClick={() => router.push(`/deals/${deal.id}`)}
                  title={deal.title}
                  right={`$${deal.amount?.toLocaleString() ?? '0'}`}
                  meta={
                    <RelatedMetaChip tone={(deal.stage || '').toLowerCase() === 'won' ? 'success' : 'info'}>
                      {(deal.stage || '').replace(/_/g, ' ')}
                    </RelatedMetaChip>
                  }
                />
              ))}
            </RelatedCard>
            <RelatedCard
              title={text("Tickets")}
              count={tickets.length}
              icon={<Ticket className="w-4 h-4" />}
              tone="danger"
              empty={text("No tickets found.")}
              emptyAction={
                <button
                  onClick={() => setIsTicketSheetOpen(true)}
                  className="text-[13px] font-bold text-primary hover:underline"
                >
                  {text("+ Create a ticket")}
                </button>
              }
              actions={
                <button
                  onClick={() => setIsTicketSheetOpen(true)}
                  className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {text("Add")}
                </button>
              }
            >
              {tickets.map((ticket) => (
                <RelatedListItem
                  key={ticket.id}
                  icon={<Ticket className="w-4 h-4" />}
                  tone="danger"
                  title={ticket.subject}
                  meta={
                    <>
                      <RelatedMetaChip tone={(ticket.status || 'open') === 'open' ? 'success' : 'primary'}>
                        {(ticket.status || 'open').replace(/_/g, ' ')}
                      </RelatedMetaChip>
                      <span className="text-[11px] text-muted-foreground uppercase font-bold">
                        {(ticket.priority || 'medium').replace(/_/g, ' ')}
                      </span>
                    </>
                  }
                />
              ))}
            </RelatedCard>

            {/* Association cards shared with the other detail pages */}
            <TaskListCard tasks={taskItems} language={language} dir={dir} />
            <CallListCard calls={callItems} language={language} dir={dir} />
            <OrderListCard orders={orders} onOpen={(orderId) => router.push(`/orders/${orderId}`)} language={language} dir={dir} />
            <DocumentListCard
              documents={relatedDocuments}
              onOpen={(docId) => router.push(`/documents/${docId}`)}
              error={documentsError}
              onRetry={() => {
                fetchContactDocuments(id, workspaceId)
                  .then(setDocuments)
                  .catch((err) =>
                    setDocumentsError(err instanceof Error ? err.message : text("Failed to load documents"))
                  )
              }}
              language={language}
              dir={dir}
            />
            <ProductListCard products={relatedProducts} language={language} dir={dir} />
        </LayoutRailCards>

      </RecordDetailRail>

      {/* Add Deal Sheet — two tabs: Create new / Add existing */}
      <AddDealSheet
        open={isDealSheetOpen}
        onClose={() => setIsDealSheetOpen(false)}
        contactId={id}
        contactName={contact ? `${contact.first_name ?? ''} ${contact.last_name ?? ''}`.trim() : undefined}
        companyId={contact?.company_id ?? undefined}
        workspaceId={contact?.workspace_id ?? undefined}
        language={language}
        dir={dir}
        onSuccess={() => { fetchData(); setIsDealSheetOpen(false) }}
      />

      <AddTicketSheet
        open={isTicketSheetOpen}
        onClose={() => setIsTicketSheetOpen(false)}
        contactId={id}
        contactName={contact ? `${contact.first_name ?? ''} ${contact.last_name ?? ''}`.trim() : undefined}
        companyId={contact?.company_id ?? undefined}
        workspaceId={contact?.workspace_id ?? undefined}
        language={language}
        dir={dir}
        onSuccess={() => { fetchData(); setIsTicketSheetOpen(false) }}
      />

      <AddCompanySheet
        open={isCompanySheetOpen}
        onClose={() => setIsCompanySheetOpen(false)}
        contactId={id}
        contactName={fullName}
        workspaceId={contact?.workspace_id ?? undefined}
        language={language}
        dir={dir}
        onSuccess={() => { fetchData(); setIsCompanySheetOpen(false) }}
      />

      <NoteEditorSheet
        open={isNoteSheetOpen}
        onClose={() => setIsNoteSheetOpen(false)}
        onSaved={() => { fetchData(); setIsNoteSheetOpen(false) }}
        entityType="contact"
        entityId={id as string}
        workspaceId={contact?.workspace_id ?? ""}
      />

      {/* Merge: select target */}
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="max-w-[560px]" dir={dir}>
          <DialogHeader>
            <DialogTitle>{text("Merge contact")}</DialogTitle>
            <DialogDescription>
              {text("Select another contact to merge into {name}. The primary record is kept; empty fields are filled from the duplicate and its deals, tickets and activities are reassigned before the duplicate is deleted.", { name: fullName })}
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={mergeSearch}
              onChange={e => setMergeSearch(e.target.value)}
              placeholder={text("Search other contacts...")}
              className="ps-9"
            />
          </div>
          <div className="max-h-[300px] overflow-y-auto space-y-1">
            {(isMockMode ? mockDb.getAll<Contact>('contacts') as Contact[] : [])
              .filter(c => c.id !== contact?.id && `${c.first_name} ${c.last_name || ''}`.toLowerCase().includes(mergeSearch.toLowerCase()))
              .slice(0, 20)
              .map(c => (
                <button
                  key={c.id}
                  onClick={() => { setMergeTargetId(c.id); setMergeConfirmOpen(true) }}
                  className="w-full text-left text-[13px] px-3 py-2 rounded hover:bg-accent flex items-center justify-between"
                >
                  <span>{c.first_name} {c.last_name || ''}</span>
                  <span className="text-muted-foreground text-[12px]">{c.email || ''}</span>
                </button>
              ))}
            {(isMockMode ? mockDb.getAll<Contact>('contacts') as Contact[] : []).filter(c => c.id !== contact?.id).length === 0 && (
              <p className="text-[12px] text-muted-foreground text-center py-4">{text("No other contacts available to merge.")}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeOpen(false)}>{text("Cancel")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Merge confirmation (destructive) */}
      <AlertDialog open={mergeConfirmOpen} onOpenChange={setMergeConfirmOpen}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{text("Merge contacts?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {text("This will move the selected duplicate's associations into {name}, fill any empty fields, and permanently delete the duplicate. This cannot be undone.", { name: fullName })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{text("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={execMerge}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {text("Merge & delete duplicate")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation dialog */}
      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        entityLabel="contact"
        entityDisplayName={contact ? `${contact.first_name || ''} ${contact.last_name || ''}`.trim() : text('this contact')}
        onConfirm={execDeleteContact}
        language={language}
        dir={dir}
      />
    </CrmDetailLayout>
  )
}
