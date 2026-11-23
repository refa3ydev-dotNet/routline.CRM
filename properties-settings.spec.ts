import { test, expect } from '@playwright/test'

test.use({ navigationTimeout: 120000, actionTimeout: 30000 })

test('Properties CRUD persists against ASP.NET and PostgreSQL across reloads and workspaces', async ({ page }) => {
  test.skip(!process.env.ROUTINE_PROPERTIES_API_ORIGIN, 'Requires the isolated PostgreSQL integration harness.')
  test.setTimeout(360000)
  const origin = process.env.ROUTINE_PROPERTIES_API_ORIGIN!
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    const response = await route.fetch({ url: origin + url.pathname + url.search }).catch(() => {
      throw new Error(`Isolated API forwarding failed for ${route.request().method()} ${url.pathname}`)
    })
    await route.fulfill({ response })
  })
  const suffix = Date.now().toString(36)
  const email = `properties-${suffix}@example.test`
  const password = 'Properties-Live-Password-123!'
  for (const action of ['register', 'login']) {
    const csrf = await (await page.request.get(origin + '/api/v1/auth/csrf')).json() as { data: { token: string } }
    const response = await page.request.post(origin + '/api/v1/auth/' + action, {
      headers: { 'X-CSRF-TOKEN': csrf.data.token },
      data: { email, password, first_name: 'Live', last_name: 'Properties', workspace_name: 'Properties ' + suffix },
    })
    expect(response.status()).toBe(action === 'register' ? 201 : 200)
  }
  await page.goto('/settings/properties?object_type=contact')
  await expect(page.getByText('No properties found. Create one to get started.', { exact: true })).toBeVisible({ timeout: 30000 })
  await page.goto('/settings/properties/groups?object_type=contact')
  await page.getByRole('button', { name: 'Create group', exact: true }).click()
  await page.getByPlaceholder('e.g. Contact information').fill('Sales qualifiers')
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Sales qualifiers', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('cell', { name: 'Sales qualifiers', exact: true })).toBeVisible()

  await page.goto('/settings/properties?object_type=contact')
  await page.getByRole('button', { name: 'Create property', exact: true }).click()
  const sidebar = page.getByRole('dialog')
  await sidebar.getByPlaceholder('Enter property label').fill('Referral code')
  await sidebar.getByRole('combobox').filter({ hasText: 'Select a group' }).click()
  await page.getByRole('option', { name: 'Sales qualifiers', exact: true }).click()
  await sidebar.getByPlaceholder('Enter description for this property').fill('How this contact was referred')
  await sidebar.getByRole('button', { name: 'Create property', exact: true }).click()
  await expect(page).toHaveURL(/\/settings\/properties\/[0-9a-f-]+\/edit$/, { timeout: 120000 })
  const editUrl = page.url()
  await expect(page.getByRole('textbox', { name: 'Property label', exact: true })).toHaveValue('Referral code')
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Property label', exact: true })).toHaveValue('Referral code')
  await page.getByRole('textbox', { name: 'Property label', exact: true }).fill('Referral source code')
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Property label', exact: true })).toHaveValue('Referral source code')

  await page.goto('/settings/properties?object_type=contact')
  await expect(page.getByRole('link', { name: 'Referral source code', exact: true })).toBeVisible()
  await page.getByPlaceholder('Search properties...').fill('No matching property')
  await expect(page.getByText('No properties found. Create one to get started.', { exact: true })).toBeVisible()
  await page.getByPlaceholder('Search properties...').fill('Referral')
  await expect(page.getByRole('link', { name: 'Referral source code', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Actions for Referral source code', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Archive', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archive', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Referral source code', exact: true })).toHaveCount(0)

  await page.goto('/settings/properties/archived?object_type=contact')
  await expect(page.getByText('Website URL', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Referral source code', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Referral source code', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Actions for Referral source code', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Restore', exact: true }).click()
  await expect(page.getByText('No archived properties found.', { exact: true })).toBeVisible()

  await page.goto('/settings/properties?object_type=contact')
  await expect(page.getByRole('link', { name: 'Referral source code', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click()
  await page.getByLabel('New workspace name').fill('Other properties ' + suffix)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Workspace', exact: true })).toContainText('Other properties ' + suffix)
  await expect(page.getByText('No properties found. Create one to get started.', { exact: true })).toBeVisible()
  await page.goto(editUrl)
  await expect(page.getByText('Property or group not found in this workspace.', { exact: true })).toBeVisible()
})
