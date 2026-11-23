'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  History,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  ShoppingCart,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormField } from '@/components/shared/FormField'
import { PropertyHistoryPanel } from '@/components/crm/PropertyHistoryPanel'
import { DeleteConfirmDialog } from '@/components/crm/detail/DeleteConfirmDialog'
import { CrmDateCell } from '@/components/crm/CrmDateCell'

import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { useRealtimeRecords } from '@/hooks/use-realtime-records'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { LayoutRailCards } from '@/components/crm/LayoutDrivenCards'
import { useRecordPageLayout } from '@/hooks/use-record-page-layout'
import { isMockMode } from '@/lib/api-mode'
import { codeLabel, displayText, formatCount } from '@/lib/application-i18n'
import { getBadgeClasses } from '@/lib/badge-colors'
import { ORDER_STAGE_OPTIONS, ORDER_STATUS_OPTIONS } from '@/lib/field-configs/orders'
import { estimateOrderPreview, formatOrderMoney } from '@/lib/order-format'
import { serviceErrorText } from '@/lib/service-error'

import { ordersService } from '@/services/orders'
import { authService } from '@/services/auth'
import { contactsService } from '@/services/contacts'
import { companiesService } from '@/services/companies'
import { dealsService } from '@/services/deals'
import { productsService } from '@/services/products'
import { currenciesService, type CurrencyCatalogItem } from '@/services/currencies'

import type {
  Order,
  OrderAuditItem,
  OrderLineItemInput,
  Product,
  Profile,
} from '@/lib/types/crm'

interface LinkedOption {
  id: string
  label: string
}

interface EditableLineItem {
  id?: string
  product_id: string
  name: string
  sku: string
  description: string
  quantity: number
  unit_price: number
  discount_percent: number
  tax_rate: number
  total?: number
}

function toEditableLineItems(order: Order): EditableLineItem[] {
  return (order.line_items ?? []).map((li) => ({
    id: li.id || undefined,
    product_id: li.product_id ?? '',
    name: li.name ?? '',
    sku: li.sku ?? '',
    description: li.description ?? '',
    quantity: Number(li.quantity ?? 1),
    unit_price: Number(li.unit_price ?? 0),
    discount_percent: Number(li.discount_percent ?? li.discount ?? 0),
    tax_rate: Number(li.tax_rate ?? 0),
    total: Number(li.total ?? 0),
  }))
}

function normalizeLineItemKey(items: EditableLineItem[]): string {
  return JSON.stringify(
    items.map((li, idx) => ({
      idx,
      product_id: li.product_id || '',
      name: li.name.trim(),
      sku: li.sku.trim(),
      description: li.description.trim(),
      quantity: Number(li.quantity) || 0,
      unit_price: Number(li.unit_price) || 0,
      discount_percent: Number(li.discount_percent) || 0,
      tax_rate: Number(li.tax_rate) || 0,
    }))
  )
}

function isTerminalOrderStatus(status?: string | null): boolean {
  const s = (status ?? '').toLowerCase()
  return s === 'fulfilled' || s === 'cancelled'
}

/** Adapters: the existing column bodies map to the layout's order/sidebar card ids. */
const ORDER_MAIN_CARD_IDS = ['order-details', 'line-items']
const ORDER_SIDEBAR_CARD_IDS = ['associations', 'metadata', 'activities']

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const orderId = params?.id ?? ''
  const { workspaceId, loading: authLoading } = useAuth()
  const { canEdit, canDelete } = usePermissions()
  const { language, dir } = useSettingsLanguage()
  const layout = useRecordPageLayout('order')
  const text = React.useCallback(
    (key: string, p?: Record<string, string | number>) => displayText({ language }, key, p),
    [language]
  )

  const [order, setOrder] = React.useState<Order | null>(null)
  const [auditEntries, setAuditEntries] = React.useState<OrderAuditItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [notFound, setNotFound] = React.useState(false)
  const [savingHeader, setSavingHeader] = React.useState(false)
  const [savingLines, setSavingLines] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [staleConflict, setStaleConflict] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState<'overview' | 'audit'>('overview')

  // Header fields
  const [title, setTitle] = React.useState('')
  const [status, setStatus] = React.useState('draft')
  const [stage, setStage] = React.useState('new')
  const [currency, setCurrency] = React.useState('USD')
  const [orderDate, setOrderDate] = React.useState('')
  const [dueDate, setDueDate] = React.useState('')
  const [paymentTerms, setPaymentTerms] = React.useState('')
  const [source, setSource] = React.useState('')
  const [billingAddress, setBillingAddress] = React.useState('')
  const [shippingAddress, setShippingAddress] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [ownerId, setOwnerId] = React.useState('unassigned')
  const [contactId, setContactId] = React.useState('none')
  const [companyId, setCompanyId] = React.useState('none')
  const [dealId, setDealId] = React.useState('none')

  // Line items & financial draft
  const [lineItems, setLineItems] = React.useState<EditableLineItem[]>([])
  const [discount, setDiscount] = React.useState<number>(0)
  const [shipping, setShipping] = React.useState<number>(0)

  // Lookup lists
  const [owners, setOwners] = React.useState<Profile[]>([])
  const [contacts, setContacts] = React.useState<LinkedOption[]>([])
  const [companies, setCompanies] = React.useState<LinkedOption[]>([])
  const [deals, setDeals] = React.useState<LinkedOption[]>([])
  const [products, setProducts] = React.useState<Product[]>([])
  const [currencies, setCurrencies] = React.useState<CurrencyCatalogItem[]>([])

  const syncFormFromOrder = React.useCallback((o: Order) => {
    setOrder(o)
    setTitle(o.title ?? '')
    setStatus(o.status ?? 'draft')
    setStage(o.stage ?? 'new')
    setCurrency(o.currency ?? 'USD')
    setOrderDate(o.order_date ?? '')
    setDueDate(o.due_date ?? '')
    setPaymentTerms(o.payment_terms ?? '')
    setSource(o.source ?? '')
    setBillingAddress(o.billing_address ?? '')
    setShippingAddress(o.shipping_address ?? '')
    setNotes(o.notes ?? '')
    setOwnerId(o.owner_id || 'unassigned')
    setContactId(o.contact_id || 'none')
    setCompanyId(o.company_id || 'none')
    setDealId(o.deal_id || 'none')
    setLineItems(toEditableLineItems(o))
    setDiscount(Number(o.discount ?? 0))
    setShipping(Number(o.shipping ?? 0))
    setStaleConflict(false)
  }, [])

  const isHeaderDirty = React.useMemo(() => {
    if (!order) return false
    return (
      title !== (order.title ?? '') ||
      status !== (order.status ?? 'draft') ||
      stage !== (order.stage ?? 'new') ||
      currency !== (order.currency ?? 'USD') ||
      orderDate !== (order.order_date ?? '') ||
      dueDate !== (order.due_date ?? '') ||
      paymentTerms !== (order.payment_terms ?? '') ||
      source !== (order.source ?? '') ||
      billingAddress !== (order.billing_address ?? '') ||
      shippingAddress !== (order.shipping_address ?? '') ||
      notes !== (order.notes ?? '') ||
      ownerId !== (order.owner_id || 'unassigned') ||
      contactId !== (order.contact_id || 'none') ||
      companyId !== (order.company_id || 'none') ||
      dealId !== (order.deal_id || 'none')
    )
  }, [
    order,
    title,
    status,
    stage,
    currency,
    orderDate,
    dueDate,
    paymentTerms,
    source,
    billingAddress,
    shippingAddress,
    notes,
    ownerId,
    contactId,
    companyId,
    dealId,
  ])

  const isLinesDirty = React.useMemo(() => {
    if (!order) return false
    return (
      normalizeLineItemKey(lineItems) !== normalizeLineItemKey(toEditableLineItems(order)) ||
      Number(discount) !== Number(order.discount ?? 0) ||
      Number(shipping) !== Number(order.shipping ?? 0)
    )
  }, [order, lineItems, discount, shipping])

  const isDirty = isHeaderDirty || isLinesDirty

  const loadOrder = React.useCallback(
    async (signal?: AbortSignal) => {
      if (!orderId || !workspaceId) return
      setLoading(true)
      try {
        const res = await ordersService.getById(orderId, workspaceId, signal)
        if (signal?.aborted) return
        if (res.error || !res.data) {
          setNotFound(true)
          setOrder(null)
          return
        }
        setNotFound(false)
        syncFormFromOrder(res.data)
        const auditRes = await ordersService.getAudit(orderId, signal)
        if (!signal?.aborted && !auditRes.error) {
          setAuditEntries(auditRes.data)
        }
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [orderId, workspaceId, syncFormFromOrder]
  )

  React.useEffect(() => {
    if (authLoading || !workspaceId || !orderId) return
    const controller = new AbortController()
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadOrder(controller.signal)
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [authLoading, workspaceId, orderId, loadOrder])

  React.useEffect(() => {
    if (!workspaceId) return
    let active = true
    authService.listProfiles(workspaceId).then(({ data }) => {
      if (active && data) setOwners(data)
    }).catch(() => {})
    currenciesService.list().then((data) => {
      if (active && data) setCurrencies(data)
    }).catch(() => {})
    contactsService.getAll({ workspace_id: workspaceId, limit: 50 }).then(({ data }) => {
      if (active && data) {
        setContacts(
          data.map((c) => ({
            id: c.id,
            label: `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.email || c.id,
          }))
        )
      }
    }).catch(() => {})
    companiesService.getAll({ workspace_id: workspaceId, limit: 50 }).then(({ data }) => {
      if (active && data) setCompanies(data.map((c) => ({ id: c.id, label: c.name || c.id })))
    }).catch(() => {})
    dealsService.getAll({}, { limit: 50 }).then(({ data }) => {
      if (active && data) setDeals(data.map((d) => ({ id: d.id, label: d.title || d.id })))
    }).catch(() => {})
    productsService.getAll({ baseView: 'active' }, { limit: 100 }).then(({ data, error }) => {
      if (active && !error && data) setProducts(data)
    }).catch(() => {})
    return () => {
      active = false
    }
  }, [workspaceId])

  useRealtimeRecords({
    workspaceId,
    resources: ['orders'],
    enabled: !isMockMode && Boolean(workspaceId),
    onChange: () => {
      if (isDirty) {
        setStaleConflict(true)
      } else {
        void loadOrder()
      }
    },
  })

  const locked = isTerminalOrderStatus(order?.status)
  const canModifyHeader = canEdit
  const canModifyFinancials = canEdit && !locked

  const previewTotals = React.useMemo(
    () =>
      estimateOrderPreview(
        lineItems,
        discount,
        shipping,
        order?.currency ?? currency,
        order?.currency_minor_unit
      ),
    [lineItems, discount, shipping, order?.currency, order?.currency_minor_unit, currency]
  )

  const handleSaveHeader = async () => {
    if (!order) return
    if (!title.trim()) {
      toast.error(text('Order name is required'))
      return
    }
    setSavingHeader(true)
    try {
      const nextContactId = contactId === 'none' ? null : contactId
      const nextCompanyId = companyId === 'none' ? null : companyId
      const nextDealId = dealId === 'none' ? null : dealId

      const res = await ordersService.update(
        order.id,
        {
          title: title.trim(),
          status,
          stage,
          ...(!locked && currency !== order.currency ? { currency } : {}),
          order_date: orderDate || null,
          due_date: dueDate || null,
          payment_terms: paymentTerms.trim() || null,
          source: source.trim() || null,
          billing_address: billingAddress.trim() || null,
          shipping_address: shippingAddress.trim() || null,
          notes: notes.trim() || null,
          owner_id: ownerId === 'unassigned' ? null : ownerId,
          // Only send relationship IDs when the user explicitly changed them so masked nulls stay untouched
          ...(nextContactId !== (order.contact_id ?? null) ? { contact_id: nextContactId } : {}),
          ...(nextCompanyId !== (order.company_id ?? null) ? { company_id: nextCompanyId } : {}),
          ...(nextDealId !== (order.deal_id ?? null) ? { deal_id: nextDealId } : {}),
        },
        workspaceId ?? undefined,
        order.version
      )

      if (res.error || !res.data) {
        if (res.error?.status === 412 || res.error?.status === 409) {
          setStaleConflict(true)
        }
        toast.error(serviceErrorText(language, res.error, text('Failed to update order')) || text('Failed to update order'))
        return
      }

      syncFormFromOrder(res.data)
      toast.success(text('Order updated'))
      const auditRes = await ordersService.getAudit(order.id)
      if (!auditRes.error) setAuditEntries(auditRes.data)
    } finally {
      setSavingHeader(false)
    }
  }

  const handleSaveLineItems = async () => {
    if (!order || locked) return
    for (const li of lineItems) {
      if (!li.name.trim() && !li.product_id) {
        toast.error(text('Line item name is required'))
        return
      }
      if (!(Number(li.quantity) > 0)) {
        toast.error(text('Line item quantity must be greater than 0'))
        return
      }
    }

    setSavingLines(true)
    try {
      const payloadItems: OrderLineItemInput[] = lineItems.map((li, idx) => ({
        ...(li.id ? { id: li.id } : {}),
        ...(li.product_id ? { product_id: li.product_id } : {}),
        name: li.name.trim(),
        sku: li.sku.trim() || null,
        description: li.description.trim() || null,
        quantity: Number(li.quantity) || 1,
        unit_price: Number(li.unit_price) || 0,
        discount_percent: Number(li.discount_percent) || 0,
        tax_rate: Number(li.tax_rate) || 0,
        position: idx,
      }))

      const res = await ordersService.replaceLineItems(
        order.id,
        {
          line_items: payloadItems,
          discount: Number(discount) || 0,
          shipping: Number(shipping) || 0,
        },
        order.version
      )

      if (res.error || !res.data) {
        if (res.error?.status === 412 || res.error?.status === 409) {
          setStaleConflict(true)
        }
        toast.error(serviceErrorText(language, res.error, text('Failed to update line items')) || text('Failed to update line items'))
        return
      }

      syncFormFromOrder(res.data)
      toast.success(text('Line items saved'))
      const auditRes = await ordersService.getAudit(order.id)
      if (!auditRes.error) setAuditEntries(auditRes.data)
    } finally {
      setSavingLines(false)
    }
  }

  const handleDelete = async () => {
    if (!order) return
    const res = await ordersService.delete(order.id, workspaceId ?? undefined, order.version)
    if (res.error) {
      toast.error(serviceErrorText(language, res.error, text('Failed to delete order')) || text('Failed to delete order'))
      return
    }
    toast.success(text('Order deleted'))
    router.push('/orders')
  }

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        product_id: '',
        name: '',
        sku: '',
        description: '',
        quantity: 1,
        unit_price: 0,
        discount_percent: 0,
        tax_rate: 0,
      },
    ])
  }

  const removeLineItem = (idx: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== idx))
  }

  const updateLineItem = (idx: number, patch: Partial<EditableLineItem>) => {
    setLineItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)))
  }

  const handlePickProduct = (idx: number, productId: string) => {
    if (!productId || productId === '__manual__') {
      updateLineItem(idx, { product_id: '' })
      return
    }
    const product = products.find((p) => p.id === productId)
    if (!product) return
    updateLineItem(idx, {
      product_id: product.id,
      name: product.name,
      sku: product.sku || '',
      unit_price: Number(product.unit_price ?? 0),
    })
  }

  if (loading) {
    return (
      <div dir={dir} lang={language} className="p-6 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[520px] lg:col-span-2 rounded-xl" />
          <Skeleton className="h-[420px] rounded-xl" />
        </div>
      </div>
    )
  }

  if (notFound || !order) {
    return (
      <div dir={dir} lang={language} className="flex flex-col items-center justify-center min-h-[420px] p-8 text-center">
        <ShoppingCart className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-semibold text-foreground mb-1">{text('Order not found')}</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {text('The order you are looking for does not exist or has been deleted.')}
        </p>
        <Link href="/orders">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 me-1.5 rtl:rotate-180" />
            {text('Back to orders')}
          </Button>
        </Link>
      </div>
    )
  }

  const statusLower = (order.status || 'draft').toLowerCase()
  const stageLower = (order.stage || 'new').toLowerCase()
  const statusTone = getBadgeClasses('order_status', statusLower, 'tinted')
  const stageTone = getBadgeClasses('order_stage', stageLower, 'tinted')
  const statusEn = ORDER_STATUS_OPTIONS.find((o) => o.value === statusLower)?.label ?? statusLower
  const stageEn = ORDER_STAGE_OPTIONS.find((o) => o.value === stageLower)?.label ?? stageLower

  return (
    <div dir={dir} lang={language} className="flex flex-col h-full bg-background overflow-auto">
      <div className="border-b border-border px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-background sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/orders">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {text('Back to orders')}
            </Button>
          </Link>
          <span className="text-border">/</span>
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingCart className="h-4 w-4 text-primary shrink-0" />
            <span className="text-sm font-mono font-semibold text-primary shrink-0">
              <bdi>{order.order_number}</bdi>
            </span>
            <h1 dir="auto" className="text-base font-semibold text-foreground truncate">
              <bdi>{order.title || order.order_number}</bdi>
            </h1>
            <Badge className={`text-[11px] border-0 ${statusTone}`}>
              {codeLabel(language, `order.status.${statusLower}`, statusEn)}
            </Badge>
            <Badge className={`text-[11px] border-0 ${stageTone}`}>
              {codeLabel(language, `order.stage.${stageLower}`, stageEn)}
            </Badge>
            {locked && (
              <Badge variant="outline" className="text-[11px] gap-1">
                <Lock className="h-3 w-3" />
                {text('Locked')}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            className="gap-1.5"
          >
            <History className="h-3.5 w-3.5" />
            {text('Property history')}
          </Button>
          {canModifyHeader && (
            <Button
              size="sm"
              disabled={savingHeader || !isHeaderDirty}
              onClick={() => void handleSaveHeader()}
              className="gap-1.5"
            >
              {savingHeader ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {text('Save changes')}
            </Button>
          )}
          {canDelete && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              className="gap-1.5 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {text('Delete')}
            </Button>
          )}
        </div>
      </div>

      {staleConflict && (
        <div
          role="alert"
          className="px-6 py-2.5 bg-status-warning/10 border-b border-status-warning/30 flex items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2 text-foreground">
            <AlertTriangle className="h-4 w-4 text-status-warning shrink-0" />
            <span>{text('This order changed on the server while you were editing. Reload before saving to avoid overwriting newer changes.')}</span>
          </div>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => void loadOrder()}>
            <RefreshCw className="h-3 w-3" />
            {text('Reload')}
          </Button>
        </div>
      )}

      {locked && (
        <div
          data-testid="order-terminal-lock-banner"
          className="px-6 py-2.5 bg-muted/60 border-b border-border flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {text('This order is fulfilled or cancelled. Line items and financial fields are locked on the server and cannot be modified.')}
          </span>
        </div>
      )}

      <div className="p-6 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex items-center gap-2 border-b border-border">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'overview'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {text('Overview & Line items')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'audit'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {text('Audit log')} ({formatCount(language, auditEntries.length)})
          </button>
        </div>

        {activeTab === 'overview' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <LayoutRailCards regions={layout.draft} regionId="main" cardIds={ORDER_MAIN_CARD_IDS}
                status={layout.status} onEditingChange={(dirty) => layout.setRecordDraftDirty("order-main", dirty)}>
              {/* Header Details Card */}
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h2 className="text-sm font-semibold text-foreground">{text('Order details')}</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label={text('Order name')}>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      disabled={!canModifyHeader}
                    />
                  </FormField>
                  <FormField label={text('Order number')}>
                    <Input value={order.order_number} disabled readOnly className="font-mono" />
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField label={text('Status')}>
                    <Select value={status} onValueChange={setStatus} disabled={!canModifyHeader}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ORDER_STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {language === 'ar' ? opt.labelAr : opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField label={text('Stage')}>
                    <Select value={stage} onValueChange={setStage} disabled={!canModifyHeader}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ORDER_STAGE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {language === 'ar' ? opt.labelAr : opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <FormField label={text('Currency')}>
                    {currencies.length > 0 ? (
                      <Select value={currency} onValueChange={setCurrency} disabled={!canModifyFinancials}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {currencies.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              <bdi>{c.code}</bdi> — {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value.toUpperCase().slice(0, 3))}
                        disabled={!canModifyFinancials}
                        maxLength={3}
                      />
                    )}
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label={text('Order date')}>
                    <Input
                      type="date"
                      value={orderDate}
                      onChange={(e) => setOrderDate(e.target.value)}
                      disabled={!canModifyHeader}
                    />
                  </FormField>
                  <FormField label={text('Due date')}>
                    <Input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      disabled={!canModifyHeader}
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label={text('Payment terms')}>
                    <Input
                      value={paymentTerms}
                      onChange={(e) => setPaymentTerms(e.target.value)}
                      disabled={!canModifyHeader}
                    />
                  </FormField>
                  <FormField label={text('Source')}>
                    <Input
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      disabled={!canModifyHeader}
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label={text('Billing address')}>
                    <Input
                      value={billingAddress}
                      onChange={(e) => setBillingAddress(e.target.value)}
                      disabled={!canModifyHeader}
                    />
                  </FormField>
                  <FormField label={text('Shipping address')}>
                    <Input
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      disabled={!canModifyHeader}
                    />
                  </FormField>
                </div>

                <FormField label={text('Notes')}>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={!canModifyHeader}
                    rows={3}
                  />
                </FormField>
              </div>

              {/* Line Items Card */}
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">
                      {text('Line items')} ({formatCount(language, lineItems.length)})
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {text('Authoritative totals are calculated atomically by the server.')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {canModifyFinancials && (
                      <>
                        <Button type="button" variant="outline" size="sm" onClick={addLineItem} className="h-8 text-xs gap-1">
                          <Plus className="h-3.5 w-3.5" />
                          {text('Add item')}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={savingLines || !isLinesDirty}
                          onClick={() => void handleSaveLineItems()}
                          className="h-8 text-xs gap-1"
                        >
                          {savingLines ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                          {text('Save line items')}
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {lineItems.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                    {text('No line items yet.')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {lineItems.map((item, idx) => (
                      <div key={item.id ?? `draft-${idx}`} className="p-3 rounded-lg border border-border bg-muted/20 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-muted-foreground">
                            {text('Item')} #{idx + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            {typeof item.total === 'number' && !isLinesDirty && (
                              <span className="text-xs font-semibold tabular-nums text-foreground">
                                <bdi>{formatOrderMoney(item.total, order.currency, order.currency_minor_unit)}</bdi>
                              </span>
                            )}
                            {canModifyFinancials && (
                              <button
                                type="button"
                                onClick={() => removeLineItem(idx)}
                                aria-label={text('Remove item')}
                                className="p-1 text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {products.length > 0 && canModifyFinancials && (
                          <Select
                            value={item.product_id || '__manual__'}
                            onValueChange={(v) => handlePickProduct(idx, v)}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder={text('Select product (optional)')} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__manual__">{text('Custom line item')}</SelectItem>
                              {products.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  <bdi>{p.name}</bdi> ({formatOrderMoney(p.unit_price, p.currency)})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Input
                            value={item.name}
                            onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                            placeholder={text('Item name')}
                            disabled={!canModifyFinancials}
                            className="h-8 text-xs"
                          />
                          <Input
                            value={item.sku}
                            onChange={(e) => updateLineItem(idx, { sku: e.target.value })}
                            placeholder={text('SKU')}
                            disabled={!canModifyFinancials}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <span className="text-[10.5px] text-muted-foreground block mb-0.5">{text('Quantity')}</span>
                            <Input
                              type="number"
                              min="0.0001"
                              step="any"
                              value={item.quantity}
                              onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value) || 0 })}
                              disabled={!canModifyFinancials}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10.5px] text-muted-foreground block mb-0.5">{text('Unit price')}</span>
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={item.unit_price}
                              onChange={(e) => updateLineItem(idx, { unit_price: Number(e.target.value) || 0 })}
                              disabled={!canModifyFinancials}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10.5px] text-muted-foreground block mb-0.5">{text('Discount (%)')}</span>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              value={item.discount_percent}
                              onChange={(e) => updateLineItem(idx, { discount_percent: Number(e.target.value) || 0 })}
                              disabled={!canModifyFinancials}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10.5px] text-muted-foreground block mb-0.5">{text('Tax (%)')}</span>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              value={item.tax_rate}
                              onChange={(e) => updateLineItem(idx, { tax_rate: Number(e.target.value) || 0 })}
                              disabled={!canModifyFinancials}
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
                  <FormField label={text('Order discount')}>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={discount}
                      onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                      disabled={!canModifyFinancials}
                      className="h-8 text-xs"
                    />
                  </FormField>
                  <FormField label={text('Shipping')}>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      value={shipping}
                      onChange={(e) => setShipping(Number(e.target.value) || 0)}
                      disabled={!canModifyFinancials}
                      className="h-8 text-xs"
                    />
                  </FormField>
                </div>

                <div className="rounded-lg bg-muted/40 border border-border p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>{text('Subtotal')}</span>
                    <bdi>
                      {formatOrderMoney(
                        isLinesDirty ? previewTotals.subtotal : order.subtotal,
                        order.currency,
                        order.currency_minor_unit
                      )}
                    </bdi>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>{text('Discount')}</span>
                    <bdi>
                      {formatOrderMoney(
                        isLinesDirty ? previewTotals.discount : order.discount,
                        order.currency,
                        order.currency_minor_unit
                      )}
                    </bdi>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>{text('Tax')}</span>
                    <bdi>
                      {formatOrderMoney(
                        isLinesDirty ? previewTotals.tax : order.tax,
                        order.currency,
                        order.currency_minor_unit
                      )}
                    </bdi>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>{text('Shipping')}</span>
                    <bdi>
                      {formatOrderMoney(
                        isLinesDirty ? previewTotals.shipping : order.shipping,
                        order.currency,
                        order.currency_minor_unit
                      )}
                    </bdi>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-foreground border-t border-border pt-1.5">
                    <span>{isLinesDirty ? text('Estimated total (unsaved)') : text('Total')}</span>
                    <bdi>
                      {formatOrderMoney(
                        isLinesDirty ? previewTotals.total : order.total,
                        order.currency,
                        order.currency_minor_unit
                      )}
                    </bdi>
                  </div>
                </div>
              </div>
              </LayoutRailCards>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <LayoutRailCards regions={layout.draft} regionId="sidebar" cardIds={ORDER_SIDEBAR_CARD_IDS}
                status={layout.status} onEditingChange={(dirty) => layout.setRecordDraftDirty("order-sidebar", dirty)}>
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <h2 className="text-sm font-semibold text-foreground">{text('Associations & Ownership')}</h2>

                <FormField label={text('Owner')}>
                  <Select value={ownerId} onValueChange={setOwnerId} disabled={!canModifyHeader}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">{text('Unassigned')}</SelectItem>
                      {owners.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {`${m.first_name || ''} ${m.last_name || ''}`.trim() || m.id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField label={text('Contact')}>
                  <Select value={contactId} onValueChange={setContactId} disabled={!canModifyHeader}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{text('None')}</SelectItem>
                      {order.contact?.id && !contacts.some((c) => c.id === order.contact!.id) && (
                        <SelectItem value={order.contact.id}>{order.contact.name}</SelectItem>
                      )}
                      {contacts.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {order.contact?.id && (
                    <Link
                      href={`/contacts/${order.contact.id}`}
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                    >
                      <User className="h-3 w-3" />
                      <bdi>{order.contact.name}</bdi>
                    </Link>
                  )}
                </FormField>

                <FormField label={text('Company')}>
                  <Select value={companyId} onValueChange={setCompanyId} disabled={!canModifyHeader}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{text('None')}</SelectItem>
                      {order.company?.id && !companies.some((c) => c.id === order.company!.id) && (
                        <SelectItem value={order.company.id}>{order.company.name}</SelectItem>
                      )}
                      {companies.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {order.company?.id && (
                    <Link
                      href={`/companies/${order.company.id}`}
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                    >
                      <Building2 className="h-3 w-3" />
                      <bdi>{order.company.name}</bdi>
                    </Link>
                  )}
                </FormField>

                <FormField label={text('Deal')}>
                  <Select value={dealId} onValueChange={setDealId} disabled={!canModifyHeader}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{text('None')}</SelectItem>
                      {order.deal?.id && !deals.some((d) => d.id === order.deal!.id) && (
                        <SelectItem value={order.deal.id}>{order.deal.name}</SelectItem>
                      )}
                      {deals.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {order.deal?.id && (
                    <Link
                      href={`/deals/${order.deal.id}`}
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                    >
                      <TrendingUp className="h-3 w-3" />
                      <bdi>{order.deal.name}</bdi>
                    </Link>
                  )}
                </FormField>
              </div>

              <div className="rounded-xl border border-border bg-card p-5 space-y-3 text-xs">
                <h2 className="text-sm font-semibold text-foreground">{text('Record metadata')}</h2>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{text('Closed At')}</span>
                  <span>{order.closed_at ? <CrmDateCell date={order.closed_at} language={language} /> : '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{text('Created')}</span>
                  <CrmDateCell date={order.created_at} language={language} />
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{text('Last updated')}</span>
                  <CrmDateCell date={order.updated_at} language={language} />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                <p className="font-medium text-foreground mb-1">{text('Activities & notes')}</p>
                <p>{text('Direct notes, tasks, and call logs on orders are not supported yet. Use the audit log and property history to review order changes.')}</p>
              </div>
              </LayoutRailCards>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">{text('Order audit log')}</h2>
            {auditEntries.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">{text('No audit entries recorded yet.')}</p>
            ) : (
              <div className="divide-y divide-border">
                {auditEntries.map((entry) => (
                  <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-medium text-foreground"><bdi>{entry.subcategory || entry.action}</bdi></span>
                      {entry.user_name && (
                        <span className="text-muted-foreground ms-2">
                          — <bdi>{entry.user_name}</bdi>
                        </span>
                      )}
                    </div>
                    <CrmDateCell date={entry.created_at} language={language} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <PropertyHistoryPanel
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        entityType="order"
        entityId={order.id}
        entityTitle={order.title || order.order_number || text('Order')}
        language={language}
        dir={dir}
      />

      <DeleteConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        entityLabel="order"
        entityDisplayName={order.title || order.order_number}
        onConfirm={handleDelete}
        language={language}
        dir={dir}
      />
    </div>
  )
}
