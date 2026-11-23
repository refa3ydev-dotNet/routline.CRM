import { test, expect, type Page } from '@playwright/test'

type Permission = { resource: string; action: string; scope: string }
const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'settings-access@example.test', first_name: 'Settings', last_name: 'User', avatar_url: null }
const memberId = 'b81113d3-4cbe-461e-8295-3cb6422a0096'
const sections = [
  ['Workspace', '/settings/workspace'], ['Account Defaults', '/settings/account-defaults/general'],
  ['Audit Log', '/settings/audit-log'], ['Users & Teams', '/settings/users-teams'],
  ['Properties', '/settings/properties'], ['Objects', '/settings/objects'],
  ['Backup & Restore', '/settings/backup-restore'],
] as const

async function setup(page: Page, role: string, permissions: Permission[], failPermissions = false) {
  const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Settings workspace', member_id: memberId, role }
  const paths: string[] = []
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname
    paths.push(path)
    let data: unknown
    if (path.endsWith('/auth/csrf')) data = { token: 'test-csrf' }
    else if (path.endsWith('/auth/refresh')) data = { access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' }
    else if (path.endsWith('/auth/me')) data = { user, workspaces: [workspace], active_workspace: workspace, profile_id: memberId, role }
    else if (path.endsWith('/settings/profile')) data = { ...user, phone_number: '', language: 'en', date_format: 'us', phone_country: 'us' }
    else if (path.endsWith('/permissions/current')) {
      if (failPermissions) {
        await route.fulfill({ status: 500, json: { title: 'Permission service unavailable' } })
        return
      }
      data = { member_id: memberId, role, mode: 'sets', authorization_revision: 1, permissions }
    } else if (path.endsWith('/settings/appearance')) data = { mode: 'light', color: 'rootline', chart_colors: ['#000000', '#111111', '#222222', '#333333', '#444444'], radius: '0.5rem' }
    else {
      await route.fulfill({ status: 404, json: { title: 'Unexpected feature request' } })
      return
    }
    await route.fulfill({ json: { data } })
  })
  await page.goto('/settings/general')
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Settings')
  return paths
}

for (const role of ['member', 'viewer', 'admin']) {
  test(`${role} without server grants cannot see company groups or load their pages`, async ({ page }) => {
    const paths = await setup(page, role, [])
    const nav = page.getByRole('navigation', { name: 'Settings navigation' })
    for (const [name] of sections) await expect(nav.getByRole('link', { name, exact: true })).toHaveCount(0)
    await expect(page.getByText('Account Management', { exact: true })).toHaveCount(0)
    await expect(page.getByText('Data Management', { exact: true })).toHaveCount(0)
    for (const [, path] of sections) {
      await page.goto(path)
      await expect(page).toHaveURL(/\/settings\/general$/)
      await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Settings')
    }
    await page.goto('/settings/users-teams/permission-sets/new')
    await expect(page).toHaveURL(/\/settings\/general$/)
    expect(paths.filter(path => !/\/auth\/|\/settings\/(profile|appearance)$|\/permissions\/current$/.test(path))).toEqual([])
    await expect(nav.getByRole('link', { name: 'General', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Security', exact: true })).toBeVisible()
  })
}

test('explicit settings grant shows only its allowed section regardless of role label', async ({ page }) => {
  await setup(page, 'member', [{ resource: 'settings.properties', action: 'view', scope: 'all' }])
  const nav = page.getByRole('navigation', { name: 'Settings navigation' })
  await expect(nav.getByRole('link', { name: 'Properties', exact: true })).toBeVisible()
  await expect(page.getByText('Data Management', { exact: true })).toBeVisible()
  await expect(page.getByText('Account Management', { exact: true })).toHaveCount(0)
  for (const [name] of sections.filter(([name]) => name !== 'Properties'))
    await expect(nav.getByRole('link', { name, exact: true })).toHaveCount(0)
})

test('server administration grants retain all company navigation', async ({ page }) => {
  const permissions = ['workspace', 'account-defaults', 'audit', 'members', 'teams', 'properties', 'objects', 'permission-sets']
    .flatMap(key => ['view', 'manage'].map(action => ({ resource: `settings.${key}`, action, scope: 'all' })))
  await setup(page, 'admin', permissions)
  await expect(page.getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute('href', '/settings/general')
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/settings\/general$/)
  const nav = page.getByRole('navigation', { name: 'Settings navigation' })
  for (const [name] of sections) await expect(nav.getByRole('link', { name, exact: true })).toBeVisible()
})

test('failed permission read hides company navigation and blocks direct routes', async ({ page }) => {
  const paths = await setup(page, 'admin', [], true)
  const nav = page.getByRole('navigation', { name: 'Settings navigation' })
  for (const [name] of sections) await expect(nav.getByRole('link', { name, exact: true })).toHaveCount(0)
  await page.goto('/settings/workspace')
  await expect(page.getByRole('alert').filter({ hasText: 'permissions' })).toBeVisible()
  expect(paths.some(path => path.endsWith('/settings/workspace'))).toBe(false)
})
