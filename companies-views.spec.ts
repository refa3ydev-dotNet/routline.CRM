import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Real accounts and API; run only through playwright.real.config.ts against the isolated TestServer.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

type Headers = Record<string, string>

async function owner(page: Page): Promise<Headers> {
  const email = `c5-${randomUUID()}@example.test`, password = `C5-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token },
    data: { email, password, first_name: 'C5', last_name: 'Owner', workspace_name: 'C5 isolated QA', accepted_terms: true },
  })
  expect(created.status()).toBe(201)
  const login = await page.request.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(login.status()).toBe(200)
  const access = (await login.json()).data.access_token
  const me = (await (await page.request.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id }
}

test('a company saved view reopens its stored query, survives reload and guards its version', async ({ page }) => {
  const headers = await owner(page)
  for (const name of ['Views Alpha Co', 'Views Beta Co']) {
    expect((await page.request.post('/api/v1/companies', { headers, data: { name } })).status()).toBe(201)
  }
  const saved = await page.request.post('/api/v1/saved-views', { headers, data: {
    resource: 'companies', name: 'Alpha view', visibility: 'private', team_id: null,
    definition: {
      schema_version: 1, base_view: 'all', view_mode: 'table',
      filters: { q: '', owner_ids: [], owner_unassigned: false, lifecycle_stages: [], stage_unassigned: false,
        filter: { op: 'and', rules: [{ field: 'name', operator: 'contains', value: 'Alpha' }] }, summary: null },
      sort: { field: 'name', direction: 'asc' }, columns: ['select', 'name', 'industry'], frozen_columns: 0, color: '#16a34a',
    },
  } })
  expect(saved.status()).toBe(201)
  const view = (await saved.json()).data

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Views Beta Co', exact: true })).toBeVisible({ timeout: 60000 })
  const tab = page.getByRole('tab', { name: /Alpha view/ })
  await tab.click()

  // The view's own query answers the list, and reopening it is not reported as a change.
  await expect(page.getByRole('link', { name: 'Views Alpha Co', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Views Beta Co', exact: true })).toHaveCount(0)
  await expect(page.getByText('Unsaved view changes')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Manage saved view', exact: true })).toBeVisible()

  // A local change is a draft of the view; someone else's save of the same view is a conflict, not an overwrite.
  await page.getByPlaceholder('Search companies...').fill('Views')
  await expect(page.getByText('Unsaved view changes')).toBeVisible()
  const renamed = await page.request.patch(`/api/v1/saved-views/${view.id}`,
    { headers: { ...headers, 'If-Match': `"${view.version}"` }, data: { name: 'Alpha view (renamed)' } })
  expect(renamed.status()).toBe(200)
  await expect(page.getByText('This view changed. Reload it or save your draft as a new view.')).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  await page.getByRole('button', { name: 'Reload view' }).click()
  await expect(page.getByPlaceholder('Search companies...')).toHaveValue('')
  await expect(page.getByText('Unsaved view changes')).toHaveCount(0)

  // The view is the server's: it is still there, with its query, after the page is reloaded.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: /Alpha view \(renamed\)/ }).click()
  await expect(page.getByRole('link', { name: 'Views Alpha Co', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('link', { name: 'Views Beta Co', exact: true })).toHaveCount(0)
})

test("the member's table settings live on the server: columns and a hidden tab survive a reload", async ({ page }) => {
  const headers = await owner(page)
  expect((await page.request.post('/api/v1/companies', { headers, data: { name: 'Prefs Co', phone: '+20 100' } })).status()).toBe(201)
  const stored = await page.request.put('/api/v1/table-preferences/companies',
    { headers, data: { settings: { columns: ['select', 'name', 'phone'], frozen_columns: 0 } } })
  expect(stored.status()).toBe(200)
  const preference = async () =>
    (await (await page.request.get('/api/v1/table-preferences/companies', { headers })).json()).data.settings

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Prefs Co', exact: true })).toBeVisible({ timeout: 60000 })
  // The system tabs show the member's stored columns, not a browser key's or the defaults.
  await expect(page.getByRole('columnheader', { name: /Phone Number/ })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: /Industry/ })).toHaveCount(0)

  // Closing a system tab hides it for this member only; the stored columns are kept beside it.
  await page.getByRole('tab', { name: /My companies/ }).hover()
  await page.getByRole('button', { name: 'Manage saved view: My companies' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(page.getByRole('tab', { name: /My companies/ })).toHaveCount(0)
  await expect.poll(async () => (await preference()).hidden_tabs).toEqual(['my'])
  expect((await preference()).columns).toEqual(['select', 'name', 'phone'])

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Prefs Co', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('tab', { name: /My companies/ })).toHaveCount(0)
  await expect(page.getByRole('columnheader', { name: /Phone Number/ })).toBeVisible()

  // The hidden tab can be shown again from the page.
  await page.getByRole('button', { name: 'Show My companies' }).click()
  await expect(page.getByRole('tab', { name: /My companies/ })).toBeVisible()
  await expect.poll(async () => (await preference()).hidden_tabs).toEqual([])
})
