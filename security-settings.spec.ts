import { test, expect } from '@playwright/test'

test.use({ navigationTimeout: 120000, actionTimeout: 30000 })

test('Personal security changes credentials and sessions against ASP.NET and PostgreSQL', async ({ page }) => {
  test.skip(!process.env.ROUTINE_SECURITY_API_ORIGIN, 'Requires the isolated PostgreSQL integration harness.')
  test.setTimeout(360000)
  const origin = process.env.ROUTINE_SECURITY_API_ORIGIN!
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    const response = await route.fetch({ url: origin + url.pathname + url.search })
    await route.fulfill({ response })
  })
  const suffix = Date.now().toString(36)
  const email = `security-${suffix}@example.test`
  const password = 'Security-Live-Password-123!'
  const newPassword = 'Security-Changed-Password-456!'
  const authenticate = async (action: string, loginEmail = email, loginPassword = password) => {
    const csrf = await (await page.request.get(origin + '/api/v1/auth/csrf')).json() as { data: { token: string } }
    const response = await page.request.post(origin + '/api/v1/auth/' + action, {
      headers: { 'X-CSRF-TOKEN': csrf.data.token },
      data: { email: loginEmail, password: loginPassword, first_name: 'Security', last_name: 'Test', workspace_name: 'Security ' + suffix },
    })
    expect(response.status()).toBe(action === 'register' ? 201 : 200)
  }
  await authenticate('register')
  await authenticate('login')
  await authenticate('login')
  await page.goto('/settings/personal-security')
  await expect(page.getByText(email, { exact: true })).toBeVisible()
  await expect(page.getByText('vsrealestateagency@gmail.com', { exact: true })).toHaveCount(0)
  await expect(page.getByText('This session', { exact: true })).toBeVisible()
  await expect(page.getByText('Other session', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Set up authenticator', exact: true })).toBeVisible()
  await page.getByRole('row').filter({ hasText: 'Other session' }).getByRole('button', { name: /End session/ }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'End session', exact: true }).click()
  await expect(page.getByText('Other session', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('This session', { exact: true })).toBeVisible()
  await expect(page.getByText('Other session', { exact: true })).toHaveCount(0)

  await page.getByLabel('Current Password', { exact: true }).fill('Wrong-Password-123!')
  await page.getByLabel('New Password', { exact: true }).fill(newPassword)
  await page.getByLabel('Confirm New Password', { exact: true }).fill(newPassword)
  await page.getByRole('button', { name: 'Update Password', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Current password is incorrect' })).toBeVisible()
  await page.getByLabel('Current Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Update Password', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/, { timeout: 120000 })

  const signIn = async (address: string) => {
    await page.getByLabel('Email', { exact: true }).fill(address)
    await page.getByLabel('Password', { exact: true }).fill(newPassword)
    await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/auth/login' && r.request().method() === 'POST', { timeout: 30000 }),
      page.getByRole('button', { name: 'Sign in', exact: true }).click(),
    ])
    await expect(page).toHaveURL(/\/contacts(?:\?.*)?$/, { timeout: 120000 })
  }
  await signIn(email)
  await page.goto('/settings/personal-security')
  await expect(page.getByText(email, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Edit email address', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const changedEmail = `changed-security-${suffix}@example.test`
  await dialog.getByLabel('New email address', { exact: true }).fill(changedEmail)
  await dialog.getByLabel('Current password', { exact: true }).fill(newPassword)
  await dialog.getByRole('button', { name: 'Save email', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/, { timeout: 120000 })
  await signIn(changedEmail)
  await page.goto('/settings/personal-security')
  await expect(page.getByText(changedEmail, { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText(changedEmail, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Log Out of All Sessions', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirm logout', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/, { timeout: 120000 })
})
