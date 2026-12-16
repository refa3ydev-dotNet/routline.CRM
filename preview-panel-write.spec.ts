import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Real accounts and API; run only through playwright.real.config.ts against the isolated TestServer.
// Saves from the shared quick-preview rail for record types other than companies (companies-write.spec.ts
// covers those): a refused save used to revert without a word.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

type Headers = Record<string, string>
type Row = { id: string; version: string }

async function owner(page: Page): Promise<Headers> {
  const email = `panel-${randomUUID()}@example.test`, password = `Pn-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token },
    data: { email, password, first_name: 'Panel', last_name: 'Owner', workspace_name: 'Panel isolated QA', accepted_terms: true },
  })
  expect(created.status()).toBe(201)
  const login = await page.request.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(login.status()).toBe(200)
  const access = (await login.json()).data.access_token
  const me = (await (await page.request.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id }
}

async function create(api: APIRequestContext, headers: Headers, path: string, data: object): Promise<Row> {
  const response = await api.post(`/api/v1${path}`, { headers, data })
  expect(response.status()).toBe(201)
  return (await response.json()).data
}

async function read(api: APIRequestContext, headers: Headers, path: string) {
  const response = await api.get(`/api/v1${path}`, { headers })
  expect(response.status()).toBe(200)
  return (await response.json()).data
}

test('a contact preview-panel draft refused by a newer save stays in its field through Reload and is saved on request', async ({ page }) => {
  const headers = await owner(page)
  const email = `panel-contact-${randomUUID()}@example.test`
  const contact = await create(page.request, headers, '/contacts', {
    first_name: 'Panel', last_name: 'Contact', email, phone: '+201000000001',
  })

  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })
  // The list shows first and last name in separate cells; the email link names the row uniquely.
  const link = page.getByRole('link', { name: email, exact: true })
  await expect(link).toBeVisible({ timeout: 60000 })
  const row = page.getByRole('row').filter({ has: link })
  await row.hover()
  await row.getByRole('button', { name: 'Sidebar Preview' }).click()

  // The preview rail's Phone field: its caption, then the field beside it (the table column reads "Phone Number").
  const phone = page.locator('div:text-is("Phone") + div')
  await phone.getByRole('button', { name: '+201000000001', exact: true }).click()
  const field = phone.locator('input')
  await field.fill('+201000000002')

  // Someone else saves first; the panel still holds the older version.
  const current = await read(page.request, headers, `/contacts/${contact.id}`)
  expect((await page.request.patch(`/api/v1/contacts/${contact.id}`, { headers: { ...headers, 'If-Match': `"${current.version}"` },
    data: { phone: '+201000000009' } })).status()).toBe(200)
  await field.press('Enter')

  // Before, the panel sent no version and overwrote the newer phone without a word.
  const notice = page.locator('[data-sonner-toast]').filter({ hasText: 'Your unsaved value: +201000000002' })
  await expect(notice).toBeVisible()
  await expect(field).toHaveValue('+201000000002')
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  expect((await read(page.request, headers, `/contacts/${contact.id}`)).phone).toBe('+201000000009')

  await notice.getByRole('button', { name: 'Reload' }).click()
  await expect(phone).toContainText('Saved value is now: +201000000009')
  await expect(field).toHaveValue('+201000000002')

  await field.press('Enter')
  await expect(field).toHaveCount(0)
  await expect.poll(async () => (await read(page.request, headers, `/contacts/${contact.id}`)).phone).toBe('+201000000002')
})
