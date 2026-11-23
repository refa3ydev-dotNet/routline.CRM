import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Real accounts and API; run only against an isolated QA database.
test.use({ viewport: { width: 1600, height: 960 }, navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

async function session(api: APIRequestContext, email: string, password: string) {
  const token = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  const response = await api.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(response.status()).toBe(200)
  const access = (await response.json()).data.access_token
  const me = (await (await api.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return {
    headers: { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id } as Record<string, string>,
    memberId: me.workspaces[0].member_id as string,
  }
}

async function patchView(api: APIRequestContext, headers: Record<string, string>, id: string, version: string, data: Record<string, unknown>) {
  const token = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  return api.patch(`/api/v1/saved-views/${id}`, {
    headers: { ...headers, 'X-CSRF-TOKEN': token, 'If-Match': `"${version}"` },
    data,
  })
}

async function switchLanguage(page: Page, language: 'ar' | 'en') {
  await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
  await page.getByRole('combobox', { name: language === 'ar' ? 'Language' : 'اللغة', exact: true }).click()
  await page.getByRole('option', { name: language === 'ar' ? 'العربية (Arabic)' : 'English (US)', exact: true }).click()
  const saved = page.waitForResponse(response => response.request().method() === 'PUT' && response.url().endsWith('/settings/profile'))
  await page.getByRole('button', { name: language === 'ar' ? 'Save All Changes' : 'حفظ جميع التغييرات', exact: true }).click()
  expect((await saved).status()).toBe(200)
  await expect(page.getByRole('heading', { name: language === 'ar' ? 'التفضيلات الشخصية' : 'Personal Preferences', exact: true })).toBeVisible()
}

test('saved deal views enforce recipient scope, live draft conflict safety, access revocation, and RTL localization', async ({ page, browser }) => {
  const ownerEmail = `d8-owner-${randomUUID()}@example.test`
  const password = `D8-${randomUUID()}!a1`
  const csrf = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const registered = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': csrf },
    data: { email: ownerEmail, password, first_name: 'D8', last_name: 'Owner', workspace_name: 'D8 Saved Views QA' },
  })
  expect(registered.status()).toBe(201)
  const { headers: ownerHeaders, memberId: ownerMemberId } = await session(page.request, ownerEmail, password)

  const memberEmail = `d8-member-${randomUUID()}@example.test`
  const memberRes = await page.request.post('/api/v1/settings/members', {
    headers: ownerHeaders,
    data: { name: 'Own Scope Reader', email: memberEmail, password, role: 'member' },
  })
  expect(memberRes.status()).toBe(201)
  const memberId = (await memberRes.json()).data.id as string

  const currentPerms = (await (await page.request.get('/api/v1/permissions/current', { headers: ownerHeaders })).json()).data
  const createdSet = await page.request.post('/api/v1/settings/permission-sets', {
    headers: ownerHeaders,
    data: {
      name: 'Own Deals Scope',
      description: '',
      catalog_version: 2,
      rules: [{ resource: 'deals', action: 'view', scope: 'own' }],
      members: [{ member_id: memberId, expected_permission_version: 0 }],
      expected_authorization_revision: currentPerms.authorization_revision,
    },
  })
  expect(createdSet.status()).toBe(201)

  expect((await page.request.post('/api/v1/deals', {
    headers: ownerHeaders,
    data: { title: 'Owner Strategic Deal', amount: 1000, currency: 'USD', owner_id: ownerMemberId },
  })).status()).toBe(201)
  expect((await page.request.post('/api/v1/deals', {
    headers: ownerHeaders,
    data: { title: 'Member Strategic Deal', amount: 200, currency: 'USD', owner_id: memberId },
  })).status()).toBe(201)

  // Owner creates a shared Workspace view in Table mode with a search filter.
  await page.goto('/deals', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Owner Strategic Deal', exact: true })).toBeVisible({ timeout: 90000 })
  await page.getByRole('button', { name: 'Board view', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Table view', exact: true }).click()
  await page.getByPlaceholder('Search deals...').fill('Strategic')
  await expect(page.getByRole('link', { name: 'Owner Strategic Deal', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Member Strategic Deal', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'New View', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('View name').fill('Strategic View')
  await dialog.getByLabel('Visibility').selectOption('workspace')
  const createdViewRes = page.waitForResponse(res => res.request().method() === 'POST' && res.url().endsWith('/api/v1/saved-views'))
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  const createdView = (await (await createdViewRes).json()).data as { id: string; version: string }
  await expect(dialog).toHaveCount(0)

  // Reload Owner page and verify the saved view persists and restores Table view + search filter.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByText('Strategic View', { exact: true }).click()
  await expect(page.getByPlaceholder('Search deals...')).toHaveValue('Strategic')
  await expect(page.getByRole('link', { name: 'Owner Strategic Deal', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Member Strategic Deal', exact: true })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('saved-view-owner-en.png') })

  // Separate browser context for Member with `deals:view = own`.
  const memberContext = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  try {
    await session(memberContext.request, memberEmail, password)
    const memberPage = await memberContext.newPage()
    await memberPage.goto('/deals', { waitUntil: 'domcontentloaded' })
    await expect(memberPage.getByText('Live updates are reconnecting.', { exact: true })).toHaveCount(0)
    await memberPage.getByText('Strategic View', { exact: true }).click()
    await expect(memberPage.getByPlaceholder('Search deals...')).toHaveValue('Strategic')
    await expect(memberPage.getByRole('link', { name: 'Member Strategic Deal', exact: true })).toBeVisible()
    await expect(memberPage.getByRole('link', { name: 'Owner Strategic Deal', exact: true })).toHaveCount(0)
    await expect(memberPage.getByRole('button', { name: 'Save as new', exact: true })).toBeVisible()
    await expect(memberPage.getByRole('button', { name: 'Save changes', exact: true })).toHaveCount(0)
    await expect(memberPage.getByRole('button', { name: 'Manage saved view', exact: true })).toHaveCount(0)

    // Member edits the filter locally (dirty draft), then Owner updates the shared view.
    await memberPage.getByPlaceholder('Search deals...').fill('Member Strategic')
    await expect(memberPage.getByText('Unsaved view changes', { exact: true })).toBeVisible()

    const latestDetail = (await (await page.request.get(`/api/v1/saved-views/${createdView.id}`, { headers: ownerHeaders })).json()).data
    const updatedByOwner = await patchView(page.request, ownerHeaders, createdView.id, latestDetail.version, {
      definition: {
        ...latestDetail.definition,
        filters: { ...latestDetail.definition.filters, q: 'Owner Updated' },
      },
    })
    expect(updatedByOwner.status()).toBe(200)
    const updatedData = (await updatedByOwner.json()).data as { version: string }

    // Member's dirty draft is preserved and conflict notice appears via live SignalR.
    await expect(memberPage.getByText('This view changed. Reload it or save your draft as a new view.', { exact: true })).toBeVisible()
    await expect(memberPage.getByPlaceholder('Search deals...')).toHaveValue('Member Strategic')

    // Member saves their draft as a private copy.
    await memberPage.getByRole('button', { name: 'Save as new', exact: true }).click()
    const memberDialog = memberPage.getByRole('dialog')
    await memberDialog.getByLabel('View name').fill('My Strategic Copy')
    await memberDialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(memberDialog).toHaveCount(0)
    await expect(memberPage.getByText('My Strategic Copy', { exact: true })).toBeVisible()

    // Switch back to Strategic View, reload its server state, then Owner makes it private -> Member immediately loses access and returns to All deals.
    await memberPage.getByText('Strategic View', { exact: true }).click()
    await expect(memberPage.getByPlaceholder('Search deals...')).toHaveValue('Member Strategic')
    await memberPage.getByRole('button', { name: 'Reload view', exact: true }).click()
    await expect(memberPage.getByPlaceholder('Search deals...')).toHaveValue('Owner Updated')
    const madePrivate = await patchView(page.request, ownerHeaders, createdView.id, updatedData.version, {
      visibility: 'private',
    })
    expect(madePrivate.status()).toBe(200)
    await expect(memberPage.getByText('Strategic View', { exact: true })).toHaveCount(0)
    await expect(memberPage.getByPlaceholder('Search deals...')).toHaveValue('')
  } finally {
    await memberContext.close()
  }

  // Arabic & RTL verification for Owner: stored view name stays unchanged, UI and dialog are RTL.
  await switchLanguage(page, 'ar')
  await page.goto('/deals', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main [lang="ar"][dir="rtl"]').first()).toBeVisible()
  await expect(page.getByText('Strategic View', { exact: true })).toBeVisible()
  await page.getByText('Strategic View', { exact: true }).click()
  await page.getByRole('button', { name: 'إدارة العرض المحفوظ', exact: true }).click()
  const arDialog = page.getByRole('dialog')
  await expect(arDialog).toHaveAttribute('dir', 'rtl')
  await expect(arDialog.getByText('نطاق المشاركة', { exact: true })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('saved-view-ar.png') })
  await arDialog.getByRole('button', { name: 'إلغاء', exact: true }).click()
})
