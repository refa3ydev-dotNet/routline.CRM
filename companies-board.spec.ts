import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// C6 on real accounts and API; run only through playwright.real.config.ts against the isolated TestServer.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 300000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

type Headers = Record<string, string>

async function owner(page: Page): Promise<Headers> {
  const email = `c6-${randomUUID()}@example.test`, password = `C6-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token },
    data: { email, password, first_name: 'C6', last_name: 'Owner', workspace_name: 'C6 isolated QA', accepted_terms: true },
  })
  expect(created.status()).toBe(201)
  const login = await page.request.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(login.status()).toBe(200)
  const access = (await login.json()).data.access_token
  const me = (await (await page.request.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id }
}

test('the board counts a whole stage and loads more of it; a company page pages its own contacts', async ({ page }) => {
  const headers = await owner(page)
  for (let i = 1; i <= 45; i++) {
    const response = await page.request.post('/api/v1/companies', { headers, data: { name: `Lead Co ${String(i).padStart(2, '0')}`, lifecycle_stage: 'lead' } })
    expect(response.status()).toBe(201)
  }
  const parent = await page.request.post('/api/v1/companies', { headers, data: { name: 'Board Parent', lifecycle_stage: 'customer' } })
  expect(parent.status()).toBe(201)
  const parentId = (await parent.json()).data.id
  for (let i = 1; i <= 23; i++) {
    const response = await page.request.post('/api/v1/contacts', { headers,
      data: { first_name: 'Related', last_name: `Person ${i}`, email: `related-${i}-${randomUUID()}@example.test`, company_id: parentId } })
    expect(response.status()).toBe(201)
  }
  // One unrelated contact: it must not show up in the company's list.
  expect((await page.request.post('/api/v1/contacts', { headers,
    data: { first_name: 'Elsewhere', last_name: 'Person', email: `elsewhere-${randomUUID()}@example.test` } })).status()).toBe(201)

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Board Parent', exact: true })).toBeVisible({ timeout: 60000 })
  await page.getByRole('button', { name: 'Table view' }).click()
  await page.getByRole('menuitem', { name: 'Board view' }).click()

  // The whole stage is counted while 20 cards load; the rest come a page at a time.
  await expect(page.getByRole('button', { name: 'Show 25 more' })).toBeVisible({ timeout: 60000 })
  await expect(page.getByText('Lead Co 45', { exact: true })).toBeVisible()
  await expect(page.getByText('Lead Co 01', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Show 25 more' }).click()
  await expect(page.getByRole('button', { name: 'Show 5 more' })).toBeVisible()
  await page.getByRole('button', { name: 'Show 5 more' }).click()
  await expect(page.getByText('Lead Co 01', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Show \d+ more/ })).toHaveCount(0)

  // The company page reads its contacts by company_id, a page at a time, with the whole count.
  await page.goto(`/companies/${parentId}`, { waitUntil: 'domcontentloaded' })
  // The related lists live on the rail's Related tab; its count is the server totals.
  await page.getByRole('button', { name: /^Related\s*\(23\)/ }).click({ timeout: 60000 })
  await expect(page.getByRole('button', { name: 'Show 13 more' })).toBeVisible({ timeout: 60000 })
  await expect(page.getByText('Elsewhere Person')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show 13 more' }).click()
  await expect(page.getByRole('button', { name: 'Show 3 more' })).toBeVisible()
  await page.getByRole('button', { name: 'Show 3 more' }).click()
  await expect(page.getByText('Related Person 1', { exact: true })).toBeVisible()
})

test('a real mouse drag moves a card with its version and keeps the cards loaded in its column', async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1000 })
  const headers = await owner(page)
  const ids: Record<string, string> = {}
  for (let i = 1; i <= 25; i++) {
    const name = `Drag Co ${String(i).padStart(2, '0')}`
    const response = await page.request.post('/api/v1/companies', { headers, data: { name, lifecycle_stage: 'lead' } })
    expect(response.status()).toBe(201)
    ids[name] = (await response.json()).data.id
  }

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Drag Co 25', exact: true })).toBeVisible({ timeout: 60000 })
  await page.getByRole('button', { name: 'Table view' }).click()
  await page.getByRole('menuitem', { name: 'Board view' }).click()
  // Newest first: the first page ends at Drag Co 06; the second page brings 05..01.
  await page.getByRole('button', { name: 'Show 5 more' }).click({ timeout: 60000 })
  await expect(page.getByText('Drag Co 02', { exact: true })).toBeVisible()

  const column = (label: string) => page.locator('span', { hasText: new RegExp(`^${label}$`) })
    .locator('xpath=ancestor::div[contains(@class,"group/column")][1]')
  // The newest card sits at the top of Lead, beside the empty Marketing qualified lead column.
  const card = page.locator('.board-card', { hasText: 'Drag Co 25' })
  await card.scrollIntoViewIfNeeded()
  const target = column('Marketing qualified lead').getByText('Drop items here')
  await expect(target).toBeVisible()
  const from = (await card.boundingBox())!
  const to = (await target.boundingBox())!
  // The card is grabbed by its body (its title is a link), and dnd-kit starts a drag only after
  // 8px of pointer movement, so the pointer travels in steps like a hand would.
  const grab = { x: from.x + from.width / 2, y: from.y + from.height - 14 }
  await page.mouse.move(grab.x, grab.y)
  await page.mouse.down()
  await page.mouse.move(grab.x + 20, grab.y + 5, { steps: 5 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 25 })
  await page.mouse.up()

  // The server stored the move (a versioned PATCH), and the target column counts it.
  await expect.poll(async () => (await (await page.request.get(`/api/v1/companies/${ids['Drag Co 25']}`, { headers })).json())
    .data.lifecycle_stage, { timeout: 30000 }).toBe('marketing_qualified_lead')
  await expect(column('Marketing qualified lead').getByText('Drag Co 25', { exact: true })).toBeVisible()
  // The source column keeps the cards loaded with "Show more" after the move.
  await expect(column('Lead').getByText('Drag Co 02', { exact: true })).toBeVisible()
  await page.waitForTimeout(2000)
  await expect(column('Lead').getByText('Drag Co 02', { exact: true })).toBeVisible()
  await expect(column('Lead').getByText('Drag Co 25', { exact: true })).toHaveCount(0)
})
