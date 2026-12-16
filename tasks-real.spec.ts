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
  expect(identity.database.startsWith('RoutineCrm_E2E_')).toBe(true)
}

async function registerTestAccount(page: Page, label: string) {
  const uid = randomUUID().slice(0, 8)
  const email = `task-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Task-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'domcontentloaded' })
  const regResult = await page.evaluate(
    async ({ email, password, workspaceName, label }) => {
      const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
      const csrfToken = (await csrfRes.json()).data.token
      const regRes = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        credentials: 'include',
        body: JSON.stringify({
          email,
          password,
          first_name: 'Task',
          last_name: label,
          workspace_name: workspaceName,
          accepted_terms: true,
        }),
      })
      return { status: regRes.status }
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

  await page.goto('/tasks', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible({ timeout: 60000 })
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

type Auth = Awaited<ReturnType<typeof getBrowserAuth>>

function headers(auth: Auth, extra: Record<string, string> = {}) {
  return {
    Authorization: `Bearer ${auth.token}`,
    'X-Workspace-Id': auth.workspaceId,
    'X-CSRF-TOKEN': auth.csrfToken,
    ...extra,
  }
}

async function createTaskViaUi(page: Page, createLabel: string, title: string) {
  await page.getByRole('button', { name: createLabel }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  await sheet.getByRole('textbox').first().fill(title)
  const postPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/tasks') && res.request().method() === 'POST'
  )
  // The Next.js dev badge can overlay the footer, so dispatch the click on the enabled submit button.
  const submit = sheet.locator('button[type="submit"]')
  await expect(submit).toBeEnabled()
  await submit.dispatchEvent('click')
  const res = await postPromise
  return { res, sheet }
}

test.describe('Tasks Real Integration: Kestrel, PostgreSQL & SignalR', () => {
  test.beforeAll(async ({ request }) => {
    await assertIsolatedTestServer(request)
  })

  test('Case 1: create via UI, edit with If-Match (412 on stale), tabs, export and workspace isolation', async ({
    page,
    request,
    browser,
  }) => {
    await registerTestAccount(page, 'crud')
    const auth = await getBrowserAuth(page)
    const title = 'Prepare Q4 ' + randomUUID().slice(0, 5)

    const { res, sheet } = await createTaskViaUi(page, 'Create task', title)
    expect(res.status()).toBe(201)
    const created = (await res.json()).data
    expect(created.version).toBeTruthy()
    await expect(sheet).toHaveCount(0)
    await expect(page.getByRole('link', { name: title })).toBeVisible({ timeout: 15000 })

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: title })).toBeVisible({ timeout: 20000 })

    const patch = await request.patch(`${BASE_URL}/api/v1/tasks/${created.id}`, {
      headers: headers(auth, { 'If-Match': `"${created.version}"` }),
      data: { priority: 'high' },
    })
    expect(patch.status()).toBe(200)
    const stale = await request.patch(`${BASE_URL}/api/v1/tasks/${created.id}`, {
      headers: headers(auth, { 'If-Match': `"${created.version}"` }),
      data: { priority: 'low' },
    })
    expect(stale.status()).toBe(412)

    // Complete via API, then it must move to the Completed tab and out of Upcoming/Overdue.
    const current = (await (await request.get(`${BASE_URL}/api/v1/tasks/${created.id}`, { headers: headers(auth) })).json()).data
    const complete = await request.patch(`${BASE_URL}/api/v1/tasks/${created.id}`, {
      headers: headers(auth, { 'If-Match': `"${current.version}"` }),
      data: { completed: true },
    })
    expect(complete.status()).toBe(200)
    expect((await complete.json()).data.completed_at).toBeTruthy()

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('tab', { name: /completed/i }).click()
    await expect(page.getByRole('link', { name: title })).toBeVisible({ timeout: 20000 })

    const exportRes = await request.post(`${BASE_URL}/api/v1/tasks/export`, {
      headers: headers(auth),
      data: { scope: 'all', columns: ['title', 'priority'], query: { sort_by: 'created_at', sort_dir: 'desc' } },
    })
    expect(exportRes.status()).toBe(200)
    expect((await exportRes.json()).data.csv).toContain(title)

    // Cross-workspace isolation
    const ctxB = await browser.newContext({ baseURL: BASE_URL })
    const pageB = await ctxB.newPage()
    await registerTestAccount(pageB, 'iso-b')
    const authB = await getBrowserAuth(pageB)
    const cross = await request.get(`${BASE_URL}/api/v1/tasks/${created.id}`, {
      headers: { Authorization: `Bearer ${authB.token}`, 'X-Workspace-Id': authB.workspaceId },
    })
    expect(cross.status()).toBe(404)
    await ctxB.close()
  })

  test('Case 2: real SignalR sync between two tabs', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: BASE_URL })
    const tab1 = await context.newPage()
    const tab2 = await context.newPage()
    await registerTestAccount(tab1, 'signalr')

    const negotiate = tab2.waitForResponse(
      (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
    )
    await tab2.goto('/tasks', { waitUntil: 'domcontentloaded' })
    await expect(tab2.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible({ timeout: 30000 })
    await negotiate
    await tab2.waitForTimeout(800)

    const live = 'SignalR-Task-' + randomUUID().slice(0, 6)
    const { res } = await createTaskViaUi(tab1, 'Create task', live)
    expect(res.status()).toBe(201)

    await expect(tab2.getByRole('link', { name: live })).toBeVisible({ timeout: 25000 })
    await context.close()
  })

  test('Case 3: Arabic RTL via saved profile and canonical payload values', async ({ page }) => {
    await registerTestAccount(page, 'arabic')

    await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
    const langCombobox = page.getByRole('combobox', { name: 'Language' })
    await expect(langCombobox).toBeEnabled({ timeout: 20000 })
    await langCombobox.click()
    await page.getByRole('option', { name: 'العربية (Arabic)' }).click()
    const saved = page.waitForResponse(
      (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
    )
    await page.getByRole('button', { name: 'Save All Changes' }).click()
    expect((await saved).status()).toBe(200)

    await page.goto('/tasks', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'المهام', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: /كل المهام/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /مهامي/ })).toBeVisible()

    const arTitle = 'مهمة عربية حقيقية ' + randomUUID().slice(0, 4)
    const { res, sheet } = await createTaskViaUi(page, 'إنشاء مهمة', arTitle)
    expect(res.status()).toBe(201)
    const body = res.request().postDataJSON()
    expect(body.task_type).toBe('to_do')
    expect(body.priority).toBe('none')
    await expect(sheet).toHaveCount(0)
    await expect(page.getByRole('link', { name: arTitle })).toBeVisible({ timeout: 15000 })
  })
})
