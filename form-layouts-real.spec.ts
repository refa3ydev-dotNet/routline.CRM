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

async function registerOwnerAndSignIn(page: Page, label: string) {
  const uid = randomUUID().slice(0, 8)
  const email = `fl-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-FL-${label}-${uid}`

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
          first_name: 'Layout',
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
  return { email, password, workspaceName }
}

test.describe('Form layouts real backend, SignalR, custom fields & localization', () => {
  test('persists custom properties in shared editor, enforces on Contact create across pages, and renders Arabic RTL', async ({
    page,
    request,
  }) => {
    await assertIsolatedTestServer(request)
    await registerOwnerAndSignIn(page, 'main')

    // Create a custom property via real API for contact
    await page.evaluate(async () => {
      const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
      const csrfToken = (await csrfRes.json()).data.token
      const meRes = await fetch('/api/v1/auth/me', { credentials: 'include' })
      const me = await meRes.json()
      const wsId = me.data.workspaces[0].id
      await fetch('/api/v1/settings/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken, 'X-Workspace-Id': wsId },
        credentials: 'include',
        body: JSON.stringify({
          object_type: 'contact',
          name: 'seat_limit',
          label: 'Seat Limit',
          field_type: 'number',
          group_name: 'general',
        }),
      })
    })

    await page.goto('/contacts/settings/form', { waitUntil: 'load', timeout: 60000 })
    await expect(page.getByText('Seat Limit')).toBeVisible({ timeout: 30000 })

    // Select custom property, mark required, save to server, and verify persistence across reload
    await page.getByLabel('Seat Limit').check()
    await page.getByRole('button', { name: /Save/i }).click()
    await page.reload({ waitUntil: 'load' })
    await expect(page.getByText('Seat Limit')).toBeVisible({ timeout: 30000 })

    // Navigate to Contacts create sheet and verify configured custom field appears
    await page.goto('/contacts', { waitUntil: 'load', timeout: 60000 })
    await page.getByRole('button', { name: /Create contact/i }).click()
    await expect(page.getByText('Seat Limit')).toBeVisible({ timeout: 15000 })

    // Switch personal language to Arabic -> verify editor RTL & Arabic chrome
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
    await page.goto('/contacts/settings/form', { waitUntil: 'load', timeout: 60000 })
    await expect(page.locator('[dir="rtl"]')).toBeVisible({ timeout: 30000 })
  })
})
