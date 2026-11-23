import { api } from '@/lib/api'
import {
  assertRealMode,
  requireIfMatch,
  unwrapData,
  unwrapPage,
  type PlatformPageResult,
} from './_client'
import type { BillingCurrency, TenantPlan } from './tenants'

export type InvoiceStatus = 'pending' | 'paid' | 'overdue' | 'void'

export interface CurrencyRevenueSummaryDto {
  currency: BillingCurrency
  mrr: number
  arr: number
  active_tenant_count: number
  avg_revenue_per_tenant: number
}

export interface PlanDistributionItemDto {
  plan: TenantPlan | string
  label: string
  count: number
}

export interface RevenueTrendPointDto {
  month: string
  mrr: number
}

export interface CurrencyRevenueTrendSeriesDto {
  currency: BillingCurrency
  points: RevenueTrendPointDto[]
}

export interface PlatformBillingSummaryDto {
  currency_totals: CurrencyRevenueSummaryDto[]
  overdue_invoice_count: number
  plan_distribution: PlanDistributionItemDto[]
  revenue_trend_by_currency: CurrencyRevenueTrendSeriesDto[]
}

export interface PlatformInvoiceDto {
  id: string
  invoice_number: string
  workspace_id: string
  tenant_name: string
  amount: number
  currency: BillingCurrency
  status: InvoiceStatus
  issued_date: string
  due_date: string
  paid_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  version: string
}

export interface PlatformInvoiceListParams {
  q?: string
  status?: string
  currency?: string
  workspace_id?: string
  page?: number
  limit?: number
}

export interface CreatePlatformInvoiceInput {
  workspace_id: string
  amount: number
  currency: BillingCurrency
  issued_date: string
  due_date: string
  paid_date?: string | null
  notes?: string | null
}

export const superAdminBillingService = {
  async summary(signal?: AbortSignal): Promise<PlatformBillingSummaryDto> {
    assertRealMode()
    const res = await api.get<{ data: PlatformBillingSummaryDto }>('/admin/billing/summary', undefined, { signal })
    return unwrapData(res, 'Could not load billing summary.')
  },

  async listInvoices(
    params: PlatformInvoiceListParams = {},
    signal?: AbortSignal
  ): Promise<PlatformPageResult<PlatformInvoiceDto>> {
    assertRealMode()
    const res = await api.get<{
      data: PlatformInvoiceDto[]
      meta: PlatformPageResult<PlatformInvoiceDto>['meta']
    }>('/admin/billing/invoices', { ...params }, { signal })
    return unwrapPage(res, 'Could not load invoices.')
  },

  async createInvoice(input: CreatePlatformInvoiceInput): Promise<PlatformInvoiceDto> {
    assertRealMode()
    const res = await api.post<{ data: PlatformInvoiceDto }>('/admin/billing/invoices', input)
    return unwrapData(res, 'Could not create invoice.')
  },

  async markInvoicePaid(
    id: string,
    versionOrEtag: string,
    paidDate?: string | null
  ): Promise<PlatformInvoiceDto> {
    assertRealMode()
    const ifMatch = requireIfMatch(versionOrEtag)
    const res = await api.post<{ data: PlatformInvoiceDto }>(
      `/admin/billing/invoices/${id}/mark-paid`,
      paidDate ? { paid_date: paidDate } : {},
      { ifMatch }
    )
    return unwrapData(res, 'Could not mark invoice as paid.')
  },
}
