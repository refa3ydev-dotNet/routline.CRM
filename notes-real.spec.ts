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
  const email = `note-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Note-${label}-${uid}`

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
          first_name: 'Note',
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

  await page.goto('/notes', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible({ timeout: 60000 })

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

async function createNoteViaUi(
  page: Page,
  createButtonLabel: string,
  title: string,
  bodyText: string
) {
  await page.getByRole('button', { name: createButtonLabel }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()

  await sheet.locator('input[name="title"]').fill(title)
  const editor = sheet.locator('[contenteditable="true"]').first()
  await editor.click()
  await editor.fill(bodyText)

  const postPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/notes') && res.request().method() === 'POST'
  )

  const submitBtn = sheet.locator('button[type="submit"]')
  await expect(submitBtn).toBeEnabled()
  await submitBtn.dispatchEvent('click')

  const postRes = await postPromise
  expect(postRes.status()).toBe(201)
  const created = (await postRes.json()).data
  expect(typeof created.version).toBe('string')
  await expect(sheet).toHaveCount(0)

  return created as { id: string; version: string; title: string }
}

test.describe('P9 Real Integration: Notes Module with Kestrel, PostgreSQL & SignalR', () => {
  test.beforeAll(async ({ request }) => {
    await assertIsolatedTestServer(request)
  })

  test('Case 1: Create note via UI, persistence on reload, If-Match concurrency (412), Unlinked tab, CSV export, and cross-workspace isolation (404)', async ({
    browser,
    request,
  }) => {
    const ctxA = await browser.newContext({ baseURL: BASE_URL })
    const page = await ctxA.newPage()

    await registerTestAccount(page, 'crud-iso-a')
    const authA = await getBrowserAuth(page)

    const title = 'Q4 Deal Call Note ' + randomUUID().slice(0, 6)
    const bodyText = 'Customer approved annual contract pricing ' + randomUUID().slice(0, 6)

    const created = await createNoteViaUi(page, 'Create note', title, bodyText)
    await expect(page.getByRole('link', { name: title })).toBeVisible({ timeout: 15000 })

    // Verify persistence across full browser reload
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: title })).toBeVisible({ timeout: 30000 })

    // Optimistic concurrency: valid If-Match succeeds (200), stale If-Match fails (412)
    const updatedTitle = title + ' Updated'
    const patchRes = await request.patch(`${BASE_URL}/api/v1/notes/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${created.version}"`,
      },
      data: { title: updatedTitle },
    })
    expect(patchRes.status()).toBe(200)

    const stalePatchRes = await request.patch(`${BASE_URL}/api/v1/notes/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${created.version}"`,
      },
      data: { title: title + ' Stale' },
    })
    expect(stalePatchRes.status()).toBe(412)

    // Switch to Unlinked tab and verify the unlinked note renders
    await page.getByRole('tab', { name: /Unlinked/i }).click()
    await expect(page.getByRole('link', { name: updatedTitle })).toBeVisible({ timeout: 15000 })

    // Export CSV via UI dialog and verify backend export content
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const exportDialog = page.getByRole('dialog')
    await expect(exportDialog).toBeVisible()

    const exportPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/notes/export') && res.request().method() === 'POST'
    )
    const exportConfirmBtn = exportDialog.getByRole('button', { name: /Export\s+\d+\s+record/i })
    await expect(exportConfirmBtn).toBeEnabled()
    await exportConfirmBtn.click()
    const exportRes = await exportPromise
    expect(exportRes.status()).toBe(200)
    const exportData = (await exportRes.json()).data
    expect(exportData.count).toBeGreaterThanOrEqual(1)
    expect(exportData.csv).toContain(updatedTitle)
    expect(exportData.csv).toContain(bodyText)

    // Cross-workspace isolation: Tenant B receives 404 for Tenant A's note
    const ctxB = await browser.newContext({ baseURL: BASE_URL })
    const pageB = await ctxB.newPage()
    await registerTestAccount(pageB, 'crud-iso-b')
    const authB = await getBrowserAuth(pageB)

    const crossGetRes = await request.get(`${BASE_URL}/api/v1/notes/${created.id}`, {
      headers: {
        Authorization: `Bearer ${authB.token}`,
        'X-Workspace-Id': authB.workspaceId,
      },
    })
    expect(crossGetRes.status()).toBe(404)

    await ctxA.close()
    await ctxB.close()
  })

  test('Case 2: Two-tab real-time SignalR sync on /notes without page reload', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: BASE_URL })
    const tab1 = await context.newPage()
    const tab2 = await context.newPage()

    await registerTestAccount(tab1, 'signalr')

    const negotiatePromise = tab2.waitForResponse(
      (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
    )
    await tab2.goto('/notes', { waitUntil: 'domcontentloaded' })
    await expect(tab2.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible({ timeout: 30000 })
    await negotiatePromise
    await tab2.waitForTimeout(800)

    const liveTitle = 'SignalR-Note-' + randomUUID().slice(0, 6)
    const liveBody = 'Realtime sync note content ' + randomUUID().slice(0, 6)
    await createNoteViaUi(tab1, 'Create note', liveTitle, liveBody)

    await expect(tab2.getByRole('link', { name: liveTitle })).toBeVisible({ timeout: 25000 })

    await context.close()
  })

  test('Case 3: Arabic RTL layout via saved profile on /settings/general and creating an Arabic note', async ({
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

    // 2. Open /notes and verify Arabic RTL root, heading, and tabs
    await page.goto('/notes', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'الملاحظات', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: /كل الملاحظات/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /ملاحظاتي/ })).toBeVisible()

    // 3. Create an Arabic note through the RTL sheet
    const arTitle = 'ملخص مكالمة العميل ' + randomUUID().slice(0, 4)
    const arBody = 'تم الاتفاق على خطة التنفيذ والمتابعة خلال الأسبوع القادم'
    await createNoteViaUi(page, 'إنشاء ملاحظة', arTitle, arBody)

    await expect(page.getByRole('link', { name: arTitle })).toBeVisible({ timeout: 15000 })

    // 4. Switch back to English and verify English LTR layout
    await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
    const arLangCombobox = page.getByRole('combobox', { name: 'اللغة' })
    await expect(arLangCombobox).toBeEnabled({ timeout: 20000 })
    await arLangCombobox.click()
    await page.getByRole('option', { name: 'English (US)' }).click()
    await page.getByRole('button', { name: 'حفظ جميع التغييرات' }).click()

    await page.goto('/notes', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="en"][dir="ltr"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: arTitle })).toBeVisible()
  })
})
