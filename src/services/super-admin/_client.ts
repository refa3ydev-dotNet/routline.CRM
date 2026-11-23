import { api, type ApiResponse } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import { thrownServiceError } from '@/lib/service-error'

export interface PlatformPaginationMeta {
  page: number
  limit: number
  total: number
}

export interface PlatformPageResult<T> {
  data: T[]
  meta: PlatformPaginationMeta
}

export interface PlatformActorDto {
  user_id: string
  session_id: string
  email: string
  full_name: string
  is_platform_admin: boolean
}

export function assertRealMode(): void {
  if (isMockMode) {
    throw thrownServiceError(
      'Super Admin API is unavailable in mock mode.',
      503,
      'super_admin_mock_unavailable'
    )
  }
}

export function formatIfMatch(versionOrEtag?: string | null): string | undefined {
  const trimmed = versionOrEtag?.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith('"') || trimmed.startsWith('W/"')) return trimmed
  return `"${trimmed}"`
}

export function requireIfMatch(versionOrEtag?: string | null): string {
  const formatted = formatIfMatch(versionOrEtag)
  if (!formatted) {
    throw thrownServiceError(
      'Reload this record before saving or deleting it.',
      428,
      'version_required'
    )
  }
  return formatted
}

export function unwrapData<T>(
  response: ApiResponse<{ data: T }>,
  fallbackMessage = 'Unable to load platform data.'
): T {
  if (response.error) {
    throw thrownServiceError(response.error, response.status, response.code)
  }
  if (!response.data || response.data.data === undefined || response.data.data === null) {
    throw thrownServiceError(fallbackMessage, response.status ?? 502, response.code)
  }
  return response.data.data
}

export function unwrapVoid(
  response: ApiResponse<unknown>,
  fallbackMessage = 'Unable to complete platform request.'
): void {
  if (response.error) {
    throw thrownServiceError(response.error, response.status, response.code)
  }
}

export function unwrapPage<T>(
  response: ApiResponse<{ data: T[]; meta: PlatformPaginationMeta }>,
  fallbackMessage = 'Unable to load platform data.'
): PlatformPageResult<T> {
  if (response.error) {
    throw thrownServiceError(response.error, response.status, response.code)
  }
  if (!response.data || !Array.isArray(response.data.data) || !response.data.meta) {
    throw thrownServiceError(fallbackMessage, response.status ?? 502, response.code)
  }
  return {
    data: response.data.data,
    meta: response.data.meta,
  }
}

export async function getPlatformAccess(signal?: AbortSignal): Promise<PlatformActorDto> {
  assertRealMode()
  const res = await api.get<{ data: PlatformActorDto }>('/admin/access', undefined, { signal })
  return unwrapData(res, 'Unable to verify platform administrator access.')
}
