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
  const removeLine = (index: number) => setLineItems((prev) => prev.filter((_, idx) => idx !== index))

  const updateLine = (index: number, patch: Partial<DraftLineItem>) => {
    setLineItems((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)))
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
    if (!ok) {
      if (!String(values.title ?? '').trim()) {
        toast.error(text('Order name is required'))
      }
      return
    }

    const activeLines = lineItems.filter((li) => li.name.trim() || li.product_id)
    for (const li of activeLines) {
      if (!(Number(li.quantity) > 0)) {
        toast.error(text('Line item quantity must be greater than 0'))
        return
      }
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
            <SelectTrigger id="order-status">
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
            <SelectTrigger id="order-stage">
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
            <SelectTrigger id="order-currency">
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
            <SelectTrigger id="order-owner">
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
            <SelectTrigger id={field.id}>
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

          {lineItems.map((item, idx) => (
            <div key={idx} className="p-3 rounded-lg bg-muted/30 border border-border space-y-2.5">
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
                <Input
                  value={item.name}
                  onChange={(e) => updateLine(idx, { name: e.target.value })}
                  placeholder={text('Item name')}
                  className="h-8 text-xs"
                />
                <Input
                  value={item.sku}
                  onChange={(e) => updateLine(idx, { sku: e.target.value })}
                  placeholder={text('SKU (optional)')}
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <Label className="text-[10.5px] text-muted-foreground">{text('Quantity')}</Label>
                  <Input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={item.quantity}
                    onChange={(e) => updateLine(idx, { quantity: Number(e.target.value) || 0 })}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10.5px] text-muted-foreground">{text('Unit price')}</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={item.unit_price}
                    onChange={(e) => updateLine(idx, { unit_price: Number(e.target.value) || 0 })}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10.5px] text-muted-foreground">{text('Discount (%)')}</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={item.discount_percent}
                    onChange={(e) =>
                      updateLine(idx, { discount_percent: Number(e.target.value) || 0 })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10.5px] text-muted-foreground">{text('Tax (%)')}</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={item.tax_rate}
                    onChange={(e) => updateLine(idx, { tax_rate: Number(e.target.value) || 0 })}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}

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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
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
