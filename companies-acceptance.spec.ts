import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Real accounts and API; run only through playwright.real.config.ts against the isolated TestServer.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

type Headers = Record<string, string>
type Row = { id: string; version: string; [key: string]: unknown }

async function session(api: APIRequestContext, email: string, password: string): Promise<Headers> {
  const token = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  const login = await api.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(login.status()).toBe(200)
  const access = (await login.json()).data.access_token
  const me = (await (await api.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id }
}

async function owner(page: Page, prefix = 'c10'): Promise<Headers> {
  const email = `${prefix}-${randomUUID()}@example.test`, password = `C10-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token },
    data: { email, password, first_name: 'C10', last_name: 'Owner', workspace_name: `${prefix} isolated QA`, accepted_terms: true },
  })
  expect(created.status()).toBe(201)
  return session(page.request, email, password)
}

async function create(api: APIRequestContext, headers: Headers, path: string, data: object): Promise<Row> {
  const response = await api.post(`/api/v1${path}`, { headers, data })
  expect(response.status(), await response.text()).toBe(201)
  return (await response.json()).data
}

async function read(api: APIRequestContext, headers: Headers, path: string) {
  const response = await api.get(`/api/v1${path}`, { headers })
  expect(response.status(), await response.text()).toBe(200)
  return (await response.json()).data
}

async function addMember(
  api: APIRequestContext,
  headers: Headers,
  name: string,
  role: 'member' | 'admin' | 'viewer' = 'member',
) {
  const email = `m-${randomUUID()}@example.test`, password = `C10-${randomUUID()}!a1`
  const created = await api.post('/api/v1/settings/members', {
    headers,
    data: { name, email, password, role },
  })
  expect(created.status(), await created.text()).toBe(201)
  return { id: (await created.json()).data.id as string, name, email, password }
}

async function assignPermissionSet(
  api: APIRequestContext,
  headers: Headers,
  name: string,
  memberId: string,
  rules: Array<{ resource: string; action: string; scope: string }>,
) {
  const revision = (await read(api, headers, '/permissions/current')).authorization_revision
  const catalog = (await read(api, headers, '/settings/permission-catalog')).catalog_version
  const assigned = await api.post('/api/v1/settings/permission-sets', {
    headers,
    data: {
      name: `${name} ${randomUUID()}`,
      description: '',
      catalog_version: catalog,
      rules,
      members: [{ member_id: memberId, expected_permission_version: 0 }],
      expected_authorization_revision: revision,
    },
  })
  expect(assigned.status(), await assigned.text()).toBe(201)
}

const ENGLISH_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'ابريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'اغسطس', 'سبتمبر', 'أكتوبر', 'اكتوبر', 'نوفمبر', 'ديسمبر',
]

test('1. Arabic create, search normalization, and read-back', async ({ page }) => {
  const headers = await owner(page, 'c10-ar')

  // Switch the owner account language to Arabic.
  const profile = await page.request.put('/api/v1/settings/profile', {
    headers,
    data: { first_name: 'C10', last_name: 'Owner', phone_number: null, language: 'ar', date_format: 'us', phone_country: 'us' },
  })
  expect(profile.status(), await profile.text()).toBe(200)

  // Include `phone` in the workspace's company create form layout so name, employees, and phone are all entered via UI.
  const layout = await read(page.request, headers, '/settings/form-layouts?object_type=company')
  const existingGroups: Array<{ id: string; required: boolean }> = (layout.groups as Array<{ id: string; required: boolean }>)
    .map(g => ({ id: g.id, required: Boolean(g.required) }))
  if (!existingGroups.some(g => g.id === 'phone')) {
    existingGroups.push({ id: 'phone', required: false })
    const savedLayout = await page.request.put('/api/v1/settings/form-layouts', {
      headers,
      data: { object_type: 'company', groups: existingGroups, version: layout.version },
    })
    expect(savedLayout.status(), await savedLayout.text()).toBe(200)
  }

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  const root = page.locator('main [lang][dir]').first()
  await expect(root).toHaveAttribute('lang', 'ar', { timeout: 60000 })
  await expect(root).toHaveAttribute('dir', 'rtl')

  // Create the company through the UI using Arabic diacritics, Arabic-Indic digits, and a + phone number.
  await page.getByRole('button', { name: 'إضافة شركات', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAttribute('dir', 'rtl')

  await dialog.locator('#name').fill('شركة النُّور للتجارة')
  await dialog.locator('#employees').fill('١٢٣')
  await dialog.locator('#phone').fill('+٢٠١٠٠٠٠٠٠٠٠٠')
  await dialog.locator('button[type="submit"]').click()

  await expect(dialog).toHaveCount(0, { timeout: 30000 })
  await expect(page.getByRole('link', { name: 'شركة النُّور للتجارة', exact: true })).toBeVisible({ timeout: 30000 })

  // Reload and verify persisted values through the API.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'شركة النُّور للتجارة', exact: true })).toBeVisible({ timeout: 60000 })
  const list = (await read(page.request, headers, '/companies?limit=50')) as Array<{
    id: string; name: string; employee_count?: number | null; phone?: string | null
  }>
  const created = list.find(c => c.name === 'شركة النُّور للتجارة')
  expect(created).toBeTruthy()
  expect(created!.name).toBe('شركة النُّور للتجارة')
  expect(created!.employee_count).toBe(123)
  expect(created!.phone).toBe('+201000000000')

  // Search without diacritics finds the company with diacritics.
  const search = page.getByPlaceholder('ابحث في الشركات...')
  await search.fill('النور')
  await expect(page.getByRole('link', { name: 'شركة النُّور للتجارة', exact: true })).toBeVisible()

  // Seed alef-hamza and ha/teh-marbuta companies and verify Arabic search folding rules.
  await create(page.request, headers, '/companies', { name: 'أحمد للتجارة' })
  await create(page.request, headers, '/companies', { name: 'مكتبه الامل' })

  await search.fill('احمد')
  await expect(page.getByRole('link', { name: 'أحمد للتجارة', exact: true })).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('link', { name: 'مكتبه الامل', exact: true })).toHaveCount(0)

  await search.fill('مكتبة')
  await expect(page.getByRole('heading', { name: 'لا توجد شركات مطابقة', exact: true })).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('link', { name: 'مكتبه الامل', exact: true })).toHaveCount(0)
})

test('2. Bulk delete with partial failure keeps linked row selected and reports failure reason', async ({ page }) => {
  const headers = await owner(page, 'c10-bulk-del')
  const free1 = await create(page.request, headers, '/companies', { name: 'Bulk Delete Free 1' })
  const free2 = await create(page.request, headers, '/companies', { name: 'Bulk Delete Free 2' })
  const linked = await create(page.request, headers, '/companies', { name: 'Bulk Delete Linked' })
  await create(page.request, headers, '/contacts', {
    first_name: 'Linked',
    last_name: 'Contact',
    email: `linked-${randomUUID()}@example.test`,
    company_id: linked.id,
  })

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Bulk Delete Linked', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('link', { name: 'Bulk Delete Free 1', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Bulk Delete Free 2', exact: true })).toBeVisible()

  // Select all 3 companies and trigger bulk delete.
  await page.getByRole('checkbox', { name: 'Select all', exact: true }).click()
  const toolbar = page.getByRole('toolbar', { name: 'Bulk actions' })
  await expect(toolbar).toContainText('3 compan')
  await toolbar.getByRole('button', { name: 'Delete', exact: true }).click()

  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: /Delete 3/ }).click()

  // Toast reports partial deletion with the failure reason.
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: /Deleted 2, failed 1/i })
  await expect(toast).toBeVisible({ timeout: 30000 })
  await expect(toast).toContainText(/conflict|in use/i)

  // The 2 unlinked companies are gone; the linked one remains and stays selected.
  await expect(page.getByRole('link', { name: 'Bulk Delete Free 1', exact: true })).toHaveCount(0, { timeout: 30000 })
  await expect(page.getByRole('link', { name: 'Bulk Delete Free 2', exact: true })).toHaveCount(0)
  const linkedRow = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'Bulk Delete Linked', exact: true }) })
  await expect(linkedRow).toBeVisible()
  await expect(linkedRow.getByRole('checkbox', { name: 'Select row' })).toBeChecked()
  await expect(toolbar).toContainText('1 company selected')

  // Verify on the server that only the linked company survived.
  const remaining = (await read(page.request, headers, '/companies?limit=50')) as Array<{ id: string }>
  expect(remaining.map(c => c.id)).toEqual([linked.id])
  expect(remaining.some(c => c.id === free1.id || c.id === free2.id)).toBe(false)
})

test('3. Bulk create task creates one task per selected company', async ({ page }) => {
  const headers = await owner(page, 'c10-bulk-task')
  const companyA = await create(page.request, headers, '/companies', { name: 'Bulk Task Co A' })
  const companyB = await create(page.request, headers, '/companies', { name: 'Bulk Task Co B' })

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Bulk Task Co A', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('link', { name: 'Bulk Task Co B', exact: true })).toBeVisible()

  await page.getByRole('checkbox', { name: 'Select all', exact: true }).click()
  const toolbar = page.getByRole('toolbar', { name: 'Bulk actions' })
  await toolbar.getByRole('button', { name: 'Create Task', exact: true }).click()

  const taskTitle = `Quarterly review ${randomUUID().slice(0, 8)}`
  const titleInput = page.locator('#task-title')
  await expect(titleInput).toBeVisible({ timeout: 30000 })
  await titleInput.fill(taskTitle)
  await page.getByRole('button', { name: 'Create', exact: true }).click()

  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Created 2 tasks' })).toBeVisible({ timeout: 30000 })

  // Verify via API that each selected company has exactly one task with that title.
  for (const company of [companyA, companyB]) {
    const tasks = (await read(page.request, headers, `/tasks?company_id=${company.id}&limit=50`)) as Array<{ title: string }>
    const matching = tasks.filter(t => t.title === taskTitle)
    expect(matching).toHaveLength(1)
  }
})

test('4. Bulk assign owner updates both selected companies on the server', async ({ page }) => {
  const headers = await owner(page, 'c10-bulk-assign')
  const second = await addMember(page.request, headers, 'Casey Assignee', 'member')
  const companyA = await create(page.request, headers, '/companies', { name: 'Bulk Assign Co A' })
  const companyB = await create(page.request, headers, '/companies', { name: 'Bulk Assign Co B' })

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Bulk Assign Co A', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('link', { name: 'Bulk Assign Co B', exact: true })).toBeVisible()

  await page.getByRole('checkbox', { name: 'Select all', exact: true }).click()
  const toolbar = page.getByRole('toolbar', { name: 'Bulk actions' })
  await toolbar.getByRole('button', { name: 'Assign', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Casey Assignee', exact: true }).click()

  await expect(
    page.locator('[data-sonner-toast]').filter({ hasText: 'Assigned 2 companies to Casey Assignee' }),
  ).toBeVisible({ timeout: 30000 })

  for (const company of [companyA, companyB]) {
    await expect.poll(async () => (await read(page.request, headers, `/companies/${company.id}`)).owner_id).toBe(second.id)
  }
})

test('5. C9 More filters: Number of associated deals filters correctly and disables without deals:view', async ({ page, browser }) => {
  const headers = await owner(page, 'c10-c9')
  const companyA = await create(page.request, headers, '/companies', { name: 'Deals Filter Co A' })
  await create(page.request, headers, '/companies', { name: 'Deals Filter Co B' })

  // Discover default pipeline and stages to seed 2 deals on A (at least one open).
  const pipelines = (await read(page.request, headers, '/pipelines')) as Array<{ id: string; is_default?: boolean }>
  const defaultPipeline = pipelines.find(p => p.is_default) ?? pipelines[0]
  const stages = (await read(page.request, headers, `/pipeline-stages?pipeline_id=${defaultPipeline.id}`)) as Array<{
    id: string; name: string; stage_category?: string; is_closed?: boolean; is_won?: boolean
  }>
  const openStage = stages.find(s => s.stage_category === 'open' || (!s.is_closed && !s.is_won)) ?? stages[0]
  const closedStage = stages.find(s => s.id !== openStage.id && (s.stage_category === 'won' || s.is_won || s.is_closed))
    ?? stages[stages.length - 1]
    ?? openStage

  await create(page.request, headers, '/deals', {
    title: 'Open Deal 1',
    amount: 5000,
    currency: 'USD',
    company_id: companyA.id,
    pipeline_id: defaultPipeline.id,
    stage_id: openStage.id,
  })
  await create(page.request, headers, '/deals', {
    title: 'Second Deal 2',
    amount: 2500,
    currency: 'USD',
    company_id: companyA.id,
    pipeline_id: defaultPipeline.id,
    stage_id: closedStage.id,
  })
  await create(page.request, headers, '/calls', {
    title: 'Discovery Call A',
    company_id: companyA.id,
    call_direction: 'outbound',
    call_outcome: 'connected',
  })

  // Owner filters by "Number of associated deals" >= 1 -> only Company A is shown.
  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Deals Filter Co A', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('link', { name: 'Deals Filter Co B', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'More', exact: true }).click()
  const moreSearch = page.getByPlaceholder('Search', { exact: true })
  await moreSearch.fill('Number of associated deals')
  await page.getByRole('button', { name: /Number of associated deals/i }).click()

  // Open the newly pinned quick filter chip and set minimum = 1.
  await page.getByRole('button', { name: /Number of associated deals/i }).click()
  await page.getByPlaceholder('Min', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()

  await expect(page.getByRole('link', { name: 'Deals Filter Co A', exact: true })).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('link', { name: 'Deals Filter Co B', exact: true })).toHaveCount(0, { timeout: 30000 })

  // Second member without `deals:view` sees deal filters disabled with the permission reason.
  const noDeals = await addMember(page.request, headers, 'No Deals Member', 'member')
  await assignPermissionSet(page.request, headers, 'Companies Without Deals', noDeals.id, [
    { resource: 'companies', action: 'view', scope: 'all' },
  ])

  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  try {
    await session(context.request, noDeals.email, noDeals.password)
    const memberPage = await context.newPage()
    await memberPage.goto('/companies', { waitUntil: 'domcontentloaded' })
    await expect(memberPage.getByRole('link', { name: 'Deals Filter Co A', exact: true })).toBeVisible({ timeout: 60000 })

    await memberPage.getByRole('button', { name: 'More', exact: true }).click()
    await memberPage.getByPlaceholder('Search', { exact: true }).fill('Number of associated deals')
    const disabledFilter = memberPage.locator('button', { hasText: /Number of associated deals/i }).first()
    await expect(disabledFilter).toBeVisible()
    await expect(disabledFilter).toBeDisabled()
    await expect(disabledFilter).toContainText('Requires permission to view deals.')
  } finally {
    await context.close()
  }
})

test('6. C3 audit loads for a member with companies:view and no contacts:view', async ({ page, browser }) => {
  const headers = await owner(page, 'c10-c3-audit')
  const company = await create(page.request, headers, '/companies', { name: 'Audit Isolated Co', industry: 'Retail' })
  const updated = await page.request.patch(`/api/v1/companies/${company.id}`, {
    headers: { ...headers, 'If-Match': `"${company.version}"` },
    data: { industry: 'Logistics' },
  })
  expect(updated.status(), await updated.text()).toBe(200)

  const member = await addMember(page.request, headers, 'Companies Only Member', 'member')
  await assignPermissionSet(page.request, headers, 'Companies Only No Contacts', member.id, [
    { resource: 'companies', action: 'view', scope: 'all' },
  ])

  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  try {
    const memberHeaders = await session(context.request, member.email, member.password)

    // Direct audit-log request returns 200 without contacts:view.
    const auditRes = await context.request.get(
      `/api/v1/audit-log?record_id=${company.id}&record_type=company`,
      { headers: memberHeaders },
    )
    expect(auditRes.status(), await auditRes.text()).toBe(200)

    const memberPage = await context.newPage()
    const failedAuditCalls: number[] = []
    memberPage.on('response', res => {
      if (res.url().includes('/api/v1/audit-log') && res.status() >= 400) failedAuditCalls.push(res.status())
    })

    await memberPage.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
    await expect(memberPage.getByRole('heading', { name: 'Audit Isolated Co' })).toBeVisible({ timeout: 60000 })

    // History/audit area renders cleanly with no error banner or error toast.
    await expect(memberPage.getByRole('heading', { name: 'History', exact: true })).toBeVisible()
    await memberPage.getByRole('button', { name: /^Changes\s*\(\d+\)/ }).click()
    await expect(memberPage.getByText('Changes could not be loaded.', { exact: false })).toHaveCount(0)
    await expect(memberPage.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(0)
    expect(failedAuditCalls).toEqual([])

    // Property history dialog also opens without error.
    await memberPage.getByRole('button', { name: 'More actions' }).first().click()
    await memberPage.getByRole('menuitem', { name: 'View property history' }).click()
    const historyDialog = memberPage.getByRole('dialog')
    await expect(historyDialog).toBeVisible()
    await expect(historyDialog).toContainText('Logistics')
    await expect(historyDialog.getByText('Could not load history')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('7. Owner sort keeps unassigned companies last in both ascending and descending directions', async ({ page }) => {
  const headers = await owner(page, 'c10-sort')
  const zed = await addMember(page.request, headers, 'Zed Last', 'member')
  const adam = await addMember(page.request, headers, 'adam First', 'member')

  await create(page.request, headers, '/companies', { name: 'Sort Co Zed', owner_id: zed.id })
  await create(page.request, headers, '/companies', { name: 'Sort Co Adam', owner_id: adam.id })
  await create(page.request, headers, '/companies', { name: 'Sort Co Unassigned', owner_id: null })

  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'Sort Co Zed', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('link', { name: 'Sort Co Adam', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sort Co Unassigned', exact: true })).toBeVisible()

  const rowOrder = async () =>
    page.locator('tbody tr').evaluateAll(rows =>
      rows.map(r => r.querySelector('a[href^="/companies/"]')?.textContent?.trim() ?? ''),
    )

  const ownerHeader = page.getByRole('columnheader', { name: 'Company owner' }).locator('div.cursor-pointer').first()

  // First click sorts ascending (adam before Zed, unassigned last).
  await ownerHeader.click()
  await expect.poll(rowOrder, { timeout: 30000 }).toEqual(['Sort Co Adam', 'Sort Co Zed', 'Sort Co Unassigned'])

  // Second click sorts descending (Zed before adam, unassigned still last).
  await ownerHeader.click()
  await expect.poll(rowOrder, { timeout: 30000 }).toEqual(['Sort Co Zed', 'Sort Co Adam', 'Sort Co Unassigned'])
})

test('8. Arabic Note and Task editors on the company page are RTL with Arabic buttons and Arabic calendar months', async ({ page }) => {
  const headers = await owner(page, 'c10-ar-editors')
  const profile = await page.request.put('/api/v1/settings/profile', {
    headers,
    data: { first_name: 'C10', last_name: 'Owner', phone_number: null, language: 'ar', date_format: 'us', phone_country: 'us' },
  })
  expect(profile.status(), await profile.text()).toBe(200)

  const company = await create(page.request, headers, '/companies', { name: 'شركة المحررات العربية' })
  await page.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
  const root = page.locator('main [lang][dir]').first()
  await expect(root).toHaveAttribute('lang', 'ar', { timeout: 60000 })
  await expect(root).toHaveAttribute('dir', 'rtl')

  // 1) Note editor
  await page.getByRole('button', { name: 'الملاحظات', exact: true }).click()
  await expect(page.getByRole('button', { name: 'إنشاء ملاحظة', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'إلغاء', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'إلغاء', exact: true }).click()

  // 2) Task editor + its date picker month names in Arabic
  await page.getByRole('button', { name: 'المهام', exact: true }).click()
  await expect(page.getByRole('button', { name: 'حفظ', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'إلغاء', exact: true }).first()).toBeVisible()

  const dueDateTrigger = page.locator('[role="button"]').filter({ hasText: /\d{2}\/\d{2}\/\d{4}/ }).first()
  await expect(dueDateTrigger).toBeVisible()
  await dueDateTrigger.click()
  const calendarPopover = page.locator('[data-slot="popover-content"]').last()
  await expect(calendarPopover).toBeVisible()
  await expect(calendarPopover).toHaveAttribute('dir', 'rtl')
  const calendarText = (await calendarPopover.textContent()) ?? ''
  expect(ARABIC_MONTHS.some(m => calendarText.includes(m)), `Expected Arabic month name in calendar, got: ${calendarText}`).toBe(true)
  for (const eng of ENGLISH_MONTHS) {
    expect(calendarText, `Unexpected English month ${eng} in Arabic calendar`).not.toContain(eng)
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'إلغاء', exact: true }).first().click()
})

test('9. a company page opens the Call editor in Arabic and logs a call', async ({ page }) => {
  const headers = await owner(page, 'c10-ar-editors')
  const profile = await page.request.put('/api/v1/settings/profile', {
    headers,
    data: { first_name: 'C10', last_name: 'Owner', phone_number: null, language: 'ar', date_format: 'us', phone_country: 'us' },
  })
  expect(profile.status(), await profile.text()).toBe(200)

  const company = await create(page.request, headers, '/companies', { name: 'شركة المحررات العربية' })
  await page.goto(`/companies/${company.id}`, { waitUntil: 'domcontentloaded' })
  const root = page.locator('main [lang][dir]').first()
  await expect(root).toHaveAttribute('lang', 'ar', { timeout: 60000 })
  await expect(root).toHaveAttribute('dir', 'rtl')

  // 3) Call editor on the company page
  // The Calls card lives on the rail's Related tab.
  await page.getByRole('button', { name: /^(مرتبط|ذات الصلة)/ }).click()
  const callTrigger = page.getByRole('button', { name: 'تسجيل مكالمة', exact: true }).first()
  await expect(callTrigger, 'Expected a Call editor trigger on the company detail page').toBeVisible()
  await callTrigger.click()
  const callDialog = page.getByRole('dialog')
  await expect(callDialog).toBeVisible()
  await expect(callDialog).toHaveAttribute('dir', 'rtl')
  await expect(callDialog.getByRole('button', { name: 'تسجيل مكالمة', exact: true })).toBeVisible()
  await expect(callDialog.getByRole('button', { name: 'إلغاء', exact: true })).toBeVisible()

  // Saving links the call to this company and the Calls card shows it after the page reloads its data.
  const callResponse = page.waitForResponse(r => r.url().includes('/api/v1/calls') && r.request().method() === 'POST')
  await callDialog.getByRole('button', { name: 'تسجيل مكالمة', exact: true }).click()
  expect((await callResponse).status()).toBe(201)
  await expect(callDialog).toBeHidden()
  const calls = await read(page.request, headers, `/calls?company_id=${company.id}`)
  expect(Array.isArray(calls) ? calls.length : calls.items?.length ?? 0).toBeGreaterThanOrEqual(1)
})
