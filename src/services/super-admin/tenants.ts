import { api } from '@/lib/api'
import {
  assertRealMode,
  requireIfMatch,
  unwrapData,
  unwrapPage,
  type PlatformPageResult,
} from './_client'

export type TenantPlan = 'starter' | 'pro' | 'enterprise'
export type TenantStatus = 'active' | 'trial' | 'suspended' | 'churned'
export type BillingCurrency = 'EGP' | 'USD'

export interface PlatformTenantDto {
  id: string
  company_name: string
  workspace_status: string
  status: TenantStatus
  plan: TenantPlan
  user_limit: number
  current_user_count: number
  monthly_price: number
  currency: BillingCurrency
  trial_end_date: string | null
  suspended_reason: string | null
  admin_full_name: string
  admin_email: string
  admin_phone: string | null
  created_at: string
  updated_at: string
  version: string
}

export interface PlatformTenantListParams {
  q?: string
  status?: string
  plan?: string
  sort?: string
  dir?: 'asc' | 'desc'
  page?: number
  limit?: number
}

export interface CreatePlatformTenantInput {
  company_name: string
  admin_full_name: string
  admin_email: string
  admin_phone?: string | null
  admin_password?: string | null
  plan: TenantPlan
  user_limit: number
  status: TenantStatus
  trial_end_date?: string | null
  currency?: BillingCurrency
  monthly_price?: number | null
}

export interface UpdatePlatformTenantInput {
  plan: TenantPlan
  user_limit: number
  status: TenantStatus
  trial_end_date?: string | null
  suspended_reason?: string | null
  currency?: BillingCurrency | null
  monthly_price?: number | null
}

export const superAdminTenantsService = {
  async list(
    params: PlatformTenantListParams = {},
    signal?: AbortSignal
  ): Promise<PlatformPageResult<PlatformTenantDto>> {
    assertRealMode()
    const res = await api.get<{
      data: PlatformTenantDto[]
      meta: PlatformPageResult<PlatformTenantDto>['meta']
    }>('/admin/tenants', { ...params }, { signal })
    return unwrapPage(res, 'Could not load tenants.')
  },

  async get(id: string, signal?: AbortSignal): Promise<PlatformTenantDto> {
    assertRealMode()
    const res = await api.get<{ data: PlatformTenantDto }>(`/admin/tenants/${id}`, undefined, { signal })
    return unwrapData(res, 'Could not load tenant details.')
  },

  async create(input: CreatePlatformTenantInput): Promise<PlatformTenantDto> {
    assertRealMode()
    const res = await api.post<{ data: PlatformTenantDto }>('/admin/tenants', input)
    return unwrapData(res, 'Could not create tenant.')
  },

  async update(
    id: string,
    input: UpdatePlatformTenantInput,
    versionOrEtag: string
  ): Promise<PlatformTenantDto> {
    assertRealMode()
    const ifMatch = requireIfMatch(versionOrEtag)
    const res = await api.patch<{ data: PlatformTenantDto }>(`/admin/tenants/${id}`, input, { ifMatch })
    return unwrapData(res, 'Could not update tenant.')
  },
}
