import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Real accounts and API; run only through playwright.real.config.ts against the isolated TestServer.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

type Headers = Record<string, string>
type Row = { id: string; version: string }

async function owner(page: Page): Promise<Headers> {
  const email = `c3-${randomUUID()}@example.test`, password = `C3-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token },
    data: { email, password, first_name: 'C3', last_name: 'Owner', workspace_name: 'C3 isolated QA', accepted_terms: true },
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

test('list inline edit saves with the row version and refuses a stale draft without overwriting', async ({ page }) => {
  const headers = await owner(page)
  const company = await create(page.request, headers, '/companies', { name: 'Inline Co', industry: 'Retail' })

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  const link = page.getByRole('link', { name: 'Inline Co', exact: true })
  await expect(link).toBeVisible({ timeout: 60000 })
  const industry = () => page.getByRole('row').filter({ has: link }).locator('td').nth(2)
  const editor = () => page.getByRole('row').filter({ has: link }).locator('input:not([type="checkbox"])')

  // A fresh list, never opened in details or preview: the edit carries the row's own version and saves.
  await industry().hover()
  await industry().getByRole('button').click()
  await editor().fill('Software')
  await editor().press('Enter')
  await expect(page.getByText('Company updated', { exact: true })).toBeVisible()
  await expect.poll(async () => (await read(page.request, headers, `/companies/${company.id}`)).industry).toBe('Software')

  // Someone else saves while a draft is open: committing the draft is refused, their value stays.
  await expect(industry()).toContainText('Software', { timeout: 30000 })
  await industry().hover()
  await industry().getByRole('button').click()
  await editor().fill('Stale draft')
  const current = await read(page.request, headers, `/companies/${company.id}`)
  const remote = await page.request.patch(`/api/v1/companies/${company.id}`,
    { headers: { ...headers, 'If-Match': `"${current.version}"` }, data: { industry: 'Remote value' } })
  expect(remote.status()).toBe(200)
  await editor().press('Enter')
  const notice = page.locator('[data-sonner-toast]').filter({ hasText: 'The record changed. Reload it before saving.' })
  await expect(notice).toBeVisible()
  expect((await read(page.request, headers, `/companies/${company.id}`)).industry).toBe('Remote value')

  // The draft stays in its cell, marked, with the reason beside it; leaving it sends nothing.
  await expect(editor()).toHaveValue('Stale draft')
  await expect(editor()).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('tooltip')).toContainText('Press Enter to try again or Esc to discard.')
  const patches: number[] = []
  page.on('response', response => { if (response.request().method() === 'PATCH') patches.push(response.status()) })

  // Compare (C3) puts the draft beside the newer save and who made it, before anything is re-read.
  await notice.getByRole('button', { name: 'Compare' }).click()
  const compare = page.getByTestId('company-conflict-compare')
  await expect(compare).toContainText('Stale draft')
  await expect(compare).toContainText('Remote value')
  await expect(compare).toContainText('Changed by C3 Owner')
  expect(patches).toEqual([])

  // Reload re-reads the rows: the editor stays on its company and shows what is stored now.
  await page.getByRole('dialog').getByRole('button', { name: 'Reload' }).click()
  await expect(compare).toHaveCount(0)
  await expect(page.getByRole('tooltip')).toContainText('Saved value is now: Remote value')
  await expect(editor()).toHaveValue('Stale draft')
  expect(patches).toEqual([])

  // Saving again is a choice made with the newer value in view.
  await editor().press('Enter')
  await expect(editor()).toHaveCount(0)
  await expect.poll(async () => (await read(page.request, headers, `/companies/${company.id}`)).industry).toBe('Stale draft')
  expect(patches).toEqual([200])
})

test('adding an existing contact from the company page links that contact to the company', async ({ page }) => {
  const headers = await owner(page)
  const company = await create(page.request, headers, '/companies', { name: 'Link Target Co' })
  const contact = await create(page.request, headers, '/contacts', { first_name: 'Lina', last_name: 'Saad', email: `lina-${randomUUID()}@example.test` })

  await page.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
  // Related records live in their own tab of the record rail.
  await page.getByRole('button', { name: /^Related\(\d+\)$/ }).click({ timeout: 60000 })
  await page.getByRole('button', { name: '+ Add contact' }).first().click()
  await page.getByRole('button', { name: 'Add existing', exact: true }).click()
  await page.getByText('Lina Saad', { exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await expect(page.getByText('Contact associated successfully', { exact: true })).toBeVisible()
  expect((await read(page.request, headers, `/contacts/${contact.id}`)).company_id).toBe(company.id)
  // The company page reloads its relations: the Related tab now counts and lists the linked contact.
  await page.getByRole('button', { name: 'Related(1)', exact: true }).click()
  await expect(page.getByText('Lina Saad').first()).toBeVisible()
})

test('property history opens page by page and loads older changes on request', async ({ page }) => {
  const headers = await owner(page)
  let row = await create(page.request, headers, '/companies', { name: 'Hist 0' })
  for (let i = 1; i <= 55; i++) {
    const saved = await page.request.patch(`/api/v1/companies/${row.id}`,
      { headers: { ...headers, 'If-Match': `"${row.version}"` }, data: { name: `Hist ${i}` } })
    expect(saved.status()).toBe(200)
    row = (await saved.json()).data
  }

  await page.goto(`/companies/${row.id}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'More actions' }).first().click({ timeout: 60000 })
  await page.getByRole('menuitem', { name: 'View property history' }).click()
  const dialog = page.getByRole('dialog')
  // The first page holds the newest 50 saves; older ones wait behind an explicit request.
  await expect(dialog.getByText('name: Hist 55', { exact: true })).toBeVisible()
  await expect(dialog.getByText('name: Hist 1', { exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Load older changes' }).click()
  await expect(dialog.getByText('name: Hist 1', { exact: true })).toBeVisible()
  await expect(dialog.getByText('name: Hist 0', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Load older changes' })).toHaveCount(0)
})

test('a viewer is offered no edit, follow or delete, and an inline edit is not sent', async ({ page, browser }) => {
  const headers = await owner(page)
  const company = await create(page.request, headers, '/companies', { name: 'Viewer Co', industry: 'Retail' })
  const email = `viewer-${randomUUID()}@example.test`, password = `C3-${randomUUID()}!a1`
  const added = await page.request.post('/api/v1/settings/members', { headers, data: { name: 'Viewer', email, password, role: 'viewer' } })
  expect(added.status()).toBe(201)

  // The owner is offered both actions on the same company.
  await page.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'More actions' }).first().click({ timeout: 60000 })
  await expect(page.getByRole('menuitem', { name: 'Follow' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeVisible()

  const context = await browser.newContext()
  const viewer = await context.newPage()
  try {
    const token = (await (await viewer.request.get('/api/v1/auth/csrf')).json()).data.token
    const login = await viewer.request.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
    expect(login.status()).toBe(200)

    await viewer.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
    await viewer.getByRole('button', { name: 'More actions' }).first().click({ timeout: 60000 })
    await expect(viewer.getByRole('menuitem', { name: 'View property history' })).toBeVisible()
    await expect(viewer.getByRole('menuitem', { name: 'Follow' })).toHaveCount(0)
    await expect(viewer.getByRole('menuitem', { name: 'Delete' })).toHaveCount(0)
    await viewer.keyboard.press('Escape')

    await viewer.goto('/companies', { waitUntil: 'domcontentloaded' })
    const link = viewer.getByRole('link', { name: 'Viewer Co', exact: true })
    await expect(link).toBeVisible({ timeout: 60000 })
    const patches: string[] = []
    viewer.on('request', request => { if (request.method() === 'PATCH') patches.push(request.url()) })
    const row = viewer.getByRole('row').filter({ has: link })
    const industry = row.locator('td').nth(2)
    await industry.hover()
    // The row offers no editor at all, so the viewer cannot start an edit the server would refuse.
    // (The page still refuses one before sending it; the page's unit tests cover that path.)
    await expect(industry).toContainText('Retail')
    await expect(industry.getByRole('button')).toHaveCount(0)
    await expect(row.locator('input:not([type="checkbox"])')).toHaveCount(0)

    // The preview rail shows the same company read-only.
    await row.getByRole('button', { name: 'Sidebar Preview' }).click()
    const field = viewer.locator('div:text-is("Industry") + div')
    await expect(field).toContainText('Retail')
    await expect(field.getByRole('button')).toHaveCount(0)
    await expect(field.locator('input')).toHaveCount(0)
    expect(patches).toEqual([])
    expect((await read(page.request, headers, `/companies/${company.id}`)).industry).toBe('Retail')
  } finally {
    await context.close()
  }
})

test('a Property rule refuses a sidebar edit with its reason, in English and in Arabic, and keeps the saved value', async ({ page }) => {
  const headers = await owner(page)
  expect((await page.request.post('/api/v1/settings/property-groups', { headers, data: { object_type: 'company', name: 'general' } })).status()).toBe(201)
  const property = await page.request.post('/api/v1/settings/properties', { headers, data: {
    object_type: 'company', name: 'code', label: 'Code', field_type: 'single_line_text', group_name: 'general',
    case_sensitivity: 'uppercase_only', require_unique: true,
  } })
  expect(property.status(), await property.text()).toBe(201)
  await create(page.request, headers, '/companies', { name: 'Holder Co', custom_fields: { code: 'TAKEN' } })
  const company = await create(page.request, headers, '/companies', { name: 'Ruled Co', custom_fields: { code: 'OLD' } })
  const patches: number[] = []
  page.on('response', response => { if (response.request().method() === 'PATCH' && response.url().includes(`/companies/${company.id}`)) patches.push(response.status()) })

  const toast = (sentence: string) => page.locator('[data-sonner-toast]').getByText(sentence, { exact: true })
  const draft = page.locator('input[aria-invalid="true"]')
  const note = page.getByRole('alert').filter({ has: page.locator('span.text-destructive') })
  async function open(value: string) {
    const current = page.getByRole('button', { name: 'OLD', exact: true }).first()
    // The sidebar's Details card starts collapsed.
    const details = page.getByRole('button', { name: /^(Details|التفاصيل)$/ }).last()
    await details.waitFor({ timeout: 60000 })
    if (!(await current.isVisible()) && (await details.getAttribute('aria-expanded')) !== 'true') await details.click()
    await current.click()
    const input = page.locator('input:focus')
    await input.fill(value)
    await input.press('Enter')
  }
  async function retry(value: string) {
    await draft.fill(value)
    await draft.press('Enter')
  }

  await page.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
  await open('TAKEN')
  await expect(toast('Another company already has this Code.')).toBeVisible()
  // The refused value stays in its field with the same reason under it.
  await expect(draft).toHaveValue('TAKEN')
  await expect(note).toContainText('Another company already has this Code.')
  await retry('lower')
  await expect(toast('Code must be uppercase.')).toBeVisible()
  await expect(note).toContainText('Code must be uppercase.')
  expect(patches).toEqual([409, 400])
  // Escape gives the stored value back.
  await draft.press('Escape')
  await expect(page.getByRole('button', { name: 'OLD', exact: true }).first()).toBeVisible()

  const profile = await page.request.put('/api/v1/settings/profile', { headers,
    data: { first_name: 'Owner', last_name: 'C3', phone_number: null, language: 'ar', date_format: 'us', phone_country: 'us' } })
  expect(profile.status(), await profile.text()).toBe(200)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('main [lang][dir]').first()).toHaveAttribute('lang', 'ar', { timeout: 60000 })
  await open('lower')
  await expect(toast('«Code» يجب أن يُكتب بأحرف كبيرة.')).toBeVisible()
  await expect(note).toContainText('«Code» يجب أن يُكتب بأحرف كبيرة.')
  await expect(note).toContainText('اضغط Enter لإعادة المحاولة أو Esc للتراجع.')
  await retry('TAKEN')
  await expect(toast('يوجد سجل آخر بقيمة «Code» نفسها.')).toBeVisible()
  expect((await read(page.request, headers, `/companies/${company.id}`)).custom_fields.code).toBe('OLD')

  // A value that keeps the rules is saved from the same field.
  await retry('NEW')
  await expect(draft).toHaveCount(0)
  await expect.poll(async () => (await read(page.request, headers, `/companies/${company.id}`)).custom_fields.code).toBe('NEW')
})

test('a sidebar draft refused by a newer save stays in its field through Reload and is saved on request', async ({ page }) => {
  const headers = await owner(page)
  expect((await page.request.post('/api/v1/settings/property-groups', { headers, data: { object_type: 'company', name: 'general' } })).status()).toBe(201)
  expect((await page.request.post('/api/v1/settings/properties', { headers, data: {
    object_type: 'company', name: 'code', label: 'Code', field_type: 'single_line_text', group_name: 'general',
  } })).status()).toBe(201)
  const company = await create(page.request, headers, '/companies', { name: 'Draft Co', custom_fields: { code: 'OLD' } })

  await page.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
  const details = page.getByRole('button', { name: 'Details', exact: true }).last()
  await details.waitFor({ timeout: 60000 })
  const stored = page.getByRole('button', { name: 'OLD', exact: true }).first()
  if (!(await stored.isVisible()) && (await details.getAttribute('aria-expanded')) !== 'true') await details.click()
  await stored.click()
  const field = page.locator('input:focus')
  await field.fill('Mine')

  // Someone else saves first; this page still holds the older version.
  const current = await read(page.request, headers, `/companies/${company.id}`)
  expect((await page.request.patch(`/api/v1/companies/${company.id}`, { headers: { ...headers, 'If-Match': `"${current.version}"` },
    data: { custom_fields: { code: 'THEIRS' } } })).status()).toBe(200)
  await field.press('Enter')

  const draft = page.locator('input[aria-invalid="true"]')
  const notice = page.locator('[data-sonner-toast]').filter({ hasText: 'The record changed. Reload it before saving.' })
  await expect(notice).toBeVisible()
  await expect(draft).toHaveValue('Mine')
  await notice.getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByText('Saved value is now: THEIRS', { exact: true })).toBeVisible()
  await expect(draft).toHaveValue('Mine')
  expect((await read(page.request, headers, `/companies/${company.id}`)).custom_fields.code).toBe('THEIRS')

  await draft.press('Enter')
  await expect(draft).toHaveCount(0)
  await expect.poll(async () => (await read(page.request, headers, `/companies/${company.id}`)).custom_fields.code).toBe('Mine')
})

test('a preview-panel draft refused by a newer save stays in its field through Reload and is saved on request', async ({ page }) => {
  const headers = await owner(page)
  const company = await create(page.request, headers, '/companies', { name: 'Panel Co', industry: 'Retail' })

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  const link = page.getByRole('link', { name: 'Panel Co', exact: true })
  await expect(link).toBeVisible({ timeout: 60000 })
  const row = page.getByRole('row').filter({ has: link })
  await row.hover()
  await row.getByRole('button', { name: 'Sidebar Preview' }).click()

  // The preview rail's Industry field: its caption, then the field beside it.
  const industry = page.locator('div:text-is("Industry") + div')
  await industry.getByRole('button', { name: 'Retail', exact: true }).click()
  const field = industry.locator('input')
  await field.fill('Mine')

  // Someone else saves first; the panel still holds the older version.
  const current = await read(page.request, headers, `/companies/${company.id}`)
  expect((await page.request.patch(`/api/v1/companies/${company.id}`, { headers: { ...headers, 'If-Match': `"${current.version}"` },
    data: { industry: 'Theirs' } })).status()).toBe(200)
  await field.press('Enter')

  // Before C3 the panel reverted to the stored value without a word; now it says why and keeps the draft.
  const notice = page.locator('[data-sonner-toast]').filter({ hasText: 'The record changed. Reload it before saving.' })
  await expect(notice).toBeVisible()
  await expect(notice).toContainText('Your unsaved value: Mine')
  await expect(field).toHaveValue('Mine')
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  expect((await read(page.request, headers, `/companies/${company.id}`)).industry).toBe('Theirs')

  await notice.getByRole('button', { name: 'Reload' }).click()
  await expect(industry).toContainText('Saved value is now: Theirs')
  await expect(field).toHaveValue('Mine')

  await field.press('Enter')
  await expect(field).toHaveCount(0)
  await expect.poll(async () => (await read(page.request, headers, `/companies/${company.id}`)).industry).toBe('Mine')
})
