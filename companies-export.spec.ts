import { test, expect, type APIRequestContext, type Download, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

// Real accounts and API; run only through playwright.real.config.ts against the isolated TestServer.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

type Headers = Record<string, string>

async function session(api: APIRequestContext, email: string, password: string): Promise<Headers> {
  const token = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  const response = await api.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(response.status()).toBe(200)
  const access = (await response.json()).data.access_token
  const me = (await (await api.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id }
}

async function owner(page: Page) {
  const email = `c8-${randomUUID()}@example.test`, password = `C8-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token },
    data: { email, password, first_name: 'C8', last_name: 'Owner', workspace_name: 'C8 isolated QA', accepted_terms: true },
  })
  expect(created.status()).toBe(201)
  return session(page.request, email, password)
}

async function seed(api: APIRequestContext, headers: Headers, names: string[]) {
  for (let i = 0; i < names.length; i += 15)
    await Promise.all(names.slice(i, i + 15).map(async name => {
      const response = await api.post('/api/v1/companies', { headers, data: { name, industry: 'Retail' } })
      expect(response.status()).toBe(201)
    }))
}

async function exportFile(page: Page, scope: 'all' | 'filtered', format: 'csv' | 'xlsx') {
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const sheet = page.getByRole('dialog')
  await sheet.locator(`button[role=radio][value=${format}]`).click()
  await sheet.locator(`button[role=radio][value=${scope}]`).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    sheet.getByRole('button', { name: /^Export \d+ records?$/ }).click(),
  ])
  await expect(sheet).toBeHidden()
  return download
}

async function bytesOf(download: Download) {
  return readFile((await download.path())!)
}

test('server export writes every matching company past the first page, as CSV and as XLSX', async ({ page }) => {
  const headers = await owner(page)
  const names = Array.from({ length: 104 }, (_, i) => `Export ${String(i + 1).padStart(3, '0')} Co`)
  await seed(page.request, headers, [...names, 'شركة "النيل", القاهرة'])

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Export 001 Co', { exact: true }).or(page.getByText('شركة "النيل", القاهرة', { exact: true })).first())
    .toBeVisible({ timeout: 60000 })

  const csv = await exportFile(page, 'all', 'csv')
  expect(csv.suggestedFilename()).toMatch(/^companies_\d{4}-\d{2}-\d{2}\.csv$/)
  const bytes = await bytesOf(csv)
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  const lines = bytes.subarray(3).toString('utf8').split('\r\n').filter(Boolean)
  expect(lines).toHaveLength(106)
  expect(lines[0]).toContain('"Company Name"')
  expect(lines.some(line => line.startsWith('"Export 104 Co"'))).toBe(true)
  expect(lines.some(line => line.startsWith('"شركة ""النيل"", القاهرة"'))).toBe(true)

  // The filtered file follows the list's own search, not the page on screen.
  await page.getByPlaceholder('Search').fill('Export 10')
  await expect(page.getByText('Export 001 Co', { exact: true })).toBeHidden({ timeout: 30000 })
  const filtered = await exportFile(page, 'filtered', 'csv')
  const filteredLines = (await bytesOf(filtered)).subarray(3).toString('utf8').split('\r\n').filter(Boolean)
  // "Export 10" matches 100 to 104 only; the file holds exactly the rows the server search returns.
  expect(filteredLines.slice(1).map(line => line.split(',')[0]).sort()).toEqual(
    ['"Export 100 Co"', '"Export 101 Co"', '"Export 102 Co"', '"Export 103 Co"', '"Export 104 Co"'])

  const xlsx = await exportFile(page, 'all', 'xlsx')
  expect(xlsx.suggestedFilename()).toMatch(/^companies_\d{4}-\d{2}-\d{2}\.xlsx$/)
  const workbook = await bytesOf(xlsx)
  // A real zip package, not a CSV renamed to .xlsx.
  expect(workbook.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004')
  expect(workbook.includes(Buffer.from('xl/worksheets/sheet', 'latin1'))).toBe(true)

  const activity = await page.request.get('/api/v1/audit-log/activity?page=0&page_size=100&category=Company&action=Export', { headers })
  expect(activity.status()).toBe(200)
  expect((await activity.text()).split('Companies Exported').length - 1).toBe(3)
})

test('a member who reads companies has no export without the exports grant', async ({ page, browser }) => {
  const headers = await owner(page)
  await seed(page.request, headers, ['Readable Co'])
  const email = `member-${randomUUID()}@example.test`, password = `C8-${randomUUID()}!a1`
  const created = await page.request.post('/api/v1/settings/members', { headers, data: { name: 'Reader', email, password, role: 'member' } })
  expect(created.status()).toBe(201)

  const context = await browser.newContext()
  const member = await context.newPage()
  try {
    const memberHeaders = await session(member.request, email, password)
    await member.goto('/companies', { waitUntil: 'domcontentloaded' })
    await expect(member.getByText('Readable Co', { exact: true }).first()).toBeVisible({ timeout: 60000 })
    await expect(member.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0)
    const denied = await member.request.post('/api/v1/companies/export', { headers: memberHeaders, data: { scope: 'all' } })
    expect(denied.status()).toBe(403)
  } finally {
    await context.close()
  }
})
