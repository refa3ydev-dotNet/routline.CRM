import { test, expect, type Page } from '@playwright/test'

const propertyId = '9769ea45-7491-4918-81be-3c07e35114f4'
const rulesPath = `/api/v1/settings/properties/${propertyId}/rules`

async function setup(page: Page, failure: 'http' | 'network' | null, role: 'owner' | 'viewer' = 'owner') {
  const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Rules test workspace',
    member_id: 'b81113d3-4cbe-461e-8295-3cb6422a0096', role }
  const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'rules@example.test',
    first_name: 'Rules', last_name: 'Test' }
  let persistedRules = {
    visibility: { show_in_forms: false },
    validation: { type: 'custom', unique_values: false, min_chars: null, max_chars: null,
      auto_remove_disallowed: false, regex: '^saved-[0-9]+$', invalid_message: 'Use a saved code', additional_message: '' },
    allowed_characters: 'all', allowed_spaces: 'all', case_sensitivity: 'none',
  }
  const writes: typeof persistedRules[] = []
  let reads = 0
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    let status = 200
    let body: unknown
    if (path === rulesPath) {
      if (request.method() === 'PATCH') {
        persistedRules = request.postDataJSON() as typeof persistedRules
        writes.push(structuredClone(persistedRules))
        body = { property: { id: propertyId } }
      } else {
        reads++
        if (failure === 'network') { await route.abort('failed'); return }
        status = failure ? 503 : 200
        body = failure ? { title: 'Rules temporarily unavailable' } : { rules: persistedRules }
      }
    } else if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token',
      expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace],
      active_workspace: workspace, profile_id: workspace.member_id, role } }
    else if (path === `/api/v1/settings/properties/${propertyId}`) body = { property: {
      id: propertyId, object_type: 'contact', name: 'referral_code', label: 'Referral code',
      field_type: 'single_line_text', group_name: null, description: '', is_required: false,
      is_archived: false, show_in_forms: false, created_by: 'Rules Test', options: [],
    } }
    else if (path.endsWith('/settings/properties')) body = { activeCount: 1, archivedCount: 0 }
    else if (path.endsWith('/settings/property-groups')) body = { groups: [] }
    else if (path.endsWith('/workspace/members')) body = { data: [] }
    else { status = 404; body = { title: 'Not implemented in this browser test' } }
    await route.fulfill({ status, json: body })
  })
  return {
    writes,
    get reads() { return reads },
    get persistedRules() { return persistedRules },
    setFailure(value: typeof failure) { failure = value },
  }
}

async function openRules(page: Page) {
  await page.goto(`/settings/properties/${propertyId}/edit`)
  await page.getByRole('button', { name: 'Rules', exact: true }).click()
}

for (const failure of ['http', 'network'] as const) {
  test(`rules ${failure} load failure blocks editing until retry restores the saved rules`, async ({ page }) => {
    const flow = await setup(page, failure)
    await openRules(page)
    const retry = page.getByRole('button', { name: 'Retry loading rules', exact: true })
    await expect(page.getByRole('alert').filter({ has: retry })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save rules', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Reset to default', exact: true })).toHaveCount(0)
    expect(flow.writes).toHaveLength(0)
    expect(flow.persistedRules.validation.regex).toBe('^saved-[0-9]+$')

    flow.setFailure(null)
    await retry.click()
    const regex = page.getByPlaceholder('Add your regex expression here.')
    await expect(regex).toHaveValue('^saved-[0-9]+$')
    await expect(page.getByLabel('Show property in forms and chatflows')).not.toBeChecked()
    await regex.fill('^discarded$')
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(regex).toHaveValue('^saved-[0-9]+$')
    expect(flow.writes).toHaveLength(0)

    await regex.fill('^updated-[0-9]+$')
    const readsBeforeSave = flow.reads
    await page.getByRole('button', { name: 'Save rules', exact: true }).click()
    await expect.poll(() => flow.reads).toBeGreaterThan(readsBeforeSave)
    await expect(regex).toHaveValue('^updated-[0-9]+$')
    expect(flow.writes).toHaveLength(1)
    expect(flow.writes[0].visibility.show_in_forms).toBe(false)
    expect(flow.writes[0].validation.regex).toBe('^updated-[0-9]+$')
  })
}

test('a failed reload after saving cannot expose defaults or allow another write', async ({ page }) => {
  const flow = await setup(page, null)
  await openRules(page)
  const regex = page.getByPlaceholder('Add your regex expression here.')
  await expect(regex).toHaveValue('^saved-[0-9]+$')
  await regex.fill('^kept-[0-9]+$')
  flow.setFailure('http')
  await page.getByRole('button', { name: 'Save rules', exact: true }).click()
  await expect(page.getByRole('alert').filter({ has: page.getByRole('button', { name: 'Retry loading rules', exact: true }) })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save rules', exact: true })).toHaveCount(0)
  expect(flow.writes).toHaveLength(1)
  expect(flow.persistedRules.validation.regex).toBe('^kept-[0-9]+$')
  flow.setFailure(null)
  await page.getByRole('button', { name: 'Retry loading rules', exact: true }).click()
  await expect(regex).toHaveValue('^kept-[0-9]+$')
  await regex.fill('^discarded$')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(regex).toHaveValue('^kept-[0-9]+$')
  expect(flow.writes).toHaveLength(1)
})

test('a read-only user can retry loading rules without gaining write access', async ({ page }) => {
  const flow = await setup(page, 'http', 'viewer')
  await openRules(page)
  const retry = page.getByRole('button', { name: 'Retry loading rules', exact: true })
  await expect(retry).toBeEnabled()
  flow.setFailure(null)
  await retry.click()
  const regex = page.getByPlaceholder('Add your regex expression here.')
  await expect(regex).toHaveValue('^saved-[0-9]+$')
  await expect(regex).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Save rules', exact: true })).toBeDisabled()
  expect(flow.writes).toHaveLength(0)
})
