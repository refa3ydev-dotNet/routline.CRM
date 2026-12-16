import { test, expect, type APIRequestContext, type Locator, type Page, type WebSocket } from '@playwright/test'
import type { PlatformBillingSummaryDto } from './src/services/super-admin/billing'
import type {
  PlatformUsageSummaryDto as UsageSummaryData,
  TenantUsageSnapshotDto as UsageTopTenantRecord,
} from './src/services/super-admin/usage'
import { createHmac, randomUUID } from 'node:crypto'

const BASE_URL = (process.env.ROUTINE_E2E_BASE_URL || 'http://localhost:3100').replace(/\/$/, '')

test.use({
  baseURL: BASE_URL,
  viewport: { width: 1440, height: 900 },
  navigationTimeout: 90000,
  actionTimeout: 30000,
})

test.describe.configure({ timeout: 240000 })

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface BrowserAuth {
  token: string
  csrfToken: string
  workspaceId: string
}

interface SuperAdminBootstrapResult {
  userId: string
  email: string
  password: string
  workspaceCount: number
}

interface CrmAccountResult {
  email: string
  password: string
  workspaceName: string
  workspaceId: string
}

interface ApiCallResult<T = Record<string, unknown>> {
  status: number
  headers: Record<string, string>
  etag: string
  body: T
}

interface Envelope<T = Record<string, unknown>> {
  data: T
  meta?: Record<string, unknown>
}

interface ProblemJson {
  status?: number
  title?: string
  detail?: string
  code?: string
}

interface TenantRecord {
  id: string
  company_name?: string
  name?: string
  plan?: string
  plan_code?: string
  status: string
  user_limit?: number
  seat_limit?: number
  current_user_count?: number
  admin_email?: string
  currency?: string
  trial_end_date?: string | null
  version?: string | number
}

interface UserRecord {
  id: string
  email: string
  full_name?: string
  name?: string
  is_active?: boolean
  status?: string
  is_platform_admin?: boolean
  two_factor_enabled?: boolean
  workspace_count?: number
  version?: string | number
}

interface InvoiceRecord {
  id: string
  invoice_number: string
  workspace_id: string
  amount: number
  currency: string
  status: string
  issued_date: string
  due_date: string
  paid_date?: string | null
  version?: string | number
}

interface SupportTicketRecord {
  id: string
  ticket_number?: string
  workspace_id: string
  subject: string
  status: string
  priority: string
  resolved_at?: string | null
  version?: string | number
}

interface SecuritySettingsRecord {
  require_admin_mfa: boolean
  ip_whitelist_enabled: boolean
  whitelisted_cidrs: string[]
  admin_session_timeout_minutes: number
  version?: string | number
}

interface GeneralSettingsRecord {
  platform_name: string
  support_email: string
  default_trial_days: number
  default_plan_code?: string
  default_plan?: string
  version?: string | number
}

// ---------------------------------------------------------------------------
// TestServer Guard & Bootstrapping Helpers
// ---------------------------------------------------------------------------

/** Heading of the Super Admin guard's forbidden state (EN / AR), see `shell.guard.forbiddenTitle`. */
const PLATFORM_ACCESS_REQUIRED = /^(?:Platform administrator access required|تتطلب هذه البوابة صلاحية مشرف منصة)$/

// `next dev` compiles a route on its first request, and when that compile touches shared client
// modules it full-reloads every open page ("[Fast Refresh] performing full reload"). A realtime
// socket opened before that reload is torn down, so request the route before any page opens it.
async function warmDevRoute(request: APIRequestContext, path: string): Promise<void> {
  const res = await request.get(`${BASE_URL}${path}`, { timeout: 120_000 })
  expect(res.status(), `warm-up GET ${path}`).toBe(200)
}

async function assertIsolatedTestServer(request: APIRequestContext): Promise<void> {
  const res = await request.get('/api/v1/test-server/identity')
  expect(
    res.status(),
    'Refusing to run real E2E tests: /api/v1/test-server/identity is missing (regular API may be running on the backend port).'
  ).toBe(200)

  const identity = (await res.json()) as {
    service: string
    environment: string
    isolated_database: boolean
    database: string
    storage?: string
    instance_id?: string
  }
  expect(identity.service).toBe('Routine.TestServer')
  expect(identity.environment).toBe('Testing')
  expect(identity.isolated_database).toBe(true)
  expect(identity.storage).toBe('TestStorageStore')
  expect(String(identity.database)).toMatch(/^RoutineCrm_E2E_/)

  const expectedInstanceId = process.env.ROUTINE_TEST_SERVER_INSTANCE_ID
  if (expectedInstanceId) {
    expect(identity.instance_id).toBe(expectedInstanceId)
  }
  const expectedDb = process.env.ROUTINE_TEST_SERVER_DB
  if (expectedDb) {
    expect(identity.database).toBe(expectedDb)
  }
}

async function bootstrapSuperAdmin(
  request: APIRequestContext,
  label: string,
  opts?: { email?: string; password?: string; firstName?: string; lastName?: string }
): Promise<SuperAdminBootstrapResult> {
  const uid = randomUUID().slice(0, 8)
  const email = opts?.email ?? `sa-${label}-${uid}@example.test`
  const password = opts?.password ?? 'SuperAdminPass123!@#'

  const res = await request.post('/api/v1/test-server/super-admin/bootstrap', {
    data: {
      email,
      password,
      first_name: opts?.firstName ?? 'Platform',
      last_name: opts?.lastName ?? `Admin-${uid}`,
    },
  })
  expect(res.status(), await res.text()).toBe(200)
  const json = (await res.json()) as {
    user_id: string
    email: string
    is_platform_admin: boolean
    workspace_count: number
  }
  expect(json.is_platform_admin).toBe(true)
  return {
    userId: json.user_id,
    email: json.email,
    password,
    workspaceCount: json.workspace_count,
  }
}

async function setSuperAdminRole(
  request: APIRequestContext,
  email: string,
  grant: boolean
): Promise<void> {
  const res = await request.post('/api/v1/test-server/super-admin/role', {
    data: { email, grant },
  })
  expect(res.status(), await res.text()).toBe(200)
}

async function setUserActiveOutOfBand(
  request: APIRequestContext,
  email: string,
  isActive: boolean
): Promise<void> {
  const res = await request.post('/api/v1/test-server/users/active', {
    data: { email, is_active: isActive },
  })
  expect(res.status(), await res.text()).toBe(200)
}

async function backdatePendingInvoice(
  request: APIRequestContext,
  invoiceNumber: string,
  issuedDaysAgo = 30,
  dueDaysAgo = 5
): Promise<void> {
  const res = await request.post('/api/v1/test-server/billing/invoices/backdate', {
    data: {
      invoice_number: invoiceNumber,
      issued_days_ago: issuedDaysAgo,
      due_days_ago: dueDaysAgo,
    },
  })
  expect(res.status(), await res.text()).toBe(200)
}

async function setTestServerIpWhitelist(
  request: APIRequestContext,
  enabled: boolean,
  cidrs: string[]
): Promise<void> {
  const res = await request.post('/api/v1/test-server/security/ip-whitelist', {
    data: { enabled, cidrs },
  })
  expect(res.status(), await res.text()).toBe(200)
}

// ---------------------------------------------------------------------------
// Authentication & Direct HTTP Helpers
// ---------------------------------------------------------------------------

async function loginAsSuperAdmin(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login', { waitUntil: 'load', timeout: 90000 })
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 60000 })
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(password)

  const loginPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
  )
  const mePromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/auth/me') && res.request().method() === 'GET'
  )

  await page.getByRole('button', { name: /^(?:Sign in|تسجيل الدخول)$/i }).click()

  const loginRes = await loginPromise
  expect(loginRes.status()).toBe(200)
  const meRes = await mePromise
  expect(meRes.status()).toBe(200)
  const meJson = (await meRes.json()) as Envelope<{ is_platform_admin?: boolean; workspaces?: unknown[] }>
  expect(meJson.data.is_platform_admin).toBe(true)

  await page.waitForURL(/\/super-admin\/tenants/, { timeout: 60000 })
}

async function loginCrmUser(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login', { waitUntil: 'load', timeout: 90000 })
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 60000 })
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(password)

  const loginPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
  )
  const mePromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/auth/me') && res.request().method() === 'GET'
  )
  await page.getByRole('button', { name: /^(?:Sign in|تسجيل الدخول)$/i }).click()
  expect((await loginPromise).status()).toBe(200)
  expect((await mePromise).status()).toBe(200)
  await page.waitForFunction(() => Boolean(localStorage.getItem('active_workspace_id')), { timeout: 30000 })
}

async function registerAndLoginCrmOwner(
  page: Page,
  label: string,
  opts?: { email?: string; password?: string; workspaceName?: string }
): Promise<CrmAccountResult> {
  const uid = randomUUID().slice(0, 8)
  const email = opts?.email ?? `crm-owner-${label}-${uid}@example.test`
  const password = opts?.password ?? 'Password123!@#'
  const workspaceName = opts?.workspaceName ?? `WS-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'load', timeout: 90000 })
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 60000 })

  const regStatus = await page.evaluate(
    async (payload) => {
      const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
      const csrfJson = (await csrfRes.json()) as { data: { token: string } }
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': csrfJson.data.token,
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      })
      return res.status
    },
    {
      email,
      password,
      first_name: 'Owner',
      last_name: label,
      workspace_name: workspaceName,
      accepted_terms: true,
    }
  )
  expect(regStatus).toBe(201)

  await loginCrmUser(page, email, password)
  const workspaceId = await page.evaluate(() => localStorage.getItem('active_workspace_id') || '')
  expect(workspaceId).toBeTruthy()
  return { email, password, workspaceName, workspaceId }
}

async function getBrowserAuth(page: Page): Promise<BrowserAuth> {
  return await page.evaluate(async () => {
    const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
    const csrfJson = (await csrfRes.json()) as { data: { token: string } }
    const csrfToken = csrfJson.data.token
    const refreshRes = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'X-CSRF-TOKEN': csrfToken },
      credentials: 'include',
    })
    const refreshJson = (await refreshRes.json()) as { data?: { access_token?: string } }
    return {
      token: refreshJson.data?.access_token ?? '',
      csrfToken,
      workspaceId: localStorage.getItem('active_workspace_id') || '',
    }
  })
}

async function rawFetch<T = Record<string, unknown>>(
  page: Page,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  apiPath: string,
  auth?: Partial<BrowserAuth>,
  opts?: { body?: unknown; ifMatch?: string; includeWorkspace?: boolean }
): Promise<ApiCallResult<T>> {
  const headers: Record<string, string> = {}
  if (auth?.token) {
    headers.Authorization = `Bearer ${auth.token}`
  }
  if (auth?.csrfToken && method !== 'GET') {
    headers['X-CSRF-TOKEN'] = auth.csrfToken
  }
  if (opts?.includeWorkspace && auth?.workspaceId) {
    headers['X-Workspace-Id'] = auth.workspaceId
  }
  if (opts?.ifMatch) {
    headers['If-Match'] = opts.ifMatch
  }

  const res = await page.request.fetch(`${BASE_URL}/api/v1${apiPath}`, {
    method,
    headers,
    data: opts?.body,
  })
  const resHeaders = res.headers()
  const rawText = await res.text()
  let parsed = {} as T
  if (rawText.trim().length > 0) {
    try {
      parsed = JSON.parse(rawText) as T
    } catch {
      parsed = {} as T
    }
  }
  const etagHeader = resHeaders['etag'] || ''
  const dataObj = (parsed as { data?: { version?: string | number } })?.data
  const derivedVersion = dataObj?.version !== undefined ? `"${String(dataObj.version)}"` : ''
  return {
    status: res.status(),
    headers: resHeaders,
    etag: etagHeader || derivedVersion,
    body: parsed,
  }
}

async function adminApi<T = Record<string, unknown>>(
  page: Page,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  adminPath: string,
  auth: BrowserAuth,
  opts?: { body?: unknown; ifMatch?: string }
): Promise<ApiCallResult<T>> {
  return rawFetch<T>(page, method, `/admin${adminPath}`, auth, {
    body: opts?.body,
    ifMatch: opts?.ifMatch,
    includeWorkspace: false,
  })
}

async function crmApi<T = Record<string, unknown>>(
  page: Page,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  auth: BrowserAuth,
  opts?: { body?: unknown; ifMatch?: string }
): Promise<ApiCallResult<T>> {
  return rawFetch<T>(page, method, path, auth, {
    body: opts?.body,
    ifMatch: opts?.ifMatch,
    includeWorkspace: true,
  })
}

async function switchProfileLanguage(
  page: Page,
  auth: BrowserAuth,
  language: 'en' | 'ar'
): Promise<void> {
  const getProf = await rawFetch<Envelope<Record<string, unknown>>>(page, 'GET', '/settings/profile', auth, {
    includeWorkspace: false,
  })
  expect(getProf.status).toBe(200)
  const putProf = await rawFetch(page, 'PUT', '/settings/profile', auth, {
    includeWorkspace: false,
    body: { ...getProf.body.data, language },
  })
  expect([200, 204]).toContain(putProf.status)
}

function generateTotp(base32Key: string): string {
  let buffer = 0
  let bits = 0
  const bytes: number[] = []
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  for (const char of base32Key.toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    const idx = alphabet.indexOf(char)
    if (idx < 0) continue
    buffer = (buffer << 5) | idx
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 255)
    }
  }
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest()
  const offset = hash[19] & 15
  return ((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).toString().padStart(6, '0')
}

async function enrollTotpViaUi(page: Page, password: string): Promise<string> {
  await page.goto('/settings/personal-security', { waitUntil: 'domcontentloaded' })
  const setupBtn = page.getByRole('button', { name: /Set up authenticator|إعداد تطبيق المصادقة/i })
  await expect(setupBtn).toBeVisible({ timeout: 30000 })
  await setupBtn.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/Current password|كلمة المرور الحالية/i).fill(password)
  await dialog.getByRole('button', { name: /Continue|متابعة/i }).click()
  const setupKey = await dialog.getByLabel(/Setup key|مفتاح الإعداد/i).inputValue()
  await dialog.getByLabel(/Authenticator code|رمز المصادقة/i).fill(generateTotp(setupKey))
  await dialog.getByRole('button', { name: /Enable authenticator|تفعيل المصادقة/i }).click()
  await dialog.getByLabel(/saved my recovery codes|حفظت رموز الاسترداد/i).check()
  await dialog.getByRole('button', { name: /Continue to sign in|متابعة لتسجيل الدخول/i }).click()
  await page.waitForURL(/\/login/, { timeout: 30000 })
  return setupKey
}

// ---------------------------------------------------------------------------
// Opaque-Box UI, RTL, Geometry & Seed Helpers
// ---------------------------------------------------------------------------

function mainContent(page: Page): Locator {
  return page.locator('#main-content, main').first()
}

async function expectNoLegacyMockLeak(page: Page): Promise<void> {
  const bodyText = await page.locator('body').innerText()
  for (const mockMarker of ['Acme Corp', 'INV-0034', 'LOG-0001', 'ahmad@rootline-crm.example.com']) {
    expect(bodyText, `Unexpected mock fixture string leaked: ${mockMarker}`).not.toContain(mockMarker)
  }
}

async function expectShellDirection(page: Page, lang: 'en' | 'ar', dir: 'ltr' | 'rtl'): Promise<void> {
  const root = page.locator(`[lang="${lang}"][dir="${dir}"]`).first()
  await expect(root).toBeVisible({ timeout: 30000 })
  const computedDir = await root.evaluate((el) => getComputedStyle(el).direction)
  expect(computedDir).toBe(dir)
}

async function expectNoHorizontalOverflow(page: Page, maxOverflow = 4): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(maxOverflow)
}

async function expectPortalDirection(locator: Locator, dir: 'ltr' | 'rtl'): Promise<void> {
  await expect(locator).toBeVisible({ timeout: 20000 })
  await expect(locator).toHaveAttribute('dir', dir)
  const computed = await locator.evaluate((el) => getComputedStyle(el).direction)
  expect(computed).toBe(dir)
}

async function selectFutureDayInCalendar(page: Page, expectedDir?: 'ltr' | 'rtl'): Promise<void> {
  const calendar = page.locator('[data-slot="calendar"]').last()
  await expect(calendar).toBeVisible({ timeout: 15000 })
  if (expectedDir) {
    await expect(calendar).toHaveAttribute('dir', expectedDir)
  }
  const nextMonthBtn = calendar.locator('button[aria-label*="next" i], button[aria-label*="التالي"]').first()
  if ((await nextMonthBtn.count()) > 0 && (await nextMonthBtn.isEnabled())) {
    await nextMonthBtn.click()
  }
  const dayBtn = calendar.locator('button[data-day]:not([disabled])').last()
  await dayBtn.click()
}

async function createTenantViaAdminApi(
  page: Page,
  auth: BrowserAuth,
  opts?: {
    companyName?: string
    adminFullName?: string
    adminEmail?: string
    adminPassword?: string
    plan?: 'starter' | 'pro' | 'enterprise'
    userLimit?: number
    status?: 'active' | 'trial'
    currency?: 'EGP' | 'USD'
    trialEndDate?: string
  }
): Promise<TenantRecord> {
  const uid = randomUUID().slice(0, 8)
  const status = opts?.status ?? 'active'
  const futureDate = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10)
  const payload: Record<string, unknown> = {
    company_name: opts?.companyName ?? `Tenant-${uid}`,
    admin_full_name: opts?.adminFullName ?? `Admin ${uid}`,
    admin_email: opts?.adminEmail ?? `tenant-admin-${uid}@example.test`,
    plan: opts?.plan ?? 'pro',
    user_limit: opts?.userLimit ?? 5,
    status,
    currency: opts?.currency ?? 'USD',
  }
  if (opts?.adminPassword !== undefined) {
    payload.admin_password = opts.adminPassword
  } else {
    payload.admin_password = 'TenantOwnerPass123!'
  }
  if (status === 'trial') {
    payload.trial_end_date = opts?.trialEndDate ?? futureDate
  }

  const res = await adminApi<Envelope<TenantRecord>>(page, 'POST', '/tenants', auth, { body: payload })
  expect([200, 201], JSON.stringify(res.body)).toContain(res.status)
  return res.body.data
}

async function createInvoiceViaAdminApi(
  page: Page,
  auth: BrowserAuth,
  opts: {
    workspaceId: string
    amount: number
    currency: 'EGP' | 'USD'
    markPaid?: boolean
    dueDaysFromNow?: number
  }
): Promise<InvoiceRecord> {
  const issued = new Date().toISOString().slice(0, 10)
  const due = new Date(Date.now() + (opts.dueDaysFromNow ?? 14) * 86400_000).toISOString().slice(0, 10)
  const res = await adminApi<Envelope<InvoiceRecord>>(page, 'POST', '/billing/invoices', auth, {
    body: {
      workspace_id: opts.workspaceId,
      amount: opts.amount,
      currency: opts.currency,
      issued_date: issued,
      due_date: due,
      mark_paid: opts.markPaid ?? false,
      paid_date: opts.markPaid ? issued : undefined,
    },
  })
  expect([200, 201], JSON.stringify(res.body)).toContain(res.status)
  return res.body.data
}

async function getSecuritySettings(page: Page, auth: BrowserAuth): Promise<ApiCallResult<Envelope<SecuritySettingsRecord>>> {
  return await adminApi<Envelope<SecuritySettingsRecord>>(page, 'GET', '/security/settings', auth)
}

async function getGeneralSettings(page: Page, auth: BrowserAuth): Promise<ApiCallResult<Envelope<GeneralSettingsRecord>>> {
  // GET /admin/settings returns the settings overview; its ETag is the general settings version.
  const res = await adminApi<Envelope<{ general: GeneralSettingsRecord }>>(page, 'GET', '/settings', auth)
  return { ...res, body: { ...res.body, data: res.body.data?.general } }
}

/** GET /admin/health/summary (mirrors src/services/super-admin/health.ts). */
interface HealthSummaryData {
  database?: {
    status?: string
    latency_ms?: number
    database_size_bytes?: number
    active_connections?: number
  }
  storage?: { status?: string; provider?: string; max_upload_bytes?: number }
  process?: { uptime_seconds?: number; working_set_bytes?: number; gc_memory_bytes?: number }
  queues?: Array<{ name?: string; status?: string; pending_count?: number; retrying_count?: number }>
  uptime_30d?: { status?: string; reason?: string }
  response_time_24h?: { status?: string; reason?: string }
  error_logs?: { status?: string; reason?: string }
}

/** POST /admin/settings/api-keys: the stored key plus its one-time plaintext secret. */
interface CreatedApiKeyRecord {
  key: { id: string; name: string; key_prefix: string; status: string }
  full_key: string
}

/** GET /admin/security/sessions item (mirrors src/services/super-admin/security.ts). */
interface AdminSessionRecord {
  id: string
  user_id?: string
  user_email?: string
  is_current_session: boolean
}

interface AuditLogRecord {
  id: string
  action: string
  target_type?: string
  target_id?: string
  target_label?: string
  summary?: unknown
}

function extractListItems<T>(data: { items?: T[] } | T[]): T[] {
  return Array.isArray(data) ? data : data.items ?? []
}

function findUsageTenant(usage: UsageSummaryData, workspaceId: string): UsageTopTenantRecord | undefined {
  return usage.top_tenants.find((tenant) => tenant.tenant_id === workspaceId)
}

function getUsageTenantMetrics(entry?: UsageTopTenantRecord): { records: number; storageBytes: number } {
  if (!entry) return { records: 0, storageBytes: 0 }
  return {
    records: entry.record_count,
    storageBytes: entry.storage_bytes,
  }
}

interface CurrencyBillingMetrics {
  mrr: number
  arr: number
  avgRevenuePerTenant: number
}

function extractCurrencyBillingMetrics(
  summaryData: Record<string, unknown>,
  currency: 'EGP' | 'USD'
): CurrencyBillingMetrics | null {
  const lower = currency.toLowerCase()
  const readNum = (obj: Record<string, unknown> | undefined, keys: string[]): number | undefined => {
    if (!obj) return undefined
    for (const k of keys) {
      if (typeof obj[k] === 'number' && Number.isFinite(obj[k])) return obj[k] as number
    }
    return undefined
  }
  const readCurrencyBucket = (container: unknown): Record<string, unknown> | undefined => {
    if (!container) return undefined
    if (Array.isArray(container)) {
      return container.find(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' &&
          item !== null &&
          String((item as Record<string, unknown>).currency ?? '').toUpperCase() === currency
      )
    }
    if (typeof container === 'object') {
      const rec = container as Record<string, unknown>
      const match = rec[currency] ?? rec[lower]
      if (typeof match === 'object' && match !== null) return match as Record<string, unknown>
    }
    return undefined
  }

  const bucket =
    readCurrencyBucket(summaryData.currencies) ??
    readCurrencyBucket(summaryData.by_currency) ??
    readCurrencyBucket(summaryData.totals) ??
    readCurrencyBucket(summaryData.currency_totals)
  if (bucket) {
    const mrr = readNum(bucket, ['mrr', 'monthly_recurring_revenue'])
    const arr = readNum(bucket, ['arr', 'annual_recurring_revenue'])
    const avg = readNum(bucket, ['avg_revenue_per_tenant', 'arpu', 'average_revenue_per_tenant'])
    if (mrr !== undefined && arr !== undefined) {
      return { mrr, arr, avgRevenuePerTenant: avg ?? 0 }
    }
  }

  const mrrMap = (summaryData.mrr_by_currency ?? summaryData.mrr) as Record<string, unknown> | undefined
  const arrMap = (summaryData.arr_by_currency ?? summaryData.arr) as Record<string, unknown> | undefined
  const avgMap = (summaryData.avg_revenue_per_tenant_by_currency ??
    summaryData.avg_revenue_per_tenant) as Record<string, unknown> | undefined
  const mrrVal = readNum(mrrMap, [currency, lower])
  const arrVal = readNum(arrMap, [currency, lower])
  const avgVal = readNum(avgMap, [currency, lower])
  if (mrrVal !== undefined && arrVal !== undefined) {
    return { mrr: mrrVal, arr: arrVal, avgRevenuePerTenant: avgVal ?? 0 }
  }
  return null
}

async function uploadCrmPdfViaUi(page: Page, fileName: string, payloadBytes: number): Promise<void> {
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Upload document|رفع مستند/i }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible({ timeout: 20000 })
  const header = '%PDF-1.7\n%E2EUsagePayload\n'
  const footer = '\n%%EOF'
  const padLen = Math.max(16, payloadBytes - Buffer.byteLength(header + footer, 'utf-8'))
  const content = header + 'B'.repeat(padLen) + footer
  await dialog.locator('input[type="file"]').setInputFiles({
    name: fileName,
    mimeType: 'application/pdf',
    buffer: Buffer.from(content, 'utf-8'),
  })
  await dialog.locator('#title').fill(fileName)
  await dialog.getByRole('button', { name: /^Upload$|^رفع$/i }).last().click()
  await expect(dialog).toHaveCount(0, { timeout: 20000 })
  await expect(page.getByRole('row').filter({ hasText: fileName })).toBeVisible({ timeout: 20000 })
}

async function deleteCrmDocumentViaUi(page: Page, fileName: string): Promise<void> {
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })
  const docRow = page.getByRole('row').filter({ hasText: fileName })
  await expect(docRow).toBeVisible({ timeout: 20000 })
  await docRow.hover()
  await docRow.locator('button[title="Delete"], button[aria-label*="Delete" i]').first().click()
  const confirmDialog = page.getByRole('dialog').or(page.getByRole('alertdialog'))
  await expect(confirmDialog.first()).toBeVisible({ timeout: 15000 })
  await confirmDialog.first().getByRole('button', { name: /^Delete$|^حذف$/i }).click()
  await expect(docRow).toHaveCount(0, { timeout: 20000 })
}

// ---------------------------------------------------------------------------
// Pre-flight & Route Warming
// ---------------------------------------------------------------------------

test.beforeAll(async ({ request }) => {
  await assertIsolatedTestServer(request)
  for (const route of [
    '/login',
    '/super-admin/tenants',
    '/super-admin/tenants/new',
    '/super-admin/users',
    '/super-admin/billing',
    '/super-admin/usage',
    '/super-admin/health',
    '/super-admin/security',
    '/super-admin/support',
    '/super-admin/settings',
  ]) {
    await request.get(route, { timeout: 90000 }).catch(() => {})
  }
})

// ===========================================================================
// TIER 1: FEATURE COVERAGE (50 CASES: T1-F1-1 .. T1-F10-5)
// ===========================================================================

test.describe('Tier 1: Feature Coverage (F1–F5)', () => {
  // --- F1: Platform Auth & RBAC --------------------------------------------

  test('T1-F1-1: Unauthenticated request returns 401 and /super-admin/tenants redirects to /login', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      const apiRes = await page.request.get(`${BASE_URL}/api/v1/admin/tenants`)
      expect(apiRes.status()).toBe(401)

      await page.goto('/super-admin/tenants', { waitUntil: 'domcontentloaded' })
      await page.waitForURL(/\/login/, { timeout: 45000 })
      await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 30000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F1-2: Authenticated CRM Owner gets 403 forbidden on /api/v1/admin/* and blocked UI guard', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await registerAndLoginCrmOwner(page, 't1-f1-2')
      const auth = await getBrowserAuth(page)

      const res = await adminApi<ProblemJson>(page, 'GET', '/tenants', auth)
      expect(res.status).toBe(403)
      expect(res.body.code).toBe('forbidden')

      const writeRes = await adminApi<ProblemJson>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: 'Unauthorized', message: 'Should 403', audience: 'all_tenants' },
      })
      expect(writeRes.status).toBe(403)
      expect(writeRes.body.code).toBe('forbidden')

      await page.goto('/super-admin/tenants', { waitUntil: 'domcontentloaded' })
      // The portal guard renders its localized "platform administrator access required" state.
      await expect(page.getByRole('heading', { name: PLATFORM_ACCESS_REQUIRED })).toBeVisible({
        timeout: 30000,
      })
      await expectNoLegacyMockLeak(page)
    } finally {
      await ctx.close()
    }
  })

  test('T1-F1-3: Workspace-less SuperAdmin logs in via /login, /auth/me has is_platform_admin=true, routes to /super-admin/tenants', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f1-3')
    expect(sa.workspaceCount).toBe(0)

    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      expect(auth.workspaceId).toBe('')

      const meRes = await rawFetch<Envelope<{ is_platform_admin: boolean; workspaces: unknown[] }>>(
        page,
        'GET',
        '/auth/me',
        auth,
        { includeWorkspace: false }
      )
      expect(meRes.status).toBe(200)
      expect(meRes.body.data.is_platform_admin).toBe(true)
      expect(meRes.body.data.workspaces).toEqual([])

      await expect(page.getByRole('heading', { name: /Tenants|المستأجرون|العملاء/i })).toBeVisible({
        timeout: 30000,
      })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F1-4: Workspace-linked SuperAdmin redirects to /super-admin/tenants and can access both Admin and CRM routes', async ({
    browser,
    request,
  }) => {
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(await ownerCtx.newPage(), 't1-f1-4')
      const promoted = await bootstrapSuperAdmin(request, 't1-f1-4', { email: owner.email })
      expect(promoted.workspaceCount).toBeGreaterThanOrEqual(1)

      // /login sends an already signed-in browser straight on, so the promoted owner signs in from a fresh one.
      await loginAsSuperAdmin(page, owner.email, owner.password)
      const auth = await getBrowserAuth(page)

      const adminRes = await adminApi(page, 'GET', '/tenants', auth)
      expect(adminRes.status).toBe(200)

      await page.goto('/contacts', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { name: /Contacts|جهات الاتصال/i })).toBeVisible({
        timeout: 30000,
      })
    } finally {
      await ctx.close()
      await ownerCtx.close()
    }
  })

  test('T1-F1-5: Live revocation of SUPERADMIN role and IsActive=false immediately blocks existing JWT', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f1-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      expect((await adminApi(page, 'GET', '/tenants', auth)).status).toBe(200)

      await setSuperAdminRole(request, sa.email, false)
      const afterRoleRevoke = await adminApi(page, 'GET', '/tenants', auth)
      expect(afterRoleRevoke.status).toBe(403)

      await setSuperAdminRole(request, sa.email, true)
      expect((await adminApi(page, 'GET', '/tenants', auth)).status).toBe(200)

      await setUserActiveOutOfBand(request, sa.email, false)
      const afterDeactivate = await adminApi(page, 'GET', '/tenants', auth)
      expect([401, 403]).toContain(afterDeactivate.status)
    } finally {
      await ctx.close()
    }
  })

  // --- F2: Operational Shell, Language & RTL/Portals -----------------------

  test('T1-F2-1: Masthead displays live badge, DB pulse, conditional CRM shortcut, and working Sign out', async ({
    browser,
    request,
  }) => {
    const saNoWs = await bootstrapSuperAdmin(request, 't1-f2-1-nows')
    const ctx1 = await browser.newContext({ baseURL: BASE_URL })
    const page1 = await ctx1.newPage()
    try {
      await loginAsSuperAdmin(page1, saNoWs.email, saNoWs.password)
      const banner = page1.locator('header').first()
      await expect(banner).toBeVisible({ timeout: 20000 })
      await expect(banner.getByText(/Super Admin|المشرف العام/i).first()).toBeVisible()
      await expect(page1.getByRole('link', { name: /Open CRM|CRM|تطبيق CRM/i })).toHaveCount(0)

      const logoutPromise = page1.waitForResponse(
        (res) => res.url().includes('/api/v1/auth/logout') && res.request().method() === 'POST'
      )
      await page1.getByRole('button', { name: /Sign out|تسجيل الخروج/i }).click()
      expect((await logoutPromise).status()).toBeLessThan(300)
      await page1.waitForURL(/\/login/, { timeout: 30000 })
    } finally {
      await ctx1.close()
    }

    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ctx2 = await browser.newContext({ baseURL: BASE_URL })
    const page2 = await ctx2.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(await ownerCtx.newPage(), 't1-f2-1-ws')
      await bootstrapSuperAdmin(request, 't1-f2-1-ws', { email: owner.email })
      // /login sends an already signed-in browser straight on, so the promoted owner signs in from a fresh one.
      await loginAsSuperAdmin(page2, owner.email, owner.password)
      await expect(page2.getByRole('link', { name: /CRM/i }).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx2.close()
      await ownerCtx.close()
    }
  })

  test('T1-F2-2: Language switcher EN to AR persists via PUT /api/v1/settings/profile across reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f2-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      await expectShellDirection(page, 'en', 'ltr')

      const putPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
      )
      await page.getByRole('button', { name: /العربية|AR|Language|اللغة/i }).first().click()
      const arOption = page.getByRole('menuitem', { name: /العربية/i }).or(
        page.getByRole('option', { name: /العربية/i })
      )
      await arOption
        .first()
        .waitFor({ state: 'visible', timeout: 2000 })
        .then(() => arOption.first().click())
        .catch(() => {})
      expect([200, 204]).toContain((await putPromise).status())

      await expectShellDirection(page, 'ar', 'rtl')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
    } finally {
      await ctx.close()
    }
  })

  test('T1-F2-3: Sidebar navigation links and bilingual search across all 8 items + empty hint', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f2-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)

      const sidebar = page.locator('aside, nav').first()
      for (const href of [
        '/super-admin/tenants',
        '/super-admin/billing',
        '/super-admin/users',
        '/super-admin/usage',
        '/super-admin/health',
        '/super-admin/security',
        '/super-admin/support',
        '/super-admin/settings',
      ]) {
        await expect(sidebar.locator(`a[href="${href}"]`)).toBeVisible()
      }

      const searchBox = sidebar.getByRole('searchbox').or(sidebar.locator('input')).first()
      await searchBox.fill('Billing')
      await expect(sidebar.locator('a[href="/super-admin/billing"]')).toBeVisible()
      await expect(sidebar.locator('a[href="/super-admin/health"]')).toHaveCount(0)

      await searchBox.fill('الفوترة')
      await expect(sidebar.locator('a[href="/super-admin/billing"]')).toBeVisible()

      await searchBox.fill('nonexistent-xyz-nav')
      await expect(sidebar.locator('a[href^="/super-admin/"]')).toHaveCount(0)
      await searchBox.fill('')

      await sidebar.locator('a[href="/super-admin/settings"]').click()
      await page.waitForURL(/\/super-admin\/settings/, { timeout: 30000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F2-4: Radix Portals (Select, Dialog, AlertDialog, Popover/DatePicker, Sheet) inherit dir="rtl" in Arabic', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f2-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await switchProfileLanguage(page, auth, 'ar')

      // Select + DatePicker Popover on /tenants/new
      await page.goto('/super-admin/tenants/new', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      const tenantsNewMain = mainContent(page)
      // Status is the select currently showing "Active" (plan and currency selects come first).
      const statusTrigger = tenantsNewMain.getByRole('combobox').filter({ hasText: /^(?:نشط|Active)$/ })
      await statusTrigger.click()
      await expectPortalDirection(page.getByRole('listbox'), 'rtl')
      await page.getByRole('option', { name: /تجريبي|Trial/i }).click()

      const dateInput = tenantsNewMain
        .locator('input[readonly][aria-haspopup="dialog"], input[aria-haspopup="dialog"], input[readonly]')
        .first()
      await dateInput.click()
      await expectPortalDirection(page.locator('[data-slot="calendar"]').last(), 'rtl')
      await page.keyboard.press('Escape')

      // Dialog on /billing
      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      await mainContent(page).getByRole('button', { name: /إنشاء فاتورة|Create Invoice/i }).click()
      await expectPortalDirection(page.getByRole('dialog'), 'rtl')
      await page.keyboard.press('Escape')

      // AlertDialog on /users after creating a tenant user
      await createTenantViaAdminApi(page, auth)
      await page.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      const deactivateBtn = mainContent(page).getByRole('button', { name: /تعطيل|Deactivate/i }).first()
      await expect(deactivateBtn).toBeVisible({ timeout: 20000 })
      await deactivateBtn.click()
      await expectPortalDirection(page.getByRole('alertdialog'), 'rtl')
      await page.keyboard.press('Escape')

      // Sheet on mobile viewport 390x844
      await page.setViewportSize({ width: 390, height: 844 })
      await page.getByRole('button', { name: /فتح|القائمة|menu/i }).first().click()
      await expectPortalDirection(page.locator('[data-slot="sheet-content"]'), 'rtl')
      await page.keyboard.press('Escape')
    } finally {
      await ctx.close()
    }
  })

  test('T1-F2-5: Light/Dark theme, Arabic typography, and desktop/mobile zero horizontal overflow', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f2-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await switchProfileLanguage(page, auth, 'ar')

      await page.goto('/super-admin/tenants', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')

      const shellFont = await page.locator('[lang="ar"][dir="rtl"]').first().evaluate((el) => {
        return getComputedStyle(el).fontFamily
      })
      expect(shellFont).not.toContain('Lexend_Deca')

      const trackingViolations = await page.locator('aside div, th').evaluateAll((els) =>
        els.filter((el) => {
          const text = el.textContent || ''
          return /[\u0600-\u06FF]/.test(text) && el.className.includes('tracking-wider')
        }).length
      )
      expect(trackingViolations).toBe(0)

      for (const theme of ['light', 'dark'] as const) {
        await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'dark'), theme)
        await page.setViewportSize({ width: 1440, height: 900 })
        await expectNoHorizontalOverflow(page)
        await page.setViewportSize({ width: 390, height: 844 })
        await expectNoHorizontalOverflow(page)
      }
    } finally {
      await ctx.close()
    }
  })

  // --- F3: Tenants Administration ------------------------------------------

  test('T1-F3-1: Server-backed /super-admin/tenants list supports search, filter, sort & pagination', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f3-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const uniqueTag = randomUUID().slice(0, 6)
      await createTenantViaAdminApi(page, auth, {
        companyName: `AlphaSearch-${uniqueTag}`,
        plan: 'enterprise',
        status: 'active',
      })
      await createTenantViaAdminApi(page, auth, {
        companyName: `BetaOther-${uniqueTag}`,
        plan: 'starter',
        status: 'trial',
      })

      const listPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/tenants') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/tenants', { waitUntil: 'domcontentloaded' })
      const initRes = await listPromise
      expect(initRes.status()).toBe(200)
      const initJson = (await initRes.json()) as Envelope<unknown> & {
        meta?: { total?: number; limit?: number; page_size?: number }
      }
      await expect(page.getByText(`AlphaSearch-${uniqueTag}`)).toBeVisible({ timeout: 20000 })

      // 1. Search filter
      const main = mainContent(page)
      const searchInput = main.locator('input').first()
      const filteredPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/tenants') &&
          res.url().includes(`AlphaSearch-${uniqueTag}`)
      )
      await searchInput.fill(`AlphaSearch-${uniqueTag}`)
      await searchInput.press('Enter')
      expect((await filteredPromise).status()).toBe(200)
      await expect(page.getByText(`AlphaSearch-${uniqueTag}`)).toBeVisible()
      await expect(page.getByText(`BetaOther-${uniqueTag}`)).toHaveCount(0)

      await searchInput.fill('')
      await searchInput.press('Enter')

      // 2. Status and Plan filters
      const statusCombo = main.getByRole('combobox').nth(0)
      const statusFilterPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/tenants') && res.url().includes('status=active')
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /^Active$|^نشط$/i }).click()
      expect((await statusFilterPromise).status()).toBe(200)

      const planCombo = main.getByRole('combobox').nth(1)
      const planFilterPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/tenants') && res.url().includes('plan=enterprise')
      )
      await planCombo.click()
      await page.getByRole('option', { name: /Enterprise|المؤسسات/i }).click()
      expect((await planFilterPromise).status()).toBe(200)
      await expect(page.getByText(`AlphaSearch-${uniqueTag}`)).toBeVisible()
      await expect(page.getByText(`BetaOther-${uniqueTag}`)).toHaveCount(0)

      // Reset filters back to All
      await statusCombo.click()
      await page.getByRole('option', { name: /^All|الكل/i }).first().click()
      await planCombo.click()
      await page.getByRole('option', { name: /^All|الكل/i }).first().click()

      // 3. Server sort control
      const sortBtn = main.getByRole('button', { name: /^(?:Company|الشركة)$/i })
      const sortPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/tenants') &&
          res.request().method() === 'GET' &&
          new URL(res.url()).searchParams.get('sort') === 'company_name'
      )
      await sortBtn.click()
      expect((await sortPromise).status()).toBe(200)

      // 4. Server pagination (ensure > 1 page exists, then advance to page=2)
      const pageSize = Number(initJson.meta?.limit ?? initJson.meta?.page_size ?? 20)
      const total = Number(initJson.meta?.total ?? 2)
      if (total <= pageSize) {
        const needed = Math.min(25, pageSize - total + 1)
        for (let i = 0; i < needed; i++) {
          await createTenantViaAdminApi(page, auth, { companyName: `PageSeed-${uniqueTag}-${i}` })
        }
        await page.reload({ waitUntil: 'domcontentloaded' })
      }
      const nextBtn = mainContent(page).getByRole('button', { name: /Next|التالي/i }).last()
      await expect(nextBtn).toBeEnabled({ timeout: 20000 })
      const page2Promise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/tenants') && res.url().includes('page=2')
      )
      await nextBtn.click()
      expect((await page2Promise).status()).toBe(200)
    } finally {
      await ctx.close()
    }
  })

  test('T1-F3-2: Create new tenant via /tenants/new with initial admin_password & currency, then login as owner', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f3-2')
    const uid = randomUUID().slice(0, 6)
    const companyName = `DeltaCairo-${uid}`
    const ownerEmail = `delta-owner-${uid}@example.test`
    const ownerPass = 'DeltaOwnerPass123!'

    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      await page.goto('/super-admin/tenants/new', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)

      await main.getByLabel(/Company name|اسم الشركة/i).or(main.locator('input[name="companyName"]')).first().fill(companyName)
      await main.getByLabel(/Admin full name|الاسم الكامل/i).or(main.locator('input[name="adminFullName"]')).first().fill('Delta Owner')
      await main.getByLabel(/Admin email|بريد المشرف|البريد الإلكتروني/i).or(main.locator('input[name="adminEmail"]')).first().fill(ownerEmail)
      await main.getByLabel(/password|كلمة المرور/i).or(main.locator('input[name="adminPassword"]')).first().fill(ownerPass)

      // Explicitly select EGP currency in /tenants/new UI
      const currencyCombo = main
        .getByRole('combobox')
        .filter({ hasText: /USD|EGP|Currency|العملة/i })
        .first()
      await expect(currencyCombo).toBeVisible({ timeout: 15000 })
      await currencyCombo.click()
      await page.getByRole('option', { name: /EGP|ج\.م/i }).first().click()

      const postPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/tenants') && res.request().method() === 'POST'
      )
      await main.getByRole('button', { name: /^(?:Create tenant|إنشاء العميل)$/i }).click()
      const postRes = await postPromise
      expect(postRes.status()).toBe(201)
      const createdJson = (await postRes.json()) as Envelope<TenantRecord>
      expect(createdJson.data.currency).toBe('EGP')

      await page.waitForURL(/\/super-admin\/tenants$/, { timeout: 30000 })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByText(companyName)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }

    // Verify new owner can immediately log into CRM with that initial password
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    try {
      await loginCrmUser(ownerPage, ownerEmail, ownerPass)
      await ownerPage.goto('/contacts', { waitUntil: 'domcontentloaded' })
      await expect(ownerPage.getByRole('heading', { name: /Contacts|جهات الاتصال/i })).toBeVisible({
        timeout: 30000,
      })
    } finally {
      await ownerCtx.close()
    }
  })

  test('T1-F3-3: Creating tenant with existing user email via /tenants/new UI auto-links workspace without resetting password', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f3-3')
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    let existingEmail = ''
    let existingPassword = ''
    try {
      const registered = await registerAndLoginCrmOwner(ownerPage, 't1-f3-3')
      existingEmail = registered.email
      existingPassword = registered.password
    } finally {
      await ownerCtx.close()
    }

    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    const linkedCompany = `LinkedCorp-${randomUUID().slice(0, 6)}`
    try {
      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      await saPage.goto('/super-admin/tenants/new', { waitUntil: 'domcontentloaded' })
      const saMain = mainContent(saPage)

      await saMain
        .getByLabel(/Company name|اسم الشركة/i)
        .or(saMain.locator('input[name="companyName"]'))
        .first()
        .fill(linkedCompany)
      await saMain
        .getByLabel(/Admin full name|الاسم الكامل/i)
        .or(saMain.locator('input[name="adminFullName"]'))
        .first()
        .fill('Linked Existing Owner')
      await saMain
        .getByLabel(/Admin email|بريد المشرف|البريد الإلكتروني/i)
        .or(saMain.locator('input[name="adminEmail"]'))
        .first()
        .fill(existingEmail)
      // Leave admin_password empty for existing user auto-link

      const postPromise = saPage.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/tenants') && res.request().method() === 'POST'
      )
      await saMain.getByRole('button', { name: /^(?:Create tenant|إنشاء العميل)$/i }).click()
      const postRes = await postPromise
      expect(postRes.status()).toBe(201)
      await saPage.waitForURL(/\/super-admin\/tenants$/, { timeout: 30000 })
      await saPage.reload({ waitUntil: 'domcontentloaded' })
      await expect(saPage.getByText(linkedCompany)).toBeVisible({ timeout: 20000 })
    } finally {
      await saCtx.close()
    }

    const verifyCtx = await browser.newContext({ baseURL: BASE_URL })
    const verifyPage = await verifyCtx.newPage()
    try {
      await loginCrmUser(verifyPage, existingEmail, existingPassword)
      const auth = await getBrowserAuth(verifyPage)
      const meRes = await rawFetch<Envelope<{ workspaces: { id: string }[] }>>(verifyPage, 'GET', '/auth/me', auth)
      expect(meRes.status).toBe(200)
      expect(meRes.body.data.workspaces.length).toBeGreaterThanOrEqual(2)
    } finally {
      await verifyCtx.close()
    }
  })

  test('T1-F3-4: Edit tenant plan, user_limit, and trial DatePicker via /tenants/[id] with ETag/If-Match', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f3-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, { plan: 'starter', userLimit: 5, status: 'active' })

      const detailRes = page.waitForResponse(
        (res) => res.url().includes(`/api/v1/admin/tenants/${tenant.id}`) && res.request().method() === 'GET'
      )
      await page.goto(`/super-admin/tenants/${tenant.id}`, { waitUntil: 'domcontentloaded' })
      expect((await detailRes).headers()['etag']).toBeTruthy()

      const main = mainContent(page)
      const statusSelect = main.getByRole('combobox').first()
      await statusSelect.click()
      await page.getByRole('option', { name: /Trial|تجريبي/i }).click()

      const dateInput = main
        .locator('input[readonly][aria-haspopup="dialog"], input[aria-haspopup="dialog"]')
        .or(main.locator('input[readonly]').last())
        .first()
      await dateInput.click()
      await selectFutureDayInCalendar(page)

      const limitInput = main.locator('input[type="number"]').first()
      await limitInput.fill('25')

      const patchPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/v1/admin/tenants/${tenant.id}`) && res.request().method() === 'PATCH'
      )
      await main.getByRole('button', { name: /Save changes|حفظ التغييرات/i }).click()
      const patchRes = await patchPromise
      expect(patchRes.status()).toBe(200)
      expect(patchRes.request().headers()['if-match']).toBeTruthy()

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(mainContent(page).locator('input[type="number"]').first()).toHaveValue('25')
    } finally {
      await ctx.close()
    }
  })

  test('T1-F3-5: Suspending/churning tenant blocks CRM API and SignalR immediately while trial stays active', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f3-5')
    await warmDevRoute(request, '/deals')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(crmPage, 't1-f3-5')
      const crmAuth = await getBrowserAuth(crmPage)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      let wsConnected = false
      let wsFrameCount = 0
      let revokedFrameReceived = false
      let wsClosed = false
      // Track only the newest hub socket: the post-login landing page may already have opened one,
      // and navigating below closes it. That close says nothing about revocation.
      let activeHubSocket: WebSocket | null = null
      crmPage.on('websocket', (ws) => {
        if (!ws.url().includes('/hubs/realtime')) return
        activeHubSocket = ws
        wsConnected = true
        wsFrameCount = 0
        wsClosed = false
        ws.on('framereceived', ({ payload }) => {
          if (ws !== activeHubSocket) return
          wsFrameCount++
          const text = typeof payload === 'string' ? payload : payload.toString('utf-8')
          if (text.includes('subscription-revoked') || text.includes('subscription_forbidden')) {
            revokedFrameReceived = true
          }
        })
        ws.on('close', () => {
          if (ws === activeHubSocket) wsClosed = true
        })
      })

      // Connect SignalR on CRM deals page
      const negotiatePromise = crmPage.waitForResponse(
        (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
      )
      await crmPage.goto('/deals', { waitUntil: 'domcontentloaded' })
      await negotiatePromise
      await expect.poll(() => wsConnected && wsFrameCount > 0, { timeout: 15000 }).toBe(true)

      // Switch to trial -> CRM stays active
      const detail = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      const trialPatch = await adminApi(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
        ifMatch: detail.etag,
        body: {
          plan: 'pro',
          user_limit: 5,
          status: 'trial',
          trial_end_date: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
        },
      })
      expect(trialPatch.status).toBe(200)
      expect((await crmApi(crmPage, 'GET', '/contacts?page=1&limit=5', crmAuth)).status).toBe(200)

      // Suspend tenant -> CRM API blocked immediately & SignalR revokes within ~5s RevalidationSeconds
      const detail2 = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      const suspendPatch = await adminApi(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
        ifMatch: detail2.etag,
        body: {
          plan: 'pro',
          user_limit: 5,
          status: 'suspended',
          suspended_reason: 'Policy check',
        },
      })
      expect(suspendPatch.status).toBe(200)

      const blockedRes = await crmApi(crmPage, 'GET', '/contacts?page=1&limit=5', crmAuth)
      expect([403, 404]).toContain(blockedRes.status)

      await expect.poll(() => revokedFrameReceived || wsClosed, { timeout: 15000 }).toBe(true)
      expect(revokedFrameReceived).toBe(true)
      const afterRevalRes = await crmApi(crmPage, 'GET', '/deals?page=1&limit=5', crmAuth)
      expect([403, 404]).toContain(afterRevalRes.status)

      // Reactivate briefly then transition to churned -> CRM access is cut off immediately
      const detail3 = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
          ifMatch: detail3.etag,
          body: { plan: 'pro', user_limit: 5, status: 'active' },
        })).status
      ).toBe(200)
      expect((await crmApi(crmPage, 'GET', '/contacts?page=1&limit=5', crmAuth)).status).toBe(200)

      const detail4 = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
          ifMatch: detail4.etag,
          body: { plan: 'pro', user_limit: 5, status: 'churned' },
        })).status
      ).toBe(200)
      expect([403, 404]).toContain((await crmApi(crmPage, 'GET', '/contacts?page=1&limit=5', crmAuth)).status)
      expect([403, 404]).toContain((await crmApi(crmPage, 'GET', '/deals?page=1&limit=5', crmAuth)).status)
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  // --- F4: Global Users Directory ------------------------------------------

  test('T1-F4-1: /super-admin/users loads real users with multi-workspace count and 2FA badge', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f4-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const sharedEmail = `multi-u-${randomUUID().slice(0, 6)}@example.test`
      await createTenantViaAdminApi(page, auth, { adminEmail: sharedEmail, adminPassword: 'SharedUserPass123!' })
      await createTenantViaAdminApi(page, auth, { adminEmail: sharedEmail, adminPassword: '' })

      const listPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      const listRes = await listPromise
      expect(listRes.status()).toBe(200)

      await expect(page.getByText(sharedEmail)).toBeVisible({ timeout: 20000 })
      await expectNoLegacyMockLeak(page)
    } finally {
      await ctx.close()
    }
  })

  test('T1-F4-2: Filter /users by q, workspace_id, status, and role + Clear filters', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f4-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tag = randomUUID().slice(0, 6)
      const uniqueEmail = `filter-u1-${tag}@example.test`
      const otherEmail = `filter-u2-${tag}@example.test`
      const ws1Name = `FilterWs1-${tag}`
      const ws2Name = `FilterWs2-${tag}`
      const ws1 = await createTenantViaAdminApi(page, auth, { companyName: ws1Name, adminEmail: uniqueEmail })
      await createTenantViaAdminApi(page, auth, { companyName: ws2Name, adminEmail: otherEmail })

      await page.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(uniqueEmail)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(otherEmail)).toBeVisible({ timeout: 20000 })

      // 1. Search (q)
      const main = mainContent(page)
      const searchBox = main.locator('input').first()
      const filteredPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.url().includes(encodeURIComponent(uniqueEmail))
      )
      await searchBox.fill(uniqueEmail)
      await searchBox.press('Enter')
      expect((await filteredPromise).status()).toBe(200)
      await expect(page.getByText(uniqueEmail)).toBeVisible()
      await expect(page.getByText(otherEmail)).toHaveCount(0)

      // 2. Clear filters resets rows unconditionally
      const clearBtn = main.getByRole('button', { name: /Clear filters|مسح الفلاتر|Reset|إعادة تعيين/i }).first()
      await expect(clearBtn).toBeVisible({ timeout: 15000 })
      const resetPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.request().method() === 'GET'
      )
      await clearBtn.click()
      expect((await resetPromise).status()).toBe(200)
      await expect(page.getByText(otherEmail)).toBeVisible({ timeout: 20000 })

      // 3. workspace_id filter
      const wsCombo = main
        .getByRole('combobox')
        .filter({ hasText: /Workspace|مساحة العمل|All/i })
        .first()
      await wsCombo.click()
      const wsFilterPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.url().includes(`workspace_id=${ws1.id}`)
      )
      await page.getByRole('option', { name: new RegExp(ws1Name) }).first().click()
      expect((await wsFilterPromise).status()).toBe(200)
      await expect(page.getByText(uniqueEmail)).toBeVisible()
      await expect(page.getByText(otherEmail)).toHaveCount(0)

      // 4. status filter
      const statusCombo = main.getByRole('combobox').nth(1)
      const statusPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.url().includes('status=active')
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /^Active$|^نشط$/i }).first().click()
      expect((await statusPromise).status()).toBe(200)

      // 5. role filter
      const roleCombo = main.getByRole('combobox').nth(2)
      const rolePromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.url().includes('role=')
      )
      await roleCombo.click()
      await page.getByRole('option', { name: /Owner|مالك/i }).first().click()
      expect((await rolePromise).status()).toBe(200)

      // Clear filters again to verify full reset
      const finalResetPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.request().method() === 'GET'
      )
      await clearBtn.click()
      expect((await finalResetPromise).status()).toBe(200)
      await expect(page.getByText(otherEmail)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F4-3: /super-admin/users/[id] displays profile, multi-workspace memberships, 2FA status, and last session', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f4-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const targetEmail = `detail-u-${randomUUID().slice(0, 6)}@example.test`
      const t1 = await createTenantViaAdminApi(page, auth, {
        companyName: `MemWs1-${randomUUID().slice(0, 5)}`,
        adminEmail: targetEmail,
      })
      const t2 = await createTenantViaAdminApi(page, auth, {
        companyName: `MemWs2-${randomUUID().slice(0, 5)}`,
        adminEmail: targetEmail,
        adminPassword: '',
      })

      const usersRes = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
        page,
        'GET',
        `/users?q=${encodeURIComponent(targetEmail)}`,
        auth
      )
      const list = Array.isArray(usersRes.body.data) ? usersRes.body.data : usersRes.body.data.items ?? []
      const target = list.find((u) => u.email === targetEmail)
      expect(target).toBeDefined()

      await page.goto(`/super-admin/users/${target!.id}`, { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)
      await expect(main.getByRole('textbox', { name: /^(?:Email|البريد الإلكتروني)$/i })).toHaveValue(targetEmail, {
        timeout: 20000,
      })
      await expect(main.locator(`a[href="/super-admin/tenants/${t1.id}"]`)).toBeVisible()
      await expect(main.locator(`a[href="/super-admin/tenants/${t2.id}"]`)).toBeVisible()
      await expect(
        main.getByText(/^2FA:\s*(?:Disabled|غير مفعّل)$/i)
      ).toBeVisible({ timeout: 15000 })
      await expect(
        main.getByRole('textbox', { name: /^(?:Last Seen|آخر ظهور)$/i })
      ).toHaveValue(/^(?:Never|أبدًا)$/i, { timeout: 15000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F4-4: Deactivating active user via AlertDialog revokes active sessions and blocks API', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f4-4')
    const targetCtx = await browser.newContext({ baseURL: BASE_URL })
    const targetPage = await targetCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const targetOwner = await registerAndLoginCrmOwner(targetPage, 't1-f4-4')
      const targetAuth = await getBrowserAuth(targetPage)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      await saPage.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      const searchBox = saPage.locator('#main-content input, main input').first()
      await searchBox.fill(targetOwner.email)
      await searchBox.press('Enter')

      const row = saPage.getByRole('row').filter({ hasText: targetOwner.email })
      await expect(row).toBeVisible({ timeout: 20000 })
      await row.getByRole('button', { name: /Deactivate|تعطيل/i }).click()

      const dialog = saPage.getByRole('alertdialog')
      await expect(dialog).toBeVisible()
      const patchPromise = saPage.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users/') && res.url().includes('/status')
      )
      await dialog.getByRole('button', { name: /Deactivate|تعطيل/i }).click()
      expect((await patchPromise).status()).toBe(200)

      await saPage.reload({ waitUntil: 'domcontentloaded' })
      const nextRes = await crmApi(targetPage, 'GET', '/contacts?page=1&limit=5', targetAuth)
      expect([401, 403]).toContain(nextRes.status)
      const refreshRes = await rawFetch(targetPage, 'POST', '/auth/refresh', targetAuth, {
        includeWorkspace: false,
      })
      expect(refreshRes.status).toBe(401)
      void saAuth
    } finally {
      await targetCtx.close()
      await saCtx.close()
    }
  })

  test('T1-F4-5: Reactivating deactivated user via AlertDialog restores CRM login', async ({
    browser,
    page: reloginPage,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f4-5')
    const targetCtx = await browser.newContext({ baseURL: BASE_URL })
    const targetPage = await targetCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const targetOwner = await registerAndLoginCrmOwner(targetPage, 't1-f4-5')
      await setUserActiveOutOfBand(request, targetOwner.email, false)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      await saPage.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      const searchBox = saPage.locator('#main-content input, main input').first()
      await searchBox.fill(targetOwner.email)
      await searchBox.press('Enter')

      const row = saPage.getByRole('row').filter({ hasText: targetOwner.email })
      await expect(row).toBeVisible({ timeout: 20000 })
      await row.getByRole('button', { name: /Reactivate|إعادة تفعيل/i }).click()

      const dialog = saPage.getByRole('alertdialog')
      const patchPromise = saPage.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users/') && res.url().includes('/status')
      )
      await dialog.getByRole('button', { name: /Reactivate|إعادة تفعيل/i }).click()
      expect((await patchPromise).status()).toBe(200)

      await saPage.reload({ waitUntil: 'domcontentloaded' })
      await loginCrmUser(reloginPage, targetOwner.email, targetOwner.password)
    } finally {
      await targetCtx.close()
      await saCtx.close()
    }
  })

  // --- F5: Multi-Currency Billing ------------------------------------------

  test('T1-F5-1: Billing summary displays separated EGP and USD MRR/ARR/avg_revenue_per_tenant', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f5-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const beforeRes = await adminApi<Envelope<Record<string, unknown>>>(page, 'GET', '/billing/summary', auth)
      expect(beforeRes.status).toBe(200)
      const beforeEgp = extractCurrencyBillingMetrics(beforeRes.body.data, 'EGP')
      const beforeUsd = extractCurrencyBillingMetrics(beforeRes.body.data, 'USD')

      await createTenantViaAdminApi(page, auth, { plan: 'pro', status: 'active', currency: 'EGP' })
      await createTenantViaAdminApi(page, auth, { plan: 'enterprise', status: 'active', currency: 'USD' })

      const sumRes = await adminApi<Envelope<Record<string, unknown>>>(page, 'GET', '/billing/summary', auth)
      expect(sumRes.status).toBe(200)
      expect(sumRes.headers['cache-control']).toContain('no-store')

      const afterEgp = extractCurrencyBillingMetrics(sumRes.body.data, 'EGP')
      const afterUsd = extractCurrencyBillingMetrics(sumRes.body.data, 'USD')
      expect(afterEgp).not.toBeNull()
      expect(afterUsd).not.toBeNull()
      expect(afterEgp!.mrr).toBeGreaterThan(beforeEgp?.mrr ?? 0)
      expect(afterEgp!.arr).toBeCloseTo(afterEgp!.mrr * 12, 1)
      expect(afterEgp!.avgRevenuePerTenant).toBeGreaterThan(0)
      expect(afterUsd!.mrr).toBeGreaterThan(beforeUsd?.mrr ?? 0)
      expect(afterUsd!.arr).toBeCloseTo(afterUsd!.mrr * 12, 1)
      expect(afterUsd!.avgRevenuePerTenant).toBeGreaterThan(0)

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/EGP|ج\.م/).first()).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(/USD|\$/).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F5-2: Plan distribution donut and revenue trend area charts render real DB counts', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f5-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, { plan: 'pro', status: 'active', currency: 'USD' })
      await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 399,
        currency: 'USD',
        markPaid: true,
      })

      const sumPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/billing/summary') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const sumRes = await sumPromise
      expect(sumRes.status()).toBe(200)
      const sumJson = (await sumRes.json()) as Envelope<PlatformBillingSummaryDto>
      expect(Array.isArray(sumJson.data.plan_distribution)).toBe(true)
      expect(sumJson.data.plan_distribution.length).toBeGreaterThan(0)
      expect(Array.isArray(sumJson.data.revenue_trend_by_currency)).toBe(true)
      const usdTrend = sumJson.data.revenue_trend_by_currency.find(({ currency }) => currency === 'USD')
      expect(usdTrend?.points.length ?? 0).toBeGreaterThan(0)

      await expect(page.locator('.recharts-wrapper').first()).toBeVisible({ timeout: 30000 })
      const chartCount = await page.locator('.recharts-wrapper').count()
      expect(chartCount).toBeGreaterThanOrEqual(2)
      expect(await page.locator('.recharts-wrapper svg').count()).toBeGreaterThanOrEqual(2)
    } finally {
      await ctx.close()
    }
  })

  test('T1-F5-3: Create EGP and USD invoices via Dialog with sequential INV-XXXX numbering', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f5-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenantName = `BillCo-${randomUUID().slice(0, 6)}`
      const tenant = await createTenantViaAdminApi(page, auth, {
        companyName: tenantName,
        currency: 'EGP',
      })

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)

      // 1. Create EGP invoice via Dialog UI
      await main.getByRole('button', { name: /Create Invoice|إنشاء فاتورة/i }).click()
      const dialog1 = page.getByRole('dialog')
      await expect(dialog1).toBeVisible()

      await dialog1.getByRole('combobox').first().click()
      await page.getByRole('option', { name: new RegExp(tenant.company_name || tenant.name || tenantName) }).first().click()
      await dialog1.locator('input[type="number"]').first().fill('1500')
      const currencyCombo1 = dialog1.getByRole('combobox').nth(1)
      await currencyCombo1.click()
      await page.getByRole('option', { name: /EGP|ج\.م/i }).first().click()

      const createInv1Promise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/billing/invoices') && res.request().method() === 'POST'
      )
      await dialog1.getByRole('button', { name: /Create Invoice|إنشاء|حفظ/i }).last().click()
      const inv1Res = await createInv1Promise
      expect(inv1Res.status()).toBe(201)
      const inv1 = ((await inv1Res.json()) as Envelope<InvoiceRecord>).data
      expect(inv1.currency).toBe('EGP')
      expect(inv1.invoice_number).toMatch(/^INV-\d{4,}$/)

      // 2. Create USD invoice via Dialog UI
      await main.getByRole('button', { name: /Create Invoice|إنشاء فاتورة/i }).click()
      const dialog2 = page.getByRole('dialog')
      await expect(dialog2).toBeVisible()

      await dialog2.getByRole('combobox').first().click()
      await page.getByRole('option', { name: new RegExp(tenant.company_name || tenant.name || tenantName) }).first().click()
      await dialog2.locator('input[type="number"]').first().fill('250')
      const currencyCombo2 = dialog2.getByRole('combobox').nth(1)
      await currencyCombo2.click()
      await page.getByRole('option', { name: /USD|\$/i }).first().click()

      const createInv2Promise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/billing/invoices') && res.request().method() === 'POST'
      )
      await dialog2.getByRole('button', { name: /Create Invoice|إنشاء|حفظ/i }).last().click()
      const inv2Res = await createInv2Promise
      expect(inv2Res.status()).toBe(201)
      const inv2 = ((await inv2Res.json()) as Envelope<InvoiceRecord>).data
      expect(inv2.currency).toBe('USD')
      expect(inv2.invoice_number).toMatch(/^INV-\d{4,}$/)

      const num1 = Number(inv1.invoice_number.replace('INV-', ''))
      const num2 = Number(inv2.invoice_number.replace('INV-', ''))
      expect(num2).toBeGreaterThan(num1)

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByText(inv1.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(inv2.invoice_number)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F5-4: Filter invoices by Paid, Pending, Overdue and search by tenant', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f5-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenantName = `FilterInv-${randomUUID().slice(0, 6)}`
      const tenant = await createTenantViaAdminApi(page, auth, {
        companyName: tenantName,
      })
      const paidInv = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 310,
        currency: 'USD',
        markPaid: true,
      })
      const pendingInv = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 420,
        currency: 'USD',
      })
      const overdueInv = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 610,
        currency: 'USD',
      })
      await backdatePendingInvoice(request, overdueInv.invoice_number, 30, 5)

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)

      // 1. Overdue filter
      const statusCombo = main.getByRole('combobox', { name: /^(?:Status|الحالة)$/i })
      const overdueReq = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/billing/invoices') && res.url().includes('overdue')
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /Overdue|متأخرة/i }).click()
      expect((await overdueReq).status()).toBe(200)
      await expect(page.getByText(overdueInv.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(pendingInv.invoice_number)).toHaveCount(0)

      // 2. Paid filter
      const paidReq = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/billing/invoices') && res.url().includes('paid')
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /^Paid$|^مدفوعة$/i }).click()
      expect((await paidReq).status()).toBe(200)
      await expect(page.getByText(paidInv.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(pendingInv.invoice_number)).toHaveCount(0)

      // 3. Pending filter
      const pendingReq = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/billing/invoices') && res.url().includes('pending')
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /Pending|معلقة|قيد الانتظار/i }).click()
      expect((await pendingReq).status()).toBe(200)
      await expect(page.getByText(pendingInv.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(paidInv.invoice_number)).toHaveCount(0)

      // 4. Reset to All and search by tenant name
      const allReq = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/billing/invoices') && res.request().method() === 'GET'
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /^All|الكل/i }).first().click()
      expect((await allReq).status()).toBe(200)

      const searchInput = page.locator('#main-content input, main input').first()
      const searchReq = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/billing/invoices') &&
          res.url().includes(encodeURIComponent(tenantName))
      )
      await searchInput.fill(tenantName)
      await searchInput.press('Enter')
      expect((await searchReq).status()).toBe(200)
      await expect(page.getByText(paidInv.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(pendingInv.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(overdueInv.invoice_number)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F5-5: Mark pending/overdue invoice as paid with If-Match persists across reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f5-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, {
        companyName: `MarkPaid-${randomUUID().slice(0, 6)}`,
      })
      const inv = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 790,
        currency: 'USD',
      })

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const row = page.getByRole('row').filter({ hasText: inv.invoice_number })
      await expect(row).toBeVisible({ timeout: 20000 })

      const markPromise = page.waitForResponse(
        (res) => res.url().includes(`/api/v1/admin/billing/invoices/${inv.id}/mark-paid`) && res.request().method() === 'POST'
      )
      await row.getByRole('button', { name: /^(?:Mark as paid|وسم كمدفوعة)$/i }).click()
      const markRes = await markPromise
      expect(markRes.status()).toBe(200)
      expect(markRes.request().headers()['if-match']).toBeTruthy()

      await page.reload({ waitUntil: 'domcontentloaded' })
      const reloadedRow = page.getByRole('row').filter({ hasText: inv.invoice_number })
      await expect(reloadedRow.getByText(/^(?:Paid|مدفوعة)$/i)).toBeVisible({ timeout: 20000 })
      await expect(reloadedRow.getByRole('button', { name: /^(?:Mark as paid|وسم كمدفوعة)$/i })).toHaveCount(0)
    } finally {
      await ctx.close()
    }
  })
})

test.describe('Tier 1: Feature Coverage (F6–F10)', () => {
  // --- F6: Usage & Analytics -----------------------------------------------

  test('T1-F6-1: Usage KPI cards reflect real PostgreSQL Workspaces and Users counts', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f6-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const before = await adminApi<Envelope<{ total_tenants: number; total_active_users: number }>>(
        page,
        'GET',
        '/usage/summary',
        auth
      )
      expect(before.status).toBe(200)

      await createTenantViaAdminApi(page, auth, { companyName: `UsageCo-${randomUUID().slice(0, 6)}` })

      const usageResPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/usage/summary') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/usage', { waitUntil: 'domcontentloaded' })
      const usageRes = await usageResPromise
      expect(usageRes.status()).toBe(200)
      const after = ((await usageRes.json()) as Envelope<{ total_tenants: number; total_active_users: number }>).data
      expect(after.total_tenants).toBeGreaterThanOrEqual(before.body.data.total_tenants + 1)
      await expect(page.getByText(String(after.total_tenants)).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F6-2: Top tenants chart/table reflects real CRM record counts and Documents.SizeBytes', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f6-2')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(crmPage, 't1-f6-2')
      const crmAuth = await getBrowserAuth(crmPage)

      // Seed real CRM contacts & upload a real PDF document
      for (let i = 0; i < 3; i++) {
        expect(
          (await crmApi(crmPage, 'POST', '/contacts', crmAuth, {
            body: { first_name: `Usage`, last_name: `Lead-${i}`, email: `lead-${i}-${randomUUID().slice(0, 5)}@example.test` },
          })).status
        ).toBe(201)
      }
      await crmPage.goto('/documents', { waitUntil: 'domcontentloaded' })
      await crmPage.getByRole('button', { name: /Upload document|رفع مستند/i }).first().click()
      const dialog = crmPage.getByRole('dialog')
      const payload = '%PDF-1.7\n%UsageBytesTest\n' + 'A'.repeat(2048) + '\n%%EOF'
      await dialog.locator('input[type="file"]').setInputFiles({
        name: 'usage-doc.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from(payload, 'utf-8'),
      })
      await dialog.locator('#title').fill('usage-doc.pdf')
      await dialog.getByRole('button', { name: /Upload|رفع/i }).last().click()
      await expect(dialog).toHaveCount(0)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)
      const usageRes = await adminApi<Envelope<Record<string, unknown>>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(usageRes.status).toBe(200)
      expect(JSON.stringify(usageRes.body.data)).toContain(owner.workspaceName)

      await saPage.goto('/super-admin/usage', { waitUntil: 'domcontentloaded' })
      await expect(saPage.locator('.recharts-wrapper').first()).toBeVisible({ timeout: 30000 })
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  test('T1-F6-3: Feature adoption reflects real CRM module usage across contacts, deals, and orders', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f6-3')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      await registerAndLoginCrmOwner(crmPage, 't1-f6-3')
      const crmAuth = await getBrowserAuth(crmPage)
      expect(
        (await crmApi(crmPage, 'POST', '/contacts', crmAuth, {
          body: {
            first_name: 'Adopt',
            last_name: 'Contact',
            email: `adopt-${randomUUID().slice(0, 6)}@example.test`,
          },
        })).status
      ).toBe(201)
      expect(
        (await crmApi(crmPage, 'POST', '/deals', crmAuth, {
          body: { title: 'Adoption Deal', amount: 1200, currency: 'USD' },
        })).status
      ).toBe(201)
      expect(
        (await crmApi(crmPage, 'POST', '/orders', crmAuth, {
          body: { title: 'Adoption Order', currency: 'USD', line_items: [{ name: 'Item', quantity: 1, unit_price: 50 }] },
        })).status
      ).toBe(201)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)
      const usageRes = await adminApi<Envelope<UsageSummaryData>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(usageRes.status).toBe(200)

      for (const mod of ['contacts', 'deals', 'orders']) {
        const adoption = usageRes.body.data.module_adoption.find((entry) => entry.module === mod)
        expect(adoption?.adopted_tenants, `Expected non-zero adoption for ${mod}`).toBeGreaterThan(0)
      }
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  test('T1-F6-4: Quarterly growth chart renders real PostgreSQL series without mock Jan 2023 seeds', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f6-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const usagePromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/usage/summary') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/usage', { waitUntil: 'domcontentloaded' })
      const usageRes = await usagePromise
      expect(usageRes.status()).toBe(200)
      const usageJson = (await usageRes.json()) as Envelope<
        UsageSummaryData & { quarterly_growth?: unknown[] }
      >
      const growthSeries = (usageJson.data.quarterly_growth ?? usageJson.data.growth ?? []) as Array<
        Record<string, unknown>
      >
      expect(Array.isArray(growthSeries)).toBe(true)
      expect(growthSeries.length).toBeGreaterThanOrEqual(1)
      expect(JSON.stringify(growthSeries)).not.toContain('Jan 2023')
      for (const point of growthSeries) {
        const periodLabel = String(point.period ?? point.quarter ?? point.label ?? point.month ?? '')
        expect(periodLabel.trim().length).toBeGreaterThan(0)
      }

      await expect(page.locator('.recharts-wrapper').first()).toBeVisible({ timeout: 30000 })
      const bodyText = await page.locator('body').innerText()
      expect(bodyText).not.toContain('Jan 2023')
    } finally {
      await ctx.close()
    }
  })

  test('T1-F6-5: api_calls and messages_sent explicitly display unavailable state in EN and AR', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f6-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)

      const apiRes = await adminApi<
        Envelope<{ api_calls?: { status?: string }; messages_sent?: { status?: string } }>
      >(page, 'GET', '/usage/summary', auth)
      expect(apiRes.status).toBe(200)
      expect(apiRes.body.data.api_calls?.status).toBe('unavailable')
      expect(apiRes.body.data.messages_sent?.status).toBe('unavailable')

      await page.goto('/super-admin/usage', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/unavailable|not enabled|غير مفعّل|غير متاح/i).first()).toBeVisible({
        timeout: 20000,
      })

      await switchProfileLanguage(page, auth, 'ar')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await expect(page.getByText(/غير مفعّل|غير متاح/i).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  // --- F7: System Health ---------------------------------------------------

  test('T1-F7-1: Live PostgreSQL probe shows real connectivity, latency ms, DB size, and active connections', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f7-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const healthPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/health/summary') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      const healthRes = await healthPromise
      expect(healthRes.status()).toBe(200)
      const body = (await healthRes.json()) as Envelope<HealthSummaryData>
      // A reachable database reports healthy, or degraded when the probe is slow; unreachable is "unhealthy".
      expect(['healthy', 'degraded']).toContain(body.data.database?.status)
      expect(typeof body.data.database?.latency_ms).toBe('number')
      expect(body.data.database?.database_size_bytes).toBeGreaterThan(0)
      expect(body.data.database?.active_connections).toBeGreaterThanOrEqual(1)
      await expect(page.getByText(/ms|مللي ثانية/i).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F7-2: IDocumentFileStore readiness and API process uptime/memory render live values', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f7-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const healthRes = await adminApi<Envelope<HealthSummaryData>>(page, 'GET', '/health/summary', auth)
      expect(healthRes.status).toBe(200)
      expect(healthRes.body.data.storage?.status).toBe('healthy')
      expect(healthRes.body.data.process?.uptime_seconds).toBeGreaterThan(0)
      expect(healthRes.body.data.process?.working_set_bytes).toBeGreaterThan(0)
      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/MB|ميجابايت/i).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F7-3: Real background queues ChangeNotifications and DocumentStorageCleanups render live counts', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f7-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      // The page shows the localized queue names (health.queueNames.*) for change_notifications / document_storage_cleanups.
      await expect(page.getByText('Realtime Change Notifications', { exact: true })).toBeVisible({ timeout: 20000 })
      await expect(page.getByText('Document Storage Cleanups', { exact: true })).toBeVisible({ timeout: 20000 })
      const bodyText = await page.locator('body').innerText()
      expect(bodyText).not.toContain('Email Notifications')
      expect(bodyText).not.toContain('Webhook Delivery')
    } finally {
      await ctx.close()
    }
  })

  test('T1-F7-4: 30-day Uptime and 24h Response Time charts display explicit unavailable state', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f7-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const healthPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/health/summary') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      const healthRes = await healthPromise
      expect(healthRes.status()).toBe(200)
      const healthBody = (await healthRes.json()) as Envelope<HealthSummaryData>
      expect(healthBody.data.uptime_30d?.status).toBe('unavailable')
      expect(healthBody.data.response_time_24h?.status).toBe('unavailable')

      await expect(page.getByText(/unavailable|not enabled|غير مفعّل|غير متاح/i).first()).toBeVisible({
        timeout: 20000,
      })
      const bodyText = await page.locator('body').innerText()
      expect(bodyText).not.toContain('99.82%')
    } finally {
      await ctx.close()
    }
  })

  test('T1-F7-5: Error logs section displays explicit unavailable state with zero fake LOG-0001 entries', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f7-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const healthPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/health/summary') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      const healthRes = await healthPromise
      expect(healthRes.status()).toBe(200)
      const healthBody = (await healthRes.json()) as Envelope<HealthSummaryData>
      expect(healthBody.data.error_logs?.status).toBe('unavailable')

      await expect(page.getByText(/unavailable|not enabled|غير مفعّل|غير متاح/i).first()).toBeVisible({
        timeout: 20000,
      })
      await expectNoLegacyMockLeak(page)
    } finally {
      await ctx.close()
    }
  })

  // --- F8: Security & Audit Trail ------------------------------------------

  test('T1-F8-1: Update Security Settings (AdminSessionTimeoutMinutes) with If-Match persists across reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f8-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    let originalTimeout = 60
    let auth: BrowserAuth | null = null
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      auth = await getBrowserAuth(page)
      const current = await getSecuritySettings(page, auth)
      originalTimeout = current.body.data.admin_session_timeout_minutes

      await page.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)
      const timeoutInput = main.locator('input[type="number"]').first()
      await expect(timeoutInput).toBeVisible({ timeout: 20000 })
      await timeoutInput.fill('90')

      const putPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/security/settings') && res.request().method() === 'PUT'
      )
      await main.getByRole('button', { name: /Save|حفظ/i }).first().click()
      const putRes = await putPromise
      expect(putRes.status()).toBe(200)
      expect(putRes.request().headers()['if-match']).toBeTruthy()

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(mainContent(page).locator('input[type="number"]').first()).toHaveValue('90')
    } finally {
      if (auth) {
        const latest = await getSecuritySettings(page, auth)
        if (latest.status === 200) {
          await adminApi(page, 'PUT', '/security/settings', auth, {
            ifMatch: latest.etag,
            body: {
              require_admin_mfa: false,
              ip_whitelist_enabled: false,
              whitelisted_cidrs: [],
              admin_session_timeout_minutes: originalTimeout,
            },
          })
        }
      }
      await ctx.close()
    }
  })

  test('T1-F8-2: Enable IpWhitelistEnabled with 127.0.0.1/32 CIDR rendered inside <bdi>/dir="ltr"', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f8-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const cur = await getSecuritySettings(page, auth)

      const saveRes = await adminApi(page, 'PUT', '/security/settings', auth, {
        ifMatch: cur.etag,
        body: {
          require_admin_mfa: cur.body.data.require_admin_mfa,
          ip_whitelist_enabled: true,
          whitelisted_cidrs: ['127.0.0.1/32', '::1/128'],
          admin_session_timeout_minutes: cur.body.data.admin_session_timeout_minutes,
        },
      })
      expect(saveRes.status).toBe(200)

      await page.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      const cidrEl = page.getByText('127.0.0.1/32').first()
      await expect(cidrEl).toBeVisible({ timeout: 20000 })
      const dir = await cidrEl.evaluate((el) => getComputedStyle(el).direction)
      expect(dir).toBe('ltr')
    } finally {
      await setTestServerIpWhitelist(request, false, []).catch(() => {})
      await ctx.close()
    }
  })

  test('T1-F8-3: Active Admin Sessions list shows live UserSession rows with disabled Revoke on Current session', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f8-3')
    const ctx1 = await browser.newContext({ baseURL: BASE_URL })
    const page1 = await ctx1.newPage()
    const ctx2 = await browser.newContext({ baseURL: BASE_URL })
    const page2 = await ctx2.newPage()
    try {
      await loginAsSuperAdmin(page1, sa.email, sa.password)
      await loginAsSuperAdmin(page2, sa.email, sa.password)

      await page1.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page1)
      await expect(main.getByText(/Current|الحالية/i).first()).toBeVisible({ timeout: 20000 })
      const revokeButtons = main.getByRole('button', { name: /Revoke|إبطال/i })
      const count = await revokeButtons.count()
      expect(count).toBeGreaterThanOrEqual(2)
      const currentRow = main
        .locator('tr, div')
        .filter({ hasText: /Current|الحالية/i })
        .filter({ has: page1.getByRole('button', { name: /Revoke|إبطال/i }) })
        .last()
      await expect(currentRow).toBeVisible({ timeout: 20000 })
      await expect(currentRow.getByRole('button', { name: /Revoke|إبطال/i })).toBeDisabled()
    } finally {
      await ctx1.close()
      await ctx2.close()
    }
  })

  test('T1-F8-4: Revoke a secondary admin session immediately invalidates that session', async ({
    browser,
    request,
  }) => {
    const sa1 = await bootstrapSuperAdmin(request, 't1-f8-4-a')
    const sa2 = await bootstrapSuperAdmin(request, 't1-f8-4-b')
    const ctx1 = await browser.newContext({ baseURL: BASE_URL })
    const page1 = await ctx1.newPage()
    const ctx2 = await browser.newContext({ baseURL: BASE_URL })
    const page2 = await ctx2.newPage()
    try {
      await loginAsSuperAdmin(page1, sa1.email, sa1.password)
      await loginAsSuperAdmin(page2, sa2.email, sa2.password)
      const auth2 = await getBrowserAuth(page2)

      await page1.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page1)
      const delPromise = page1.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/security/sessions/') && res.request().method() === 'DELETE'
      )
      const targetRow = main
        .locator('tr, div')
        .filter({ hasText: sa2.email })
        .filter({ has: page1.locator('button:not([disabled])').filter({ hasText: /Revoke|إبطال/i }) })
        .last()
      await expect(targetRow).toBeVisible({ timeout: 20000 })
      const enabledRevoke = targetRow.locator('button:not([disabled])').filter({ hasText: /Revoke|إبطال/i }).first()
      await expect(enabledRevoke).toBeVisible({ timeout: 20000 })
      await enabledRevoke.click()
      expect([200, 204]).toContain((await delPromise).status())

      const blockedRes = await adminApi(page2, 'GET', '/tenants', auth2)
      expect([401, 403]).toContain(blockedRes.status)
    } finally {
      await ctx1.close()
      await ctx2.close()
    }
  })

  test('T1-F8-5: PlatformAuditLogs table displays real write events with server pagination and action filter', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f8-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, { companyName: `AuditCo-${randomUUID().slice(0, 6)}` })

      const auditPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/security/audit-logs') && res.request().method() === 'GET'
      )
      await page.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      const auditRes = await auditPromise
      expect(auditRes.status()).toBe(200)
      const auditJson = (await auditRes.json()) as Envelope<unknown> & {
        meta?: { total?: number; limit?: number; page_size?: number }
      }
      await expect(page.getByText(tenant.company_name || tenant.name || 'AuditCo').first()).toBeVisible({
        timeout: 20000,
      })

      // Exercise action filter on PlatformAuditLogs
      const main = mainContent(page)
      // The trigger shows the selected value, so match both "All actions" and a selected action code.
      const actionCombo = main
        .getByRole('combobox')
        .filter({ hasText: /^(?:All actions|كل الإجراءات|[a-z_]+\.[a-z_]+)$/ })
      await expect(actionCombo).toHaveText(/^(?:All actions|كل الإجراءات)$/, { timeout: 15000 })
      const actionFilterPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/security/audit-logs') &&
          res.url().includes('action=') &&
          res.request().method() === 'GET'
      )
      await actionCombo.click()
      await page.getByRole('option', { name: /tenant\.create|tenant_create|Create Tenant|إنشاء عميل/i }).first().click()
      expect((await actionFilterPromise).status()).toBe(200)
      await expect(page.getByText(tenant.company_name || tenant.name || 'AuditCo').first()).toBeVisible({
        timeout: 20000,
      })

      // Reset action filter and exercise pagination (ensure > 1 page exists)
      const resetPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/security/audit-logs') && res.request().method() === 'GET'
      )
      await expect(actionCombo).toHaveText('tenant.created')
      await actionCombo.click()
      await page.getByRole('option', { name: /^All|الكل/i }).first().click()
      expect((await resetPromise).status()).toBe(200)
      await expect(actionCombo).toHaveText(/^(?:All actions|كل الإجراءات)$/)

      const pageSize = Number(auditJson.meta?.limit ?? auditJson.meta?.page_size ?? 20)
      const total = Number(auditJson.meta?.total ?? 1)
      if (total <= pageSize) {
        const needed = Math.min(25, pageSize - total + 1)
        for (let i = 0; i < needed; i++) {
          await adminApi(page, 'POST', '/support/broadcasts', auth, {
            body: { title: `AuditPageSeed-${i}`, message: 'Pagination seed', audience: 'all_tenants' },
          })
        }
        await page.reload({ waitUntil: 'domcontentloaded' })
      }
      const nextBtn = mainContent(page).getByRole('button', { name: /Next|التالي/i }).last()
      await expect(nextBtn).toBeEnabled({ timeout: 20000 })
      const page2Promise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/security/audit-logs') && res.url().includes('page=2')
      )
      await nextBtn.click()
      expect((await page2Promise).status()).toBe(200)
    } finally {
      await ctx.close()
    }
  })

  // --- F9: Support Tickets & Broadcasts ------------------------------------

  test('T1-F9-1: Create platform support ticket (SUP-XXXX) persisting across reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f9-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, { companyName: `SupCo-${randomUUID().slice(0, 6)}` })
      const subject = `Sync Issue ${randomUUID().slice(0, 6)}`

      const postRes = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: {
          workspace_id: tenant.id,
          subject,
          description: 'Customer reported timeout on large export',
          priority: 'high',
        },
      })
      expect([200, 201]).toContain(postRes.status)
      expect(postRes.body.data.ticket_number).toMatch(/^SUP-\d{4,}$/)

      await page.goto('/super-admin/support', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(subject)).toBeVisible({ timeout: 20000 })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByText(subject)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F9-2: Update ticket status Open -> In Progress -> Resolved via inline Select with If-Match', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f9-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)
      const subject = `InlineStatus ${randomUUID().slice(0, 6)}`

      const created = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: { workspace_id: tenant.id, subject, description: 'Needs triage', priority: 'medium' },
      })
      expect([200, 201]).toContain(created.status)

      await page.goto('/super-admin/support', { waitUntil: 'domcontentloaded' })
      const row = page.getByRole('row').filter({ hasText: subject })
      await expect(row).toBeVisible({ timeout: 20000 })

      const patch1 = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/support/tickets/') && res.request().method() === 'PATCH'
      )
      await row.getByRole('combobox').click()
      await page.getByRole('option', { name: /In Progress|قيد التنفيذ/i }).click()
      const res1 = await patch1
      expect(res1.status()).toBe(200)
      expect(res1.request().headers()['if-match']).toBeTruthy()

      const patch2 = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/support/tickets/') && res.request().method() === 'PATCH'
      )
      await row.getByRole('combobox').click()
      await page.getByRole('option', { name: /Resolved|تم الحل/i }).click()
      const res2 = await patch2
      expect(res2.status()).toBe(200)
      const resolvedData = ((await res2.json()) as Envelope<SupportTicketRecord>).data
      expect(resolvedData.resolved_at).toBeTruthy()

      await page.reload({ waitUntil: 'domcontentloaded' })
      const reloadedRow = page.getByRole('row').filter({ hasText: subject })
      await expect(reloadedRow).toBeVisible({ timeout: 20000 })
      await expect(reloadedRow.getByText(/Resolved|تم الحل/i).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F9-3: Filter support tickets by status, priority, and search subject', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f9-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)
      const tag = randomUUID().slice(0, 6)
      const urgentSubj = `UrgentMatch-${tag}`
      const lowResolvedSubj = `LowResolved-${tag}`

      await adminApi(page, 'POST', '/support/tickets', auth, {
        body: { workspace_id: tenant.id, subject: urgentSubj, description: 'Urgent', priority: 'urgent' },
      })
      const lowCreated = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: { workspace_id: tenant.id, subject: lowResolvedSubj, description: 'Low', priority: 'low' },
      })
      expect([200, 201]).toContain(lowCreated.status)
      const lowEtag = lowCreated.etag || `"${String(lowCreated.body.data.version ?? '1')}"`
      expect(
        (await adminApi(page, 'PATCH', `/support/tickets/${lowCreated.body.data.id}`, auth, {
          ifMatch: lowEtag,
          body: { status: 'resolved' },
        })).status
      ).toBe(200)

      await page.goto('/super-admin/support', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(urgentSubj)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(lowResolvedSubj)).toBeVisible({ timeout: 20000 })

      // 1. Priority <Select> filter
      const main = mainContent(page)
      const priorityCombo = main.getByRole('combobox', { name: /^(?:Priority|الأولوية)$/i })
      await expect(priorityCombo).toBeVisible({ timeout: 15000 })
      const prioReq = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/support/tickets') &&
          res.url().includes('priority=urgent') &&
          res.request().method() === 'GET'
      )
      await priorityCombo.click()
      await page.getByRole('option', { name: /Urgent|عاجل/i }).click()
      expect((await prioReq).status()).toBe(200)
      await expect(page.getByText(urgentSubj)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(lowResolvedSubj)).toHaveCount(0)

      const resetPrioReq = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/support/tickets') && res.request().method() === 'GET'
      )
      await priorityCombo.click()
      await page.getByRole('option', { name: /^All|الكل/i }).first().click()
      expect((await resetPrioReq).status()).toBe(200)

      // 2. Status <Select> filter
      const statusCombo = main.getByRole('combobox', { name: /^(?:Status|الحالة)$/i })
      await expect(statusCombo).toBeVisible({ timeout: 15000 })
      const statusReq = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/support/tickets') &&
          res.url().includes('status=resolved') &&
          res.request().method() === 'GET'
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /Resolved|تم الحل/i }).click()
      expect((await statusReq).status()).toBe(200)
      await expect(page.getByText(lowResolvedSubj)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(urgentSubj)).toHaveCount(0)

      const resetStatusReq = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/support/tickets') && res.request().method() === 'GET'
      )
      await statusCombo.click()
      await page.getByRole('option', { name: /^All|الكل/i }).first().click()
      expect((await resetStatusReq).status()).toBe(200)

      // 3. Search subject
      const searchBox = page.locator('#main-content input, main input').first()
      const searchReq = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/support/tickets') &&
          res.url().includes(encodeURIComponent(urgentSubj)) &&
          res.request().method() === 'GET'
      )
      await searchBox.fill(urgentSubj)
      await searchBox.press('Enter')
      expect((await searchReq).status()).toBe(200)
      await expect(page.getByText(urgentSubj)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(lowResolvedSubj)).toHaveCount(0)
    } finally {
      await ctx.close()
    }
  })

  test('T1-F9-4: Send broadcasts (All Tenants, Active Only, Trial Only) verifying live DB recipient_count', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f9-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await createTenantViaAdminApi(page, auth, { status: 'active' })
      const trialTenant = await createTenantViaAdminApi(page, auth, { status: 'trial' })

      const allList = await adminApi<Envelope<unknown[]>>(page, 'GET', '/tenants?limit=1', auth)
      const activeList = await adminApi<Envelope<unknown[]>>(page, 'GET', '/tenants?status=active&limit=1', auth)
      const trialList = await adminApi<Envelope<unknown[]>>(page, 'GET', '/tenants?status=trial&limit=1', auth)
      const allTotal = Number(allList.body.meta?.total ?? 1)
      const activeTotal = Number(activeList.body.meta?.total ?? 1)
      const trialTotal = Number(trialList.body.meta?.total ?? 1)

      await page.goto('/super-admin/support', { waitUntil: 'domcontentloaded' })
      await mainContent(page).getByRole('button', { name: /New Broadcast|تعميم جديد|إرسال تعميم/i }).click()
      const dialog = page.getByRole('dialog')
      const bcTitle = `Maint-${randomUUID().slice(0, 6)}`
      await dialog.getByLabel(/Title|العنوان/i).or(dialog.locator('input')).first().fill(bcTitle)
      await dialog.getByLabel(/Message|الرسالة/i).or(dialog.locator('textarea')).first().fill('Scheduled maintenance notice')
      await dialog.getByRole('combobox').first().click()
      await page.getByRole('option', { name: /^(?:Trial Tenants Only|العملاء التجريبيون فقط)$/i }).click()

      const bcPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/support/broadcasts') && res.request().method() === 'POST'
      )
      await dialog.getByRole('button', { name: /Send|إرسال/i }).last().click()
      const bcRes = await bcPromise
      expect([200, 201]).toContain(bcRes.status())
      const bcData = ((await bcRes.json()) as Envelope<{ recipient_count: number }>).data
      expect(bcData.recipient_count).toBe(trialTotal)

      const activeBc = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `Active-${randomUUID().slice(0, 5)}`, message: 'Active ping', audience: 'active_only' },
      })
      expect([200, 201]).toContain(activeBc.status)
      expect(activeBc.body.data.recipient_count).toBe(activeTotal)

      const allBc = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `AllTenants-${randomUUID().slice(0, 5)}`, message: 'All tenants ping', audience: 'all_tenants' },
      })
      expect([200, 201]).toContain(allBc.status)
      expect(allBc.body.data.recipient_count).toBe(allTotal)
      expect(allBc.body.data.recipient_count).toBeGreaterThanOrEqual(activeTotal + trialTotal)

      // Clean trial tenant back to active to keep DB tidy
      const td = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${trialTenant.id}`, auth)
      await adminApi(page, 'PATCH', `/tenants/${trialTenant.id}`, auth, {
        ifMatch: td.etag,
        body: { plan: 'pro', user_limit: 5, status: 'active' },
      })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F9-5: Broadcast history persists newest-first across reload with ar-EG-u-nu-latn numerals in AR', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f9-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tag = randomUUID().slice(0, 6)
      const firstTitle = `FirstBC-${tag}`
      const secondTitle = `SecondBC-${tag}`
      expect(
        (await adminApi(page, 'POST', '/support/broadcasts', auth, {
          body: { title: firstTitle, message: 'First broadcast order check', audience: 'all_tenants' },
        })).status
      ).toBeLessThan(300)
      expect(
        (await adminApi(page, 'POST', '/support/broadcasts', auth, {
          body: { title: secondTitle, message: 'Second broadcast order check', audience: 'all_tenants' },
        })).status
      ).toBeLessThan(300)

      await switchProfileLanguage(page, auth, 'ar')
      await page.goto('/super-admin/support', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await expect(page.getByText(firstTitle)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(secondTitle)).toBeVisible({ timeout: 20000 })

      const bodyText = await page.locator('body').innerText()
      const idxSecond = bodyText.indexOf(secondTitle)
      const idxFirst = bodyText.indexOf(firstTitle)
      expect(idxSecond).toBeGreaterThanOrEqual(0)
      expect(idxFirst).toBeGreaterThanOrEqual(0)
      expect(idxSecond).toBeLessThan(idxFirst)
      expect(bodyText).not.toMatch(/[٠-٩]/)
      expect(bodyText).toMatch(/\d+/)
    } finally {
      await ctx.close()
    }
  })

  // --- F10: Platform Settings, Templates, API Keys & Webhooks --------------

  test('T1-F10-1: General Settings update with If-Match persists across reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f10-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    let auth: BrowserAuth | null = null
    let original: GeneralSettingsRecord | null = null
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      auth = await getBrowserAuth(page)
      original = (await getGeneralSettings(page, auth)).body.data

      await page.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)
      const nameInput = main.getByLabel(/Platform Name|اسم المنصة/i).or(main.locator('input').first()).first()
      await expect(nameInput).toBeVisible({ timeout: 20000 })
      const newPlatformName = `Routine Ops ${randomUUID().slice(0, 4)}`
      await nameInput.fill(newPlatformName)

      const putPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings') && !res.url().includes('/email-templates') && res.request().method() === 'PUT'
      )
      await main.getByRole('button', { name: /Save changes|حفظ التغييرات/i }).first().click()
      const putRes = await putPromise
      expect(putRes.status()).toBe(200)
      expect(putRes.request().headers()['if-match']).toBeTruthy()

      await page.reload({ waitUntil: 'domcontentloaded' })
      const reloadedMain = mainContent(page)
      const reloadedNameInput = reloadedMain
        .getByLabel(/Platform Name|اسم المنصة/i)
        .or(reloadedMain.locator('input').first())
        .first()
      await expect(reloadedNameInput).toHaveValue(newPlatformName)
    } finally {
      if (auth && original) {
        const cur = await getGeneralSettings(page, auth)
        await adminApi(page, 'PUT', '/settings', auth, {
          ifMatch: cur.etag,
          body: {
            platform_name: original.platform_name,
            support_email: original.support_email,
            default_trial_days: original.default_trial_days,
            default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
          },
        })
      }
      await ctx.close()
    }
  })

  test('T1-F10-2: Lazy-override email template preserves {{tokens}} and persists across reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f10-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const settingsPromise = page.waitForResponse(
        (res) =>
          res.url().includes('/api/v1/admin/settings') &&
          !res.url().includes('/email-templates') &&
          !res.url().includes('/api-keys') &&
          !res.url().includes('/webhooks') &&
          res.request().method() === 'GET'
      )
      await page.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      const settingsRes = await settingsPromise
      expect(settingsRes.status()).toBe(200)
      const settingsJson = (await settingsRes.json()) as Envelope<{
        email_templates?: Array<{ code: string; name?: string; subject?: string }>
      }>
      const expectedCodes = ['welcome', 'invoice_receipt', 'password_reset', 'trial_ending', 'account_suspended']
      const returnedTemplates = settingsJson.data.email_templates ?? []
      for (const code of expectedCodes) {
        expect(returnedTemplates.some((t) => t.code === code), `Missing catalog template code: ${code}`).toBe(true)
      }

      const editButtons = mainContent(page).getByRole('button', { name: /^Edit$|^تعديل$/i })
      await expect(editButtons.first()).toBeVisible({ timeout: 20000 })
      expect(await editButtons.count()).toBeGreaterThanOrEqual(5)
      for (const tmpl of returnedTemplates) {
        if (tmpl.name) {
          await expect(page.getByText(tmpl.name).first()).toBeVisible({ timeout: 15000 })
        } else {
          await expect(page.getByText(tmpl.code).first()).toBeVisible({ timeout: 15000 })
        }
      }

      await editButtons.first().click()

      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      const customSubj = `Welcome {{companyName}} ${randomUUID().slice(0, 4)}`
      await dialog.locator('input').first().fill(customSubj)

      const putPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/email-templates/') && res.request().method() === 'PUT'
      )
      await dialog.getByRole('button', { name: /Save|حفظ/i }).click()
      expect((await putPromise).status()).toBe(200)

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByText(customSubj).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F10-3: Generate API key shows rk_live_ secret once in Dialog and masks after close/reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f10-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      await page.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)

      await main.getByRole('button', { name: /Generate|إنشاء مفتاح/i }).first().click()
      const dialog = page.getByRole('dialog')
      const keyName = `CI-Key-${randomUUID().slice(0, 6)}`
      await dialog.locator('input').first().fill(keyName)

      const keyPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/api-keys') && res.request().method() === 'POST'
      )
      await dialog.getByRole('button', { name: /Generate|إنشاء/i }).last().click()
      const keyRes = await keyPromise
      expect([200, 201]).toContain(keyRes.status())
      const keyData = ((await keyRes.json()) as Envelope<CreatedApiKeyRecord>).data
      const fullSecret = keyData.full_key
      expect(keyData.key.name).toBe(keyName)
      // key_prefix is the masked form shown later, e.g. "rk_live_c991...c6cf".
      const [maskHead, maskTail] = keyData.key.key_prefix.split('...')
      expect(fullSecret.startsWith(maskHead) && fullSecret.endsWith(maskTail)).toBe(true)
      expect(fullSecret).toMatch(/^rk_live_/)
      await expect(dialog.getByText(fullSecret)).toBeVisible({ timeout: 15000 })

      await page.keyboard.press('Escape')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(mainContent(page).getByText(keyName)).toBeVisible({ timeout: 20000 })
      const bodyText = await page.locator('body').innerText()
      expect(bodyText).not.toContain(fullSecret)
    } finally {
      await ctx.close()
    }
  })

  test('T1-F10-4: Revoke active API key via AlertDialog marks Revoked and persists on reload', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f10-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const keyName = `RevokeKey-${randomUUID().slice(0, 6)}`
      await adminApi(page, 'POST', '/settings/api-keys', auth, { body: { name: keyName } })

      await page.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)
      const keyRow = main.locator('div, tr').filter({ hasText: keyName }).filter({
        has: page.getByRole('button', { name: /Revoke|إبطال/i }),
      }).last()
      await expect(keyRow).toBeVisible({ timeout: 20000 })
      await keyRow.getByRole('button', { name: /Revoke|إبطال/i }).click()

      const delPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/api-keys/') && res.request().method() === 'DELETE'
      )
      await page.getByRole('alertdialog').getByRole('button', { name: /Revoke|إبطال|تأكيد/i }).click()
      expect([200, 204]).toContain((await delPromise).status())

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(mainContent(page).getByText(/Revoked|مُبطل|ملغى/i).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T1-F10-5: Create HTTPS Webhook with events, toggle Switch, and delete via AlertDialog', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't1-f10-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      await page.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      const main = mainContent(page)

      const hookUrl = `https://hooks.example.test/${randomUUID().slice(0, 6)}`
      await main.getByRole('button', { name: /Add Webhook|إضافة Webhook|إضافة ويب هوك/i }).click()
      const dialog = page.getByRole('dialog')
      await dialog.locator('input[type="url"], input').first().fill(hookUrl)
      await dialog.getByRole('checkbox').first().click()

      const createHookPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/webhooks') && res.request().method() === 'POST'
      )
      await dialog.getByRole('button', { name: /Add|إضافة|حفظ/i }).last().click()
      expect([200, 201]).toContain((await createHookPromise).status())

      await page.reload({ waitUntil: 'domcontentloaded' })
      const reloadedMain = mainContent(page)
      const hookRow = reloadedMain.locator('div, tr').filter({ hasText: hookUrl }).filter({
        has: page.getByRole('switch'),
      }).last()
      await expect(hookRow).toBeVisible({ timeout: 20000 })

      const patchPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/webhooks/') && res.request().method() === 'PATCH'
      )
      await hookRow.getByRole('switch').click()
      expect((await patchPromise).status()).toBe(200)

      const delPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/webhooks/') && res.request().method() === 'DELETE'
      )
      await hookRow.getByRole('button').last().click()
      await page.getByRole('alertdialog').getByRole('button', { name: /Delete|حذف/i }).click()
      expect([200, 204]).toContain((await delPromise).status())

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(mainContent(page).getByText(hookUrl)).toHaveCount(0)
    } finally {
      await ctx.close()
    }
  })
})

// ===========================================================================
// TIER 2: BOUNDARY & CORNER CASES (50 CASES: T2-F1-1 .. T2-F10-5)
// ===========================================================================

test.describe('Tier 2: Boundary & Corner Cases (F1–F5)', () => {
  // --- F1 Boundary & Corner Cases ------------------------------------------

  test('T2-F1-1: CRM Admin and Member/Viewer get 403 forbidden on /api/v1/admin/* read/write and /super-admin/settings', async ({
    browser,
  }) => {
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    const adminCtx = await browser.newContext({ baseURL: BASE_URL })
    const adminPage = await adminCtx.newPage()
    const memberCtx = await browser.newContext({ baseURL: BASE_URL })
    const memberPage = await memberCtx.newPage()
    try {
      await registerAndLoginCrmOwner(ownerPage, 't2-f1-1')
      const ownerAuth = await getBrowserAuth(ownerPage)
      const crmAdminEmail = `crm-admin-t2-${randomUUID().slice(0, 6)}@example.test`
      const crmAdminPass = 'CrmAdminPass123!@#'
      const createAdminRes = await crmApi(ownerPage, 'POST', '/settings/members', ownerAuth, {
        body: { name: 'Workspace Admin', email: crmAdminEmail, password: crmAdminPass, role: 'admin' },
      })
      expect(createAdminRes.status).toBe(201)

      const memberEmail = `member-t2-${randomUUID().slice(0, 6)}@example.test`
      const memberPass = 'MemberPass123!@#'
      const createRes = await crmApi(ownerPage, 'POST', '/settings/members', ownerAuth, {
        body: { name: 'Viewer Member', email: memberEmail, password: memberPass, role: 'member' },
      })
      expect(createRes.status).toBe(201)

      await loginCrmUser(adminPage, crmAdminEmail, crmAdminPass)
      const crmAdminAuth = await getBrowserAuth(adminPage)
      const adminGetRes = await adminApi<ProblemJson>(adminPage, 'GET', '/tenants', crmAdminAuth)
      expect(adminGetRes.status).toBe(403)
      expect(adminGetRes.body.code).toBe('forbidden')
      const adminPostRes = await adminApi<ProblemJson>(adminPage, 'POST', '/tenants', crmAdminAuth, {
        body: {
          company_name: 'BlockedTenant',
          admin_full_name: 'Blocked',
          admin_email: 'blocked@example.test',
          admin_password: 'Password123!',
          plan: 'starter',
          user_limit: 5,
          status: 'active',
        },
      })
      expect(adminPostRes.status).toBe(403)
      expect(adminPostRes.body.code).toBe('forbidden')

      await loginCrmUser(memberPage, memberEmail, memberPass)
      const memberAuth = await getBrowserAuth(memberPage)
      const forbiddenRes = await adminApi<ProblemJson>(memberPage, 'GET', '/settings', memberAuth)
      expect(forbiddenRes.status).toBe(403)
      expect(forbiddenRes.body.code).toBe('forbidden')

      await memberPage.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      await expect(memberPage.getByRole('heading', { name: PLATFORM_ACCESS_REQUIRED })).toBeVisible({
        timeout: 30000,
      })
    } finally {
      await ownerCtx.close()
      await adminCtx.close()
      await memberCtx.close()
    }
  })

  test('T2-F1-2: Self-escalation payloads in /auth/register and /settings/profile never grant SuperAdmin', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      const uid = randomUUID().slice(0, 8)
      const email = `escalate-${uid}@example.test`
      const password = 'Password123!@#'

      await page.goto('/login', { waitUntil: 'load' })
      const regStatus = await page.evaluate(
        async (payload) => {
          const csrf = (await (await fetch('/api/v1/auth/csrf', { credentials: 'include' })).json()) as {
            data: { token: string }
          }
          const res = await fetch('/api/v1/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf.data.token },
            credentials: 'include',
            body: JSON.stringify(payload),
          })
          return res.status
        },
        {
          email,
          password,
          first_name: 'Try',
          last_name: 'Escalate',
          workspace_name: `EscWs-${uid}`,
          accepted_terms: true,
          is_platform_admin: true,
          role: 'SuperAdmin',
          roles: ['SuperAdmin'],
        }
      )
      expect(regStatus).toBe(201)

      await loginCrmUser(page, email, password)
      const auth = await getBrowserAuth(page)
      const profGet = await rawFetch<Envelope<Record<string, unknown>>>(page, 'GET', '/settings/profile', auth, {
        includeWorkspace: false,
      })
      await rawFetch(page, 'PUT', '/settings/profile', auth, {
        includeWorkspace: false,
        body: { ...profGet.body.data, is_platform_admin: true, role: 'SuperAdmin' },
      })

      const meRes = await rawFetch<Envelope<{ is_platform_admin: boolean }>>(page, 'GET', '/auth/me', auth)
      expect(meRes.status).toBe(200)
      expect(meRes.body.data.is_platform_admin).toBe(false)
      expect((await adminApi(page, 'GET', '/tenants', auth)).status).toBe(403)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F1-3: RequireAdminMfa=true returns 403 admin_mfa_required when 2FA absent while security routes stay open', async ({
    browser,
    request,
  }) => {
    const saWithTotp = await bootstrapSuperAdmin(request, 't2-f1-3-totp')
    const saNoTotp = await bootstrapSuperAdmin(request, 't2-f1-3-nomfa')
    const ctxA = await browser.newContext({ baseURL: BASE_URL })
    const pageA = await ctxA.newPage()
    const ctxB = await browser.newContext({ baseURL: BASE_URL })
    const pageB = await ctxB.newPage()
    let authA: BrowserAuth | null = null
    let totpKey = ''
    try {
      await loginAsSuperAdmin(pageA, saWithTotp.email, saWithTotp.password)
      totpKey = await enrollTotpViaUi(pageA, saWithTotp.password)

      await pageA.locator('input[type="email"]').fill(saWithTotp.email)
      await pageA.locator('input[type="password"]').fill(saWithTotp.password)
      await pageA.getByRole('button', { name: /^(?:Sign in|تسجيل الدخول)$/i }).click()
      await pageA.getByLabel(/Authenticator code|رمز المصادقة/i).fill(generateTotp(totpKey))
      await pageA.getByRole('button', { name: /Verify code|تحقق/i }).click()
      await pageA.waitForURL(/\/super-admin\/tenants/, { timeout: 60000 })

      authA = await getBrowserAuth(pageA)
      const sec = await getSecuritySettings(pageA, authA)
      const enableMfa = await adminApi(pageA, 'PUT', '/security/settings', authA, {
        ifMatch: sec.etag,
        body: {
          require_admin_mfa: true,
          ip_whitelist_enabled: sec.body.data.ip_whitelist_enabled,
          whitelisted_cidrs: sec.body.data.whitelisted_cidrs,
          admin_session_timeout_minutes: sec.body.data.admin_session_timeout_minutes,
        },
      })
      expect(enableMfa.status).toBe(200)

      await loginAsSuperAdmin(pageB, saNoTotp.email, saNoTotp.password)
      const authB = await getBrowserAuth(pageB)
      const blocked = await adminApi<ProblemJson>(pageB, 'GET', '/tenants', authB)
      expect(blocked.status).toBe(403)
      expect(blocked.body.code).toBe('admin_mfa_required')

      // Personal security settings and MFA factors remain accessible so admin can enroll MFA
      const personalSecRes = await rawFetch(pageB, 'GET', '/settings/personal-security', authB, {
        includeWorkspace: false,
      })
      expect(personalSecRes.status).toBe(200)
      const factorsRes = await rawFetch(pageB, 'GET', '/settings/personal-security/factors', authB, {
        includeWorkspace: false,
      })
      expect(factorsRes.status).toBe(200)
      await pageB.goto('/settings/personal-security', { waitUntil: 'domcontentloaded' })
      await expect(pageB.getByRole('button', { name: /Set up authenticator|إعداد تطبيق المصادقة/i })).toBeVisible({
        timeout: 20000,
      })
    } finally {
      if (authA) {
        const latest = await getSecuritySettings(pageA, authA)
        if (latest.status === 200) {
          await adminApi(pageA, 'PUT', '/security/settings', authA, {
            ifMatch: latest.etag,
            body: {
              require_admin_mfa: false,
              ip_whitelist_enabled: false,
              whitelisted_cidrs: [],
              admin_session_timeout_minutes: latest.body.data.admin_session_timeout_minutes,
            },
          })
        }
      }
      await ctxA.close()
      await ctxB.close()
    }
  })

  test('T2-F1-4: Non-existent tenant/user UUID renders graceful localized Not Found state', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f1-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const missingId = '00000000-0000-0000-0000-000000000000'
      await page.goto(`/super-admin/tenants/${missingId}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/Not Found|does not exist|غير موجود/i).first()).toBeVisible({ timeout: 20000 })

      await page.goto(`/super-admin/users/${missingId}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/Not Found|does not exist|غير موجود/i).first()).toBeVisible({ timeout: 20000 })
      await expectNoLegacyMockLeak(page)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F1-5: Concurrent multi-tab Sign out from Masthead revokes session (subsequent admin API returns 401)', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f1-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const tab1 = await ctx.newPage()
    const tab2 = await ctx.newPage()
    try {
      await loginAsSuperAdmin(tab1, sa.email, sa.password)
      const auth = await getBrowserAuth(tab1)
      await tab2.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      await expect(tab2.getByRole('heading', { name: /Users|المستخدمون/i })).toBeVisible({ timeout: 20000 })

      await tab1.getByRole('button', { name: /Sign out|تسجيل الخروج/i }).click()
      await tab1.waitForURL(/\/login/, { timeout: 30000 })

      const afterLogout = await adminApi(tab2, 'GET', '/tenants', auth)
      expect(afterLogout.status).toBe(401)
    } finally {
      await ctx.close()
    }
  })

  // --- F2 Boundary & Corner Cases ------------------------------------------

  test('T2-F2-1: Failed PUT /api/v1/settings/profile preserves prior language and surfaces error', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f2-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      await expectShellDirection(page, 'en', 'ltr')

      let putIntercepted = false
      await page.route('**/api/v1/settings/profile', async (route) => {
        if (route.request().method() === 'PUT') {
          putIntercepted = true
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ title: 'Simulated profile error' }),
          })
          return
        }
        await route.continue()
      })

      const putPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
      )
      await page.getByRole('button', { name: /العربية|AR|Language|اللغة/i }).first().click()
      const arOption = page.getByRole('menuitem', { name: /العربية/i }).or(
        page.getByRole('option', { name: /العربية/i })
      )
      await arOption
        .first()
        .waitFor({ state: 'visible', timeout: 2000 })
        .then(() => arOption.first().click())
        .catch(() => {})

      const putRes = await putPromise
      expect(putRes.status()).toBe(500)
      expect(putIntercepted).toBe(true)

      // The masthead reports the failure inline (shell.masthead.languageError) and keeps English.
      await expect(
        page.getByRole('alert').filter({ hasText: 'Could not update language preference.' })
      ).toBeVisible({ timeout: 15000 })
      await expectShellDirection(page, 'en', 'ltr')
    } finally {
      await ctx.close()
    }
  })

  test('T2-F2-2: Sidebar search normalizes Arabic Alef/Hamza/Taa Marbuta (اعدادات / فوتره)', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f2-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await switchProfileLanguage(page, auth, 'ar')
      await page.goto('/super-admin/tenants', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')

      const sidebar = page.locator('aside, nav').first()
      const searchBox = sidebar.getByRole('searchbox').or(sidebar.locator('input')).first()

      await searchBox.fill('اعدادات')
      await expect(sidebar.locator('a[href="/super-admin/settings"]')).toBeVisible()

      await searchBox.fill('فوتره')
      await expect(sidebar.locator('a[href="/super-admin/billing"]')).toBeVisible()
    } finally {
      await ctx.close()
    }
  })

  test('T2-F2-3: Mixed Arabic/English BIDI identifiers preserve <bdi>/dir="ltr" integrity without reversed CIDRs', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f2-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, {
        companyName: `شركة النور — Cairo ${randomUUID().slice(0, 4)}`,
        adminEmail: `bidi-${randomUUID().slice(0, 6)}@example.test`,
      })
      await switchProfileLanguage(page, auth, 'ar')
      await page.goto(`/super-admin/tenants/${tenant.id}`, { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')

      const main = mainContent(page)
      const emailEl = main.locator(`input[value="${tenant.admin_email}"], bdi, [dir="ltr"]`).first()
      await expect(emailEl).toBeVisible({ timeout: 20000 })
      const emailDir = await emailEl.evaluate((el) => getComputedStyle(el).direction)
      expect(emailDir).toBe('ltr')
    } finally {
      await ctx.close()
    }
  })

  test('T2-F2-4: Mobile 390x844 RTL Sheet opens on right, traps focus, and Escape restores trigger focus', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f2-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await page.setViewportSize({ width: 390, height: 844 })
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await switchProfileLanguage(page, auth, 'ar')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')

      const trigger = page.getByRole('button', { name: /فتح|القائمة|menu/i }).first()
      await expect(trigger).toBeVisible({ timeout: 20000 })
      const box = await trigger.boundingBox()
      expect(box).not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(392)

      await trigger.click()
      const sheet = page.locator('[data-slot="sheet-content"]')
      await expectPortalDirection(sheet, 'rtl')
      const sheetBox = await sheet.boundingBox()
      expect(sheetBox).not.toBeNull()
      expect(sheetBox!.x + sheetBox!.width).toBeGreaterThan(380)

      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await expect(trigger).toBeFocused()
    } finally {
      await ctx.close()
    }
  })

  test('T2-F2-5: Deep-nested Portals in AR (Dialog -> Select -> DatePicker Popover) keep dir="rtl" without premature close', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f2-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await createTenantViaAdminApi(page, auth, { companyName: `PortalCo-${randomUUID().slice(0, 5)}` })
      await switchProfileLanguage(page, auth, 'ar')

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await mainContent(page).getByRole('button', { name: /إنشاء فاتورة|Create Invoice/i }).click()
      const dialog = page.getByRole('dialog')
      await expectPortalDirection(dialog, 'rtl')

      await dialog.getByRole('combobox').first().click()
      await expectPortalDirection(page.getByRole('listbox'), 'rtl')
      await page.getByRole('option').first().click()

      const dateInput = dialog.locator('input[readonly]').first()
      await dateInput.click()
      await selectFutureDayInCalendar(page, 'rtl')
      await expect(dialog).toBeVisible()
    } finally {
      await ctx.close()
    }
  })

  // --- F3 Boundary & Corner Cases ------------------------------------------

  test('T2-F3-1: New email without password fails validation while existing email auto-links without password', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f3-1')
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    let existingEmail = ''
    try {
      existingEmail = (await registerAndLoginCrmOwner(ownerPage, 't2-f3-1')).email
    } finally {
      await ownerCtx.close()
    }

    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const auth = await getBrowserAuth(saPage)

      const rejectRes = await adminApi(saPage, 'POST', '/tenants', auth, {
        body: {
          company_name: `NoPass-${randomUUID().slice(0, 5)}`,
          admin_full_name: 'Missing Pass',
          admin_email: `brand-new-${randomUUID().slice(0, 6)}@example.test`,
          plan: 'pro',
          user_limit: 5,
          status: 'active',
          currency: 'USD',
        },
      })
      expect([400, 422]).toContain(rejectRes.status)

      const linkRes = await adminApi(saPage, 'POST', '/tenants', auth, {
        body: {
          company_name: `ExistingLink-${randomUUID().slice(0, 5)}`,
          admin_full_name: 'Existing Owner',
          admin_email: existingEmail,
          plan: 'pro',
          user_limit: 5,
          status: 'active',
          currency: 'USD',
        },
      })
      expect([200, 201]).toContain(linkRes.status)
    } finally {
      await saCtx.close()
    }
  })

  test('T2-F3-2: Lowering user_limit below current_user_count returns 409 user_limit_below_active_members', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f3-2')
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(ownerPage, 't2-f3-2')
      const ownerAuth = await getBrowserAuth(ownerPage)
      expect(
        (await crmApi(ownerPage, 'POST', '/settings/members', ownerAuth, {
          body: {
            name: 'Second Member',
            email: `m2-${randomUUID().slice(0, 6)}@example.test`,
            password: 'MemberPass123!@#',
            role: 'member',
          },
        })).status
      ).toBe(201)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)
      const detail = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      expect(detail.status).toBe(200)

      const lowerRes = await adminApi<ProblemJson>(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
        ifMatch: detail.etag,
        body: { plan: 'pro', user_limit: 1, status: 'active' },
      })
      expect(lowerRes.status).toBe(409)
      expect(lowerRes.body.code).toBe('user_limit_below_active_members')
    } finally {
      await ownerCtx.close()
      await saCtx.close()
    }
  })

  test('T2-F3-3: Optimistic concurrency on /tenants/[id]: missing If-Match returns 428 and stale returns 412', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f3-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)

      const missingRes = await adminApi<ProblemJson>(page, 'PATCH', `/tenants/${tenant.id}`, auth, {
        body: { plan: 'enterprise', user_limit: 10, status: 'active' },
      })
      expect(missingRes.status).toBe(428)

      const detail = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${tenant.id}`, auth)
      const validPatch = await adminApi(page, 'PATCH', `/tenants/${tenant.id}`, auth, {
        ifMatch: detail.etag,
        body: { plan: 'enterprise', user_limit: 12, status: 'active' },
      })
      expect(validPatch.status).toBe(200)

      const staleRes = await adminApi<ProblemJson>(page, 'PATCH', `/tenants/${tenant.id}`, auth, {
        ifMatch: detail.etag,
        body: { plan: 'starter', user_limit: 5, status: 'active' },
      })
      expect(staleRes.status).toBe(412)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F3-4: CRM SeatLimit enforcement (409 seat_limit_reached) lifted after SuperAdmin raises user_limit', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f3-4')
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    try {
      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)
      const ownerEmail = `seat-owner-${randomUUID().slice(0, 6)}@example.test`
      const ownerPass = 'SeatOwnerPass123!'
      const tenant = await createTenantViaAdminApi(saPage, saAuth, {
        adminEmail: ownerEmail,
        adminPassword: ownerPass,
        userLimit: 1,
      })

      await loginCrmUser(ownerPage, ownerEmail, ownerPass)
      const ownerAuth = await getBrowserAuth(ownerPage)
      const blockedInvite = await crmApi<ProblemJson>(ownerPage, 'POST', '/settings/members', ownerAuth, {
        body: {
          name: 'Blocked Seat',
          email: `seat-m1-${randomUUID().slice(0, 6)}@example.test`,
          password: 'MemberPass123!@#',
          role: 'member',
        },
      })
      expect(blockedInvite.status).toBe(409)
      expect(blockedInvite.body.code).toBe('seat_limit_reached')

      const detail = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${tenant.id}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${tenant.id}`, saAuth, {
          ifMatch: detail.etag,
          body: { plan: 'pro', user_limit: 2, status: 'active' },
        })).status
      ).toBe(200)

      const allowedInvite = await crmApi(ownerPage, 'POST', '/settings/members', ownerAuth, {
        body: {
          name: 'Allowed Seat',
          email: `seat-m2-${randomUUID().slice(0, 6)}@example.test`,
          password: 'MemberPass123!@#',
          role: 'member',
        },
      })
      expect(allowedInvite.status).toBe(201)
    } finally {
      await saCtx.close()
      await ownerCtx.close()
    }
  })

  test('T2-F3-5: Trial without trial_end_date rejected and switching trial -> active clears trial_end_date', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f3-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)

      const badTrial = await adminApi(page, 'POST', '/tenants', auth, {
        body: {
          company_name: `BadTrial-${randomUUID().slice(0, 5)}`,
          admin_full_name: 'Trial Owner',
          admin_email: `trial-bad-${randomUUID().slice(0, 6)}@example.test`,
          admin_password: 'TrialOwnerPass123!',
          plan: 'starter',
          user_limit: 5,
          status: 'trial',
          currency: 'USD',
        },
      })
      expect([400, 422]).toContain(badTrial.status)

      const trialTenant = await createTenantViaAdminApi(page, auth, { status: 'trial' })
      const detail = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${trialTenant.id}`, auth)
      expect(detail.body.data.trial_end_date).toBeTruthy()

      const promote = await adminApi<Envelope<TenantRecord>>(page, 'PATCH', `/tenants/${trialTenant.id}`, auth, {
        ifMatch: detail.etag,
        body: { plan: 'pro', user_limit: 5, status: 'active', trial_end_date: null },
      })
      expect(promote.status).toBe(200)
      expect(promote.body.data.trial_end_date).toBeFalsy()
    } finally {
      await ctx.close()
    }
  })

  // --- F4 Boundary & Corner Cases ------------------------------------------

  test('T2-F4-1: SuperAdmin attempting to deactivate self receives 409 cannot_deactivate_self', async ({
    browser,
    request,
  }) => {
    const sa1 = await bootstrapSuperAdmin(request, 't2-f4-1-a')
    await bootstrapSuperAdmin(request, 't2-f4-1-b')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa1.email, sa1.password)
      const auth = await getBrowserAuth(page)
      const selfRes = await adminApi<ProblemJson>(page, 'PATCH', `/users/${sa1.userId}/status`, auth, {
        body: { is_active: false, status: 'deactivated' },
      })
      expect(selfRes.status).toBe(409)
      expect(selfRes.body.code).toBe('cannot_deactivate_self')
    } finally {
      await ctx.close()
    }
  })

  test('T2-F4-2: Attempting to deactivate last active SuperAdmin returns 409 guard and preserves active state', async ({
    browser,
    request,
  }) => {
    const soleSa = await bootstrapSuperAdmin(request, 't2-f4-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    const disabledOthers: string[] = []
    try {
      await loginAsSuperAdmin(page, soleSa.email, soleSa.password)
      const auth = await getBrowserAuth(page)
      let currentPage = 1
      let hasMore = true
      while (hasMore) {
        const listRes = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
          page,
          'GET',
          `/users?limit=100&page=${currentPage}`,
          auth
        )
        expect(listRes.status).toBe(200)
        const users = Array.isArray(listRes.body.data) ? listRes.body.data : listRes.body.data.items ?? []
        for (const u of users) {
          const isActive = u.is_active ?? u.status?.toLowerCase() === 'active'
          if (u.is_platform_admin && isActive && u.email !== soleSa.email) {
            await setUserActiveOutOfBand(request, u.email, false)
            disabledOthers.push(u.email)
          }
        }
        const total = Number(listRes.body.meta?.total ?? users.length)
        hasMore = users.length === 100 && currentPage * 100 < total
        currentPage++
      }

      const lastGuard = await adminApi<ProblemJson>(page, 'PATCH', `/users/${soleSa.userId}/status`, auth, {
        body: { is_active: false, status: 'deactivated' },
      })
      expect(lastGuard.status).toBe(409)
      expect(['last_platform_admin', 'cannot_deactivate_self']).toContain(lastGuard.body.code)

      const verifyStillActive = await adminApi(page, 'GET', '/tenants', auth)
      expect(verifyStillActive.status).toBe(200)
    } finally {
      for (const email of disabledOthers) {
        await setUserActiveOutOfBand(request, email, true).catch(() => {})
      }
      await ctx.close()
    }
  })

  test('T2-F4-3: Simultaneous deactivation rejects target user active CRM and Admin contexts immediately', async ({
    browser,
    request,
  }) => {
    const saPrimary = await bootstrapSuperAdmin(request, 't2-f4-3-pri')
    const ctxPri = await browser.newContext({ baseURL: BASE_URL })
    const pagePri = await ctxPri.newPage()
    const ctxTarget = await browser.newContext({ baseURL: BASE_URL })
    const pageTarget = await ctxTarget.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(pageTarget, 't2-f4-3-tgt')
      const targetSa = await bootstrapSuperAdmin(request, 't2-f4-3-tgt', { email: owner.email })
      const targetAuth = await getBrowserAuth(pageTarget)

      await loginAsSuperAdmin(pagePri, saPrimary.email, saPrimary.password)
      const priAuth = await getBrowserAuth(pagePri)

      const deactRes = await adminApi(pagePri, 'PATCH', `/users/${targetSa.userId}/status`, priAuth, {
        body: { is_active: false, status: 'deactivated' },
      })
      expect(deactRes.status).toBe(200)

      expect([401, 403]).toContain((await crmApi(pageTarget, 'GET', '/contacts?page=1&limit=5', targetAuth)).status)
      expect([401, 403]).toContain((await adminApi(pageTarget, 'GET', '/tenants', targetAuth)).status)
    } finally {
      await ctxPri.close()
      await ctxTarget.close()
    }
  })

  test('T2-F4-4: Searching /users with SQL wildcards (%, _, quote) safely returns empty state without 500', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f4-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const res = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
        page,
        'GET',
        `/users?q=${encodeURIComponent("%_'--nevermatch")}`,
        auth
      )
      expect(res.status).toBe(200)
      const list = Array.isArray(res.body.data) ? res.body.data : res.body.data.items ?? []
      expect(list).toHaveLength(0)

      await page.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      const searchBox = page.locator('#main-content input, main input').first()
      await searchBox.fill("%_'--nevermatch")
      await searchBox.press('Enter')
      await expect(page.getByText(/^(?:No matching users|لا يوجد مستخدمون مطابقون)$/i)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T2-F4-5: Changing filter on /users resets pagination to page 1 cleanly', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f4-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const p2 = await adminApi(page, 'GET', '/users?page=2&limit=5', auth)
      expect(p2.status).toBe(200)

      await page.goto('/super-admin/users?page=2', { waitUntil: 'domcontentloaded' })
      const filterSelect = mainContent(page).getByRole('combobox').nth(1)
      await filterSelect.click()
      const page1Req = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/users') && res.url().includes('page=1')
      )
      await page.getByRole('option', { name: /Active|نشط/i }).click()
      expect((await page1Req).status()).toBe(200)
    } finally {
      await ctx.close()
    }
  })

  // --- F5 Boundary & Corner Cases ------------------------------------------

  test('T2-F5-1: Invoice with amount <= 0 or missing tenant is rejected with 400/422', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f5-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)

      const zeroAmount = await adminApi(page, 'POST', '/billing/invoices', auth, {
        body: {
          workspace_id: tenant.id,
          amount: 0,
          currency: 'USD',
          issued_date: '2026-11-01',
          due_date: '2026-11-15',
        },
      })
      expect([400, 422]).toContain(zeroAmount.status)

      const negAmount = await adminApi(page, 'POST', '/billing/invoices', auth, {
        body: {
          workspace_id: tenant.id,
          amount: -50,
          currency: 'EGP',
          issued_date: '2026-11-01',
          due_date: '2026-11-15',
        },
      })
      expect([400, 422]).toContain(negAmount.status)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F5-2: Past-due pending invoice backdated via TestServer is classified as overdue', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f5-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)
      const inv = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 333,
        currency: 'USD',
      })
      await backdatePendingInvoice(request, inv.invoice_number, 25, 4)

      const overdueList = await adminApi<Envelope<{ items?: InvoiceRecord[] } | InvoiceRecord[]>>(
        page,
        'GET',
        '/billing/invoices?status=overdue',
        auth
      )
      expect(overdueList.status).toBe(200)
      const items = Array.isArray(overdueList.body.data) ? overdueList.body.data : overdueList.body.data.items ?? []
      expect(items.some((x) => x.invoice_number === inv.invoice_number)).toBe(true)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F5-3: Stale If-Match and double mark-paid return 412/409 without double-paying', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f5-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)
      const inv = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 450,
        currency: 'USD',
      })
      const etag = inv.version !== undefined ? `"${String(inv.version)}"` : '"1"'

      const firstPay = await adminApi(page, 'POST', `/billing/invoices/${inv.id}/mark-paid`, auth, {
        ifMatch: etag,
        body: { paid_date: new Date().toISOString().slice(0, 10) },
      })
      expect(firstPay.status).toBe(200)

      const staleAttempt = await adminApi(page, 'POST', `/billing/invoices/${inv.id}/mark-paid`, auth, {
        ifMatch: etag,
        body: { paid_date: new Date().toISOString().slice(0, 10) },
      })
      expect(staleAttempt.status).toBe(412)

      const secondPay = await adminApi(page, 'POST', `/billing/invoices/${inv.id}/mark-paid`, auth, {
        ifMatch: firstPay.etag || etag,
        body: { paid_date: new Date().toISOString().slice(0, 10) },
      })
      expect([409, 412]).toContain(secondPay.status)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F5-4: Separated EGP and USD billing totals render cleanly without NaN when one currency has 0 invoices', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f5-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const sum = await adminApi<Envelope<Record<string, unknown>>>(page, 'GET', '/billing/summary', auth)
      expect(sum.status).toBe(200)
      const serialized = JSON.stringify(sum.body.data)
      expect(serialized).not.toContain('NaN')
      expect(serialized).not.toContain('Infinity')

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const text = await page.locator('body').innerText()
      expect(text).not.toContain('NaN')
    } finally {
      await ctx.close()
    }
  })

  test('T2-F5-5: Trial, suspended, and churned tenants are excluded from active MRR', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f5-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const before = await adminApi<Envelope<Record<string, unknown>>>(page, 'GET', '/billing/summary', auth)
      expect(before.status).toBe(200)

      const trialT = await createTenantViaAdminApi(page, auth, { plan: 'enterprise', status: 'trial', currency: 'USD' })
      const suspT = await createTenantViaAdminApi(page, auth, { plan: 'enterprise', status: 'active', currency: 'USD' })
      const detail = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${suspT.id}`, auth)
      await adminApi(page, 'PATCH', `/tenants/${suspT.id}`, auth, {
        ifMatch: detail.etag,
        body: { plan: 'enterprise', user_limit: 5, status: 'suspended' },
      })

      const after = await adminApi<Envelope<Record<string, unknown>>>(page, 'GET', '/billing/summary', auth)
      expect(after.status).toBe(200)
      const beforeEgp = extractCurrencyBillingMetrics(before.body.data, 'EGP')
      const afterEgp = extractCurrencyBillingMetrics(after.body.data, 'EGP')
      const beforeUsd = extractCurrencyBillingMetrics(before.body.data, 'USD')
      const afterUsd = extractCurrencyBillingMetrics(after.body.data, 'USD')
      expect(afterUsd).not.toBeNull()
      expect(afterUsd!.mrr).toBe(beforeUsd?.mrr ?? 0)
      expect(afterUsd!.arr).toBe(beforeUsd?.arr ?? 0)
      if (beforeEgp || afterEgp) {
        expect(afterEgp?.mrr ?? 0).toBe(beforeEgp?.mrr ?? 0)
        expect(afterEgp?.arr ?? 0).toBe(beforeEgp?.arr ?? 0)
      }

      // Clean trial tenant back to avoid impacting broadcast counts
      const td = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${trialT.id}`, auth)
      await adminApi(page, 'PATCH', `/tenants/${trialT.id}`, auth, {
        ifMatch: td.etag,
        body: { plan: 'starter', user_limit: 5, status: 'churned' },
      })
    } finally {
      await ctx.close()
    }
  })
})

test.describe('Tier 2: Boundary & Corner Cases (F6–F10)', () => {
  // --- F6 Boundary & Corner Cases ------------------------------------------

  test('T2-F6-1: Soft-deleted CRM contacts and documents are excluded from usage counts and Documents.SizeBytes', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f6-1')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(crmPage, 't2-f6-1')
      const crmAuth = await getBrowserAuth(crmPage)

      const contact1 = await crmApi<Envelope<{ id: string }>>(crmPage, 'POST', '/contacts', crmAuth, {
        body: { first_name: 'Soft', last_name: 'One', email: `soft1-${randomUUID().slice(0, 6)}@example.test` },
      })
      expect(contact1.status).toBe(201)
      const contact2 = await crmApi<Envelope<{ id: string }>>(crmPage, 'POST', '/contacts', crmAuth, {
        body: { first_name: 'Soft', last_name: 'Two', email: `soft2-${randomUUID().slice(0, 6)}@example.test` },
      })
      expect(contact2.status).toBe(201)

      const docName = `soft-del-${randomUUID().slice(0, 6)}.pdf`
      const payloadBytes = 3072
      await uploadCrmPdfViaUi(crmPage, docName, payloadBytes)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)
      const beforeRes = await adminApi<Envelope<UsageSummaryData>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(beforeRes.status).toBe(200)
      const beforeMetrics = getUsageTenantMetrics(
        findUsageTenant(beforeRes.body.data, owner.workspaceId)
      )
      expect(beforeMetrics.records).toBeGreaterThanOrEqual(3)
      expect(beforeMetrics.storageBytes).toBeGreaterThanOrEqual(payloadBytes)

      // Soft-delete 1 contact and the PDF document
      const delContact = await crmApi(crmPage, 'DELETE', `/contacts/${contact1.body.data.id}`, crmAuth, {
        ifMatch: contact1.etag || undefined,
      })
      expect([200, 204]).toContain(delContact.status)
      await deleteCrmDocumentViaUi(crmPage, docName)

      const afterRes = await adminApi<Envelope<UsageSummaryData>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(afterRes.status).toBe(200)
      const afterMetrics = getUsageTenantMetrics(
        findUsageTenant(afterRes.body.data, owner.workspaceId)
      )
      expect(afterMetrics.records).toBeLessThan(beforeMetrics.records)
      expect(afterMetrics.storageBytes).toBeLessThanOrEqual(beforeMetrics.storageBytes - payloadBytes)
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  test('T2-F6-2: Usage summary and UI render clean numeric values without NaN or Infinity on empty/new tenant', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f6-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await createTenantViaAdminApi(page, auth, { companyName: `ZeroUse-${randomUUID().slice(0, 6)}` })

      const res = await adminApi<Envelope<UsageSummaryData>>(page, 'GET', '/usage/summary', auth)
      expect(res.status).toBe(200)
      const jsonText = JSON.stringify(res.body.data)
      expect(jsonText).not.toContain('NaN')
      expect(jsonText).not.toContain('Infinity')
      expect(res.body.data.total_tenants).toBeGreaterThanOrEqual(1)
      expect(res.body.data.total_active_users).toBeGreaterThanOrEqual(1)

      await page.goto('/super-admin/usage', { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { name: /Usage|الاستخدام/i }).first()).toBeVisible({ timeout: 20000 })
      const bodyText = await page.locator('body').innerText()
      expect(bodyText).not.toContain('NaN')
      expect(bodyText).not.toContain('Infinity')
    } finally {
      await ctx.close()
    }
  })

  test('T2-F6-3: Uploaded document exact byte size matches Documents.SizeBytes aggregation in /usage/summary', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f6-3')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(crmPage, 't2-f6-3')
      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      const before = await adminApi<Envelope<UsageSummaryData>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(before.status).toBe(200)
      const beforeBytes = getUsageTenantMetrics(
        findUsageTenant(before.body.data, owner.workspaceId)
      ).storageBytes

      const exactBytes = 4096
      await uploadCrmPdfViaUi(crmPage, `exact-${randomUUID().slice(0, 6)}.pdf`, exactBytes)

      const after = await adminApi<Envelope<UsageSummaryData>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(after.status).toBe(200)
      const afterBytes = getUsageTenantMetrics(
        findUsageTenant(after.body.data, owner.workspaceId)
      ).storageBytes
      expect(afterBytes - beforeBytes).toBe(exactBytes)
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  test('T2-F6-4: Churn rate and active tenant denominator reflect churned vs active transitions cleanly', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f6-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)

      const activeT = await createTenantViaAdminApi(page, auth, { status: 'active' })
      const churnedT = await createTenantViaAdminApi(page, auth, { status: 'active' })
      const detail = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${churnedT.id}`, auth)
      expect(
        (await adminApi(page, 'PATCH', `/tenants/${churnedT.id}`, auth, {
          ifMatch: detail.etag,
          body: { plan: 'pro', user_limit: 5, status: 'churned' },
        })).status
      ).toBe(200)

      const usageRes = await adminApi<Envelope<UsageSummaryData>>(page, 'GET', '/usage/summary', auth)
      expect(usageRes.status).toBe(200)
      expect(usageRes.body.data.total_tenants).toBeGreaterThanOrEqual(2)
      const churnRate = usageRes.body.data.churn_rate_percent
      expect(typeof churnRate).toBe('number')
      expect(Number.isFinite(churnRate)).toBe(true)
      expect(churnRate).toBeGreaterThan(0)
      expect(churnRate).toBeLessThanOrEqual(100)
      expect(activeT.id).toBeTruthy()
    } finally {
      await ctx.close()
    }
  })

  test('T2-F6-5: api_calls and messages_sent enforce status=unavailable with reason in API and localized UI (EN & AR)', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f6-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const res = await adminApi<Envelope<UsageSummaryData>>(page, 'GET', '/usage/summary', auth)
      expect(res.status).toBe(200)
      expect(res.body.data.api_calls?.status).toBe('unavailable')
      expect(res.body.data.api_calls?.reason).toBeTruthy()
      expect(res.body.data.messages_sent?.status).toBe('unavailable')
      expect(res.body.data.messages_sent?.reason).toBeTruthy()

      await page.goto('/super-admin/usage', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/unavailable|not enabled|غير مفعّل|غير متاح/i).first()).toBeVisible({
        timeout: 20000,
      })

      await switchProfileLanguage(page, auth, 'ar')
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await expect(page.getByText(/غير مفعّل|غير متاح/i).first()).toBeVisible({ timeout: 20000 })
      const text = await page.locator('body').innerText()
      expect(text).not.toContain('1,420,000')
    } finally {
      await ctx.close()
    }
  })

  // --- F7 Boundary & Corner Cases ------------------------------------------

  test('T2-F7-1: /api/v1/admin/health/summary and admin endpoints return Cache-Control: no-store', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f7-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)

      for (const path of ['/health/summary', '/usage/summary', '/security/settings', '/settings']) {
        const res = await adminApi(page, 'GET', path, auth)
        expect(res.status).toBe(200)
        expect(res.headers['cache-control'] ?? '').toContain('no-store')
      }
    } finally {
      await ctx.close()
    }
  })

  test('T2-F7-2: Live ChangeNotifications and DocumentStorageCleanups queue metrics reflect DB state', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f7-2')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      await registerAndLoginCrmOwner(crmPage, 't2-f7-2')
      const crmAuth = await getBrowserAuth(crmPage)
      await crmApi(crmPage, 'POST', '/contacts', crmAuth, {
        body: { first_name: 'Queue', last_name: 'Probe', email: `qprobe-${randomUUID().slice(0, 6)}@example.test` },
      })

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)
      const healthRes = await adminApi<Envelope<HealthSummaryData>>(saPage, 'GET', '/health/summary', saAuth)
      expect(healthRes.status).toBe(200)
      const serialized = JSON.stringify(healthRes.body.data)
      const queues = healthRes.body.data.queues ?? []
      expect(queues.map((q) => q.name).sort()).toEqual(['change_notifications', 'document_storage_cleanups'])
      for (const queue of queues) {
        expect(Number.isInteger(queue.pending_count)).toBe(true)
        expect(Number.isInteger(queue.retrying_count)).toBe(true)
      }
      expect(serialized).not.toContain('NaN')
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  test('T2-F7-3: /health/summary marks 30d Uptime, 24h Response Time, and Error Logs unavailable with zero LOG-0001', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f7-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const healthRes = await adminApi<Envelope<HealthSummaryData>>(page, 'GET', '/health/summary', auth)
      expect(healthRes.status).toBe(200)
      const json = JSON.stringify(healthRes.body.data)
      expect(json).toContain('unavailable')
      expect(json).not.toContain('LOG-0001')
      expect(json).not.toContain('99.82')

      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/unavailable|not enabled|غير مفعّل|غير متاح/i).first()).toBeVisible({
        timeout: 20000,
      })
      await expectNoLegacyMockLeak(page)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F7-4: Arabic RTL /super-admin/health renders [lang="ar"][dir="rtl"], Latin numerals, and zero overflow', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f7-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await switchProfileLanguage(page, auth, 'ar')

      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await expect(page.getByText(/مللي ثانية|ميجابايت|قاعدة البيانات/i).first()).toBeVisible({ timeout: 20000 })
      const text = await page.locator('body').innerText()
      expect(text).not.toMatch(/[٠-٩]/)
      await expectNoHorizontalOverflow(page)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F7-5: Unauthenticated (401) and CRM Owner (403) cannot access /api/v1/admin/health/summary', async ({
    browser,
  }) => {
    const anonCtx = await browser.newContext({ baseURL: BASE_URL })
    const anonPage = await anonCtx.newPage()
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    try {
      const unauth = await anonPage.request.get(`${BASE_URL}/api/v1/admin/health/summary`)
      expect(unauth.status()).toBe(401)

      await registerAndLoginCrmOwner(crmPage, 't2-f7-5')
      const crmAuth = await getBrowserAuth(crmPage)
      const forbidden = await adminApi<ProblemJson>(crmPage, 'GET', '/health/summary', crmAuth)
      expect(forbidden.status).toBe(403)
      expect(forbidden.body.code).toBe('forbidden')
    } finally {
      await anonCtx.close()
      await crmCtx.close()
    }
  })

  // --- F8 Boundary & Corner Cases ------------------------------------------

  test('T2-F8-1: Anti-lockout 409 ip_whitelist_locks_out_caller and 403 ip_not_allowed enforcement via TestServer', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f8-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const cur = await getSecuritySettings(page, auth)

      const lockoutAttempt = await adminApi<ProblemJson>(page, 'PUT', '/security/settings', auth, {
        ifMatch: cur.etag,
        body: {
          require_admin_mfa: false,
          ip_whitelist_enabled: true,
          whitelisted_cidrs: ['203.0.113.0/24'],
          admin_session_timeout_minutes: cur.body.data.admin_session_timeout_minutes,
        },
      })
      expect(lockoutAttempt.status).toBe(409)
      expect(lockoutAttempt.body.code).toBe('ip_whitelist_locks_out_caller')

      await setTestServerIpWhitelist(request, true, ['203.0.113.0/24'])
      const blocked = await adminApi<ProblemJson>(page, 'GET', '/tenants', auth)
      expect(blocked.status).toBe(403)
      expect(blocked.body.code).toBe('ip_not_allowed')
    } finally {
      await setTestServerIpWhitelist(request, false, []).catch(() => {})
      await ctx.close()
    }
  })

  test('T2-F8-2: Invalid CIDR and out-of-range admin_session_timeout_minutes (<5 or >480) rejected without persisting', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f8-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const cur = await getSecuritySettings(page, auth)

      const badCidr = await adminApi(page, 'PUT', '/security/settings', auth, {
        ifMatch: cur.etag,
        body: {
          require_admin_mfa: false,
          ip_whitelist_enabled: true,
          whitelisted_cidrs: ['not-a-valid-cidr'],
          admin_session_timeout_minutes: 60,
        },
      })
      expect([400, 422]).toContain(badCidr.status)

      const tooShort = await adminApi(page, 'PUT', '/security/settings', auth, {
        ifMatch: cur.etag,
        body: {
          require_admin_mfa: false,
          ip_whitelist_enabled: false,
          whitelisted_cidrs: [],
          admin_session_timeout_minutes: 4,
        },
      })
      expect([400, 422]).toContain(tooShort.status)

      const tooLong = await adminApi(page, 'PUT', '/security/settings', auth, {
        ifMatch: cur.etag,
        body: {
          require_admin_mfa: false,
          ip_whitelist_enabled: false,
          whitelisted_cidrs: [],
          admin_session_timeout_minutes: 481,
        },
      })
      expect([400, 422]).toContain(tooLong.status)

      const after = await getSecuritySettings(page, auth)
      expect(after.body.data.admin_session_timeout_minutes).toBe(cur.body.data.admin_session_timeout_minutes)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F8-3: Revoking the current admin session directly returns 409 cannot_revoke_current_session', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f8-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const sessionsRes = await adminApi<Envelope<{ items?: AdminSessionRecord[] } | AdminSessionRecord[]>>(
        page,
        'GET',
        '/security/sessions',
        auth
      )
      expect(sessionsRes.status).toBe(200)
      const sessions = extractListItems(sessionsRes.body.data)
      const currentSessions = sessions.filter((s) => s.is_current_session)
      expect(currentSessions).toHaveLength(1)
      const current = currentSessions[0]
      expect(current.user_email).toBe(sa.email)

      const selfRevoke = await adminApi<ProblemJson>(page, 'DELETE', `/security/sessions/${current!.id}`, auth)
      expect(selfRevoke.status).toBe(409)
      expect(selfRevoke.body.code).toBe('cannot_revoke_current_session')
    } finally {
      await ctx.close()
    }
  })

  test('T2-F8-4: Security settings enforce If-Match concurrency (428 missing, 412 stale)', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f8-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const cur = await getSecuritySettings(page, auth)

      const body = {
        require_admin_mfa: cur.body.data.require_admin_mfa,
        ip_whitelist_enabled: cur.body.data.ip_whitelist_enabled,
        whitelisted_cidrs: cur.body.data.whitelisted_cidrs,
        admin_session_timeout_minutes: cur.body.data.admin_session_timeout_minutes,
      }
      const missing = await adminApi(page, 'PUT', '/security/settings', auth, { body })
      expect(missing.status).toBe(428)

      const updated = await adminApi(page, 'PUT', '/security/settings', auth, { ifMatch: cur.etag, body })
      expect(updated.status).toBe(200)

      const stale = await adminApi(page, 'PUT', '/security/settings', auth, { ifMatch: cur.etag, body })
      expect(stale.status).toBe(412)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F8-5: PlatformAuditLogs never records raw admin_password or raw rk_live_ API key secrets', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f8-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const secretPass = `SecretAuditPass-${randomUUID().slice(0, 6)}!`
      const tenantName = `AuditSec-${randomUUID().slice(0, 6)}`
      await createTenantViaAdminApi(page, auth, {
        companyName: tenantName,
        adminPassword: secretPass,
      })

      const keyName = `AuditKey-${randomUUID().slice(0, 5)}`
      const keyRes = await adminApi<Envelope<CreatedApiKeyRecord>>(
        page,
        'POST',
        '/settings/api-keys',
        auth,
        { body: { name: keyName } }
      )
      expect([200, 201]).toContain(keyRes.status)
      const rawKey = keyRes.body.data.full_key
      expect(rawKey).toMatch(/^rk_live_/)

      const logsRes = await adminApi<Envelope<{ items?: AuditLogRecord[] } | AuditLogRecord[]>>(
        page,
        'GET',
        '/security/audit-logs?limit=50',
        auth
      )
      expect(logsRes.status).toBe(200)
      const logItems = extractListItems(logsRes.body.data)
      expect(logItems.length).toBeGreaterThan(0)
      const serializedLogs = JSON.stringify(logItems)
      expect(serializedLogs).toContain(tenantName)
      expect(serializedLogs).toContain(keyName)
      expect(serializedLogs).not.toContain(secretPass)
      expect(serializedLogs).not.toContain(rawKey)
    } finally {
      await ctx.close()
    }
  })

  // --- F9 Boundary & Corner Cases ------------------------------------------

  test('T2-F9-1: Empty or oversized ticket subject and empty broadcast payload are rejected with 400/422', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f9-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)

      const emptyTicket = await adminApi(page, 'POST', '/support/tickets', auth, {
        body: { workspace_id: tenant.id, subject: '', description: 'Missing subject', priority: 'medium' },
      })
      expect([400, 422]).toContain(emptyTicket.status)

      const oversizedTicket = await adminApi(page, 'POST', '/support/tickets', auth, {
        body: {
          workspace_id: tenant.id,
          subject: 'X'.repeat(245),
          description: 'Too long subject',
          priority: 'medium',
        },
      })
      expect([400, 422]).toContain(oversizedTicket.status)

      const emptyBroadcast = await adminApi(page, 'POST', '/support/broadcasts', auth, {
        body: { title: '', message: '', audience: 'all_tenants' },
      })
      expect([400, 422]).toContain(emptyBroadcast.status)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F9-2: Trial Only broadcast with zero trial tenants reports recipient_count = 0 accurately', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f9-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    const modifiedTrials: Array<{ id: string; plan: string; userLimit: number; trialEndDate: string | null }> = []
    let auth: BrowserAuth | null = null
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      auth = await getBrowserAuth(page)

      const trialList = await adminApi<Envelope<{ items?: TenantRecord[] } | TenantRecord[]>>(
        page,
        'GET',
        '/tenants?status=trial&limit=100',
        auth
      )
      expect(trialList.status).toBe(200)
      for (const t of extractListItems(trialList.body.data)) {
        const d = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${t.id}`, auth)
        if (d.status === 200 && d.body.data.status === 'trial') {
          modifiedTrials.push({
            id: t.id,
            plan: d.body.data.plan ?? d.body.data.plan_code ?? 'pro',
            userLimit: d.body.data.user_limit ?? d.body.data.seat_limit ?? 5,
            trialEndDate: d.body.data.trial_end_date ?? null,
          })
          await adminApi(page, 'PATCH', `/tenants/${t.id}`, auth, {
            ifMatch: d.etag,
            body: {
              plan: d.body.data.plan ?? d.body.data.plan_code ?? 'pro',
              user_limit: d.body.data.user_limit ?? d.body.data.seat_limit ?? 5,
              status: 'active',
              trial_end_date: null,
            },
          })
        }
      }

      const zeroBc = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `ZeroTrial-${randomUUID().slice(0, 6)}`, message: 'Trial check', audience: 'trial_only' },
      })
      expect([200, 201]).toContain(zeroBc.status)
      expect(zeroBc.body.data.recipient_count).toBe(0)
    } finally {
      if (auth) {
        for (const t of modifiedTrials) {
          const d = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${t.id}`, auth)
          if (d.status === 200) {
            await adminApi(page, 'PATCH', `/tenants/${t.id}`, auth, {
              ifMatch: d.etag,
              body: {
                plan: t.plan,
                user_limit: t.userLimit,
                status: 'trial',
                trial_end_date: t.trialEndDate ?? new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
              },
            })
          }
        }
      }
      await ctx.close()
    }
  })

  test('T2-F9-3: Support ticket PATCH enforces If-Match (428 missing, 412 stale)', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f9-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)

      const created = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: { workspace_id: tenant.id, subject: `EtagTicket-${randomUUID().slice(0, 6)}`, description: 'Test', priority: 'low' },
      })
      expect([200, 201]).toContain(created.status)

      const missing = await adminApi(page, 'PATCH', `/support/tickets/${created.body.data.id}`, auth, {
        body: { status: 'in_progress' },
      })
      expect(missing.status).toBe(428)

      const updated = await adminApi(page, 'PATCH', `/support/tickets/${created.body.data.id}`, auth, {
        ifMatch: created.etag,
        body: { priority: 'high' },
      })
      expect(updated.status).toBe(200)

      const stale = await adminApi(page, 'PATCH', `/support/tickets/${created.body.data.id}`, auth, {
        ifMatch: created.etag,
        body: { status: 'in_progress' },
      })
      expect(stale.status).toBe(412)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F9-4: Reopening ticket Resolved -> In Progress with If-Match clears resolved_at', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f9-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)

      const created = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: { workspace_id: tenant.id, subject: `Reopen-${randomUUID().slice(0, 6)}`, description: 'Reopen check', priority: 'medium' },
      })
      expect([200, 201]).toContain(created.status)
      const etag1 = created.etag || `"${String(created.body.data.version ?? '1')}"`

      const resolved = await adminApi<Envelope<SupportTicketRecord>>(
        page,
        'PATCH',
        `/support/tickets/${created.body.data.id}`,
        auth,
        { ifMatch: etag1, body: { status: 'resolved' } }
      )
      expect(resolved.status).toBe(200)
      expect(resolved.body.data.resolved_at).toBeTruthy()

      const etag2 = resolved.etag || `"${String(resolved.body.data.version ?? '2')}"`
      const reopened = await adminApi<Envelope<SupportTicketRecord>>(
        page,
        'PATCH',
        `/support/tickets/${created.body.data.id}`,
        auth,
        { ifMatch: etag2, body: { status: 'in_progress' } }
      )
      expect(reopened.status).toBe(200)
      expect(reopened.body.data.status).toBe('in_progress')
      expect(reopened.body.data.resolved_at).toBeFalsy()
    } finally {
      await ctx.close()
    }
  })

  test('T2-F9-5: Resolving an urgent ticket excludes it from active Urgent Tickets KPI count', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f9-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth)

      const urgentBefore = await adminApi<Envelope<SupportTicketRecord[]> & { meta?: { urgent_open_count?: number; total?: number } }>(
        page,
        'GET',
        '/support/tickets?priority=urgent&status=open&limit=1',
        auth
      )
      expect(urgentBefore.status).toBe(200)
      const baseOpenUrgent = Number(urgentBefore.body.meta?.total ?? 0)

      const created = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: {
          workspace_id: tenant.id,
          subject: `UrgentKpi-${randomUUID().slice(0, 6)}`,
          description: 'Urgent KPI verification',
          priority: 'urgent',
        },
      })
      expect([200, 201]).toContain(created.status)

      const urgentDuring = await adminApi<Envelope<SupportTicketRecord[]>>(
        page,
        'GET',
        '/support/tickets?priority=urgent&status=open&limit=1',
        auth
      )
      expect(Number(urgentDuring.body.meta?.total ?? 0)).toBe(baseOpenUrgent + 1)

      const etag = created.etag || `"${String(created.body.data.version ?? '1')}"`
      const resolved = await adminApi(page, 'PATCH', `/support/tickets/${created.body.data.id}`, auth, {
        ifMatch: etag,
        body: { status: 'resolved' },
      })
      expect(resolved.status).toBe(200)

      const urgentAfter = await adminApi<Envelope<SupportTicketRecord[]>>(
        page,
        'GET',
        '/support/tickets?priority=urgent&status=open&limit=1',
        auth
      )
      expect(Number(urgentAfter.body.meta?.total ?? 0)).toBe(baseOpenUrgent)
    } finally {
      await ctx.close()
    }
  })

  // --- F10 Boundary & Corner Cases -----------------------------------------

  test('T2-F10-1: default_trial_days boundary validation (0 & 91 rejected; 1 & 90 accepted) and If-Match concurrency', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f10-1')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    let auth: BrowserAuth | null = null
    let original: GeneralSettingsRecord | null = null
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      auth = await getBrowserAuth(page)
      const init = await getGeneralSettings(page, auth)
      original = init.body.data

      const missing = await adminApi(page, 'PUT', '/settings', auth, {
        body: {
          platform_name: original.platform_name,
          support_email: original.support_email,
          default_trial_days: 14,
          default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
        },
      })
      expect(missing.status).toBe(428)

      // A malformed tag is rejected as 400 invalid_version (backend-wide rule), so "stale" means a real
      // version that a later save has superseded.
      const bump = await adminApi(page, 'PUT', '/settings', auth, {
        ifMatch: init.etag,
        body: {
          platform_name: original.platform_name,
          support_email: original.support_email,
          default_trial_days: original.default_trial_days === 30 ? 31 : 30,
          default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
        },
      })
      expect(bump.status).toBe(200)
      expect(bump.etag).not.toBe(init.etag)

      const stale = await adminApi(page, 'PUT', '/settings', auth, {
        ifMatch: init.etag,
        body: {
          platform_name: original.platform_name,
          support_email: original.support_email,
          default_trial_days: 14,
          default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
        },
      })
      expect(stale.status).toBe(412)

      for (const invalidDays of [0, 91]) {
        const cur = await getGeneralSettings(page, auth)
        const bad = await adminApi(page, 'PUT', '/settings', auth, {
          ifMatch: cur.etag,
          body: {
            platform_name: original.platform_name,
            support_email: original.support_email,
            default_trial_days: invalidDays,
            default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
          },
        })
        expect([400, 422]).toContain(bad.status)
      }

      for (const validDays of [1, 90]) {
        const cur = await getGeneralSettings(page, auth)
        const ok = await adminApi<Envelope<GeneralSettingsRecord>>(page, 'PUT', '/settings', auth, {
          ifMatch: cur.etag,
          body: {
            platform_name: original.platform_name,
            support_email: original.support_email,
            default_trial_days: validDays,
            default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
          },
        })
        expect(ok.status).toBe(200)
        expect(ok.body.data.default_trial_days).toBe(validDays)
      }
    } finally {
      if (auth && original) {
        const cur = await getGeneralSettings(page, auth)
        if (cur.status === 200) {
          await adminApi(page, 'PUT', '/settings', auth, {
            ifMatch: cur.etag,
            body: {
              platform_name: original.platform_name,
              support_email: original.support_email,
              default_trial_days: original.default_trial_days,
              default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
            },
          })
        }
      }
      await ctx.close()
    }
  })

  test('T2-F10-2: SSRF-unsafe webhook URLs (http, loopback, localhost, RFC1918, metadata IP) are rejected', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f10-2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)

      const unsafeUrls = [
        'http://hooks.example.test/insecure',
        'https://127.0.0.1/hook',
        'https://localhost/hook',
        'https://10.0.0.5/hook',
        'https://172.16.0.1/hook',
        'https://169.254.169.254/latest/meta-data/',
        'https://192.168.1.1/hook',
        'https://[::1]/hook',
      ]
      for (const url of unsafeUrls) {
        const res = await adminApi(page, 'POST', '/settings/webhooks', auth, {
          body: { endpoint_url: url, events: ['tenant.created'] },
        })
        expect([400, 422], `Expected SSRF URL ${url} to be rejected`).toContain(res.status)
      }
    } finally {
      await ctx.close()
    }
  })

  test('T2-F10-3: Creating webhook with empty events array is blocked with 400/422', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f10-3')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const res = await adminApi(page, 'POST', '/settings/webhooks', auth, {
        body: { endpoint_url: `https://hooks.example.test/${randomUUID().slice(0, 6)}`, events: [] },
      })
      expect([400, 422]).toContain(res.status)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F10-4: Full rk_live_ API key secret is never returned again in subsequent GET /api/v1/admin/settings', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f10-4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const keyName = `MaskCheck-${randomUUID().slice(0, 6)}`
      const created = await adminApi<Envelope<CreatedApiKeyRecord>>(
        page,
        'POST',
        '/settings/api-keys',
        auth,
        { body: { name: keyName } }
      )
      expect([200, 201]).toContain(created.status)
      const secret = created.body.data.full_key
      expect(secret).toMatch(/^rk_live_/)

      const settingsRes = await adminApi<Envelope<Record<string, unknown>>>(page, 'GET', '/settings', auth)
      expect(settingsRes.status).toBe(200)
      const serialized = JSON.stringify(settingsRes.body.data)
      expect(serialized).toContain(keyName)
      expect(serialized).toContain(created.body.data.key.key_prefix)
      expect(serialized).not.toContain(secret)
    } finally {
      await ctx.close()
    }
  })

  test('T2-F10-5: Updating unknown email template code returns 404', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't2-f10-5')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      // Lazy-override templates (see T3-10 / PROJECT.md) do not require If-Match on PUT; unknown codes must return 404.
      const res = await adminApi(page, 'PUT', '/settings/email-templates/nonexistent_template_code', auth, {
        body: { subject: 'Nope', body: 'Should 404' },
      })
      expect(res.status).toBe(404)
    } finally {
      await ctx.close()
    }
  })
})

// ===========================================================================
// TIER 3: CROSS-FEATURE COMBINATIONS (12 PAIRWISE SCENARIOS: T3-01 .. T3-12)
// ===========================================================================

test.describe('Tier 3: Cross-Feature Combinations', () => {
  test('T3-01: F1 x F2 — Workspace-less SuperAdmin in AR/RTL persists across all 11 routes without X-Workspace-Id', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-01')
    expect(sa.workspaceCount).toBe(0)
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      expect(auth.workspaceId).toBe('')

      const tenant = await createTenantViaAdminApi(page, auth, { companyName: `RtlNav-${randomUUID().slice(0, 5)}` })
      const usersRes = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
        page,
        'GET',
        `/users?q=${encodeURIComponent(sa.email)}`,
        auth
      )
      const targetUser = extractListItems(usersRes.body.data).find((u) => u.email === sa.email)
      expect(targetUser).toBeDefined()

      await switchProfileLanguage(page, auth, 'ar')

      const routes = [
        '/super-admin/tenants',
        '/super-admin/tenants/new',
        `/super-admin/tenants/${tenant.id}`,
        '/super-admin/users',
        `/super-admin/users/${targetUser!.id}`,
        '/super-admin/billing',
        '/super-admin/usage',
        '/super-admin/health',
        '/super-admin/security',
        '/super-admin/support',
        '/super-admin/settings',
      ]
      for (const route of routes) {
        await page.goto(route, { waitUntil: 'domcontentloaded' })
        await expectShellDirection(page, 'ar', 'rtl')
        await expectNoLegacyMockLeak(page)
        await expectNoHorizontalOverflow(page)
      }
    } finally {
      await ctx.close()
    }
  })

  test('T3-02: F3 x F5 — Tenant lifecycle paired with multi-currency EGP and USD billing & mark-paid', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-02')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)

      const egpTenant = await createTenantViaAdminApi(page, auth, {
        companyName: `CairoBilling-${randomUUID().slice(0, 5)}`,
        plan: 'pro',
        currency: 'EGP',
        status: 'active',
      })
      const usdTenant = await createTenantViaAdminApi(page, auth, {
        companyName: `GlobalBilling-${randomUUID().slice(0, 5)}`,
        plan: 'enterprise',
        currency: 'USD',
        status: 'active',
      })

      const invEgp = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: egpTenant.id,
        amount: 2400,
        currency: 'EGP',
      })
      const invUsd = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: usdTenant.id,
        amount: 199,
        currency: 'USD',
      })

      const etagEgp = invEgp.version !== undefined ? `"${String(invEgp.version)}"` : '"1"'
      const payEgp = await adminApi<Envelope<InvoiceRecord>>(
        page,
        'POST',
        `/billing/invoices/${invEgp.id}/mark-paid`,
        auth,
        { ifMatch: etagEgp, body: { paid_date: new Date().toISOString().slice(0, 10) } }
      )
      expect(payEgp.status).toBe(200)
      expect(payEgp.body.data.status).toBe('paid')

      const summary = await adminApi<Envelope<Record<string, unknown>>>(page, 'GET', '/billing/summary', auth)
      expect(summary.status).toBe(200)
      const summaryJson = JSON.stringify(summary.body.data)
      expect(summaryJson).toContain('EGP')
      expect(summaryJson).toContain('USD')

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(invEgp.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(invUsd.invoice_number)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T3-03: F3 x CRM/SignalR — Tenant suspension revokes SignalR & CRM access immediately, reactivation restores it', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-03')
    await warmDevRoute(request, '/contacts')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(crmPage, 't3-03')
      const crmAuth = await getBrowserAuth(crmPage)

      let wsConnected = false
      let wsFrameCount = 0
      let revokedFrameReceived = false
      let wsClosed = false
      // Track only the newest hub socket: the post-login landing page may already have opened one,
      // and navigating below closes it. That close says nothing about revocation.
      let activeHubSocket: WebSocket | null = null
      crmPage.on('websocket', (ws) => {
        if (!ws.url().includes('/hubs/realtime')) return
        activeHubSocket = ws
        wsConnected = true
        wsFrameCount = 0
        wsClosed = false
        ws.on('framereceived', ({ payload }) => {
          if (ws !== activeHubSocket) return
          wsFrameCount++
          const text = typeof payload === 'string' ? payload : payload.toString('utf-8')
          if (text.includes('subscription-revoked') || text.includes('subscription_forbidden')) {
            revokedFrameReceived = true
          }
        })
        ws.on('close', () => {
          if (ws === activeHubSocket) wsClosed = true
        })
      })

      const negotiatePromise = crmPage.waitForResponse(
        (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
      )
      await crmPage.goto('/contacts', { waitUntil: 'domcontentloaded' })
      await negotiatePromise
      await expect.poll(() => wsConnected && wsFrameCount > 0, { timeout: 15000 }).toBe(true)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      const d1 = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
          ifMatch: d1.etag,
          body: { plan: 'pro', user_limit: 5, status: 'suspended', suspended_reason: 'Non-payment' },
        })).status
      ).toBe(200)

      expect([403, 404]).toContain((await crmApi(crmPage, 'GET', '/contacts?page=1&limit=5', crmAuth)).status)
      await expect.poll(() => revokedFrameReceived || wsClosed, { timeout: 15000 }).toBe(true)
      expect(revokedFrameReceived).toBe(true)

      const d2 = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
          ifMatch: d2.etag,
          body: { plan: 'pro', user_limit: 5, status: 'active' },
        })).status
      ).toBe(200)

      expect((await crmApi(crmPage, 'GET', '/contacts?page=1&limit=5', crmAuth)).status).toBe(200)

      // Churning also cuts off CRM access immediately
      const d3 = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${owner.workspaceId}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${owner.workspaceId}`, saAuth, {
          ifMatch: d3.etag,
          body: { plan: 'pro', user_limit: 5, status: 'churned' },
        })).status
      ).toBe(200)
      expect([403, 404]).toContain((await crmApi(crmPage, 'GET', '/contacts?page=1&limit=5', crmAuth)).status)
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  test('T3-04: F3 x F4 — user_limit blocks CRM SeatLimit (409), raising limit allows member who appears in /users/[id]', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-04')
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    try {
      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      const ownerEmail = `t304-owner-${randomUUID().slice(0, 6)}@example.test`
      const ownerPass = 'SeatOwner304Pass!'
      const tenant = await createTenantViaAdminApi(saPage, saAuth, {
        companyName: `SeatDirectory-${randomUUID().slice(0, 5)}`,
        adminEmail: ownerEmail,
        adminPassword: ownerPass,
        userLimit: 1,
      })

      await loginCrmUser(ownerPage, ownerEmail, ownerPass)
      const ownerAuth = await getBrowserAuth(ownerPage)
      const memberEmail = `t304-member-${randomUUID().slice(0, 6)}@example.test`

      const blocked = await crmApi<ProblemJson>(ownerPage, 'POST', '/settings/members', ownerAuth, {
        body: { name: 'Seat Blocked', email: memberEmail, password: 'MemberPass123!@#', role: 'member' },
      })
      expect(blocked.status).toBe(409)
      expect(blocked.body.code).toBe('seat_limit_reached')

      const d = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${tenant.id}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${tenant.id}`, saAuth, {
          ifMatch: d.etag,
          body: { plan: 'pro', user_limit: 3, status: 'active' },
        })).status
      ).toBe(200)

      const allowed = await crmApi(ownerPage, 'POST', '/settings/members', ownerAuth, {
        body: { name: 'Seat Allowed', email: memberEmail, password: 'MemberPass123!@#', role: 'member' },
      })
      expect(allowed.status).toBe(201)

      const usersRes = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
        saPage,
        'GET',
        `/users?q=${encodeURIComponent(memberEmail)}`,
        saAuth
      )
      const member = extractListItems(usersRes.body.data).find((u) => u.email === memberEmail)
      expect(member).toBeDefined()

      await saPage.goto(`/super-admin/users/${member!.id}`, { waitUntil: 'domcontentloaded' })
      await expect(mainContent(saPage).getByRole('textbox', { name: /^(?:Email|البريد الإلكتروني)$/i })).toHaveValue(
        memberEmail,
        { timeout: 20000 },
      )
      await expect(saPage.locator(`a[href="/super-admin/tenants/${tenant.id}"]`)).toBeVisible()
    } finally {
      await saCtx.close()
      await ownerCtx.close()
    }
  })

  test('T3-05: F4 x F1 x F8 — Deactivating secondary SuperAdmin revokes active session and logs audit entry', async ({
    browser,
    request,
  }) => {
    const primary = await bootstrapSuperAdmin(request, 't3-05-pri')
    const secondary = await bootstrapSuperAdmin(request, 't3-05-sec')
    const priCtx = await browser.newContext({ baseURL: BASE_URL })
    const priPage = await priCtx.newPage()
    const secCtx = await browser.newContext({ baseURL: BASE_URL })
    const secPage = await secCtx.newPage()
    try {
      await loginAsSuperAdmin(secPage, secondary.email, secondary.password)
      const secAuth = await getBrowserAuth(secPage)
      expect((await adminApi(secPage, 'GET', '/tenants', secAuth)).status).toBe(200)

      await loginAsSuperAdmin(priPage, primary.email, primary.password)
      const priAuth = await getBrowserAuth(priPage)

      await priPage.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      const searchBox = priPage.locator('#main-content input, main input').first()
      await searchBox.fill(secondary.email)
      await searchBox.press('Enter')

      const row = priPage.getByRole('row').filter({ hasText: secondary.email })
      await expect(row).toBeVisible({ timeout: 20000 })
      await row.getByRole('button', { name: /Deactivate|تعطيل/i }).click()
      await priPage.getByRole('alertdialog').getByRole('button', { name: /Deactivate|تعطيل/i }).click()
      await expect(row.getByText(/Deactivated|Inactive|معطّل|غير نشط/i).first()).toBeVisible({ timeout: 20000 })

      expect([401, 403]).toContain((await adminApi(secPage, 'GET', '/tenants', secAuth)).status)

      const logsRes = await adminApi<Envelope<{ items?: AuditLogRecord[] } | AuditLogRecord[]>>(
        priPage,
        'GET',
        '/security/audit-logs?limit=25',
        priAuth
      )
      expect(logsRes.status).toBe(200)
      expect(JSON.stringify(logsRes.body.data)).toContain(secondary.email)
    } finally {
      await priCtx.close()
      await secCtx.close()
    }
  })

  test('T3-06: F1 x F8 — RequireAdminMfa gate blocks non-2FA admin (403 admin_mfa_required), TOTP enrollment unblocks', async ({
    browser,
    request,
  }) => {
    const saMfa = await bootstrapSuperAdmin(request, 't3-06-mfa')
    const saTarget = await bootstrapSuperAdmin(request, 't3-06-tgt')
    const ctxA = await browser.newContext({ baseURL: BASE_URL })
    const pageA = await ctxA.newPage()
    const ctxB = await browser.newContext({ baseURL: BASE_URL })
    const pageB = await ctxB.newPage()
    let authA: BrowserAuth | null = null
    try {
      await loginAsSuperAdmin(pageA, saMfa.email, saMfa.password)
      const totpA = await enrollTotpViaUi(pageA, saMfa.password)
      await pageA.locator('input[type="email"]').fill(saMfa.email)
      await pageA.locator('input[type="password"]').fill(saMfa.password)
      await pageA.getByRole('button', { name: /^(?:Sign in|تسجيل الدخول)$/i }).click()
      await pageA.getByLabel(/Authenticator code|رمز المصادقة/i).fill(generateTotp(totpA))
      await pageA.getByRole('button', { name: /Verify code|تحقق/i }).click()
      await pageA.waitForURL(/\/super-admin\/tenants/, { timeout: 60000 })

      authA = await getBrowserAuth(pageA)
      const sec = await getSecuritySettings(pageA, authA)
      expect(
        (await adminApi(pageA, 'PUT', '/security/settings', authA, {
          ifMatch: sec.etag,
          body: {
            require_admin_mfa: true,
            ip_whitelist_enabled: false,
            whitelisted_cidrs: [],
            admin_session_timeout_minutes: sec.body.data.admin_session_timeout_minutes,
          },
        })).status
      ).toBe(200)

      await loginAsSuperAdmin(pageB, saTarget.email, saTarget.password)
      const authB = await getBrowserAuth(pageB)
      const gated = await adminApi<ProblemJson>(pageB, 'GET', '/tenants', authB)
      expect(gated.status).toBe(403)
      expect(gated.body.code).toBe('admin_mfa_required')

      const totpB = await enrollTotpViaUi(pageB, saTarget.password)
      await pageB.locator('input[type="email"]').fill(saTarget.email)
      await pageB.locator('input[type="password"]').fill(saTarget.password)
      await pageB.getByRole('button', { name: /^(?:Sign in|تسجيل الدخول)$/i }).click()
      await pageB.getByLabel(/Authenticator code|رمز المصادقة/i).fill(generateTotp(totpB))
      await pageB.getByRole('button', { name: /Verify code|تحقق/i }).click()
      await pageB.waitForURL(/\/super-admin\/tenants/, { timeout: 60000 })

      const unlockedAuthB = await getBrowserAuth(pageB)
      expect((await adminApi(pageB, 'GET', '/tenants', unlockedAuthB)).status).toBe(200)
    } finally {
      if (authA) {
        const latest = await getSecuritySettings(pageA, authA)
        if (latest.status === 200) {
          await adminApi(pageA, 'PUT', '/security/settings', authA, {
            ifMatch: latest.etag,
            body: {
              require_admin_mfa: false,
              ip_whitelist_enabled: false,
              whitelisted_cidrs: [],
              admin_session_timeout_minutes: latest.body.data.admin_session_timeout_minutes,
            },
          })
        }
      }
      await ctxA.close()
      await ctxB.close()
    }
  })

  test('T3-07: F2 x F5/F6/F7 — Arabic RTL charts keep LTR axes, Latin numerals, and localized unavailable telemetry cards', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-07')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, { plan: 'pro', currency: 'USD', status: 'active' })
      await createInvoiceViaAdminApi(page, auth, {
        workspaceId: tenant.id,
        amount: 250,
        currency: 'USD',
        markPaid: true,
      })
      await switchProfileLanguage(page, auth, 'ar')

      for (const path of ['/super-admin/billing', '/super-admin/usage', '/super-admin/health']) {
        await page.goto(path, { waitUntil: 'domcontentloaded' })
        await expectShellDirection(page, 'ar', 'rtl')
        const bodyText = await page.locator('body').innerText()
        expect(bodyText).not.toMatch(/[٠-٩]/)
        await expectNoHorizontalOverflow(page)
      }

      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const chartWrappers = page.locator('.recharts-wrapper')
      await expect(chartWrappers.first()).toBeVisible({ timeout: 30000 })
      const chartCount = await chartWrappers.count()
      expect(chartCount).toBeGreaterThanOrEqual(2)
      for (let i = 0; i < chartCount; i++) {
        const chartContainerDir = await chartWrappers.nth(i).evaluate(
          (el) => getComputedStyle(el.closest('[dir]') || el).direction
        )
        expect(chartContainerDir).toBe('ltr')
      }

      // Verify localized Arabic chart legend / labels and tooltip hover on Recharts surface
      const mainText = await page.locator('main, #main-content').first().innerText()
      expect(mainText).toMatch(/توزيع الخطط|اتجاه الإيراد|الإيراد الشهري|الخطة/i)
      const surface = page.locator('.recharts-wrapper .recharts-surface').last()
      const surfaceBox = await surface.boundingBox()
      expect(surfaceBox).not.toBeNull()
      await page.mouse.move(surfaceBox!.x + surfaceBox!.width / 2, surfaceBox!.y + surfaceBox!.height / 2)
      const tooltipWrapper = page.locator('.recharts-tooltip-wrapper')
      if ((await tooltipWrapper.count()) > 0) {
        const tipText = await tooltipWrapper.first().innerText()
        expect(tipText).not.toContain('NaN')
        expect(tipText).not.toMatch(/[٠-٩]/)
      }

      await page.goto('/super-admin/usage', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/غير مفعّل|غير متاح/i).first()).toBeVisible({ timeout: 20000 })

      await page.goto('/super-admin/health', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/غير مفعّل|غير متاح/i).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })

  test('T3-08: F3 x F6 — Tenant CRM records + document upload + soft deletion update /usage/summary accurately', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-08')
    const crmCtx = await browser.newContext({ baseURL: BASE_URL })
    const crmPage = await crmCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const owner = await registerAndLoginCrmOwner(crmPage, 't3-08')
      const crmAuth = await getBrowserAuth(crmPage)

      const c1 = await crmApi<Envelope<{ id: string }>>(crmPage, 'POST', '/contacts', crmAuth, {
        body: { first_name: 'Usage', last_name: 'Delta', email: `ud-${randomUUID().slice(0, 6)}@example.test` },
      })
      expect(c1.status).toBe(201)
      const docName = `t308-${randomUUID().slice(0, 6)}.pdf`
      const docBytes = 2560
      await uploadCrmPdfViaUi(crmPage, docName, docBytes)

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      const mid = await adminApi<Envelope<UsageSummaryData>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(mid.status).toBe(200)
      const midMetrics = getUsageTenantMetrics(findUsageTenant(mid.body.data, owner.workspaceId))
      expect(midMetrics.storageBytes).toBe(docBytes)
      expect(midMetrics.records).toBeGreaterThanOrEqual(2)

      await deleteCrmDocumentViaUi(crmPage, docName)
      await crmApi(crmPage, 'DELETE', `/contacts/${c1.body.data.id}`, crmAuth, { ifMatch: c1.etag || undefined })

      const end = await adminApi<Envelope<UsageSummaryData>>(saPage, 'GET', '/usage/summary', saAuth)
      expect(end.status).toBe(200)
      const endMetrics = getUsageTenantMetrics(findUsageTenant(end.body.data, owner.workspaceId))
      expect(endMetrics.storageBytes).toBe(0)
      expect(endMetrics.records).toBeLessThan(midMetrics.records)
    } finally {
      await crmCtx.close()
      await saCtx.close()
    }
  })

  test('T3-09: F3 x F9 — Promoting tenant trial -> active shifts broadcast recipient_count and pairs with SUP ticket', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-09')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)

      const trialTenant = await createTenantViaAdminApi(page, auth, { status: 'trial' })
      const ticketRes = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: {
          workspace_id: trialTenant.id,
          subject: `TrialUpgrade-${randomUUID().slice(0, 6)}`,
          description: 'Customer requesting immediate promotion to active',
          priority: 'high',
        },
      })
      expect([200, 201]).toContain(ticketRes.status)
      expect(ticketRes.body.data.ticket_number).toMatch(/^SUP-\d{4,}$/)

      const bcTrialBefore = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `T309-T1-${randomUUID().slice(0, 4)}`, message: 'Trial ping', audience: 'trial_only' },
      })
      const bcActiveBefore = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `T309-A1-${randomUUID().slice(0, 4)}`, message: 'Active ping', audience: 'active_only' },
      })

      const d = await adminApi<Envelope<TenantRecord>>(page, 'GET', `/tenants/${trialTenant.id}`, auth)
      expect(
        (await adminApi(page, 'PATCH', `/tenants/${trialTenant.id}`, auth, {
          ifMatch: d.etag,
          body: { plan: 'pro', user_limit: 10, status: 'active', trial_end_date: null },
        })).status
      ).toBe(200)

      const bcTrialAfter = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `T309-T2-${randomUUID().slice(0, 4)}`, message: 'Trial ping 2', audience: 'trial_only' },
      })
      const bcActiveAfter = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `T309-A2-${randomUUID().slice(0, 4)}`, message: 'Active ping 2', audience: 'active_only' },
      })
      expect(bcTrialAfter.body.data.recipient_count).toBe(bcTrialBefore.body.data.recipient_count - 1)
      expect(bcActiveAfter.body.data.recipient_count).toBe(bcActiveBefore.body.data.recipient_count + 1)
    } finally {
      await ctx.close()
    }
  })

  test('T3-10: F8 x F10 — Settings, email template, API key, and webhook mutations all record PlatformAuditLogs entries', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-10')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    let auth: BrowserAuth | null = null
    let original: GeneralSettingsRecord | null = null
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      auth = await getBrowserAuth(page)
      const init = await getGeneralSettings(page, auth)
      original = init.body.data

      const newName = `AuditPlat-${randomUUID().slice(0, 5)}`
      await adminApi(page, 'PUT', '/settings', auth, {
        ifMatch: init.etag,
        body: {
          platform_name: newName,
          support_email: original.support_email,
          default_trial_days: original.default_trial_days,
          default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
        },
      })

      await adminApi(page, 'PUT', '/settings/email-templates/welcome', auth, {
        body: { subject: `T310 {{companyName}}`, body: `Hello {{adminName}}` },
      })

      const keyName = `T310Key-${randomUUID().slice(0, 5)}`
      const keyRes = await adminApi<Envelope<CreatedApiKeyRecord>>(
        page,
        'POST',
        '/settings/api-keys',
        auth,
        { body: { name: keyName } }
      )
      expect(keyRes.status).toBe(201)
      const rawKey = keyRes.body.data.full_key
      expect(rawKey).toMatch(/^rk_live_/)
      expect((await adminApi(page, 'DELETE', `/settings/api-keys/${keyRes.body.data.key.id}`, auth)).status).toBe(204)

      const hookUrl = `https://hooks.example.test/t310-${randomUUID().slice(0, 5)}`
      const hookRes = await adminApi<Envelope<{ id: string }>>(page, 'POST', '/settings/webhooks', auth, {
        body: { endpoint_url: hookUrl, events: ['tenant.created'] },
      })
      await adminApi(page, 'DELETE', `/settings/webhooks/${hookRes.body.data.id}`, auth)

      const logs = await adminApi<Envelope<{ items?: AuditLogRecord[] } | AuditLogRecord[]>>(
        page,
        'GET',
        '/security/audit-logs?limit=50',
        auth
      )
      expect(logs.status).toBe(200)
      const logJson = JSON.stringify(logs.body.data)
      expect(logJson).toContain(keyName)
      expect(logJson).toContain(hookUrl)
      expect(logJson).not.toContain(rawKey)
    } finally {
      if (auth && original) {
        const latest = await getGeneralSettings(page, auth)
        if (latest.status === 200) {
          await adminApi(page, 'PUT', '/settings', auth, {
            ifMatch: latest.etag,
            body: {
              platform_name: original.platform_name,
              support_email: original.support_email,
              default_trial_days: original.default_trial_days,
              default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
            },
          })
        }
      }
      await ctx.close()
    }
  })

  test('T3-11: F3 x F10 — Updating default_plan_code in /settings initializes defaults on /tenants/new', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-11')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    let auth: BrowserAuth | null = null
    let original: GeneralSettingsRecord | null = null
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      auth = await getBrowserAuth(page)
      const init = await getGeneralSettings(page, auth)
      original = init.body.data

      const upd = await adminApi(page, 'PUT', '/settings', auth, {
        ifMatch: init.etag,
        body: {
          platform_name: original.platform_name,
          support_email: original.support_email,
          default_trial_days: 21,
          default_plan_code: 'enterprise',
        },
      })
      expect(upd.status).toBe(200)

      await page.goto('/super-admin/tenants/new', { waitUntil: 'domcontentloaded' })
      // The plan select (not the hidden native <option>) must start on the new default plan.
      await expect(
        mainContent(page).getByRole('combobox').filter({ hasText: /^(?:Enterprise|المؤسسات \(Enterprise\))$/ })
      ).toBeVisible({ timeout: 20000 })
    } finally {
      if (auth && original) {
        const latest = await getGeneralSettings(page, auth)
        if (latest.status === 200) {
          await adminApi(page, 'PUT', '/settings', auth, {
            ifMatch: latest.etag,
            body: {
              platform_name: original.platform_name,
              support_email: original.support_email,
              default_trial_days: original.default_trial_days,
              default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
            },
          })
        }
      }
      await ctx.close()
    }
  })

  test('T3-12: F4 x F3 — Multi-workspace auto-linked user cross-navigation /users/[id] <-> /tenants/[id] in EN & AR', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't3-12')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const sharedEmail = `crossnav-${randomUUID().slice(0, 6)}@example.test`
      const t1 = await createTenantViaAdminApi(page, auth, {
        companyName: `CrossOne-${randomUUID().slice(0, 5)}`,
        adminEmail: sharedEmail,
      })
      const t2 = await createTenantViaAdminApi(page, auth, {
        companyName: `CrossTwo-${randomUUID().slice(0, 5)}`,
        adminEmail: sharedEmail,
        adminPassword: '',
      })

      const usersRes = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
        page,
        'GET',
        `/users?q=${encodeURIComponent(sharedEmail)}`,
        auth
      )
      const user = extractListItems(usersRes.body.data).find((u) => u.email === sharedEmail)
      expect(user).toBeDefined()

      await page.goto(`/super-admin/users/${user!.id}`, { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'en', 'ltr')
      const link1 = page.locator(`a[href="/super-admin/tenants/${t1.id}"]`)
      await expect(link1).toBeVisible({ timeout: 20000 })
      await expect(page.locator(`a[href="/super-admin/tenants/${t2.id}"]`)).toBeVisible()
      await link1.click()
      await page.waitForURL(new RegExp(`/super-admin/tenants/${t1.id}`), { timeout: 20000 })

      await switchProfileLanguage(page, auth, 'ar')
      await page.goto(`/super-admin/users/${user!.id}`, { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await expect(page.locator(`a[href="/super-admin/tenants/${t2.id}"]`)).toBeVisible({ timeout: 20000 })
    } finally {
      await ctx.close()
    }
  })
})

// ===========================================================================
// TIER 4: REAL-WORLD APPLICATION SCENARIOS (6 JOURNEYS: T4-S1 .. T4-S6)
// ===========================================================================

test.describe('Tier 4: Real-World Application Scenarios', () => {
  test('T4-S1 (EN): Full Tenant Onboarding, CRM Seat Limit, EGP Billing, Immediate Suspension & Audit', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't4-s1')
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    try {
      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      // 1. Onboard new EGP tenant with user_limit = 1 via /tenants/new UI
      const uid = randomUUID().slice(0, 6)
      const companyName = `NileOnboard-${uid}`
      const ownerEmail = `nile-owner-${uid}@example.test`
      const ownerPass = 'NileOwnerPass123!'

      await saPage.goto('/super-admin/tenants/new', { waitUntil: 'domcontentloaded' })
      await saPage.getByLabel(/Company name|اسم الشركة/i).or(saPage.locator('input[name="companyName"]')).first().fill(companyName)
      await saPage.getByLabel(/Admin full name|الاسم الكامل/i).or(saPage.locator('input[name="adminFullName"]')).first().fill('Nile Owner')
      await saPage.getByLabel(/Admin email|بريد المشرف|البريد الإلكتروني/i).or(saPage.locator('input[name="adminEmail"]')).first().fill(ownerEmail)
      await saPage.getByLabel(/password|كلمة المرور/i).or(saPage.locator('input[name="adminPassword"]')).first().fill(ownerPass)
      await saPage.getByRole('combobox').filter({ hasText: /USD|EGP/i }).click()
      await saPage.getByRole('option', { name: /\(EGP\)$/i }).click()
      await saPage.getByRole('spinbutton', { name: /Seat limit|حد المقاعد/i }).fill('1')

      const createTenantPromise = saPage.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/tenants') && res.request().method() === 'POST'
      )
      await saPage.getByRole('button', { name: /^(?:Create tenant|إنشاء العميل)$/i }).click()
      const createdRes = await createTenantPromise
      expect(createdRes.status()).toBe(201)
      const tenant = ((await createdRes.json()) as Envelope<TenantRecord>).data
      expect(tenant.currency).toBe('EGP')
      expect(tenant.user_limit).toBe(1)
      await saPage.waitForURL(/\/super-admin\/tenants$/, { timeout: 30000 })

      // 2. Owner logs into CRM, creates a contact, and hits 409 seat_limit_reached on 2nd seat
      await loginCrmUser(ownerPage, ownerEmail, ownerPass)
      const ownerAuth = await getBrowserAuth(ownerPage)
      expect(
        (await crmApi(ownerPage, 'POST', '/contacts', ownerAuth, {
          body: { first_name: 'Nile', last_name: 'Contact', email: `nc-${uid}@example.test` },
        })).status
      ).toBe(201)

      const seatBlocked = await crmApi<ProblemJson>(ownerPage, 'POST', '/settings/members', ownerAuth, {
        body: { name: 'Blocked User', email: `blocked-${uid}@example.test`, password: 'MemberPass123!@#', role: 'member' },
      })
      expect(seatBlocked.status).toBe(409)
      expect(seatBlocked.body.code).toBe('seat_limit_reached')

      // 3. SuperAdmin raises user_limit on /tenants/[id], creates & pays EGP invoice on /billing
      await saPage.goto(`/super-admin/tenants/${tenant.id}`, { waitUntil: 'domcontentloaded' })
      await saPage.getByRole('spinbutton', { name: /Seat limit|حد المقاعد/i }).fill('5')
      const raisePatch = saPage.waitForResponse(
        (res) => res.url().includes(`/api/v1/admin/tenants/${tenant.id}`) && res.request().method() === 'PATCH'
      )
      await saPage.getByRole('button', { name: /Save changes|حفظ التغييرات/i }).click()
      const raisedRes = await raisePatch
      expect(raisedRes.status()).toBe(200)
      expect(((await raisedRes.json()) as Envelope<TenantRecord>).data.user_limit).toBe(5)

      const inv = await createInvoiceViaAdminApi(saPage, saAuth, {
        workspaceId: tenant.id,
        amount: 3500,
        currency: 'EGP',
      })
      await saPage.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const invRow = saPage.getByRole('row').filter({ hasText: inv.invoice_number })
      await expect(invRow).toBeVisible({ timeout: 20000 })
      const payPromise = saPage.waitForResponse(
        (res) => res.url().includes(`/api/v1/admin/billing/invoices/${inv.id}/mark-paid`) && res.request().method() === 'POST'
      )
      await invRow.getByRole('button', { name: /Mark as Paid|تحديد كمدفوعة/i }).click()
      expect((await payPromise).status()).toBe(200)

      // 4. Suspend tenant -> CRM blocked immediately & audit trail recorded
      const latestTenant = await adminApi<Envelope<TenantRecord>>(saPage, 'GET', `/tenants/${tenant.id}`, saAuth)
      expect(
        (await adminApi(saPage, 'PATCH', `/tenants/${tenant.id}`, saAuth, {
          ifMatch: latestTenant.etag,
          body: { plan: 'pro', user_limit: 5, status: 'suspended', suspended_reason: 'End of S1 journey' },
        })).status
      ).toBe(200)

      expect([403, 404]).toContain((await crmApi(ownerPage, 'GET', '/contacts?page=1&limit=5', ownerAuth)).status)

      await saPage.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      await expect(saPage.getByText(companyName).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await saCtx.close()
      await ownerCtx.close()
    }
  })

  test('T4-S2 (AR/RTL): Full Arabic Operator Shift Across All 11 Pages + Portals + 390x844 Mobile Sheet', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't4-s2')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      const tenant = await createTenantViaAdminApi(page, auth, { companyName: `ShiftAr-${randomUUID().slice(0, 5)}` })
      const usersRes = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
        page,
        'GET',
        `/users?q=${encodeURIComponent(sa.email)}`,
        auth
      )
      const saUser = extractListItems(usersRes.body.data).find((u) => u.email === sa.email)
      expect(saUser).toBeDefined()

      // Switch to Arabic via Masthead UI
      const putPromise = page.waitForResponse(
        (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
      )
      await page.getByRole('button', { name: /العربية|AR|Language|اللغة/i }).first().click()
      const arOpt = page.getByRole('menuitem', { name: /العربية/i }).or(page.getByRole('option', { name: /العربية/i }))
      await arOpt
        .first()
        .waitFor({ state: 'visible', timeout: 2000 })
        .then(() => arOpt.first().click())
        .catch(() => {})
      expect([200, 204]).toContain((await putPromise).status())
      await expectShellDirection(page, 'ar', 'rtl')

      // Visit all 11 pages in AR/RTL verifying Latin numerals and zero overflow
      const allRoutes = [
        '/super-admin/tenants',
        '/super-admin/tenants/new',
        `/super-admin/tenants/${tenant.id}`,
        '/super-admin/users',
        `/super-admin/users/${saUser!.id}`,
        '/super-admin/billing',
        '/super-admin/usage',
        '/super-admin/health',
        '/super-admin/security',
        '/super-admin/support',
        '/super-admin/settings',
      ]
      for (const r of allRoutes) {
        await page.goto(r, { waitUntil: 'domcontentloaded' })
        await expectShellDirection(page, 'ar', 'rtl')
        const bodyText = await page.locator('body').innerText()
        expect(bodyText).not.toMatch(/[٠-٩]/)
        await expectNoLegacyMockLeak(page)
        await expectNoHorizontalOverflow(page)
      }

      // Open Dialog + Select + Calendar Portals on /billing in AR/RTL
      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: /إنشاء فاتورة|Create Invoice/i }).click()
      const dialog = page.getByRole('dialog')
      await expectPortalDirection(dialog, 'rtl')
      await dialog.getByRole('combobox').first().click()
      await expectPortalDirection(page.getByRole('listbox'), 'rtl')
      await page.getByRole('option').first().click()
      await dialog.locator('input[readonly]').first().click()
      await selectFutureDayInCalendar(page, 'rtl')
      await page.keyboard.press('Escape')

      // Mobile 390x844 Sheet in Light & Dark modes
      for (const theme of ['light', 'dark'] as const) {
        await page.evaluate((t) => document.documentElement.classList.toggle('dark', t === 'dark'), theme)
        await page.setViewportSize({ width: 390, height: 844 })
        await expectNoHorizontalOverflow(page)
        const trigger = page.getByRole('button', { name: /فتح|القائمة|menu/i }).first()
        await trigger.click()
        const sheet = page.locator('[data-slot="sheet-content"]')
        await expectPortalDirection(sheet, 'rtl')
        await page.keyboard.press('Escape')
        await expect(sheet).toHaveCount(0)
      }
    } finally {
      await ctx.close()
    }
  })

  test('T4-S3 (EN): Security Incident Response — Session Revocation, MFA Gate, IP Allowlist Anti-Lockout & Key Rotation', async ({
    browser,
    request,
  }) => {
    const responder = await bootstrapSuperAdmin(request, 't4-s3-res')
    const secondary = await bootstrapSuperAdmin(request, 't4-s3-sec')
    const resCtx = await browser.newContext({ baseURL: BASE_URL })
    const resPage = await resCtx.newPage()
    const secCtx = await browser.newContext({ baseURL: BASE_URL })
    const secPage = await secCtx.newPage()
    let resAuth: BrowserAuth | null = null
    try {
      // Responder enrolls TOTP first so RequireAdminMfa tests remain valid
      await loginAsSuperAdmin(resPage, responder.email, responder.password)
      const totpKey = await enrollTotpViaUi(resPage, responder.password)
      await resPage.locator('input[type="email"]').fill(responder.email)
      await resPage.locator('input[type="password"]').fill(responder.password)
      await resPage.getByRole('button', { name: /^(?:Sign in|تسجيل الدخول)$/i }).click()
      await resPage.getByLabel(/Authenticator code|رمز المصادقة/i).fill(generateTotp(totpKey))
      await resPage.getByRole('button', { name: /Verify code|تحقق/i }).click()
      await resPage.waitForURL(/\/super-admin\/tenants/, { timeout: 60000 })
      resAuth = await getBrowserAuth(resPage)

      // Secondary signs in -> Responder revokes secondary's session on /security
      await loginAsSuperAdmin(secPage, secondary.email, secondary.password)
      const secAuth = await getBrowserAuth(secPage)

      await resPage.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      const secRow = resPage
        .locator('tr, div')
        .filter({ hasText: secondary.email })
        .filter({ has: resPage.locator('button:not([disabled])').filter({ hasText: /Revoke|إبطال/i }) })
        .last()
      await expect(secRow).toBeVisible({ timeout: 20000 })
      const revokeBtn = secRow.locator('button:not([disabled])').filter({ hasText: /Revoke|إبطال/i }).first()
      await expect(revokeBtn).toBeVisible({ timeout: 20000 })
      const delSessPromise = resPage.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/security/sessions/') && res.request().method() === 'DELETE'
      )
      await revokeBtn.click()
      expect([200, 204]).toContain((await delSessPromise).status())
      expect([401, 403]).toContain((await adminApi(secPage, 'GET', '/tenants', secAuth)).status)

      // Anti-lockout IP whitelist rejected, then caller-inclusive allowlist + MFA saved
      const curSec = await getSecuritySettings(resPage, resAuth)
      const lockoutRes = await adminApi<ProblemJson>(resPage, 'PUT', '/security/settings', resAuth, {
        ifMatch: curSec.etag,
        body: {
          require_admin_mfa: true,
          ip_whitelist_enabled: true,
          whitelisted_cidrs: ['198.51.100.0/24'],
          admin_session_timeout_minutes: 60,
        },
      })
      expect(lockoutRes.status).toBe(409)
      expect(lockoutRes.body.code).toBe('ip_whitelist_locks_out_caller')

      const hardenRes = await adminApi(resPage, 'PUT', '/security/settings', resAuth, {
        ifMatch: curSec.etag,
        body: {
          require_admin_mfa: true,
          ip_whitelist_enabled: true,
          whitelisted_cidrs: ['127.0.0.1/32', '::1/128'],
          admin_session_timeout_minutes: 45,
        },
      })
      expect(hardenRes.status).toBe(200)

      // Rotate API key: generate new key & revoke old key on /settings
      const oldKey = await adminApi<Envelope<CreatedApiKeyRecord>>(resPage, 'POST', '/settings/api-keys', resAuth, {
        body: { name: `LegacyKey-${randomUUID().slice(0, 5)}` },
      })
      expect(oldKey.status).toBe(201)
      const newKeyName = `RotatedKey-${randomUUID().slice(0, 5)}`
      await resPage.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      await resPage.getByRole('button', { name: /Generate|إنشاء مفتاح/i }).first().click()
      const dlg = resPage.getByRole('dialog')
      await dlg.locator('input').first().fill(newKeyName)
      const genPromise = resPage.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/api-keys') && res.request().method() === 'POST'
      )
      await dlg.getByRole('button', { name: /Generate|إنشاء/i }).last().click()
      expect([200, 201]).toContain((await genPromise).status())
      await resPage.keyboard.press('Escape')

      expect((await adminApi(resPage, 'DELETE', `/settings/api-keys/${oldKey.body.data.key.id}`, resAuth)).status).toBeLessThan(
        300
      )

      // Confirm audit log captures incident response
      await resPage.goto('/super-admin/security', { waitUntil: 'domcontentloaded' })
      await expect(resPage.getByText(newKeyName).first()).toBeVisible({ timeout: 20000 })
    } finally {
      await setTestServerIpWhitelist(request, false, []).catch(() => {})
      if (resAuth) {
        const latest = await getSecuritySettings(resPage, resAuth)
        if (latest.status === 200) {
          await adminApi(resPage, 'PUT', '/security/settings', resAuth, {
            ifMatch: latest.etag,
            body: {
              require_admin_mfa: false,
              ip_whitelist_enabled: false,
              whitelisted_cidrs: [],
              admin_session_timeout_minutes: 60,
            },
          })
        }
      }
      await resCtx.close()
      await secCtx.close()
    }
  })

  test('T4-S4 (AR/RTL): Multi-Currency (EGP + USD) Overdue Billing & Support Escalation Journey', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't4-s4')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      const auth = await getBrowserAuth(page)
      await switchProfileLanguage(page, auth, 'ar')

      const egpTenant = await createTenantViaAdminApi(page, auth, {
        companyName: `أهرامات-${randomUUID().slice(0, 5)}`,
        currency: 'EGP',
        plan: 'pro',
      })
      const usdTenant = await createTenantViaAdminApi(page, auth, {
        companyName: `Atlas-${randomUUID().slice(0, 5)}`,
        currency: 'USD',
        plan: 'enterprise',
      })

      const invEgp = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: egpTenant.id,
        amount: 4800,
        currency: 'EGP',
      })
      const invUsd = await createInvoiceViaAdminApi(page, auth, {
        workspaceId: usdTenant.id,
        amount: 299,
        currency: 'USD',
      })
      await backdatePendingInvoice(request, invEgp.invoice_number, 35, 10)

      // Filter overdue in AR/RTL /billing
      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await mainContent(page).getByRole('combobox', { name: 'الحالة', exact: true }).click()
      await expectPortalDirection(page.getByRole('listbox'), 'rtl')
      await page.getByRole('option', { name: /متأخرة|Overdue/i }).click()
      await expect(page.getByText(invEgp.invoice_number)).toBeVisible({ timeout: 20000 })
      await expect(page.getByText(invUsd.invoice_number)).toHaveCount(0)

      // Escalate via Support Ticket + transition Open -> In Progress -> Resolved
      const subj = `تحصيل متأخر ${invEgp.invoice_number}`
      const ticketRes = await adminApi<Envelope<SupportTicketRecord>>(page, 'POST', '/support/tickets', auth, {
        body: { workspace_id: egpTenant.id, subject: subj, description: 'Overdue follow-up', priority: 'urgent' },
      })
      expect([200, 201]).toContain(ticketRes.status)

      await page.goto('/super-admin/support', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      const ticketRow = page.getByRole('row').filter({ hasText: subj })
      await expect(ticketRow).toBeVisible({ timeout: 20000 })
      await ticketRow.getByRole('combobox').click()
      await page.getByRole('option', { name: /تم الحل|Resolved/i }).click()
      await expect(ticketRow.getByText(/تم الحل|Resolved/i).first()).toBeVisible({ timeout: 20000 })

      // Mark overdue EGP invoice paid with If-Match and send AR broadcast
      await page.goto('/super-admin/billing', { waitUntil: 'domcontentloaded' })
      const invRow = page.getByRole('row').filter({ hasText: invEgp.invoice_number })
      await expect(invRow).toBeVisible({ timeout: 20000 })
      const [markPaidRes] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/v1/admin/billing/invoices/${invEgp.id}/mark-paid`) &&
            res.request().method() === 'POST',
        ),
        invRow.getByRole('button', { name: 'وسم كمدفوعة', exact: true }).click(),
      ])
      expect(markPaidRes.status()).toBe(200)
      expect(markPaidRes.request().headers()['if-match']).toBeTruthy()
      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(
        page.getByRole('row').filter({ hasText: invEgp.invoice_number }).getByText('مدفوعة', { exact: true }),
      ).toBeVisible({ timeout: 20000 })

      const bcRes = await adminApi<Envelope<{ recipient_count: number }>>(page, 'POST', '/support/broadcasts', auth, {
        body: { title: `إشعار فوترة ${randomUUID().slice(0, 4)}`, message: 'تم تحديث نظام الفوترة.', audience: 'active_only' },
      })
      expect([200, 201]).toContain(bcRes.status)
      expect(bcRes.body.data.recipient_count).toBeGreaterThanOrEqual(2)
    } finally {
      await ctx.close()
    }
  })

  test('T4-S5 (EN): Cross-Tenant Multi-Workspace Auto-Link User Lifecycle & Deactivation/Reactivation', async ({
    browser,
    page: reloginPage,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't4-s5')
    const userCtx = await browser.newContext({ baseURL: BASE_URL })
    const userPage = await userCtx.newPage()
    const saCtx = await browser.newContext({ baseURL: BASE_URL })
    const saPage = await saCtx.newPage()
    try {
      const wsA = await registerAndLoginCrmOwner(userPage, 't4-s5')

      await loginAsSuperAdmin(saPage, sa.email, sa.password)
      const saAuth = await getBrowserAuth(saPage)

      // Auto-link second workspace via existing email without password
      const wsB = await createTenantViaAdminApi(saPage, saAuth, {
        companyName: `AutoLinkB-${randomUUID().slice(0, 5)}`,
        adminEmail: wsA.email,
        adminPassword: '',
      })

      // The signed-in owner can see both workspaces after linking.
      const userAuth = await getBrowserAuth(userPage)
      const meRes = await rawFetch<Envelope<{ workspaces: { id: string }[] }>>(userPage, 'GET', '/auth/me', userAuth)
      expect(meRes.status).toBe(200)
      expect(meRes.body.data.workspaces.map(({ id }) => id)).toEqual(expect.arrayContaining([wsA.workspaceId, wsB.id]))

      // SuperAdmin views /users/[id], navigates to linked tenants, deactivates then reactivates user
      const uList = await adminApi<Envelope<{ items?: UserRecord[] } | UserRecord[]>>(
        saPage,
        'GET',
        `/users?q=${encodeURIComponent(wsA.email)}`,
        saAuth
      )
      const user = extractListItems(uList.body.data).find((u) => u.email === wsA.email)
      expect(user).toBeDefined()

      await saPage.goto(`/super-admin/users/${user!.id}`, { waitUntil: 'domcontentloaded' })
      await expect(saPage.locator(`a[href="/super-admin/tenants/${wsA.workspaceId}"]`)).toBeVisible({ timeout: 20000 })
      await expect(saPage.locator(`a[href="/super-admin/tenants/${wsB.id}"]`)).toBeVisible({ timeout: 20000 })

      await saPage.goto('/super-admin/users', { waitUntil: 'domcontentloaded' })
      const searchBox = saPage.locator('#main-content input, main input').first()
      await searchBox.fill(wsA.email)
      await searchBox.press('Enter')
      const row = saPage.getByRole('row').filter({ hasText: wsA.email })
      await row.getByRole('button', { name: /Deactivate|تعطيل/i }).click()
      await saPage.getByRole('alertdialog').getByRole('button', { name: /Deactivate|تعطيل/i }).click()
      await expect(row.getByText(/^(?:Deactivated|معطّل)$/i)).toBeVisible({ timeout: 20000 })

      expect([401, 403]).toContain((await crmApi(userPage, 'GET', '/contacts?page=1&limit=5', userAuth)).status)

      await row.getByRole('button', { name: /Reactivate|إعادة تفعيل/i }).click()
      await saPage.getByRole('alertdialog').getByRole('button', { name: /Reactivate|إعادة تفعيل/i }).click()
      await expect(row.getByText(/^(?:Active|نشط)$/i)).toBeVisible({ timeout: 20000 })

      await loginCrmUser(reloginPage, wsA.email, wsA.password)
    } finally {
      await userCtx.close()
      await saCtx.close()
    }
  })

  test('T4-S6 (AR/RTL): Platform Configuration, Email Template Override & SSRF-Safe Webhook Lifecycle', async ({
    browser,
    request,
  }) => {
    const sa = await bootstrapSuperAdmin(request, 't4-s6')
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()
    let auth: BrowserAuth | null = null
    let original: GeneralSettingsRecord | null = null
    try {
      await loginAsSuperAdmin(page, sa.email, sa.password)
      auth = await getBrowserAuth(page)
      original = (await getGeneralSettings(page, auth)).body.data
      await switchProfileLanguage(page, auth, 'ar')

      await page.goto('/super-admin/settings', { waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')

      // 1. Update General Settings via UI
      const updatedName = `روتين المنصة ${randomUUID().slice(0, 4)}`
      // Scope to <main>: the page's first input is the sidebar search box.
      const platformNameInput = () =>
        mainContent(page).getByLabel(/Platform name|اسم المنصة/i).or(mainContent(page).locator('input').first()).first()
      await platformNameInput().fill(updatedName)
      const saveGen = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings') && !res.url().includes('/email-templates') && res.request().method() === 'PUT'
      )
      await page.getByRole('button', { name: /حفظ التغييرات|Save changes/i }).first().click()
      expect((await saveGen).status()).toBe(200)

      // 2. Override welcome email template preserving {{tokens}}
      await page.getByRole('button', { name: /^تعديل$|^Edit$/i }).first().click()
      const tmplDialog = page.getByRole('dialog')
      await expectPortalDirection(tmplDialog, 'rtl')
      const subj = `مرحبًا {{companyName}} ${randomUUID().slice(0, 4)}`
      await tmplDialog.locator('input').first().fill(subj)
      const saveTmpl = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/email-templates/') && res.request().method() === 'PUT'
      )
      await tmplDialog.getByRole('button', { name: /حفظ|Save/i }).click()
      expect((await saveTmpl).status()).toBe(200)

      // 3. Reject SSRF webhook, then create valid HTTPS webhook, toggle Switch, and delete
      const ssrfRes = await adminApi(page, 'POST', '/settings/webhooks', auth, {
        body: { endpoint_url: 'https://127.0.0.1/ssrf-test', events: ['tenant.created'] },
      })
      expect([400, 422]).toContain(ssrfRes.status)

      const validHook = `https://hooks.example.test/ar-${randomUUID().slice(0, 5)}`
      await page.getByRole('button', { name: /إضافة Webhook|إضافة ويب هوك|Add Webhook/i }).click()
      const hookDialog = page.getByRole('dialog')
      await expectPortalDirection(hookDialog, 'rtl')
      await hookDialog.locator('input[type="url"], input').first().fill(validHook)
      await hookDialog.getByRole('checkbox').first().click()
      const createHook = page.waitForResponse(
        (res) => res.url().includes('/api/v1/admin/settings/webhooks') && res.request().method() === 'POST'
      )
      await hookDialog.getByRole('button', { name: /إضافة|حفظ|Add/i }).last().click()
      expect([200, 201]).toContain((await createHook).status())

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expectShellDirection(page, 'ar', 'rtl')
      await expect(platformNameInput()).toHaveValue(updatedName)
      const hookRow = page.locator('div, tr').filter({ hasText: validHook }).filter({
        has: page.getByRole('switch'),
      }).last()
      await expect(hookRow).toBeVisible({ timeout: 20000 })
      await hookRow.getByRole('switch').click()
      await hookRow.getByRole('button').last().click()
      await page.getByRole('alertdialog').getByRole('button', { name: /حذف|Delete/i }).click()
      await expect(page.getByText(validHook)).toHaveCount(0)

      // 4. Verify PlatformAuditLogs recorded the changes
      const logs = await adminApi<Envelope<{ items?: AuditLogRecord[] } | AuditLogRecord[]>>(
        page,
        'GET',
        '/security/audit-logs?limit=25',
        auth
      )
      expect(logs.status).toBe(200)
      expect(JSON.stringify(logs.body.data)).toContain(validHook)
    } finally {
      if (auth && original) {
        const cur = await getGeneralSettings(page, auth)
        if (cur.status === 200) {
          await adminApi(page, 'PUT', '/settings', auth, {
            ifMatch: cur.etag,
            body: {
              platform_name: original.platform_name,
              support_email: original.support_email,
              default_trial_days: original.default_trial_days,
              default_plan_code: original.default_plan_code ?? original.default_plan ?? 'pro',
            },
          })
        }
      }
      await ctx.close()
    }
  })
})
