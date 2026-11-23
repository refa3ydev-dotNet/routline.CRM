import { test, expect } from '@playwright/test'

test.use({ navigationTimeout: 120000, actionTimeout: 30000 })

test('Objects lifecycle settings persist against ASP.NET and PostgreSQL', async ({ page }) => {
  test.skip(!process.env.ROUTINE_OBJECTS_API_ORIGIN, 'Requires the isolated PostgreSQL integration harness.')
  test.setTimeout(360000)
  const origin = process.env.ROUTINE_OBJECTS_API_ORIGIN!
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    const response = await route.fetch({ url: origin + url.pathname + url.search })
    await route.fulfill({ response })
  })
  const suffix = Date.now().toString(36)
  const email = `objects-${suffix}@example.test`
  for (const action of ['register', 'login']) {
    const csrf = await (await page.request.get(origin + '/api/v1/auth/csrf')).json() as { data: { token: string } }
    const response = await page.request.post(origin + '/api/v1/auth/' + action, {
      headers: { 'X-CSRF-TOKEN': csrf.data.token },
      data: { email, password: 'Objects-Live-Password-123!', first_name: 'Objects', last_name: 'Test', workspace_name: 'Objects ' + suffix },
    })
    expect(response.status()).toBe(action === 'register' ? 201 : 200)
  }
  await page.goto('/settings/objects')
  await expect(page.getByText('No lifecycle stages configured. Add a stage to get started.', { exact: true })).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Add stage', exact: true }).click()
  const name = page.getByRole('textbox', { name: 'Stage name new_stage', exact: true })
  await name.fill('Qualified account')
  await page.getByRole('button', { name: 'Text with colored dot', exact: true }).click()
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toHaveCount(0)
  await page.reload()
  await expect(name).toHaveValue('Qualified account')
  await expect(page.getByRole('switch', { name: 'Calculated properties for Qualified account' })).toBeDisabled()
  await expect(page.getByRole('row').filter({ has: name })).toContainText('new_stage')
  await page.getByRole('combobox').filter({ hasText: 'Contacts' }).click()
  await page.getByRole('option', { name: 'Companies', exact: true }).click()
  await expect(name).toHaveValue('Qualified account')
  await name.fill('Renamed account')
  await page.getByRole('button', { name: 'Discard changes', exact: true }).click()
  await expect(name).toHaveValue('Qualified account')
  await page.getByRole('button', { name: 'Delete Qualified account', exact: true }).click()
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('No lifecycle stages configured. Add a stage to get started.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click()
  await page.getByLabel('New workspace name').fill('Other objects ' + suffix)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Workspace', exact: true })).toContainText('Other objects ' + suffix)
  await expect(page.getByText('No lifecycle stages configured. Add a stage to get started.', { exact: true })).toBeVisible()
})
