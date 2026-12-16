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
  expect(
    res.status(),
    'Refusing to run real E2E tests: /api/v1/test-server/identity is missing (regular API may be running on the backend port).'
  ).toBe(200)

  const identity = await res.json()
  expect(identity.service).toBe('Routine.TestServer')
  expect(identity.environment).toBe('Testing')
  expect(identity.isolated_database).toBe(true)
  expect(typeof identity.database).toBe('string')
  expect(identity.database.startsWith('RoutineCrm_E2E_')).toBe(true)
}

async function registerTestAccount(page: Page, label: string) {
  const uid = randomUUID().slice(0, 8)
  const email = `order-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Order-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'load', timeout: 90000 })
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 60000 })

  const regResult = await page.evaluate(
    async ({ email, password, workspaceName, label }) => {
      const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
      const csrfJson = await csrfRes.json()
      const csrfToken = csrfJson.data.token

      const regRes = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': csrfToken,
        },
        credentials: 'include',
        body: JSON.stringify({
          email,
          password,
          first_name: 'Order',
          last_name: label,
          workspace_name: workspaceName,
          accepted_terms: true,
        }),
      })
      return { status: regRes.status, ok: regRes.ok }
    },
    { email, password, workspaceName, label }
  )

  expect(regResult.status).toBe(201)

  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(password)
  const loginPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
  )
  const mePromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/auth/me') && res.request().method() === 'GET'
  )
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const loginRes = await loginPromise
  expect(loginRes.status()).toBe(200)
  const meRes = await mePromise
  expect(meRes.status()).toBe(200)
  await page.waitForFunction(() => Boolean(localStorage.getItem('active_workspace_id')), { timeout: 20000 })

  await page.goto('/orders', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await expect(page.getByRole('heading', { name: 'Orders', exact: true })).toBeVisible({ timeout: 60000 })

  return { email, password, workspaceName }
}

async function getBrowserAuth(page: Page) {
  return await page.evaluate(async () => {
    const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
    const {
      data: { token: csrfToken },
    } = await csrfRes.json()
    const refreshRes = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'X-CSRF-TOKEN': csrfToken },
      credentials: 'include',
    })
    const {
      data: { access_token },
    } = await refreshRes.json()
    const workspaceId = localStorage.getItem('active_workspace_id') || ''
    return { token: access_token as string, workspaceId, csrfToken }
  })
}

async function createOrderViaUi(page: Page, title: string, itemName: string, unitPrice: string) {
  await page.getByRole('button', { name: 'Create order', exact: true }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()

  await sheet.locator('#order-title').fill(title)
  await sheet.getByPlaceholder('Item name').first().fill(itemName)

  const qtyInput = sheet.locator('input[type="number"]').nth(0)
  await qtyInput.fill('2')
  const priceInput = sheet.locator('input[type="number"]').nth(1)
  await priceInput.fill(unitPrice)

  const postPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/orders') && res.request().method() === 'POST' && !res.url().includes('/search')
  )
  await sheet.locator('button[type="submit"]').click()

  const postRes = await postPromise
  expect(postRes.status()).toBe(201)
  const created = (await postRes.json()).data
  expect(created.order_number).toMatch(/^ORD-\d+$/)
  await expect(sheet).toHaveCount(0)

  return created as { id: string; order_number: string; title: string; version: string; total: number }
}

test.describe('OR7 Real Integration: Orders Module with Kestrel, PostgreSQL & SignalR', () => {
  test.beforeAll(async ({ request }) => {
    await assertIsolatedTestServer(request)
    for (const route of ['/login', '/contacts', '/orders', '/orders/00000000-0000-0000-0000-000000000000', '/settings/general']) {
      await request.get(route, { timeout: 90000 }).catch(() => {})
    }
  })

  test('Case 1: Atomic create via UI, reload persistence, If-Match concurrency (412), CSV export, and cross-workspace isolation (404)', async ({
    browser,
  }) => {
    const ctxA = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctxA.newPage()

    await registerTestAccount(page, 'crud-iso-a')
    const authA = await getBrowserAuth(page)

    const orderTitle = 'Enterprise Order ' + randomUUID().slice(0, 6)
    const created = await createOrderViaUi(page, orderTitle, 'Annual License', '150')

    const listCheck = await page.request.get(`${BASE_URL}/api/v1/orders?page=1&limit=25`, {
      headers: { Authorization: `Bearer ${authA.token}`, 'X-Workspace-Id': authA.workspaceId },
    })
    expect(listCheck.status(), await listCheck.text()).toBe(200)

    await expect(page.getByRole('link', { name: created.order_number })).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('button', { name: orderTitle })).toBeVisible({ timeout: 15000 })

    // Reload persistence
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: orderTitle })).toBeVisible({ timeout: 30000 })

    // If-Match optimistic concurrency check
    const patchRes = await page.request.patch(`${BASE_URL}/api/v1/orders/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${created.version}"`,
      },
      data: { title: orderTitle + ' Updated' },
    })
    expect(patchRes.status()).toBe(200)

    const staleRes = await page.request.patch(`${BASE_URL}/api/v1/orders/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${created.version}"`,
      },
      data: { title: 'Should Fail 412' },
    })
    expect(staleRes.status()).toBe(412)

    // CSV Export
    const exportRes = await page.request.post(`${BASE_URL}/api/v1/orders/export`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
      },
      data: { scope: 'filtered', columns: ['order_number', 'title', 'currency', 'total'], query: { q: created.order_number } },
    })
    expect(exportRes.status()).toBe(200)
    const csv = (await exportRes.json()).data.csv as string
    expect(csv).toContain(created.order_number)
    expect(csv).toContain(orderTitle + ' Updated')

    // Cross-workspace isolation -> 404
    const ctxB = await browser.newContext({ baseURL: BASE_URL })
    const pageB = await ctxB.newPage()
    await registerTestAccount(pageB, 'crud-iso-b')
    const authB = await getBrowserAuth(pageB)

    const crossGet = await pageB.request.get(`${BASE_URL}/api/v1/orders/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authB.token}`,
        'X-Workspace-Id': authB.workspaceId,
      },
    })
    expect(crossGet.status()).toBe(404)

    await ctxA.close()
    await ctxB.close()
  })

  test('Case 2: Multi-currency totals strip and terminal fulfilled lock on /orders/[id]', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctx.newPage()

    await registerTestAccount(page, 'lock-currency')
    const auth = await getBrowserAuth(page)

    const usdOrder = await page.request.post(`${BASE_URL}/api/v1/orders`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'X-Workspace-Id': auth.workspaceId,
        'X-CSRF-TOKEN': auth.csrfToken,
      },
      data: {
        title: 'USD Deal Order',
        status: 'confirmed',
        stage: 'shipped',
        currency: 'USD',
        line_items: [{ name: 'Cloud Nodes', quantity: 2, unit_price: 100 }],
      },
    })
    expect(usdOrder.status()).toBe(201)
    const usdJson = (await usdOrder.json()).data

    const eurOrder = await page.request.post(`${BASE_URL}/api/v1/orders`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'X-Workspace-Id': auth.workspaceId,
        'X-CSRF-TOKEN': auth.csrfToken,
      },
      data: {
        title: 'EUR Local Order',
        status: 'draft',
        currency: 'EUR',
        line_items: [{ name: 'Onboarding', quantity: 1, unit_price: 500 }],
      },
    })
    expect(eurOrder.status(), await eurOrder.text()).toBe(201)

    await page.reload({ waitUntil: 'domcontentloaded' })
    const strip = page.getByTestId('orders-currency-totals')
    await expect(strip).toBeVisible({ timeout: 20000 })
    await expect(strip).toContainText('USD')
    await expect(strip).toContainText('EUR')

    // Fulfill USD order -> verify terminal lock banner on detail page and server 400 on reopen
    const fulfillRes = await page.request.patch(`${BASE_URL}/api/v1/orders/${usdJson.id}`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'X-Workspace-Id': auth.workspaceId,
        'X-CSRF-TOKEN': auth.csrfToken,
        'If-Match': `"${usdJson.version}"`,
      },
      data: { status: 'fulfilled', stage: 'delivered' },
    })
    expect(fulfillRes.status()).toBe(200)
    const fulfilled = (await fulfillRes.json()).data

    await page.goto(`/orders/${usdJson.id}`, { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('order-terminal-lock-banner')).toBeVisible({ timeout: 30000 })

    const reopenAttempt = await page.request.patch(`${BASE_URL}/api/v1/orders/${usdJson.id}`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'X-Workspace-Id': auth.workspaceId,
        'X-CSRF-TOKEN': auth.csrfToken,
        'If-Match': `"${fulfilled.version}"`,
      },
      data: { status: 'confirmed' },
    })
    expect(reopenAttempt.status()).toBe(400)

    await ctx.close()
  })

  test('Case 3: Two-tab SignalR live sync and Arabic RTL switch via settings profile', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ baseURL: BASE_URL })
    const page1 = await ctx.newPage()
    const page2 = await ctx.newPage()

    await registerTestAccount(page1, 'rt-ar')
    const auth = await getBrowserAuth(page1)

    await page2.goto('/orders', { waitUntil: 'domcontentloaded' })
    await expect(page2.getByRole('heading', { name: 'Orders', exact: true })).toBeVisible({ timeout: 30000 })

    // Create order in backend/page2 -> page1 updates via SignalR without page.reload()
    const liveTitle = 'Realtime Live Order ' + randomUUID().slice(0, 6)
    const createRes = await page1.request.post(`${BASE_URL}/api/v1/orders`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'X-Workspace-Id': auth.workspaceId,
        'X-CSRF-TOKEN': auth.csrfToken,
      },
      data: { title: liveTitle, currency: 'USD', line_items: [{ name: 'Sync Item', quantity: 1, unit_price: 45 }] },
    })
    expect(createRes.status()).toBe(201)
    const liveOrder = (await createRes.json()).data

    await expect(page1.getByRole('button', { name: liveTitle })).toBeVisible({ timeout: 25000 })

    // Switch profile language to Arabic via settings profile
    const profileRes = await page1.request.get(`${BASE_URL}/api/v1/settings/profile`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'X-Workspace-Id': auth.workspaceId,
      },
    })
    expect(profileRes.status()).toBe(200)
    const profile = (await profileRes.json()).data as {
      first_name: string
      last_name: string
      phone_number: string
      date_format: string
      phone_country: string
    }

    const langRes = await page1.request.put(`${BASE_URL}/api/v1/settings/profile`, {
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'X-Workspace-Id': auth.workspaceId,
        'X-CSRF-TOKEN': auth.csrfToken,
      },
      data: {
        first_name: profile.first_name,
        last_name: profile.last_name,
        phone_number: profile.phone_number,
        language: 'ar',
        date_format: profile.date_format,
        phone_country: profile.phone_country,
      },
    })
    expect([200, 204], await langRes.text()).toContain(langRes.status())

    await page1.goto('/orders', { waitUntil: 'domcontentloaded' })
    await expect(page1.locator('[lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page1.getByRole('heading', { name: 'الطلبات', exact: true })).toBeVisible({ timeout: 15000 })
    await expect(page1.getByText('كل الطلبات').first()).toBeVisible({ timeout: 15000 })
    await expect(page1.getByText(liveOrder.order_number).first()).toBeVisible({ timeout: 15000 })

    await page1.goto(`/orders/${liveOrder.id}`, { waitUntil: 'domcontentloaded' })
    await expect(page1.locator('[lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page1.getByText(liveTitle).first()).toBeVisible({ timeout: 15000 })

    await ctx.close()
  })
})
