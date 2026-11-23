import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

// Real accounts and API; run only against an isolated QA database.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

async function session(api: APIRequestContext, email: string, password: string) {
  const token = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  const response = await api.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(response.status()).toBe(200)
  const access = (await response.json()).data.access_token
  const me = (await (await api.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id } as Record<string, string>
}
async function owner(page: Page) {
  const email = `d7-${randomUUID()}@example.test`, password = `D7-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token }, data: { email, password, first_name: 'D7', last_name: 'Owner', workspace_name: 'D7 isolated QA' },
  })
  expect(created.status()).toBe(201)
  return session(page.request, email, password)
}
async function create(api: APIRequestContext, headers: Record<string, string>, title: string, amount = 10) {
  const response = await api.post('/api/v1/deals', { headers, data: { title, amount, currency: 'EUR' } })
  expect(response.status()).toBe(201)
  return (await response.json()).data
}
async function table(page: Page) {
  await page.getByRole('button', { name: 'Board view', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Table view', exact: true }).click()
}
async function csvDownload(page: Page) {
  const sheet = page.getByRole('dialog')
  const [download, response] = await Promise.all([
    page.waitForEvent('download'),
    page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/api/v1/deals/export')),
    sheet.getByRole('button', { name: /^Export \d+ records$/ }).click(),
  ])
  expect(response.status()).toBe(200)
  const data = (await response.json()).data
  const path = await download.path()
  return { csv: await readFile(path!, 'utf8'), count: data.count, request: response.request().postDataJSON() }
}

test('another session updates the board and table without discarding a draft or retaining deleted selection', async ({ page, browser }) => {
  const headers = await owner(page)
  const seed = await create(page.request, headers, 'Live seed')
  const email = `writer-${randomUUID()}@example.test`, password = `D7-${randomUUID()}!a1`
  const member = await page.request.post('/api/v1/settings/members', { headers,
    data: { name: 'Remote Admin', email, password, role: 'admin' } })
  expect(member.status()).toBe(201)
  const writer = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  try {
    const writerHeaders = await session(writer.request, email, password)
    await page.goto('/deals', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: 'Live seed', exact: true })).toBeVisible({ timeout: 90000 })
    await expect(page.getByText('Live updates are reconnecting.', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Add deals', exact: true }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByLabel(/^Deal name/).fill('Keep my draft')
    const remote = await create(writer.request, writerHeaders, 'Remote while drafting', 55)
    await expect(page.getByText('Updates available. Close the editor or preview to refresh.', { exact: true })).toBeVisible()
    await expect(sheet.getByLabel(/^Deal name/)).toHaveValue('Keep my draft')
    await expect(page.getByRole('link', { name: remote.title, exact: true })).toHaveCount(0)
    await sheet.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.getByRole('link', { name: remote.title, exact: true })).toBeVisible()
    await table(page)
    const seedRow = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'Live seed', exact: true }) })
    await seedRow.getByRole('checkbox').click()
    await expect(page.getByText('1 deal selected', { exact: true })).toBeVisible()
    const deleted = await writer.request.delete(`/api/v1/deals/${seed.id}`, { headers: { ...writerHeaders, 'If-Match': `"${seed.version}"` } })
    expect(deleted.status()).toBe(204)
    await expect(page.getByRole('link', { name: 'Live seed', exact: true })).toHaveCount(0)
    await expect(page.getByText('1 deal selected', { exact: true })).toHaveCount(0)

    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: remote.title, exact: true }) })
    await row.locator('td').nth(3).hover()
    await row.locator('td').nth(3).getByRole('button').click()
    const input = row.locator('input:not([type="checkbox"])')
    await input.fill('777')
    const changed = await writer.request.patch(`/api/v1/deals/${remote.id}`, {
      headers: { ...writerHeaders, 'If-Match': `"${remote.version}"` }, data: { amount: 88 },
    })
    expect(changed.status()).toBe(200)
    await expect(page.getByText('Updates available. Close the editor or preview to refresh.', { exact: true })).toBeVisible()
    await expect(input).toHaveValue('777')
    await input.press('Escape')
    await expect(row.locator('td').nth(3)).toContainText('88')
    await expect(page.getByRole('button', { name: 'Table view', exact: true })).toBeVisible()
    await page.screenshot({ path: test.info().outputPath('live-table.png') })
  } finally { await writer.close() }
})

test('server CSV scopes export more than the loaded board cards and create server audit', async ({ page }) => {
  const headers = await owner(page)
  for (let i = 0; i < 35; i++) await create(page.request, headers, `Export ${String(i).padStart(2, '0')}`)
  await page.goto('/deals', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Export 34', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Export 00', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('radio', { name: /Excel/ })).toHaveCount(0)
  const all = await csvDownload(page)
  expect(all.count).toBe(35)
  expect(all.csv).toContain('Export 00')
  expect(all.csv).toContain('Currency')
  expect(all.request.scope).toBe('filtered')
  await page.getByPlaceholder('Search deals...').fill('Export 34')
  await expect(page.getByRole('link', { name: 'Export 33', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const filtered = await csvDownload(page)
  expect(filtered.count).toBe(1)
  expect(filtered.request.query.q).toBe('Export 34')
  expect(filtered.csv).not.toContain('Export 00')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('radio', { name: /^All records/ }).click()
  expect((await csvDownload(page)).count).toBe(35)
  await table(page)
  const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'Export 34', exact: true }) })
  await row.getByRole('checkbox').click()
  await page.getByRole('button', { name: 'Export', exact: true }).first().click()
  await page.getByRole('radio', { name: /^Selected records only/ }).click()
  const selected = await csvDownload(page)
  expect(selected.count).toBe(1)
  expect(selected.request.ids).toHaveLength(1)
  const audit = await page.request.get('/api/v1/audit-log/activity?page=0&page_size=100&category=Deal&action=Export', { headers })
  expect(audit.status()).toBe(200)
  expect(await audit.text()).toContain('Deals Exported')
})
