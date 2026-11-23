import { test, expect, type Page } from '@playwright/test'

const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Page test workspace',
  member_id: 'b81113d3-4cbe-461e-8295-3cb6422a0096', role: 'owner' }
const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'pages@example.test',
  first_name: 'Page', last_name: 'Test' }

async function setup(page: Page, contacts: unknown[] = []) {
  const requests: string[] = []
  const scripts: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(request.url())
  })
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname
    requests.push(path)
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token',
      expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace],
      active_workspace: workspace, profile_id: workspace.member_id, role: 'owner' } }
    else if (path.endsWith('/workspace/members')) body = { data: [
      { id: workspace.member_id, first_name: 'Available', last_name: 'Owner', role: 'owner' },
    ] }
    else if (/\/(contacts|companies)\/search$/.test(path)) body = { data: [] }
    else if (path.endsWith('/pipelines')) body = { pipelines: [] }
    else if (path.endsWith('/contacts')) body = { data: contacts, meta: { page: 1, limit: 100, total: contacts.length } }
    else if (/\/(contacts|companies|deals|products)$/.test(path))
      body = { data: [], meta: { page: 1, limit: 100, total: 0 } }
    else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  return { requests, scripts }
}

test('contacts loads its table when records exist', async ({ page }) => {
  await setup(page, [{ id: '9b601576-e225-4d8d-a877-f692941f48df', first_name: 'Deferred',
    last_name: 'Contact', email: 'deferred@example.test', lifecycle_stage: 'lead',
    created_at: '2026-10-01T12:00:00Z', updated_at: '2026-10-01T12:00:00Z' }])
  await page.goto('/contacts')
  await expect(page.getByRole('row').filter({ hasText: 'deferred@example.test' })).toBeVisible()
  await expect(page.getByText('Deferred', { exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Select all', exact: true })).toBeVisible()
  await expect(page.getByText('No contacts yet', { exact: true })).not.toBeVisible()
})

test('contacts opens deferred filters, columns and export on demand', async ({ page }) => {
  await setup(page)
  await page.goto('/contacts')
  await expect(page.getByText('No contacts yet', { exact: true })).toBeVisible()
  for (const action of ['Filters', 'Edit columns', 'Export']) {
    await page.getByRole('button', { name: action, exact: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).not.toBeVisible()
  }
})

for (const scenario of [
  { path: 'contacts', empty: 'No contacts yet', action: 'Create contact' },
  { path: 'companies', empty: 'No companies yet', action: 'Add companies' },
  { path: 'deals', empty: 'No deals yet', action: 'Add deals' },
  { path: 'products', empty: 'No products in catalog yet', action: 'Add product' },
  { path: 'dashboard', empty: 'Hi, Page', action: 'Add Contact' },
]) {
  test(`${scenario.path} defers closed editors and opens its creation form`, async ({ page }) => {
    const flow = await setup(page)
    await page.goto(`/${scenario.path}`, { waitUntil: 'networkidle' })
    await expect(page.getByText(scenario.empty, { exact: true })).toBeVisible()
    // Closed record panels must not load the rich-text editor and its ProseMirror dependencies.
    expect(flow.scripts.filter(url => /tiptap|prosemirror/i.test(url))).toEqual([])
    expect(flow.requests.filter(path => path.endsWith('/profiles'))).toEqual([])
    expect(flow.requests.filter(path => path.endsWith('/auth/me'))).toHaveLength(1)
    if (scenario.path === 'products')
      expect(flow.requests.filter(path => path.endsWith('/workspace/members'))).toEqual([])

    await page.getByRole('button', { name: scenario.action, exact: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    if (scenario.path === 'products') {
      await expect.poll(() => flow.requests.filter(path => path.endsWith('/workspace/members')).length).toBeGreaterThan(0)
      await page.getByRole('combobox').filter({ has: page.getByText('No owner', { exact: true }) }).click()
      await expect(page.getByRole('option', { name: 'Available Owner' })).toBeVisible()
    }
    await page.keyboard.press('Escape')
    // Close any open select before closing the sheet itself.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).not.toBeVisible()
    await page.getByRole('button', { name: scenario.action, exact: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(flow.requests.filter(path => path.endsWith('/profiles'))).toEqual([])
  })
}
