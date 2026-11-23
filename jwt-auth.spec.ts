import { test, expect } from '@playwright/test'

test.use({ baseURL: 'http://127.0.0.1:3000' })

test('JWT stays in memory and refresh restores the session and retries one unauthorized API request', async ({ page, context }) => {
  test.setTimeout(120000)
  const suffix = Date.now().toString(36)
  await page.goto('/register', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('First name', { exact: true }).fill('JWT')
  await page.getByLabel('Last name', { exact: true }).fill('Browser')
  await page.getByLabel('Workspace name', { exact: true }).fill(`JWT workspace ${suffix}`)
  await page.getByLabel('Email', { exact: true }).fill(`jwt-browser-${suffix}@example.test`)
  await page.getByLabel('Password', { exact: true }).fill('Browser-Password-123!')
  const loginResponse = page.waitForResponse(response =>
    response.request().method() === 'POST' && response.url().endsWith('/api/v1/auth/login'))
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  const initial = await loginResponse
  expect(initial.status()).toBe(200)
  const originalToken = (await initial.json()).data.access_token as string
  expect(originalToken.split('.')).toHaveLength(3)
  await expect(page).toHaveURL(/\/contacts$/)
  await page.getByRole('button', { name: 'Create contact', exact: true }).click()
  const sheet = page.getByRole('dialog')
  const contact = `JWT Contact ${suffix}`
  await sheet.getByLabel(/^First name/).fill(contact)
  await sheet.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByText(contact, { exact: true })).toBeVisible()
  const cookie = (await context.cookies()).find(value => value.name === 'Routine.Refresh')!
  expect(cookie.httpOnly).toBe(true)
  expect(cookie.sameSite).toBe('Strict')
  expect(cookie.path).toBe('/api/v1/auth')
  expect(await page.evaluate(() => document.cookie)).not.toContain('Routine.Refresh')

  let denied = false
  let successfulRefreshes = 0
  page.on('response', response => {
    if (response.request().method() === 'POST' && response.url().endsWith('/api/v1/auth/refresh') && response.status() === 200)
      successfulRefreshes++
  })
  await page.route('**/api/v1/contacts?**', async route => {
    if (!denied && route.request().method() === 'GET') {
      denied = true
      await route.fulfill({ status: 401, contentType: 'application/problem+json',
        headers: { 'WWW-Authenticate': 'Bearer' }, body: JSON.stringify({ title: 'Unauthorized', status: 401 }) })
    } else await route.continue()
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText(contact, { exact: true })).toBeVisible()
  await expect.poll(() => successfulRefreshes).toBe(2) // Bootstrap, then the intercepted 401.
  expect(denied).toBe(true)
  const rotated = (await context.cookies()).find(value => value.name === 'Routine.Refresh')!
  expect(rotated.value).not.toBe(cookie.value)
  const storage = await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }))
  expect(JSON.stringify(storage)).not.toContain(originalToken)
  expect(JSON.stringify(storage)).not.toContain(rotated.value)
})
