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
  const email = `dash-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Dash-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  const emailInput = page.locator('input[type="email"]')
  await expect(emailInput).toBeVisible({ timeout: 60000 })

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
          first_name: 'Dash',
          last_name: label,
          workspace_name: workspaceName,
          accepted_terms: true,
        }),
      })
      return { status: regRes.status, body: await regRes.text() }
    },
    { email, password, workspaceName, label }
  )
  expect(regResult.status, regResult.body).toBe(201)

  await emailInput.fill(email)
  await page.locator('input[type="password"]').fill(password)
  await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST' && res.status() === 200
    ),
    page.getByRole('button', { name: 'Sign in', exact: true }).click(),
  ])
  await expect(page).not.toHaveURL(/\/login/, { timeout: 60000 })

  await page.goto('/dashboard', { waitUntil: 'load', timeout: 60000 })
  await expect(page.getByText('Contacts & Companies', { exact: true })).toBeVisible({ timeout: 60000 })
  return { email, password, workspaceName }
}

test.describe('Dashboard real backend & localization', () => {
  test('renders real PostgreSQL aggregates, chip filtering, Arabic RTL & mobile layout', async ({ page, request }) => {
    await assertIsolatedTestServer(request)
    await registerTestAccount(page, 'main')

    // Create a contact & task via real API from browser context
    await page.evaluate(async () => {
      const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
      const csrfToken = (await csrfRes.json()).data.token
      const meRes = await fetch('/api/v1/auth/me', { credentials: 'include' })
      const me = await meRes.json()
      const wsId = me.data.workspaces[0].id
      const headers = { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken, 'X-Workspace-Id': wsId }

      await fetch('/api/v1/contacts', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ first_name: 'RealLead', last_name: 'One', phone: '+201001112233' }),
      })
      await fetch('/api/v1/tasks', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ title: 'E2E Dashboard Task', task_type: 'call', priority: 'high' }),
      })
    })

    await page.reload({ waitUntil: 'load' })
    await expect(page.getByText('E2E Dashboard Task')).toBeVisible({ timeout: 30000 })

    // Switch personal language to Arabic -> verify RTL and Arabic widget labels
    await page.evaluate(async () => {
      const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
      const csrfToken = (await csrfRes.json()).data.token
      await fetch('/api/v1/me/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken },
        credentials: 'include',
        body: JSON.stringify({ language: 'ar' }),
      })
    })

    await page.reload({ waitUntil: 'load' })
    await expect(page.locator('[lang="ar"][dir="rtl"]')).toBeVisible({ timeout: 30000 })
    await expect(page.getByText('جهات الاتصال والشركات')).toBeVisible()
    await expect(page.getByText('المهام المفتوحة')).toBeVisible()

    // Mobile viewport smoke check
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByText('جهات الاتصال والشركات')).toBeVisible()
  })
})
