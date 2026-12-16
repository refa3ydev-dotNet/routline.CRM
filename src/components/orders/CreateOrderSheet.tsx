'use client'

import * as React from 'react'
import Link from 'next/link'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/shared/FormField'
import { DatePicker } from '@/components/shared/date-picker'
import { DynamicFormLayoutField } from '@/components/crm/DynamicFormLayoutField'
import {
  fieldDisplayLabel,
  formatRequiredLayoutFieldError,
  useConfiguredLayoutState,
} from '@/components/crm/ConfiguredLayoutCommonFields'
import { CreateFormLayoutAlerts, CreateFormLayoutGate } from '@/components/crm/CreateFormLayoutBanner'
import { buildLayoutCreatePayload } from '@/components/crm/form-layout-utils'
import { useAuth } from '@/hooks/use-auth'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { displayDir, displayText } from '@/lib/application-i18n'
import { ORDER_STAGE_OPTIONS, ORDER_STATUS_OPTIONS } from '@/lib/field-configs/orders'
import { estimateOrderPreview, formatOrderMoney } from '@/lib/order-format'
import { serviceErrorText } from '@/lib/service-error'
import { cn } from '@/lib/utils'
import { accountDefaultsService } from '@/services/account-defaults'
import { authService } from '@/services/auth'
import { companiesService } from '@/services/companies'
import { contactsService } from '@/services/contacts'
import { currenciesService, type CurrencyCatalogItem } from '@/services/currencies'
import { dealsService } from '@/services/deals'
import { ordersService } from '@/services/orders'
import { productsService } from '@/services/products'
import type { Order, Product } from '@/lib/types/crm'
import type { FormLayoutField } from '@/services/form-layouts'

interface DraftLineItem {
  product_id: string
  name: string
  sku: string
  description: string
  quantity: number
  unit_price: number
  discount_percent: number
  tax_rate: number
}

interface DraftLineItemErrors {
  name?: string
  quantity?: string
  unit_price?: string
  discount_percent?: string
  tax_rate?: string
}

interface CreateOrderSheetProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: (order?: Order) => void
  defaultContactId?: string
  defaultCompanyId?: string
  defaultDealId?: string
}

function emptyLine(): DraftLineItem {
  return {
    product_id: '',
    name: '',
    sku: '',
    description: '',
    quantity: 1,
    unit_price: 0,
    discount_percent: 0,
    tax_rate: 0,
  }
}

export function CreateOrderSheet({
  isOpen,
  onClose,
  onCreated,
  defaultContactId = '',
  defaultCompanyId = '',
  defaultDealId = '',
}: CreateOrderSheetProps) {
  const { workspaceId } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (key: string, params?: Record<string, string | number>) =>
      displayText({ language }, key, params),
    [language]
  )
  const resolvedDir = displayDir({ language, dir })

  const {
    layout,
    values,
    setValues,
    setFieldValue,
    fieldErrors,
    setFieldErrors,
    submitError,
    setSubmitError,
    resetFormState,
    validateFields,
  } = useConfiguredLayoutState('order', {
    title: '',
    status: 'draft',
    stage: 'new',
    currency: 'USD',
    discount: 0,
    shipping: 0,
    contact_id: defaultContactId,
    company_id: defaultCompanyId,
    deal_id: defaultDealId,
  })

  const [loading, setLoading] = React.useState(false)
  const [lineItems, setLineItems] = React.useState<DraftLineItem[]>([emptyLine()])
  const [lineItemErrors, setLineItemErrors] = React.useState<Record<number, DraftLineItemErrors>>({})
  const [currencies, setCurrencies] = React.useState<CurrencyCatalogItem[]>([])
  const [products, setProducts] = React.useState<Product[]>([])
  const [contacts, setContacts] = React.useState<Array<{ id: string; label: string }>>([])
  const [companies, setCompanies] = React.useState<Array<{ id: string; label: string }>>([])
  const [deals, setDeals] = React.useState<Array<{ id: string; label: string }>>([])
  const [members, setMembers] = React.useState<Array<{ id: string; label: string }>>([])

  React.useEffect(() => {
    if (!isOpen || !workspaceId) return
    const controller = new AbortController()

    void (async () => {
      await Promise.resolve()
      if (controller.signal.aborted) return
      setValues((prev) => ({
        ...prev,
        contact_id: prev.contact_id || defaultContactId,
        company_id: prev.company_id || defaultCompanyId,
        deal_id: prev.deal_id || defaultDealId,
      }))

      const [
        defaultsRes,
        currencyRes,
        productsRes,
        contactsRes,
        companiesRes,
        dealsRes,
        membersRes,
      ] = await Promise.allSettled([
        accountDefaultsService.get(),
        currenciesService.list(),
        productsService.getAll({ baseView: 'active' }, { limit: 100, signal: controller.signal }),
        contactsService.getAll({ workspace_id: workspaceId, limit: 50 }),
        companiesService.getAll({ workspace_id: workspaceId, limit: 50 }),
        dealsService.getAll({}, { limit: 50, signal: controller.signal }),
        authService.listProfiles(workspaceId),
      ])

      if (controller.signal.aborted) return

      if (defaultsRes.status === 'fulfilled' && defaultsRes.value?.currency) {
        const defaultCur = defaultsRes.value.currency
        setValues((prev) => ({ ...prev, currency: defaultCur }))
      }
      if (currencyRes.status === 'fulfilled') setCurrencies(currencyRes.value)
      if (productsRes.status === 'fulfilled' && !productsRes.value.error) {
        setProducts(productsRes.value.data)
      } else {
        setProducts([])
      }
      if (contactsRes.status === 'fulfilled' && !contactsRes.value.error) {
        setContacts(
          contactsRes.value.data.map((c) => ({
            id: c.id,
            label: `${c.first_name ?? ''} ${c.last_name ?? ''}`.trim() || c.email || c.id,
          }))
        )
      }
      if (companiesRes.status === 'fulfilled' && !companiesRes.value.error) {
        setCompanies(companiesRes.value.data.map((c) => ({ id: c.id, label: c.name })))
      }
      if (dealsRes.status === 'fulfilled' && !dealsRes.value.error) {
        setDeals(dealsRes.value.data.map((d) => ({ id: d.id, label: d.title || d.id })))
      }
      if (membersRes.status === 'fulfilled' && !membersRes.value.error && membersRes.value.data) {
        setMembers(
          membersRes.value.data.map((m) => ({
            id: m.id,
            label: `${m.first_name ?? ''} ${m.last_name ?? ''}`.trim() || m.id,
          }))
        )
      }
    })()

    return () => controller.abort()
  }, [isOpen, workspaceId, defaultContactId, defaultCompanyId, defaultDealId, setValues])

  const currency = typeof values.currency === 'string' && values.currency ? values.currency : 'USD'
  const discount = Number(values.discount) || 0
  const shipping = Number(values.shipping) || 0

  const preview = React.useMemo(
    () => estimateOrderPreview(lineItems, discount, shipping, currency),
    [lineItems, discount, shipping, currency]
  )

  const addLine = () => setLineItems((prev) => [...prev, emptyLine()])
  const removeLine = (index: number) => {
    setLineItems((prev) => prev.filter((_, idx) => idx !== index))
    setLineItemErrors({})
  }

  const updateLine = (index: number, patch: Partial<DraftLineItem>) => {
    setLineItems((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)))
    setLineItemErrors((prev) => {
      const existing = prev[index]
      if (!existing) return prev
      const nextRow: DraftLineItemErrors = { ...existing }
      for (const key of Object.keys(patch)) {
        if (key in nextRow) {
          delete nextRow[key as keyof DraftLineItemErrors]
        }
      }
      const copy = { ...prev }
      if (Object.keys(nextRow).length === 0) delete copy[index]
      else copy[index] = nextRow
      return copy
    })
  }

  const handleProductPick = (index: number, productId: string) => {
    if (!productId || productId === '__manual__') {
      updateLine(index, { product_id: '' })
      return
    }
    const product = products.find((p) => p.id === productId)
    if (!product) return
    updateLine(index, {
      product_id: product.id,
      name: product.name,
      sku: product.sku || '',
      unit_price: Number(product.unit_price ?? 0),
    })
  }

  const resetForm = () => {
    resetFormState({
      title: '',
      status: 'draft',
      stage: 'new',
      currency,
      discount: 0,
      shipping: 0,
      contact_id: defaultContactId,
      company_id: defaultCompanyId,
      deal_id: defaultDealId,
    })
    setLineItems([emptyLine()])
    setLineItemErrors({})
  }

  const getFieldValueForSubmit = (field: FormLayoutField): unknown => {
    if (field.id === 'line_items') {
      const activeLines = lineItems.filter((li) => li.name.trim() || li.product_id)
      return activeLines.length > 0
        ? activeLines.map((li, idx) => ({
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
        : undefined
    }
    return values[field.id]
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!workspaceId || layout.loading || layout.loadError) return

    const ok = validateFields((field) => formatRequiredLayoutFieldError('order', field, language))
    const extraErrors: Record<string, string> = {}
    const parsedDiscount = values.discount === undefined || values.discount === '' ? 0 : Number(values.discount)
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0) {
      extraErrors.discount = text('Order discount must be 0 or greater')
    }
    const parsedShipping = values.shipping === undefined || values.shipping === '' ? 0 : Number(values.shipping)
    if (!Number.isFinite(parsedShipping) || parsedShipping < 0) {
      extraErrors.shipping = text('Shipping cost must be 0 or greater')
    }

    const nextLineErrors: Record<number, DraftLineItemErrors> = {}
    lineItems.forEach((li, idx) => {
      const hasAnyValue =
        Boolean(li.name.trim()) ||
        Boolean(li.product_id) ||
        Boolean(li.sku.trim()) ||
        li.unit_price !== 0 ||
        li.discount_percent !== 0 ||
        li.tax_rate !== 0 ||
        li.quantity !== 1
      if (!hasAnyValue) return

      const rowErr: DraftLineItemErrors = {}
      if (!li.name.trim()) {
        rowErr.name = text('Item name is required')
      }
      if (!Number.isFinite(li.quantity) || li.quantity <= 0) {
        rowErr.quantity = text('Line item quantity must be greater than 0')
      }
      if (!Number.isFinite(li.unit_price) || li.unit_price < 0) {
        rowErr.unit_price = text('Unit price must be 0 or greater')
      }
      if (!Number.isFinite(li.discount_percent) || li.discount_percent < 0 || li.discount_percent > 100) {
        rowErr.discount_percent = text('Discount must be between 0 and 100')
      }
      if (!Number.isFinite(li.tax_rate) || li.tax_rate < 0 || li.tax_rate > 100) {
        rowErr.tax_rate = text('Tax rate must be between 0 and 100')
      }
      if (Object.keys(rowErr).length > 0) {
        nextLineErrors[idx] = rowErr
      }
    })

    if (Object.keys(extraErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...extraErrors }))
    }
    setLineItemErrors(nextLineErrors)

    if (!ok || Object.keys(extraErrors).length > 0 || Object.keys(nextLineErrors).length > 0) {
      if (!String(values.title ?? '').trim()) {
        toast.error(text('Order name is required'))
      } else if (Object.keys(nextLineErrors).length > 0) {
        const firstRowErr = Object.values(nextLineErrors)[0]
        const firstMsg = Object.values(firstRowErr)[0]
        if (firstMsg) toast.error(firstMsg)
      }
      return
    }

    setLoading(true)
    setSubmitError(null)
    try {
      const payload = buildLayoutCreatePayload(
        layout.formFields,
        (field) => getFieldValueForSubmit(field),
        {
          form_layout_version: layout.version ?? undefined,
        }
      )

      const res = await ordersService.create(
        payload as unknown as Parameters<typeof ordersService.create>[0]
      )
      if (res.error || !res.data) {
        if (res.error?.code === 'form_layout_changed') {
          layout.applyLatestLayout()
          setSubmitError(res.error)
          return
        }
        if (res.error) setSubmitError(res.error)
        toast.error(
          serviceErrorText(language, res.error, text('Failed to create order')) ||
            text('Failed to create order')
        )
        return
      }

      toast.success(text('Order created successfully'))
      resetForm()
      onCreated?.(res.data)
      onClose()
    } finally {
      setLoading(false)
    }
  }

  const renderOrderField = (field: FormLayoutField) => {
    if (field.supported === false) return null
    const value = values[field.id]
    const error = fieldErrors[field.id]
    const required = Boolean(field.required || field.locked_required)
    const label = fieldDisplayLabel(field, language)

    if (field.id === 'title') {
      return (
        <FormField key={field.id} label={label} htmlFor="order-title" required={required} error={error}>
          <Input
            id="order-title"
            aria-invalid={Boolean(error) || undefined}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setFieldValue('title', e.target.value)}
            placeholder={text('e.g. Annual Enterprise License')}
          />
        </FormField>
      )
    }

    if (field.id === 'status') {
      const strVal = typeof value === 'string' ? value : 'draft'
      return (
        <FormField key={field.id} label={label} htmlFor="order-status" required={required} error={error}>
          <Select value={strVal} onValueChange={(next) => setFieldValue('status', next)}>
            <SelectTrigger
              id="order-status"
              aria-invalid={Boolean(error) || undefined}
              className={cn(error && 'border-destructive focus:ring-destructive/20')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {language === 'ar' ? opt.labelAr : opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === 'stage') {
      const strVal = typeof value === 'string' ? value : 'new'
      return (
        <FormField key={field.id} label={label} htmlFor="order-stage" required={required} error={error}>
          <Select value={strVal} onValueChange={(next) => setFieldValue('stage', next)}>
            <SelectTrigger
              id="order-stage"
              aria-invalid={Boolean(error) || undefined}
              className={cn(error && 'border-destructive focus:ring-destructive/20')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORDER_STAGE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {language === 'ar' ? opt.labelAr : opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === 'currency') {
      return (
        <FormField key={field.id} label={label} htmlFor="order-currency" required={required} error={error}>
          <Select value={currency} onValueChange={(next) => setFieldValue('currency', next)}>
            <SelectTrigger
              id="order-currency"
              aria-invalid={Boolean(error) || undefined}
              className={cn(error && 'border-destructive focus:ring-destructive/20')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(currencies.length > 0 ? currencies : [{ code: currency, name: currency, symbol: currency }]).map(
                (c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === 'order_date' || field.id === 'due_date') {
      return (
        <FormField key={field.id} label={label} htmlFor={field.id} required={required} error={error}>
          <DatePicker
            dir={resolvedDir}
            invalid={Boolean(error)}
            value={typeof value === 'string' ? value : ''}
            onChange={(next) => setFieldValue(field.id, next)}
          />
        </FormField>
      )
    }

    if (field.id === 'owner_id') {
      const strVal = typeof value === 'string' && value ? value : '__none__'
      return (
        <FormField key={field.id} label={label} htmlFor="order-owner" required={required} error={error}>
          <Select
            value={strVal}
            onValueChange={(next) => setFieldValue('owner_id', next === '__none__' ? '' : next)}
          >
            <SelectTrigger
              id="order-owner"
              aria-invalid={Boolean(error) || undefined}
              className={cn(error && 'border-destructive focus:ring-destructive/20')}
            >
              <SelectValue placeholder={text('Select owner')} />
            </SelectTrigger>
            <SelectContent>
              {!required && <SelectItem value="__none__">{text('Unassigned')}</SelectItem>}
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  <bdi>{m.label}</bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === 'contact_id' || field.id === 'company_id' || field.id === 'deal_id') {
      const list = field.id === 'contact_id' ? contacts : field.id === 'company_id' ? companies : deals
      const noneLabel =
        field.id === 'contact_id' ? 'No contact' : field.id === 'company_id' ? 'No company' : 'No deal'
      const strVal = typeof value === 'string' && value ? value : '__none__'
      return (
        <FormField key={field.id} label={label} htmlFor={field.id} required={required} error={error}>
          <Select
            value={strVal}
            onValueChange={(next) => setFieldValue(field.id, next === '__none__' ? '' : next)}
          >
            <SelectTrigger
              id={field.id}
              aria-invalid={Boolean(error) || undefined}
              className={cn(error && 'border-destructive focus:ring-destructive/20')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {!required && <SelectItem value="__none__">{text(noneLabel)}</SelectItem>}
              {list.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  <bdi>{opt.label}</bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )
    }

    if (field.id === 'line_items') {
      return (
        <div key="line_items" className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-semibold">
              {label}
              {required && <span className="text-destructive ms-1">*</span>}
            </Label>
            <Button type="button" variant="outline" size="sm" onClick={addLine} className="h-7 text-xs">
              <Plus className="h-3.5 w-3.5 me-1" />
              {text('Add item')}
            </Button>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}

          {lineItems.map((item, idx) => {
            const rowErr = lineItemErrors[idx]
            const hasRowErr = Boolean(rowErr && Object.keys(rowErr).length > 0)
            return (
            <div
              key={idx}
              className={cn(
                'p-3 rounded-lg bg-muted/30 border space-y-2.5',
                hasRowErr ? 'border-destructive/60 bg-destructive/5' : 'border-border'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {text('Item')} #{idx + 1}
                </span>
                {lineItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(idx)}
                    aria-label={text('Remove item')}
                    className="text-muted-foreground hover:text-destructive p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {products.length > 0 && (
                <Select
                  value={item.product_id || '__manual__'}
                  onValueChange={(v) => handleProductPick(idx, v)}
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
                <div className="space-y-1">
                  <Input
                    aria-invalid={Boolean(rowErr?.name) || undefined}
                    value={item.name}
                    onChange={(e) => updateLine(idx, { name: e.target.value })}
                    placeholder={text('Item name')}
                    className="h-8 text-xs"
                  />
                  {rowErr?.name && <p role="alert" className="text-[11px] text-destructive">{rowErr.name}</p>}
                </div>
                <Input
                  value={item.sku}
                  onChange={(e) => updateLine(idx, { sku: e.target.value })}
                  placeholder={text('SKU (optional)')}
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="space-y-1">
                  <Label className="text-[10.5px] text-muted-foreground">{text('Quantity')}</Label>
                  <Input
                    type="number"
                    min="0.0001"
                    step="any"
                    aria-invalid={Boolean(rowErr?.quantity) || undefined}
                    value={item.quantity}
                    onChange={(e) => updateLine(idx, { quantity: e.target.value === '' ? 0 : Number(e.target.value) })}
                    className="h-8 text-xs"
                  />
                  {rowErr?.quantity && <p role="alert" className="text-[11px] text-destructive">{rowErr.quantity}</p>}
                </div>
                <div className="space-y-1">
                  <Label className="text-[10.5px] text-muted-foreground">{text('Unit price')}</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    aria-invalid={Boolean(rowErr?.unit_price) || undefined}
                    value={item.unit_price}
                    onChange={(e) => updateLine(idx, { unit_price: e.target.value === '' ? 0 : Number(e.target.value) })}
                    className="h-8 text-xs"
                  />
                  {rowErr?.unit_price && <p role="alert" className="text-[11px] text-destructive">{rowErr.unit_price}</p>}
                </div>
                <div className="space-y-1">
                  <Label className="text-[10.5px] text-muted-foreground">{text('Discount (%)')}</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    aria-invalid={Boolean(rowErr?.discount_percent) || undefined}
                    value={item.discount_percent}
                    onChange={(e) =>
                      updateLine(idx, { discount_percent: e.target.value === '' ? 0 : Number(e.target.value) })
                    }
                    className="h-8 text-xs"
                  />
                  {rowErr?.discount_percent && (
                    <p role="alert" className="text-[11px] text-destructive">{rowErr.discount_percent}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label className="text-[10.5px] text-muted-foreground">{text('Tax (%)')}</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    aria-invalid={Boolean(rowErr?.tax_rate) || undefined}
                    value={item.tax_rate}
                    onChange={(e) => updateLine(idx, { tax_rate: e.target.value === '' ? 0 : Number(e.target.value) })}
                    className="h-8 text-xs"
                  />
                  {rowErr?.tax_rate && <p role="alert" className="text-[11px] text-destructive">{rowErr.tax_rate}</p>}
                </div>
              </div>
            </div>
            )
          })}

          <div className="rounded-md bg-muted/40 border border-border p-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>{text('Estimated subtotal')}</span>
              <bdi>{formatOrderMoney(preview.subtotal, currency, preview.minorUnit)}</bdi>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>{text('Estimated tax')}</span>
              <bdi>{formatOrderMoney(preview.tax, currency, preview.minorUnit)}</bdi>
            </div>
            <div className="flex justify-between font-semibold text-foreground border-t border-border pt-1.5">
              <span>{text('Estimated total (finalized by server)')}</span>
              <bdi>{formatOrderMoney(preview.total, currency, preview.minorUnit)}</bdi>
            </div>
          </div>
        </div>
      )
    }

    if (field.id === 'order_description' || field.payload_key === 'notes') {
      return (
        <FormField key={field.id} label={label} htmlFor="order-notes" required={required} error={error}>
          <Textarea
            id="order-notes"
            aria-invalid={Boolean(error) || undefined}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setFieldValue(field.id, e.target.value)}
            rows={2}
            className="text-xs"
          />
        </FormField>
      )
    }

    return (
      <DynamicFormLayoutField
        key={field.id}
        field={field}
        value={value}
        onChange={(next) => setFieldValue(field.id, next)}
        error={error}
        language={language}
        dir={resolvedDir}
      />
    )
  }

  const canSubmit = Boolean(workspaceId) && !layout.loading && !layout.loadError && !loading

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && !loading && onClose()}>
      <SheetContent
        side={resolvedDir === 'rtl' ? 'left' : 'right'}
        dir={resolvedDir}
        lang={language}
        className="w-full sm:max-w-[540px] flex flex-col p-0 gap-0 bg-card border-border overflow-hidden text-start"
      >
        <SheetHeader className="px-6 py-4 bg-muted/40 border-b border-border shrink-0 flex-row items-center justify-between space-y-0">
          <SheetTitle>{text('Create order')}</SheetTitle>
          {layout.canManage && (
            <Link
              href="/orders/settings/form"
              onClick={onClose}
              className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
            >
              {text('Edit form')} <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </SheetHeader>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <CreateFormLayoutGate
            loading={layout.loading}
            loadError={layout.loadError}
            onRetry={layout.retry}
            language={language}
          >
            <CreateFormLayoutAlerts
              layoutChanged={layout.layoutChanged}
              submitError={submitError}
              onReviewChanges={() => {
                layout.applyLatestLayout()
                setSubmitError(null)
              }}
              language={language}
            />

            {layout.formFields.map(renderOrderField)}
          </CreateFormLayoutGate>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              {text('Cancel')}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {loading ? text('Creating...') : text('Create order')}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
