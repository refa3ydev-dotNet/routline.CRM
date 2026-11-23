import { test, expect, type Page } from '@playwright/test'

// Route-mocked coverage for the Objects settings guards. Every /api/v1 request is answered here,
// so no PostgreSQL schema, session or user data is involved.

type Access = 'manage' | 'view' | 'none'
type PutMode = 'ok' | 'incomplete' | 'conflict'

interface Stage {
  id: string
  name: string
  color: string
  order: number
  is_default: boolean
  is_active: boolean
  calculated_props: boolean
  used_in: number
}

interface Setup {
  role: 'owner' | 'admin' | 'viewer'
  mode: 'legacy' | 'sets'
  access: Access
  put?: PutMode
  permissionsFailure?: boolean
}

const workspace = {
  id: '3c8b6f31-6c25-4f1c-9b8e-0d1f5a7c2e41',
  name: 'Objects guards workspace',
  member_id: 'a5f2c9d4-7e13-4a6b-8c05-9d2e4b1f7a63',
  role: 'owner',
}
const user = { id: 'f0a1b2c3-d4e5-4f60-8172-93a4b5c6d7e8', email: 'objects-guards@example.test',
  first_name: 'Objects', last_name: 'Guards' }
const initialVersion = '7f0a2f8e-4b1e-4c1a-9d3b-2a1e5c6d7f80'
const nextVersion = '18c4d5e6-f708-4192-a3b4-c5d6e7f80912'

function stage(overrides: Partial<Stage>): Stage {
  return { id: 'qualified', name: 'Qualified', color: '#17A18B', order: 0, is_default: true,
    is_active: true, calculated_props: false, used_in: 3, ...overrides }
}

async function setup(page: Page, options: Setup) {
  const owner = { ...workspace, role: options.role }
  let stages: Stage[] = [stage({}), stage({ id: 'customer', name: 'Customer', color: '#2563EB',
    order: 1, is_default: false, used_in: 0 })]
  let version = initialVersion
  const puts: Record<string, unknown>[] = []

  const permissions = [
    ...(options.access === 'none' ? [] : [{ resource: 'settings.objects', action: 'view', scope: 'all' }]),
    ...(options.access === 'manage' ? [{ resource: 'settings.objects', action: 'manage', scope: 'all' }] : []),
  ]

  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token',
      expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [owner],
      active_workspace: owner, profile_id: owner.member_id, role: options.role } }
    else if (path.endsWith('/permissions/current')) {
      if (options.permissionsFailure) { status = 500; body = { title: 'Permissions unavailable' } }
      else body = { data: { member_id: owner.member_id, role: options.role, mode: options.mode,
        authorization_revision: 7, permissions } }
    } else if (path.endsWith('/settings/object-configs')) {
      if (request.method() === 'PUT') {
        const values = request.postDataJSON() as Record<string, unknown> & { lifecycle_stages?: Stage[] }
        puts.push(values)
        if (options.put === 'conflict') { status = 409; body = { code: 'settings_changed',
          title: 'Lifecycle settings changed. Reload before saving again.' } }
        else if (options.put === 'incomplete') { status = 200; body = {} }
        else {
          // The server recomputes order and issues a new version, as ObjectLifecycleRepository does.
          stages = (values.lifecycle_stages ?? []).map((item, order) => ({ ...item, order, used_in: 0 }))
          version = nextVersion
          body = { lifecycle_stages: stages, display_style: values.display_style, version }
        }
      } else body = { lifecycle_stages: stages, display_style: 'colored_badge', version }
    } else { status = 404; body = { title: 'Not implemented in this browser test' } }
    await route.fulfill({ status, json: body })
  })

  return { puts }
}

const stageName = (page: Page) => page.getByRole('textbox', { name: 'Stage name qualified', exact: true })
const saveButton = (page: Page) => page.getByRole('button', { name: 'Save changes', exact: true })
const fieldset = (page: Page) => page.locator('fieldset').first()
// The dev server's Next.js dev-tools widget is fixed over the bottom-right save bar, so the
// button is activated from the keyboard instead of by pointer.
async function pressSave(page: Page) {
  await saveButton(page).focus()
  await page.keyboard.press('Enter')
}

test('a viewer reads the stages while every editing control stays disabled', async ({ page }) => {
  const flow = await setup(page, { role: 'viewer', mode: 'legacy', access: 'view' })
  await page.goto('/settings/objects')
  await expect(page.getByText('You can view lifecycle settings but not change them.', { exact: true })).toBeVisible()
  await expect(stageName(page)).toHaveValue('Qualified')
  await expect(fieldset(page)).toHaveJSProperty('disabled', true)
  await expect(stageName(page)).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Add stage', exact: true })).toBeDisabled()
  await expect(saveButton(page)).toHaveCount(0)
  expect(flow.puts).toHaveLength(0)
})

test('an admin in permission-set mode without a manage grant is offered no editing', async ({ page }) => {
  const flow = await setup(page, { role: 'admin', mode: 'sets', access: 'view' })
  await page.goto('/settings/objects')
  // The role name alone used to enable these controls even though the server requires a grant.
  await expect(page.getByText('You can view lifecycle settings but not change them.', { exact: true })).toBeVisible()
  await expect(page.getByText('Only workspace owners and admins can change lifecycle settings.', { exact: true }))
    .toHaveCount(0)
  await expect(fieldset(page)).toHaveJSProperty('disabled', true)
  await expect(stageName(page)).toBeDisabled()
  expect(flow.puts).toHaveLength(0)
})

test('a failed permission lookup keeps changes disabled instead of assuming a role', async ({ page }) => {
  const flow = await setup(page, { role: 'owner', mode: 'legacy', access: 'manage', permissionsFailure: true })
  await page.goto('/settings/objects')
  await expect(page.getByText(/Could not verify your permissions/)).toBeVisible()
  await expect(page.getByText('You can view lifecycle settings but not change them.', { exact: true })).toHaveCount(0)
  await expect(stageName(page)).toHaveValue('Qualified')
  await expect(fieldset(page)).toHaveJSProperty('disabled', true)
  await expect(saveButton(page)).toHaveCount(0)
  expect(flow.puts).toHaveLength(0)
})

test('a conforming save replaces the draft with the version the server issued', async ({ page }) => {
  const flow = await setup(page, { role: 'owner', mode: 'legacy', access: 'manage', put: 'ok' })
  await page.goto('/settings/objects')
  await expect(stageName(page)).toBeEnabled()
  await stageName(page).fill('Renamed by test')
  await pressSave(page)
  await expect(saveButton(page)).toHaveCount(0)
  await expect(page.getByText('Contacts lifecycle stages saved', { exact: true })).toBeVisible()
  expect(flow.puts).toHaveLength(1)
  expect(flow.puts[0].version).toBe(initialVersion)
  await expect(stageName(page)).toHaveValue('Renamed by test')

  // The second save must carry the new version, not the one from the first load.
  await stageName(page).fill('Renamed again')
  await pressSave(page)
  await expect.poll(() => flow.puts.length).toBe(2)
  expect(flow.puts[1].version).toBe(nextVersion)
})

test('an incomplete save response keeps the draft and reports no success', async ({ page }) => {
  const flow = await setup(page, { role: 'owner', mode: 'legacy', access: 'manage', put: 'incomplete' })
  await page.goto('/settings/objects')
  await stageName(page).fill('Renamed by test')
  await pressSave(page)
  const alert = page.getByRole('alert').filter({ hasText: 'The server did not return the saved lifecycle settings' })
  await expect(alert).toBeVisible()
  await expect(alert).toContainText('Reloading replaces your unsaved changes with the saved settings.')
  await expect(stageName(page)).toHaveValue('Renamed by test')
  await expect(saveButton(page)).toBeVisible()
  await expect(page.getByText('Contacts lifecycle stages saved', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Failed to save', { exact: true })).toBeVisible()
  expect(flow.puts).toHaveLength(1)
})

test('a version conflict keeps the draft and Reload replaces it with the saved stages', async ({ page }) => {
  const flow = await setup(page, { role: 'owner', mode: 'legacy', access: 'manage', put: 'conflict' })
  await page.goto('/settings/objects')
  await stageName(page).fill('Renamed by test')
  await pressSave(page)
  const alert = page.getByRole('alert').filter({ hasText: 'Lifecycle settings changed' })
  await expect(alert).toBeVisible()
  await expect(alert).toContainText('Reloading replaces your unsaved changes with the saved settings.')
  await expect(stageName(page)).toHaveValue('Renamed by test')
  await expect(saveButton(page)).toBeVisible()

  await page.getByRole('button', { name: 'Reload saved settings', exact: true }).click()
  await expect(stageName(page)).toHaveValue('Qualified')
  await expect(saveButton(page)).toHaveCount(0)
  await expect(page.getByRole('alert').filter({ hasText: 'Lifecycle settings changed' })).toHaveCount(0)
  expect(flow.puts).toHaveLength(1)
})
