import { test, expect, type Page, type Route } from '@playwright/test'

// The CRM read contract that replaces the Objects settings read for badges and pickers.
const lookupPath = '/api/v1/crm/lifecycle-stages'
const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Lifecycle consumer workspace',
  member_id: 'b81113d3-4cbe-461e-8295-3cb6422a0096', role: 'member' }
const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'lifecycle-consumer@example.test',
  first_name: 'Lifecycle', last_name: 'Consumer' }
const contact = { id: '9b601576-e225-4d8d-a877-f692941f48df', first_name: 'Stage', last_name: 'Holder',
  email: 'stage-holder@example.test', lifecycle_stage: 'lead', created_at: '2026-10-01T12:00:00Z',
  updated_at: '2026-10-01T12:00:00Z' }

interface State { failLookup: boolean; lookup: unknown }

async function setup(page: Page, state: State) {
  const lookups: string[] = []
  const settingsReads: string[] = []
  await page.route('**/api/v1/**', async (route: Route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token',
      expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace],
      active_workspace: workspace, profile_id: workspace.member_id, role: 'member' } }
    else if (path.endsWith('/permissions/current')) body = { data: { authorization_revision: 1, permissions: [
      { resource: 'contacts', action: 'view', scope: 'all' }] } }
    else if (path.endsWith('/workspace/members')) body = { data: [
      { id: workspace.member_id, first_name: 'Stage', last_name: 'Holder', role: 'member' }] }
    else if (/\/properties$/.test(path)) body = { data: [] }
    else if (path.endsWith(lookupPath)) {
      lookups.push(url.search)
      if (state.failLookup) { status = 403; body = { title: 'Forbidden' } } else body = state.lookup
    }
    // The settings contract stays behind the governance key. A member reading contacts must
    // not need it, which is what these tests pin down.
    else if (path.endsWith('/settings/object-configs')) {
      settingsReads.push(url.search)
      status = 403
      body = { title: 'Forbidden' }
    }
    else if (path.endsWith('/contacts')) body = { data: [contact], meta: { page: 1, limit: 100, total: 1 } }
    else if (/\/(contacts|companies)$/.test(path)) body = { data: [], meta: { page: 1, limit: 100, total: 0 } }
    else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  return { lookups, settingsReads }
}

const configured = (name: string) => ({ data: { lifecycle_stages: [
  { id: 'lead', name, color: '#123456', order: 0 }], display_style: 'colored_badge' } })

/** The create sheet's picker starts unselected, so its trigger reads "Unset". */
const stageTrigger = (page: Page) => page.getByRole('dialog', { name: 'Create Contact' })
  .getByRole('button', { name: 'Unset', exact: true })

test('a badge renders the configured stage without the Objects settings grant', async ({ page }) => {
  const { lookups, settingsReads } = await setup(page, { failLookup: false, lookup: configured('Lead (configured)') })
  await page.goto('/contacts')
  await expect(page.getByRole('row').filter({ hasText: 'stage-holder@example.test' })).toBeVisible()
  await expect(page.getByText('Lead (configured)', { exact: true }).first()).toBeVisible()
  expect(lookups[0]).toContain('object_type=contact')
  // The board columns, the filters and the inline stage picker all read the CRM lookup now, so
  // the governed settings endpoint is not called from a CRM list page at all.
  expect(settingsReads).toHaveLength(0)
})

test('a failed lookup reads as an error with Retry, not as an empty stage list', async ({ page }) => {
  const state: State = { failLookup: true, lookup: configured('Lead after retry') }
  await setup(page, state)
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Create contact', exact: true }).first().click()
  await stageTrigger(page).click()
  const alert = page.getByRole('alert').filter({ hasText: 'Forbidden' })
  await expect(alert).toBeVisible()
  await expect(page.getByText('No stages configured in Objects settings.')).not.toBeVisible()
  state.failLookup = false
  await alert.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Lead after retry', exact: true })).toBeVisible()
})

test('a genuinely empty stage list still says so', async ({ page }) => {
  await setup(page, { failLookup: false,
    lookup: { data: { lifecycle_stages: [], display_style: 'no_color' } } })
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Create contact', exact: true }).first().click()
  await stageTrigger(page).click()
  await expect(page.getByText('No stages configured in Objects settings.')).toBeVisible()
  await expect(page.getByText('Forbidden')).toHaveCount(0)
})

interface EditableStage {
  id: string
  name: string
  color: string
  order: number
  is_default: boolean
  is_active: boolean
  calculated_props: boolean
  used_in: number
}

const settingsPath = '/api/v1/settings/object-configs'
const initialVersion = '2b7d1f3a-5c48-4e29-8f61-70a9b3c5d2e4'
const savedVersion = 'c9e1a4b7-3d62-4f80-91ab-58c7d2e0f431'

/**
 * Answers the Objects settings page and the CRM lookup from one store, so the stage name the
 * save writes is the name the next lookup returns. The settings grant is a real permission-set
 * grant on a member, not a role name.
 */
async function setupRoundTrip(page: Page) {
  let name = 'Lead (before save)'
  let version = initialVersion
  const lookups: string[] = []
  const puts: Record<string, unknown>[] = []
  const row = (stageName: string): EditableStage => ({ id: 'lead', name: stageName, color: '#123456',
    order: 0, is_default: true, is_active: true, calculated_props: false, used_in: 1 })
  const permissions = [
    { resource: 'settings.objects', action: 'view', scope: 'all' },
    { resource: 'settings.objects', action: 'manage', scope: 'all' },
    { resource: 'contacts', action: 'view', scope: 'all' },
  ]
  await page.route('**/api/v1/**', async (route: Route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token',
      expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace],
      active_workspace: workspace, profile_id: workspace.member_id, role: 'member' } }
    else if (path.endsWith('/permissions/current')) body = { data: { member_id: workspace.member_id,
      role: 'member', mode: 'sets', authorization_revision: 4, permissions } }
    else if (path.endsWith('/workspace/members')) body = { data: [
      { id: workspace.member_id, first_name: 'Stage', last_name: 'Holder', role: 'member' }] }
    else if (/\/properties$/.test(path)) body = { data: [] }
    else if (path.endsWith(lookupPath)) {
      lookups.push(url.search)
      body = { data: { lifecycle_stages: [{ id: 'lead', name, color: '#123456', order: 0 }],
        display_style: 'colored_badge' } }
    }
    else if (path.endsWith(settingsPath)) {
      if (request.method() === 'PUT') {
        const values = request.postDataJSON() as { lifecycle_stages?: EditableStage[]; display_style?: string }
        puts.push(values)
        name = values.lifecycle_stages?.[0]?.name ?? name
        version = savedVersion
        body = { lifecycle_stages: values.lifecycle_stages ?? [], display_style: values.display_style, version }
      }
      else body = { lifecycle_stages: [row(name)], display_style: 'colored_badge', version }
    }
    else if (path.endsWith('/contacts')) body = { data: [contact], meta: { page: 1, limit: 100, total: 1 } }
    else if (/\/(contacts|companies)$/.test(path)) body = { data: [], meta: { page: 1, limit: 100, total: 0 } }
    else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  return { lookups, puts }
}

const stageNameInput = (page: Page) => page.getByRole('textbox', { name: 'Stage name lead', exact: true })

// A save must reach the CRM cache even though no CRM screen was mounted to listen for it.
test('saving in Objects updates the stages the CRM list reads next', async ({ page }) => {
  // Pin Date.now for the whole run. The lookup cache expires 5s after it is written, so with a
  // frozen clock it can never expire on its own: a second request can only come from the save
  // invalidating it. Timers keep running, so the UI is unaffected.
  await page.clock.setFixedTime(new Date('2026-10-28T09:00:00Z'))
  const { lookups, puts } = await setupRoundTrip(page)
  await page.goto('/contacts')
  await expect(page.getByText('Lead (before save)', { exact: true }).first()).toBeVisible()

  await page.getByRole('link', { name: 'Settings', exact: true }).first().click()
  await page.getByRole('link', { name: 'Objects', exact: true }).first().click()
  await stageNameInput(page).fill('Qualified (after save)')
  // The dev-tools widget covers the floating save bar, so the button is pressed from the keyboard.
  await page.getByRole('button', { name: 'Save changes', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Contacts lifecycle stages saved', { exact: true })).toBeVisible()
  expect(puts).toHaveLength(1)

  const before = lookups.length
  await page.getByRole('link', { name: 'Contacts', exact: true }).first().click()
  await expect(page.getByText('Qualified (after save)', { exact: true }).first()).toBeVisible()
  expect(lookups.length).toBe(before + 1)
  await expect(page.getByText('Lead (before save)', { exact: true })).toHaveCount(0)
})
