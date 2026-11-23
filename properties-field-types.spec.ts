import { test, expect, type Page } from '@playwright/test'

type Failure = 'http' | 'network' | null
const propertyId = '9769ea45-7491-4918-81be-3c07e35114f4'
const catalog = [
  { name: 'single_line_text', label: 'Server text', category: 'Server fields', locked: false },
  { name: 'number', label: 'Server number', category: 'Server fields', locked: false },
  { name: 'rollup', label: 'Server rollup', category: 'Server fields', locked: true },
]

async function setup(page: Page, failure: Failure, role: 'owner' | 'viewer' = 'owner') {
  const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Field types test workspace',
    member_id: 'b81113d3-4cbe-461e-8295-3cb6422a0096', role }
  const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'field-types@example.test',
    first_name: 'Field', last_name: 'Types' }
  let property = {
    id: propertyId, object_type: 'contact', name: 'referral_code', label: 'Referral code',
    field_type: 'single_line_text', group_name: null, description: '', is_required: false,
    is_archived: false, show_in_forms: true, created_by: 'Field Types', access_level: 'everyone_edit',
    options: [], created_at: '2026-10-28T00:00:00Z', updated_at: '2026-10-28T00:00:00Z',
  }
  const writes: { method: string; body: Record<string, unknown> }[] = []
  const filters: (string | null)[] = []
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/field-types')) {
      if (failure === 'network') { await route.abort('failed'); return }
      status = failure ? 503 : 200
      body = failure ? { title: 'Field types temporarily unavailable' } : { fieldTypes: catalog }
    } else if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token',
      expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace],
      active_workspace: workspace, profile_id: workspace.member_id, role } }
    else if (path.endsWith('/settings/property-groups')) body = { groups: [] }
    else if (path.endsWith('/workspace/members')) body = { data: [] }
    else if (path === `/api/v1/settings/properties/${propertyId}` || path.endsWith('/settings/properties')) {
      if (request.method() === 'POST' || request.method() === 'PATCH') {
        const values = request.postDataJSON() as Record<string, unknown>
        writes.push({ method: request.method(), body: values })
        property = { ...property, ...values }
        status = request.method() === 'POST' ? 201 : 200
        body = { property }
      } else if (path.endsWith(`/${propertyId}`)) body = { property }
      else if (url.searchParams.has('counts_only')) body = { activeCount: 1, archivedCount: 0 }
      else {
        const fieldType = url.searchParams.get('field_type')
        filters.push(fieldType)
        const properties = !fieldType || fieldType === property.field_type ? [property] : []
        body = { properties, meta: { page: 1, limit: 10, total: properties.length,
          totalPages: 1, activeCount: 1, archivedCount: 0 } }
      }
    } else { status = 404; body = { title: 'Not implemented in this browser test' } }
    await route.fulfill({ status, json: body })
  })
  return { writes, filters, setFailure(value: Failure) { failure = value } }
}

for (const failure of ['http', 'network'] as const) {
  test(`list catalog ${failure} failure disables the filter until Retry loads only server types`, async ({ page }) => {
    const flow = await setup(page, failure)
    await page.goto('/settings/properties?object_type=contact')
    const retry = page.getByRole('button', { name: 'Retry field types', exact: true })
    await expect(page.getByRole('alert').filter({ has: retry })).toBeVisible()
    const filter = page.getByRole('combobox').filter({ hasText: 'All field types' })
    await expect(filter).toBeDisabled()
    const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'Referral code', exact: true }) })
    await expect(row.getByText('single_line_text', { exact: true })).toBeVisible()
    await expect(row.getByText('Single-line text', { exact: true })).toHaveCount(0)

    flow.setFailure(null)
    await retry.click()
    await expect(filter).toBeEnabled()
    await expect(row.getByText('Server text', { exact: true })).toBeVisible()
    await filter.click()
    const options = page.getByRole('listbox').getByRole('option')
    await expect(options).toHaveText(['All field types', ...catalog.map(type => type.label)])
    await expect(page.getByRole('option', { name: 'Server rollup', exact: true })).toHaveAttribute('aria-disabled', 'true')
    await page.getByRole('option', { name: 'Server number', exact: true }).click()
    await expect.poll(() => flow.filters.at(-1)).toBe('number')
    expect(flow.writes).toHaveLength(0)
  })

  test(`create picker ${failure} failure is retryable even when the sidebar metadata request also fails`, async ({ page }) => {
    const flow = await setup(page, failure)
    await page.goto('/settings/properties?object_type=contact')
    await page.getByRole('button', { name: 'Create property', exact: true }).click()
    const sidebar = page.getByRole('dialog', { name: 'Create property', exact: true })
    await sidebar.getByRole('button', { name: 'Field type', exact: true }).click()
    const picker = sidebar.getByRole('combobox').filter({ hasText: 'Select field type' })
    await picker.click()
    const retry = page.getByRole('button', { name: 'Retry', exact: true })
    await expect(page.getByRole('alert').filter({ has: retry })).toBeVisible()
    await expect(page.getByText('No field type found.', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('listbox')).toHaveCount(0)

    flow.setFailure(null)
    await retry.click()
    await expect(page.getByRole('listbox').getByRole('option')).toHaveText(catalog.map(type => type.label))
    await expect(page.getByRole('option', { name: 'Server rollup', exact: true })).toHaveAttribute('aria-disabled', 'true')
    await page.getByRole('option', { name: 'Server number', exact: true }).click()
    await expect(sidebar.getByRole('combobox').filter({ hasText: 'Server number' })).toBeVisible()
    expect(flow.writes).toHaveLength(0)
  })
}

test('edit picker Retry restores the catalog and saving sends the selected server type', async ({ page }) => {
  const flow = await setup(page, 'http')
  await page.goto(`/settings/properties/${propertyId}/edit`)
  await page.getByRole('button', { name: 'Field Type', exact: true }).click()
  await page.getByRole('combobox').filter({ hasText: 'Select field type' }).click()
  const retry = page.getByRole('button', { name: 'Retry', exact: true })
  await expect(page.getByRole('alert').filter({ has: retry })).toBeVisible()
  flow.setFailure(null)
  await retry.click()
  await page.getByRole('option', { name: 'Server number', exact: true }).click()
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect.poll(() => flow.writes.length).toBe(1)
  expect(flow.writes[0].method).toBe('PATCH')
  expect(flow.writes[0].body.field_type).toBe('number')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
})

test('a read-only user can retry and filter the catalog while creation and saving stay disabled', async ({ page }) => {
  const flow = await setup(page, 'http', 'viewer')
  await page.goto('/settings/properties?object_type=contact')
  const retry = page.getByRole('button', { name: 'Retry field types', exact: true })
  await expect(retry).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Create property', exact: true })).toBeDisabled()
  flow.setFailure(null)
  await retry.click()
  const filter = page.getByRole('combobox').filter({ hasText: 'All field types' })
  await expect(filter).toBeEnabled()
  await filter.click()
  await page.getByRole('option', { name: 'Server number', exact: true }).click()
  await expect.poll(() => flow.filters.at(-1)).toBe('number')
  await page.goto(`/settings/properties/${propertyId}/edit`)
  await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeDisabled()
  expect(flow.writes).toHaveLength(0)
})
