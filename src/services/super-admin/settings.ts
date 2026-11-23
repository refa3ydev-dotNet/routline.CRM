import { api } from '@/lib/api'
import {
  assertRealMode,
  formatIfMatch,
  requireIfMatch,
  unwrapData,
  unwrapVoid,
} from './_client'
import type { TenantPlan } from './tenants'

export type EmailTemplateCode =
  | 'welcome'
  | 'invoice_receipt'
  | 'password_reset'
  | 'trial_ending'
  | 'account_suspended'

export interface PlatformGeneralSettingsDto {
  platform_name: string
  support_email: string
  default_trial_days: number
  default_plan_code: TenantPlan
  updated_at: string
  version: string
}

export interface UpdatePlatformGeneralSettingsInput {
  platform_name: string
  support_email: string
  default_trial_days: number
  default_plan_code: TenantPlan
}

export interface PlatformEmailTemplateDto {
  code: EmailTemplateCode
  name: string
  subject: string
  body: string
  placeholders: string[]
  source: 'default' | 'override' | string
  updated_at: string | null
  version: string | null
}

export interface UpdatePlatformEmailTemplateInput {
  subject: string
  body: string
}

export interface PlatformApiKeyDto {
  id: string
  name: string
  key_prefix: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
  status: 'active' | 'revoked'
}

export interface CreatedPlatformApiKeyDto {
  key: PlatformApiKeyDto
  full_key: string
}

export interface PlatformWebhookDto {
  id: string
  endpoint_url: string
  events: string[]
  is_active: boolean
  last_triggered_at: string | null
  created_at: string
  updated_at: string
  version: string
}

export interface CreatePlatformWebhookInput {
  endpoint_url: string
  events: string[]
}

export interface UpdatePlatformWebhookInput {
  endpoint_url?: string
  events?: string[]
  is_active?: boolean
}

export interface PlatformPlanDefinitionDto {
  code: TenantPlan
  name: string
  default_seat_limit: number
  default_monthly_usd: number
  default_monthly_egp: number
}

export interface PlatformSettingsOverviewDto {
  general: PlatformGeneralSettingsDto
  email_templates: PlatformEmailTemplateDto[]
  api_keys: PlatformApiKeyDto[]
  webhooks: PlatformWebhookDto[]
  available_webhook_events: string[]
  plans: PlatformPlanDefinitionDto[]
}

export const superAdminSettingsService = {
  async getOverview(signal?: AbortSignal): Promise<PlatformSettingsOverviewDto> {
    assertRealMode()
    const res = await api.get<{ data: PlatformSettingsOverviewDto }>('/admin/settings', undefined, { signal })
    return unwrapData(res, 'Could not load platform settings.')
  },

  async updateGeneral(
    input: UpdatePlatformGeneralSettingsInput,
    versionOrEtag: string
  ): Promise<PlatformGeneralSettingsDto> {
    assertRealMode()
    const ifMatch = requireIfMatch(versionOrEtag)
    const res = await api.put<{ data: PlatformGeneralSettingsDto }>('/admin/settings', input, { ifMatch })
    return unwrapData(res, 'Could not save general settings.')
  },

  async updateEmailTemplate(
    code: EmailTemplateCode | string,
    input: UpdatePlatformEmailTemplateInput,
    versionOrEtag?: string | null
  ): Promise<PlatformEmailTemplateDto> {
    assertRealMode()
    const formatted = formatIfMatch(versionOrEtag)
    const res = await api.put<{ data: PlatformEmailTemplateDto }>(
      `/admin/settings/email-templates/${encodeURIComponent(code)}`,
      input,
      formatted ? { ifMatch: formatted } : undefined
    )
    return unwrapData(res, 'Could not save email template.')
  },

  async createApiKey(name: string): Promise<CreatedPlatformApiKeyDto> {
    assertRealMode()
    const res = await api.post<{ data: CreatedPlatformApiKeyDto }>('/admin/settings/api-keys', { name })
    return unwrapData(res, 'Could not create API key.')
  },

  async revokeApiKey(id: string): Promise<void> {
    assertRealMode()
    const res = await api.delete(`/admin/settings/api-keys/${id}`)
    unwrapVoid(res, 'Could not revoke API key.')
  },

  async createWebhook(input: CreatePlatformWebhookInput): Promise<PlatformWebhookDto> {
    assertRealMode()
    const res = await api.post<{ data: PlatformWebhookDto }>('/admin/settings/webhooks', input)
    return unwrapData(res, 'Could not create webhook.')
  },

  async updateWebhook(
    id: string,
    input: UpdatePlatformWebhookInput,
    versionOrEtag: string
  ): Promise<PlatformWebhookDto> {
    assertRealMode()
    const ifMatch = requireIfMatch(versionOrEtag)
    const res = await api.patch<{ data: PlatformWebhookDto }>(
      `/admin/settings/webhooks/${id}`,
      input,
      { ifMatch }
    )
    return unwrapData(res, 'Could not update webhook.')
  },

  async deleteWebhook(id: string, versionOrEtag: string): Promise<void> {
    assertRealMode()
    const ifMatch = requireIfMatch(versionOrEtag)
    const res = await api.delete(`/admin/settings/webhooks/${id}`, { ifMatch })
    unwrapVoid(res, 'Could not delete webhook.')
  },
}
