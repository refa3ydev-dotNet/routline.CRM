import type { ServiceErrorDetails } from '@/lib/types/crm'
interface ApiResult<T> { data: T | null; error: string | null; status?: number; code?: string; etag?: string; details?: ServiceErrorDetails }
type Params = Record<string, string | number | boolean | null | undefined>
/** A caller-owned If-Match tag; the transport never rewrites it. */
export interface RequestOptions { ifMatch?: string; signal?: AbortSignal }
interface Tokens { access_token: string; expires_at: string; token_type: string }
const baseUrl = (process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/$/, '')
const anonymousPaths = new Set(['/auth/csrf', '/auth/login', '/auth/register', '/auth/refresh', '/auth/two-factor', '/auth/passkeys/login/options', '/auth/passkeys/login/complete'])
let workspaceId: string | null = null
let csrfToken: string | null = null
let csrfRequest: Promise<string> | null = null
let accessToken: string | null = null
let accessExpiresAt = 0
let refreshRequest: Promise<boolean> | null = null
let authGeneration = 0
let cacheGeneration = 0
let pending = new AbortController()
const versions = new Map<string, string>()

export function getApiCacheGeneration(): number {
  return cacheGeneration
}

export function setApiWorkspace(id: string | null) {
  if (id === workspaceId) return
  cacheGeneration++
  pending.abort()
  pending = new AbortController()
  workspaceId = id
  versions.clear()
}

export function resetApiSession() {
  authGeneration++
  cacheGeneration++
  pending.abort()
  pending = new AbortController()
  workspaceId = null
  accessToken = null
  accessExpiresAt = 0
  csrfToken = null
  csrfRequest = null
  refreshRequest = null
  versions.clear()
}

async function getCsrf(): Promise<string> {
  if (csrfToken) return csrfToken
  csrfRequest ??= fetch(`${baseUrl}/auth/csrf`, { credentials: 'include', cache: 'no-store' })
    .then(async response => {
      if (!response.ok) throw new Error('Could not establish a secure API session.')
      const body = await response.json() as { data: { token: string } }
      csrfToken = body.data.token
      return csrfToken
    }).finally(() => { csrfRequest = null })
  return csrfRequest
}

function acceptTokens(tokens: Tokens) {
  if (!tokens?.access_token || !Number.isFinite(Date.parse(tokens.expires_at))) throw new Error('Invalid token response.')
  accessToken = tokens.access_token
  accessExpiresAt = Date.parse(tokens.expires_at)
}

async function refreshAccessToken(): Promise<boolean> {
  if (refreshRequest) return refreshRequest
  const generation = authGeneration
  const rotate = async () => {
    if (generation !== authGeneration) return false
    // No Authorization header: the refresh cookie and CSRF token authenticate this request.
    const send = async () => fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST', credentials: 'include', cache: 'no-store',
      headers: { 'X-CSRF-TOKEN': await getCsrf(), Accept: 'application/json' },
    })
    let response = await send()
    if (response.status === 400) { csrfToken = null; response = await send() }
    if (generation !== authGeneration) return false
    if (!response.ok) {
      accessToken = null; accessExpiresAt = 0
      return false
    }
    const result = await response.json() as { data: Tokens }
    if (generation !== authGeneration) return false
    acceptTokens(result.data)
    csrfToken = null
    return true
  }
  const flight = (async () => {
    try {
      // Also serialize refresh-cookie rotation across tabs sharing this browser session.
      if (typeof navigator !== 'undefined' && navigator.locks)
        return await navigator.locks.request('routine-refresh', rotate)
      return await rotate()
    } catch { return false }
  })()
  refreshRequest = flight
  try { return await flight }
  finally { if (refreshRequest === flight) refreshRequest = null }
}

/**
 * The in-memory access token for protocols outside fetch (the realtime hub). It shares the one
 * refresh path above, so a subscriber never starts a second refresh loop and the token is never
 * stored outside this module.
 */
export async function currentAccessToken(): Promise<string | null> {
  if (!accessToken || Date.now() >= accessExpiresAt - 5000) {
    if (!await refreshAccessToken()) return null
  }
  return accessToken
}

/** The workspace the transport sends right now, so a subscription reads the same one HTTP writes use. */
export function currentApiWorkspace(): string | null {
  return workspaceId
}

async function authenticatedFetch(url: string | URL, init: RequestInit, authenticated: boolean): Promise<Response> {
  const generation = authGeneration
  if (authenticated && (!accessToken || Date.now() >= accessExpiresAt - 5000) && !await refreshAccessToken())
    throw new Error('Your session expired. Sign in again.')
  if (generation !== authGeneration || init.signal?.aborted) throw new Error('Session changed. Reload the data.')
  const send = () => {
    const headers = new Headers(init.headers)
    if (authenticated && accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    return fetch(url, { ...init, headers, credentials: 'include', cache: 'no-store' })
  }
  const response = await send()
  if (authenticated && response.status === 401 && await refreshAccessToken()) {
    if (generation !== authGeneration || init.signal?.aborted) throw new Error('Session changed. Reload the data.')
    return send()
  }
  return response
}

async function request<T>(path: string, method = 'GET', body?: unknown, params?: Params,
  options?: RequestOptions): Promise<ApiResult<T>> {
  const selectedWorkspace = workspaceId
  const signal = options?.signal ? AbortSignal.any([pending.signal, options.signal]) : pending.signal
  const generation = authGeneration
  try {
    const url = new URL(`${baseUrl}${path}`, typeof window === 'undefined' ? 'http://localhost' : window.location.origin)
    for (const [key, value] of Object.entries(params || {})) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
    }
    const resourcePath = path.split('?')[0]
    const headers = new Headers({ Accept: 'application/json' })
    if (selectedWorkspace) headers.set('X-Workspace-Id', selectedWorkspace)
    if (method === 'POST' && anonymousPaths.has(resourcePath))
      headers.set('X-CSRF-TOKEN', await getCsrf())
    if (body !== undefined && !(body instanceof FormData)) headers.set('Content-Type', 'application/json')
    const record = resourcePath.match(/^\/(contacts|companies|deals|documents|document-folders)\/([^/]+)(?:\/(move-stage|associate-contact))?$/)
    const versionPath = record ? `/${record[1]}/${record[2]}` : resourcePath
    const versionKey = `${selectedWorkspace}:${versionPath}`
    if (options && 'ifMatch' in options) {
      // An explicitly missing row revision must never fall back to a newer cached revision.
      if (!options.ifMatch)
        return { data: null, error: 'Reload this record before saving or deleting it.',
          status: 428, code: 'version_required' }
      // Explicit tag: the caller reviewed this version, so a stale value must fail instead of
      // being replaced by the latest one remembered here.
      headers.set('If-Match', options.ifMatch)
    } else if (record && (['PATCH', 'DELETE'].includes(method) || (method === 'POST' && record[3]))) {
      const version = versions.get(versionKey)
      // No cached tag means the caller never read this record's revision: the server would answer
      // 428 anyway, so the transport reports the same code for a translated message.
      if (!version)
        return { data: null, error: 'Reload this record before saving or deleting it.',
          status: 428, code: 'version_required' }
      headers.set('If-Match', version)
    }
    const response = await authenticatedFetch(url, { method, headers, signal,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body) }, !anonymousPaths.has(resourcePath))
    const text = await response.text()
    const parsed: unknown = text ? JSON.parse(text) : null
    if (!response.ok) {
      const problem = parsed as { title?: string; code?: string; errors?: Record<string, string[]>; details?: unknown } | null
      if (problem?.code === 'csrf_invalid') csrfToken = null
      if (!options?.ifMatch && response.status === 412) versions.delete(versionKey)
      return { data: null,
        error: problem?.errors ? Object.values(problem.errors).flat().join(' ') : problem?.title || `Request failed (${response.status}).`,
        status: response.status, code: problem?.code,
        ...(problem?.details && typeof problem.details === 'object' ? { details: problem.details as ServiceErrorDetails } : {}) }
    }
    if (generation !== authGeneration || selectedWorkspace !== workspaceId || signal.aborted)
      return { data: null, error: 'Session or workspace changed. Reload the data.' }
    if (['/auth/login', '/auth/refresh', '/auth/two-factor', '/auth/passkeys/login/complete'].includes(resourcePath)) {
      const payload = (parsed as { data: Tokens & { requires_two_factor?: boolean } }).data
      if (!payload.requires_two_factor) acceptTokens(payload)
      csrfToken = null
    }
    const collection = resourcePath.match(/^\/(contacts|companies|deals|documents|document-folders)(?:\/|$)/)?.[1]
    if (collection) {
      const payload = parsed as { data?: { id?: string; version?: string } | { id?: string; version?: string }[] } | null
      const rows = Array.isArray(payload?.data) ? payload.data : payload?.data ? [payload.data] : []
      for (const row of rows) if (row.id && row.version) versions.set(`${selectedWorkspace}:/${collection}/${row.id}`, `"${row.version}"`)
    }
    if (resourcePath === '/auth/logout') resetApiSession()
    const etag = response.headers.get('ETag') ?? undefined
    return { data: parsed as T | null, error: null, ...(etag ? { etag } : {}) }
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : 'The API could not be reached.' }
  }
}

export const httpApi = {
  get: <T>(path: string, params?: Params, options?: RequestOptions) => request<T>(path, 'GET', undefined, params, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, 'POST', body, undefined, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, 'PUT', body, undefined, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, 'PATCH', body, undefined, options),
  delete: <T>(path: string, options?: RequestOptions) => request<T>(path, 'DELETE', undefined, undefined, options),
  upload: <T>(path: string, formData: FormData) => request<T>(path, 'POST', formData),
  download: async (path: string): Promise<Blob | null> => {
    try {
      const headers = new Headers()
      if (workspaceId) headers.set('X-Workspace-Id', workspaceId)
      const response = await authenticatedFetch(`${baseUrl}${path}`, { headers, signal: pending.signal }, true)
      return response.ok ? response.blob() : null
    } catch { return null }
  },
}
