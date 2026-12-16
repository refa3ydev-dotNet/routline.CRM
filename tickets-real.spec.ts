import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const BASE_URL = (process.env.ROUTINE_E2E_BASE_URL || 'http://localhost:3100').replace(/\/$/, '')

test.use({
  baseURL: BASE_URL,
  viewport: { width: 1440, height: 900 },
  navigationTimeout: 60000,
  actionTimeout: 30000,
})

test.describe.configure({ timeout: 150000 })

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
  const email = `ticket-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Ticket-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'domcontentloaded' })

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
          first_name: 'Ticket',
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
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()

  // Login succeeded once the app leaves /login. "Checking session…" shows only for the moment before
  // the redirect, so waiting for it raced the redirect.
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30000 })

  await page.goto('/tickets', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Tickets', exact: true })).toBeVisible({ timeout: 60000 })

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

async function createTicketViaUi(
  page: Page,
  createButtonLabel: string,
  subject: string,
  description: string
) {
  await page.getByRole('button', { name: createButtonLabel }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()

  await sheet.locator('#ticket-subject').fill(subject)
  // Description is a form-layout field; its input id is the layout field id.
  await sheet.locator('#ticket_description').fill(description)

  const postPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/tickets') && res.request().method() === 'POST'
  )

  const submitBtn = sheet.locator('button[type="submit"]')
  await expect(submitBtn).toBeEnabled()
  await submitBtn.dispatchEvent('click')

  const postRes = await postPromise
  expect(postRes.status()).toBe(201)
  const created = (await postRes.json()).data
  expect(typeof created.version).toBe('string')
  expect(created.subject).toBe(subject)
  expect(created.description).toBe(description)
  await expect(sheet).toHaveCount(0)

  return created as { id: string; version: string; subject: string }
}

test.describe('TKT7 Real Integration: Tickets Module with Kestrel, PostgreSQL & SignalR', () => {
  test.beforeAll(async ({ request }) => {
    await assertIsolatedTestServer(request)
  })

  test('Case 1: Create ticket via UI, persistence on reload, If-Match concurrency (412), Open tickets tab, CSV export, and cross-workspace isolation (404)', async ({
    browser,
    request,
  }) => {
    const ctxA = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctxA.newPage()

    await registerTestAccount(page, 'crud-iso-a')
    const authA = await getBrowserAuth(page)

    const subject = 'Billing Discrepancy ' + randomUUID().slice(0, 6)
    const description = 'Customer charged twice on invoice ' + randomUUID().slice(0, 6)

    const created = await createTicketViaUi(page, 'Create ticket', subject, description)
    await expect(page.getByRole('link', { name: subject })).toBeVisible({ timeout: 15000 })

    // Verify persistence across full browser reload
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: subject })).toBeVisible({ timeout: 30000 })

    // Optimistic concurrency: valid If-Match succeeds (200), stale If-Match fails (412)
    const updatedSubject = subject + ' Updated'
    const patchRes = await request.patch(`${BASE_URL}/api/v1/tickets/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${created.version}"`,
      },
      data: { subject: updatedSubject },
    })
    expect(patchRes.status()).toBe(200)

    const stalePatchRes = await request.patch(`${BASE_URL}/api/v1/tickets/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${created.version}"`,
      },
      data: { subject: subject + ' Stale' },
    })
    expect(stalePatchRes.status()).toBe(412)

    // Verify property history recorded both creation/update on backend
    const historyRes = await request.get(`${BASE_URL}/api/v1/tickets/${created.id}/property-history`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
      },
    })
    expect(historyRes.status()).toBe(200)
    const historyData = (await historyRes.json()).data as Array<{ property_key: string; changed_to?: string | null }>
    expect(historyData.some((h) => h.property_key === 'subject' && h.changed_to === updatedSubject)).toBe(true)

    // Switch to Open tickets tab and verify the open ticket renders with updated subject
    await page.getByRole('tab', { name: /Open tickets/i }).click()
    await expect(page.getByRole('link', { name: updatedSubject })).toBeVisible({ timeout: 15000 })

    // Export CSV via UI dialog and verify backend export content
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const exportDialog = page.getByRole('dialog')
    await expect(exportDialog).toBeVisible()

    const exportPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/tickets/export') && res.request().method() === 'POST'
    )
    const exportConfirmBtn = exportDialog.getByRole('button', { name: /Export\s+\d+\s+record/i })
    await expect(exportConfirmBtn).toBeEnabled()
    await exportConfirmBtn.click()
    const exportRes = await exportPromise
    expect(exportRes.status()).toBe(200)
    const exportData = (await exportRes.json()).data
    expect(exportData.count).toBeGreaterThanOrEqual(1)
    expect(exportData.csv).toContain(updatedSubject)

    // Cross-workspace isolation: Tenant B receives 404 for Tenant A's ticket
    const ctxB = await browser.newContext({ baseURL: BASE_URL })
    const pageB = await ctxB.newPage()
    await registerTestAccount(pageB, 'crud-iso-b')
    const authB = await getBrowserAuth(pageB)

    const crossGetRes = await request.get(`${BASE_URL}/api/v1/tickets/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authB.token}`,
        'X-Workspace-Id': authB.workspaceId,
      },
    })
    expect(crossGetRes.status()).toBe(404)

    await ctxA.close()
    await ctxB.close()
  })

  test('Case 2: Two-tab real-time SignalR sync on /tickets without page reload', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: BASE_URL })
    const tab1 = await context.newPage()
    const tab2 = await context.newPage()

    await registerTestAccount(tab1, 'signalr')

    const negotiatePromise = tab2.waitForResponse(
      (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
    )
    await tab2.goto('/tickets', { waitUntil: 'domcontentloaded' })
    await expect(tab2.getByRole('heading', { name: 'Tickets', exact: true })).toBeVisible({ timeout: 30000 })
    await negotiatePromise
    await tab2.waitForTimeout(800)

    const liveSubject = 'SignalR-Ticket-' + randomUUID().slice(0, 6)
    const liveDescription = 'Realtime sync ticket description ' + randomUUID().slice(0, 6)
    await createTicketViaUi(tab1, 'Create ticket', liveSubject, liveDescription)

    await expect(tab2.getByRole('link', { name: liveSubject })).toBeVisible({ timeout: 25000 })

    await context.close()
  })

  test('Case 3: Arabic RTL layout via saved profile on /settings/general and creating an Arabic ticket', async ({
    page,
  }) => {
    await registerTestAccount(page, 'arabic-rtl')

    // 1. Switch profile language to Arabic in Settings
    await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
    const langCombobox = page.getByRole('combobox', { name: 'Language' })
    await expect(langCombobox).toBeEnabled({ timeout: 20000 })
    await langCombobox.click()
    await page.getByRole('option', { name: 'العربية (Arabic)' }).click()

    const saveArPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
    )
    await page.getByRole('button', { name: 'Save All Changes' }).click()
    expect((await saveArPromise).status()).toBe(200)

    // 2. Open /tickets and verify Arabic RTL root, heading, and tabs
    await page.goto('/tickets', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'التذاكر', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: /كل التذاكر/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /تذاكري/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /التذاكر المفتوحة/ })).toBeVisible()

    // 3. Create an Arabic ticket through the RTL sheet
    const arSubject = 'مشكلة تفعيل الحساب ' + randomUUID().slice(0, 4)
    const arDescription = 'يواجه العميل خطأ أثناء تفعيل اشتراك الفريق الجديد'
    await createTicketViaUi(page, 'إنشاء تذكرة', arSubject, arDescription)

    await expect(page.getByRole('link', { name: arSubject })).toBeVisible({ timeout: 15000 })

    // 4. Switch back to English and verify English LTR layout
    await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
    const arLangCombobox = page.getByRole('combobox', { name: 'اللغة' })
    await expect(arLangCombobox).toBeEnabled({ timeout: 20000 })
    await arLangCombobox.click()
    await page.getByRole('option', { name: 'English (US)' }).click()

    const saveEnPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
    )
    await page.getByRole('button', { name: 'حفظ جميع التغييرات' }).click()
    expect((await saveEnPromise).status()).toBe(200)

    await page.goto('/tickets', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="en"][dir="ltr"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'Tickets', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: arSubject })).toBeVisible()
  })
})
