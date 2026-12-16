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
  const email = `feed-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Feed-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 60000 })
  // Wait for initial UseAuth session check to finish before fetching CSRF so background /auth/refresh never races Routine.Antiforgery cookies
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
          first_name: 'Feed',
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

  await page.goto('/activity-feed', { waitUntil: 'load', timeout: 60000 })
  await expect(page.getByRole('heading', { name: 'Activity Feed', exact: true })).toBeVisible({ timeout: 60000 })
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

test('activity feed renders unified tasks/calls/notes, filters, searches, paginates, updates via realtime, and switches to Arabic RTL', async ({
  page,
  context,
  request,
}) => {
  await assertIsolatedTestServer(request)
  await registerTestAccount(page, 'main')
  const auth = await getBrowserAuth(page)

  // Seed one contact, task, call, and note through real APIs
  const contactRes = await request.post('/api/v1/contacts', {
    headers: headers(auth, { 'Content-Type': 'application/json' }),
    data: { first_name: 'Nadia', last_name: 'Kamel', email: `nadia-${randomUUID().slice(0, 6)}@example.test` },
  })
  expect(contactRes.status()).toBe(201)
  const contactId = (await contactRes.json()).data.id as string

  const taskRes = await request.post('/api/v1/tasks', {
    headers: headers(auth, { 'Content-Type': 'application/json' }),
    data: { title: 'Follow up proposal', description: '100% quote check', contact_id: contactId },
  })
  expect(taskRes.status()).toBe(201)

  const callRes = await request.post('/api/v1/calls', {
    headers: headers(auth, { 'Content-Type': 'application/json' }),
    data: {
      title: 'Discovery call with Nadia',
      description: 'Confirmed renewal budget',
      call_direction: 'outbound',
      call_at: new Date().toISOString(),
      contact_id: contactId,
    },
  })
  expect(callRes.status()).toBe(201)

  const noteRes = await request.post('/api/v1/notes', {
    headers: headers(auth, { 'Content-Type': 'application/json' }),
    data: {
      title: 'Signed MSA Note',
      content: '<p>&lt;draft&gt; Customer approved annual terms</p>',
      contact_id: contactId,
    },
  })
  expect(noteRes.status()).toBe(201)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Follow up proposal')).toBeVisible({ timeout: 30000 })
  await expect(page.getByText('Discovery call with Nadia')).toBeVisible()
  await expect(page.getByText('Signed MSA Note')).toBeVisible()
  await expect(page.getByText('<draft> Customer approved annual terms')).toBeVisible()

  // Unsupported activity types stay clearly disabled
  await expect(page.getByRole('button', { name: /Email/i })).toBeDisabled()
  await expect(page.getByRole('button', { name: /Meeting/i })).toBeDisabled()
  await expect(page.getByRole('button', { name: /System/i })).toBeDisabled()

  // Filter by Call shows only the call
  await page.getByRole('button', { name: /^Call$/i }).click()
  await expect(page.getByText('Discovery call with Nadia')).toBeVisible()
  await expect(page.getByText('Follow up proposal')).toHaveCount(0)

  await page.getByRole('button', { name: /^All$/i }).click()
  await expect(page.getByText('Follow up proposal')).toBeVisible()

  // Search filters across server results including escaped special characters like '%'
  const searchInput = page.getByRole('searchbox')
  await searchInput.fill('renewal budget')
  await expect(page.getByText('Discovery call with Nadia')).toBeVisible()
  await expect(page.getByText('Signed MSA Note')).toHaveCount(0)

  await searchInput.fill('100%')
  await expect(page.getByText('Follow up proposal')).toBeVisible()
  await expect(page.getByText('Discovery call with Nadia')).toHaveCount(0)

  await searchInput.fill('')
  await expect(page.getByText('Signed MSA Note')).toBeVisible()

  // Seed 23 more tasks so total reaches 26 (> 25 default page size) and exercise real pagination
  for (let i = 1; i <= 23; i++) {
    const bulkRes = await request.post('/api/v1/tasks', {
      headers: headers(auth, { 'Content-Type': 'application/json' }),
      data: {
        title: `Bulk Feed Task ${String(i).padStart(2, '0')}`,
        description: `Queued activity item ${i}`,
        contact_id: contactId,
      },
    })
    expect(bulkRes.status()).toBe(201)
  }

  const tab1Negotiate = page.waitForResponse(
    (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/Showing 1\s*–\s*25 of 26 records/)).toBeVisible({ timeout: 30000 })
  await tab1Negotiate
  await page.waitForTimeout(800)

  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText(/Showing 26\s*–\s*26 of 26 records/)).toBeVisible({ timeout: 30000 })

  // Identify the single item rendered on page 2 so a second tab can delete it
  const page2ApiRes = await request.get('/api/v1/activity-feed?page=2&limit=25', {
    headers: headers(auth),
  })
  expect(page2ApiRes.ok()).toBe(true)
  const page2Body = await page2ApiRes.json()
  expect(page2Body.data).toHaveLength(1)
  const page2Item = page2Body.data[0] as { type: string; source_id: string }
  const deleteEndpoint =
    page2Item.type === 'task'
      ? `/api/v1/tasks/${page2Item.source_id}`
      : page2Item.type === 'call'
        ? `/api/v1/calls/${page2Item.source_id}`
        : `/api/v1/notes/${page2Item.source_id}`

  // Open a second authenticated browser tab and mutate via API from tab 2 while tab 1 updates live via SignalR
  const secondTab = await context.newPage()
  await secondTab.goto('/activity-feed', { waitUntil: 'domcontentloaded' })
  await expect(secondTab.getByRole('heading', { name: 'Activity Feed', exact: true })).toBeVisible({ timeout: 60000 })

  const deleteResult = await secondTab.evaluate(
    async ({ url, token, workspaceId, csrfToken }) => {
      const getRes = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Workspace-Id': workspaceId,
        },
        credentials: 'include',
      })
      if (!getRes.ok) {
        return { getStatus: getRes.status, hasEtag: false, deleteStatus: 0 }
      }
      const getJson = (await getRes.json().catch(() => null)) as { data?: { version?: string } } | null
      const etag = getRes.headers.get('etag') || (getJson?.data?.version ? `"${getJson.data.version}"` : '')
      const res = await fetch(url, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Workspace-Id': workspaceId,
          'X-CSRF-TOKEN': csrfToken,
          ...(etag ? { 'If-Match': etag } : {}),
        },
        credentials: 'include',
      })
      return { getStatus: getRes.status, hasEtag: Boolean(etag), deleteStatus: res.status }
    },
    { url: deleteEndpoint, token: auth.token, workspaceId: auth.workspaceId, csrfToken: auth.csrfToken }
  )
  expect(deleteResult.getStatus).toBe(200)
  expect(deleteResult.hasEtag).toBe(true)
  expect(deleteResult.deleteStatus).toBe(204)

  // Tab 1 automatically recovers from empty page 2 to page 1 without reload
  await expect(page.getByText(/Showing 1\s*–\s*25 of 25 records/)).toBeVisible({ timeout: 30000 })

  // Creating a new note from tab 2 appears live in tab 1 without reload
  const createNoteStatus = await secondTab.evaluate(
    async ({ token, workspaceId, csrfToken, contactId }) => {
      const res = await fetch('/api/v1/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Workspace-Id': workspaceId,
          'X-CSRF-TOKEN': csrfToken,
        },
        credentials: 'include',
        body: JSON.stringify({
          title: 'Realtime Two-Tab Note',
          content: '<p>Live SignalR update across tabs</p>',
          contact_id: contactId,
        }),
      })
      return res.status
    },
    { token: auth.token, workspaceId: auth.workspaceId, csrfToken: auth.csrfToken, contactId }
  )
  expect(createNoteStatus).toBe(201)

  await expect(page.getByText('Realtime Two-Tab Note')).toBeVisible({ timeout: 30000 })
  await expect(page.getByText(/Showing 1\s*–\s*25 of 26 records/)).toBeVisible({ timeout: 30000 })
  await secondTab.close()

  // Switch account language to Arabic via /api/v1/settings/profile and reload -> RTL and Arabic labels appear
  const profileGetRes = await request.get('/api/v1/settings/profile', {
    headers: headers(auth),
  })
  expect(profileGetRes.ok()).toBe(true)
  const profile = (await profileGetRes.json()).data as {
    first_name: string
    last_name: string
    phone_number: string
    language: string
    date_format: string
    phone_country: string
  }

  const langRes = await request.put('/api/v1/settings/profile', {
    headers: headers(auth, { 'Content-Type': 'application/json' }),
    data: {
      first_name: profile.first_name,
      last_name: profile.last_name,
      phone_number: profile.phone_number,
      language: 'ar',
      date_format: profile.date_format,
      phone_country: profile.phone_country,
    },
  })
  expect(langRes.ok()).toBe(true)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'سجل النشاط', exact: true })).toBeVisible({ timeout: 30000 })
  await expect(page.locator('[dir="rtl"][lang="ar"]').first()).toBeVisible()
})
