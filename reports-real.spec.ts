import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const BASE_URL = (process.env.ROUTINE_E2E_BASE_URL || 'http://localhost:3100').replace(/\/$/, '')

test.use({
  baseURL: BASE_URL,
  viewport: { width: 1440, height: 900 },
  navigationTimeout: 90000,
  actionTimeout: 30000,
})

test.describe.configure({ timeout: 240000 })

async function assertIsolatedTestServer(request: APIRequestContext) {
  const res = await request.get('/api/v1/test-server/identity')
  expect(res.status(), 'Expected Routine.TestServer /api/v1/test-server/identity').toBe(200)
  const identity = await res.json()
  expect(identity.service).toBe('Routine.TestServer')
  expect(identity.isolated_database).toBe(true)
  expect(String(identity.database)).toMatch(/^RoutineCrm_E2E_/)
}

async function loginAs(page: Page, email: string, password: string) {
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
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  expect((await loginPromise).status()).toBe(200)
  expect((await mePromise).status()).toBe(200)
  await page.waitForFunction(() => Boolean(localStorage.getItem('active_workspace_id')), { timeout: 20000 })
}

async function registerAndLoginOwner(page: Page, label: string) {
  const uid = randomUUID().slice(0, 8)
  const email = `rpt-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Rpt-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'load', timeout: 90000 })
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 60000 })

  const status = await page.evaluate(
    async ({ email, password, workspaceName, label }) => {
      const csrf = await (await fetch('/api/v1/auth/csrf', { credentials: 'include' })).json()
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf.data.token },
        credentials: 'include',
        body: JSON.stringify({
          email,
          password,
          first_name: 'Report',
          last_name: label,
          workspace_name: workspaceName,
          accepted_terms: true,
        }),
      })
      return res.status
    },
    { email, password, workspaceName, label }
  )
  expect(status).toBe(201)

  await loginAs(page, email, password)
  return { email, password, workspaceName }
}

async function getBrowserAuth(page: Page) {
  return await page.evaluate(async () => {
    const csrfJson = await (await fetch('/api/v1/auth/csrf', { credentials: 'include' })).json()
    const refreshJson = await (
      await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'X-CSRF-TOKEN': csrfJson.data.token },
        credentials: 'include',
      })
    ).json()
    return {
      token: refreshJson.data.access_token as string,
      csrfToken: csrfJson.data.token as string,
      workspaceId: localStorage.getItem('active_workspace_id') || '',
    }
  })
}

async function apiPost(page: Page, path: string, body: unknown, auth: { token: string; csrfToken: string; workspaceId: string }) {
  return await page.request.post(`${BASE_URL}/api/v1${path}`, {
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'X-Workspace-Id': auth.workspaceId,
      'X-CSRF-TOKEN': auth.csrfToken,
    },
    data: body,
  })
}

test.describe('RP7 Real Integration: Reports Module with Kestrel, PostgreSQL & SignalR', () => {
  test.beforeAll(async ({ request }) => {
    await assertIsolatedTestServer(request)
    for (const route of ['/login', '/reports', '/reports/sales', '/reports/orders-products', '/reports/calls-log', '/settings/profile']) {
      await request.get(route, { timeout: 90000 }).catch(() => {})
    }
  })

  test('Case 1: Direct route mounting, multi-currency orders isolation, calls-log search/pagination, and CSV export', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ baseURL: BASE_URL, acceptDownloads: true })
    const page = await ctx.newPage()
    await registerAndLoginOwner(page, 'multi-curr')
    const auth = await getBrowserAuth(page)

    // Seed USD + EUR orders
    expect((await apiPost(page, '/orders', {
      title: 'E2E USD Order',
      status: 'fulfilled',
      currency: 'USD',
      line_items: [{ name: 'Cloud Seat', quantity: 2, unit_price: 250 }],
    }, auth)).status()).toBe(201)

    expect((await apiPost(page, '/orders', {
      title: 'E2E EUR Order',
      status: 'fulfilled',
      currency: 'EUR',
      line_items: [{ name: 'Euro Pack', quantity: 1, unit_price: 400 }],
    }, auth)).status()).toBe(201)

    // Seed 12 calls so pagination > 10 works
    for (let i = 1; i <= 12; i++) {
      expect((await apiPost(page, '/calls', {
        title: i === 12 ? 'VIP Urgent Callback' : `Routine Call ${i}`,
        phone_number: `+1555000${String(i).padStart(4, '0')}`,
        call_direction: i % 2 === 0 ? 'outbound' : 'inbound',
        call_outcome: 'connected',
        duration_seconds: 60 + i,
      }, auth)).status()).toBe(201)
    }

    // Open direct /reports/orders-products route (never falls back to executive)
    await page.goto('/reports/orders-products', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await expect(page.getByRole('heading', { name: 'Orders & Products', exact: true })).toBeVisible({ timeout: 45000 })
    await expect(page.getByText('USD').first()).toBeVisible({ timeout: 20000 })
    await expect(page.getByText('EUR').first()).toBeVisible({ timeout: 20000 })

    // Navigate via sidebar to Calls Log
    await page.getByRole('button', { name: 'Calls Log Reports', exact: true }).click()
    await page.waitForURL('**/reports/calls-log', { timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'Calls Log Reports', exact: true })).toBeVisible({ timeout: 30000 })
    await expect(page.getByText('VIP Urgent Callback')).toBeVisible({ timeout: 20000 })

    // Trigger CSV Export via header button
    const exportReq = page.waitForResponse((r) => r.url().includes('/api/v1/reports/calls-log/export'))
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export Report', exact: true }).click()
    expect((await exportReq).status()).toBe(200)
    const download = await downloadPromise
    expect(download.suggestedFilename()).toContain('calls-log')

    // Search filter narrows table cleanly
    const searchInput = page.getByPlaceholder('Search phone, title, or owner…')
    await searchInput.fill('VIP Urgent')
    await searchInput.press('Enter')
    await expect(page.getByText('VIP Urgent Callback')).toBeVisible({ timeout: 15000 })
    await expect(page.getByText('Showing 1 to 1 of 1 entries')).toBeVisible({ timeout: 15000 })

    await ctx.close()
  })

  test('Case 2: Permission gating (403), SignalR two-tab live sync, and Arabic RTL rendering', async ({
    browser,
  }) => {
    const ownerCtx = await browser.newContext({ baseURL: BASE_URL })
    const ownerPage = await ownerCtx.newPage()
    await registerAndLoginOwner(ownerPage, 'perm-rtl')
    const ownerAuth = await getBrowserAuth(ownerPage)

    // Create a member (legacy role = member -> lacks reports:use -> must see 403 on /reports)
    const memberEmail = `rpt-member-${randomUUID().slice(0, 6)}@example.test`
    const memberPassword = 'Password123!@#'
    const memberCreateRes = await apiPost(ownerPage, '/settings/members', {
      name: 'Limited Analyst',
      email: memberEmail,
      password: memberPassword,
      role: 'member',
    }, ownerAuth)
    expect(memberCreateRes.status()).toBe(201)
    const memberId = (await memberCreateRes.json()).data.id as string

    const memberCtx = await browser.newContext({ baseURL: BASE_URL })
    const memberPage = await memberCtx.newPage()
    await loginAs(memberPage, memberEmail, memberPassword)
    await memberPage.goto('/reports', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await expect(memberPage.getByText('No permission to view reports')).toBeVisible({ timeout: 30000 })

    // Create a permission set granting reports:use=all & calls:view=all & deals:view=all and atomically assign it to member
    const catRes = await ownerPage.request.get(`${BASE_URL}/api/v1/settings/permission-catalog`, {
      headers: { Authorization: `Bearer ${ownerAuth.token}`, 'X-Workspace-Id': ownerAuth.workspaceId },
    })
    expect(catRes.status()).toBe(200)
    const catalogVersion = (await catRes.json()).data.catalog_version as number

    const policyRes = await ownerPage.request.get(`${BASE_URL}/api/v1/settings/members/${memberId}/permissions`, {
      headers: { Authorization: `Bearer ${ownerAuth.token}`, 'X-Workspace-Id': ownerAuth.workspaceId },
    })
    expect(policyRes.status()).toBe(200)
    const policyData = (await policyRes.json()).data as { permission_version: number; authorization_revision: number }

    const setRes = await apiPost(ownerPage, '/settings/permission-sets', {
      name: 'Reports Analyst Set',
      description: 'Reports + Calls',
      catalog_version: catalogVersion,
      rules: [
        { resource: 'reports', action: 'use', scope: 'all' },
        { resource: 'calls', action: 'view', scope: 'all' },
        { resource: 'deals', action: 'view', scope: 'all' },
      ],
      members: [{ member_id: memberId, expected_permission_version: policyData.permission_version }],
      expected_authorization_revision: policyData.authorization_revision,
    }, ownerAuth)
    expect(setRes.status(), await setRes.text()).toBe(201)

    // Member reloads /reports/calls-log and can view live call additions via SignalR without page reload
    await memberPage.goto('/reports/calls-log', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await expect(memberPage.getByRole('heading', { name: 'Calls Log Reports', exact: true })).toBeVisible({ timeout: 30000 })

    const liveCallTitle = `SignalR Live Call ${randomUUID().slice(0, 6)}`
    expect((await apiPost(ownerPage, '/calls', {
      title: liveCallTitle,
      phone_number: '+15559876543',
      call_direction: 'outbound',
      call_outcome: 'connected',
      duration_seconds: 95,
    }, ownerAuth)).status()).toBe(201)

    await expect(memberPage.getByText(liveCallTitle)).toBeVisible({ timeout: 25000 })

    // Switch member's language to Arabic and verify RTL rendering
    const profileGet = await memberPage.evaluate(async () => {
      const csrf = await (await fetch('/api/v1/auth/csrf', { credentials: 'include' })).json()
      const refresh = await (await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'X-CSRF-TOKEN': csrf.data.token },
        credentials: 'include',
      })).json()
      const prof = await (await fetch('/api/v1/settings/profile', {
        headers: {
          Authorization: `Bearer ${refresh.data.access_token}`,
          'X-Workspace-Id': localStorage.getItem('active_workspace_id') || '',
        },
      })).json()
      await fetch('/api/v1/settings/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${refresh.data.access_token}`,
          'X-Workspace-Id': localStorage.getItem('active_workspace_id') || '',
          'X-CSRF-TOKEN': csrf.data.token,
        },
        body: JSON.stringify({ ...prof.data, language: 'ar' }),
      })
      return prof.status
    })
    void profileGet

    await memberPage.goto('/reports/calls-log', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await expect(memberPage.locator('[lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(memberPage.getByRole('heading', { name: 'تقارير سجل المكالمات', exact: true })).toBeVisible({ timeout: 20000 })
    await expect(memberPage.getByRole('button', { name: 'تصدير التقرير', exact: true })).toBeVisible({ timeout: 15000 })

    await memberCtx.close()
    await ownerCtx.close()
  })
})
