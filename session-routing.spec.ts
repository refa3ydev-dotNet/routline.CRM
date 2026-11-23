import { test, expect, type Page } from '@playwright/test'

const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'routing@example.test', first_name: 'Routing', last_name: 'Test' }
const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Routing workspace', member_id: 'b81113d3-4cbe-461e-8295-3cb6422a0096', role: 'owner' }

async function mockSession(page: Page, options: { expired?: boolean; rejectAccount?: boolean; accountGate?: Promise<void> } = {}) {
  const paths: string[] = []
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname
    paths.push(path)
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) {
      status = options.expired ? 401 : 200
      body = options.expired ? { title: 'Session expired' } : { data: {
        access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer',
      } }
    } else if (path.endsWith('/auth/me')) {
      await options.accountGate
      status = options.rejectAccount ? 401 : 200
      body = options.rejectAccount ? { title: 'Account unavailable' } : { data: {
        user, workspaces: [workspace], active_workspace: workspace, profile_id: workspace.member_id, role: workspace.role,
      } }
    } else if (path.endsWith('/contacts')) body = { data: [], meta: { page: 1, limit: 20, total: 0 } }
    else if (path.endsWith('/settings/profile')) body = { data: { ...user, phone_number: '', language: 'en', date_format: 'us', phone_country: 'us' } }
    else if (path.endsWith('/settings/workspace')) body = { account_name: workspace.name }
    else if (path.endsWith('/workspace/members')) body = { data: [] }
    else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, json: body })
  })
  return paths
}

test('login waits for the verified account then redirects an existing session without showing the form', async ({ page }) => {
  let release!: () => void
  const accountGate = new Promise<void>(resolve => { release = resolve })
  const paths = await mockSession(page, { accountGate })
  try {
    await page.goto('/login')
    await expect.poll(() => paths.includes('/api/v1/auth/me')).toBe(true)
    await expect(page.getByRole('status')).toHaveText('Checking session…')
    await expect(page.locator('form')).toHaveCount(0)
    await expect(page.locator('.liquid-ether-container')).toHaveCount(0)
    release()
    await expect(page).toHaveURL(/\/contacts$/)
    await expect(page.getByText('No contacts yet', { exact: true })).toBeVisible()
    expect(paths.filter(path => path.endsWith('/auth/me'))).toHaveLength(1)
    expect(paths.some(path => path.endsWith('/auth/login'))).toBe(false)
    await page.reload()
    await expect(page.getByText('No contacts yet', { exact: true })).toBeVisible()
    await page.goto('/login')
    await expect(page).toHaveURL(/\/contacts$/)
    await expect(page.locator('form.login-form')).toHaveCount(0)
  } finally { release() }
})

test('an expired session shows login even with a previously saved workspace', async ({ page }) => {
  await page.addInitScript(id => localStorage.setItem('active_workspace_id', id), workspace.id)
  const paths = await mockSession(page, { expired: true })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled()
  await expect(page).toHaveURL(/\/login$/)
  expect(paths.some(path => path.endsWith('/auth/me'))).toBe(false)
})

test('a refresh token alone does not redirect when the API rejects the account', async ({ page }) => {
  await mockSession(page, { rejectAccount: true })
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

for (const path of ['/settings', '/settings/account-defaults', '/settings/account-defaults/general']) {
  test(`${path} supports direct entry and refreshing the resolved page`, async ({ page }) => {
    await mockSession(page)
    const response = await page.goto(path)
    expect(response?.status()).toBeLessThan(400)
    await expect(page).toHaveURL(/\/settings\/account-defaults\/general$/)
    await expect(page.getByRole('heading', { name: 'Account Defaults', exact: true })).toBeVisible()
    await expect(page.getByText('Account Settings', { exact: true })).toBeVisible()
    const reload = await page.reload()
    expect(reload?.status()).toBe(200)
    await expect(page.getByRole('heading', { name: 'Account Defaults', exact: true })).toBeVisible()
    await expect(page.getByText('Account Settings', { exact: true })).toBeVisible()
  })
}

test('personal general settings supports direct entry and refresh with the session restored', async ({ page }) => {
  await mockSession(page)
  expect((await page.goto('/settings/general'))?.status()).toBe(200)
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Routing')
  expect((await page.reload())?.status()).toBe(200)
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Routing')
})
