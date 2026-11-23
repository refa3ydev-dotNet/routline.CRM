import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

// Run against the real API with an isolated database. Accounts and data belong only to this run.
// For Next dev, place its floating indicator on the right so it does not cover RTL sheet buttons.
test.use({ viewport: { width: 1700, height: 1000 }, navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus)
    await page.screenshot({ path: info.outputPath('failure.png') })
})

async function setup(page: Page) {
  const api = page.request
  const csrf = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  const email = `d6-${randomUUID()}@example.test`
  const password = `D6-${randomUUID()}!a1`
  const registration = await api.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': csrf },
    data: { email, password, first_name: 'D6', last_name: 'Owner', workspace_name: 'D6 isolated workspace' },
  })
  expect(registration.status()).toBe(201)
  const login = await api.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': csrf }, data: { email, password } })
  expect(login.status()).toBe(200)
  const headers: Record<string, string> = { Authorization: `Bearer ${(await login.json()).data.access_token}`, 'X-CSRF-TOKEN': csrf }
  const me = (await (await api.get('/api/v1/auth/me', { headers })).json()).data
  headers['X-Workspace-Id'] = me.workspaces[0].id
  const pipelines = (await (await api.get('/api/v1/pipelines', { headers })).json()).pipelines
  const pipeline = pipelines.find((item: { is_default: boolean }) => item.is_default) ?? pipelines[0]
  const stages: Array<{ id: string; code: string; name: string }> = (await (await api.get(`/api/v1/pipeline-stages?pipeline_id=${pipeline.id}`, { headers })).json()).stages
  const source = stages.find(stage => stage.code === 'new')!
  const target = stages.find(stage => stage.code === 'qualified')!
  const response = await api.post('/api/v1/deals', { headers, data: {
    title: 'D6 Custom Title', pipeline_id: pipeline.id, stage_id: source.id, amount: 1250, currency: 'EUR',
  } })
  expect(response.status()).toBe(201)
  return { headers, pipeline, source, target }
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

test('persisted Arabic language supports deal tabs, filters, RTL drag, creation, preview and bulk UI', async ({ page }) => {
  const { pipeline, source, target } = await setup(page)
  page.on('pageerror', error => console.error(error.message))
  page.on('console', message => {
    if (message.type() === 'error' || message.type() === 'warning') console.error(message.text())
  })
  await page.goto('/deals', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Deals', exact: true })).toBeVisible()
  await expect(page.locator('main [lang="en"][dir="ltr"]').first()).toBeVisible()
  await switchLanguage(page, 'ar')
  await page.goto('/deals', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main [lang="ar"][dir="rtl"]').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'الصفقات', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'D6 Custom Title', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: pipeline.name, exact: true })).toBeVisible()

  const mineQuery = page.waitForResponse(response => response.url().includes('/deals/board?') && new URL(response.url()).searchParams.get('base_view') === 'mine')
  await page.getByText('صفقاتي', { exact: true }).click()
  expect((await mineQuery).status()).toBe(200)
  await page.getByText('كل الصفقات', { exact: true }).click()
  await expect(page.getByRole('link', { name: 'D6 Custom Title', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'مرحلة الصفقة', exact: true }).click()
  const popover = page.locator('[data-slot="popover-content"]')
  await expect(popover).toHaveAttribute('dir', 'rtl')
  const filtered = page.waitForResponse(response => response.url().includes('/deals/board?') && new URL(response.url()).searchParams.get('stage_ids') === source.id)
  await popover.getByText('جديدة', { exact: true }).click()
  expect((await filtered).status()).toBe(200)
  await page.keyboard.press('Escape')
  await page.locator('main').getByRole('button', { name: 'مسح الكل', exact: true }).click()
  await expect(page.getByRole('link', { name: 'D6 Custom Title', exact: true })).toBeVisible()

  const columns = page.locator('[class~="group/column"]')
  const newColumn = columns.filter({ has: page.getByText('جديدة', { exact: true }) })
  const qualifiedColumn = columns.filter({ has: page.getByText('مؤهلة', { exact: true }) })
  const sourceBox = await newColumn.boundingBox()
  const targetBox = await qualifiedColumn.boundingBox()
  expect(sourceBox!.x).toBeGreaterThan(targetBox!.x)
  const card = newColumn.locator('.board-card').first()
  const box = await card.boundingBox()
  const moved = page.waitForResponse(response => response.url().endsWith('/move-stage') && response.request().method() === 'POST')
  await page.mouse.move(box!.x + box!.width / 2, box!.y + 65)
  await page.mouse.down()
  await page.mouse.move(box!.x + box!.width / 2 + 12, box!.y + 70, { steps: 3 })
  await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + 115, { steps: 30 })
  await page.mouse.up()
  const moveResponse = await moved
  expect(moveResponse.status()).toBe(200)
  expect(moveResponse.request().postDataJSON()).toMatchObject({ stage_id: target.id })
  await expect(qualifiedColumn.getByRole('link', { name: 'D6 Custom Title', exact: true })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('board-ar.png') })
  const boardScroller = columns.first().locator('..').locator('..')
  await columns.last().scrollIntoViewIfNeeded()
  expect(await boardScroller.evaluate(element => element.scrollLeft)).toBeLessThan(0)
  await columns.first().scrollIntoViewIfNeeded()

  await page.getByRole('button', { name: 'إضافة صفقات', exact: true }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toHaveAttribute('dir', 'rtl')
  await page.screenshot({ path: test.info().outputPath('create-empty-ar.png') })
  await sheet.getByRole('button', { name: 'إنشاء', exact: true }).click()
  await expect(sheet.getByText('اسم الصفقة مطلوب', { exact: true })).toBeVisible()
  await sheet.getByLabel(/^اسم الصفقة/).fill('صفقة D6 عربية')
  await sheet.getByLabel(/^مرحلة الصفقة/).click()
  await expect(popover).toHaveAttribute('dir', 'rtl')
  await page.getByRole('option', { name: 'جديدة', exact: true }).click()
  await sheet.getByLabel('المبلغ', { exact: true }).fill('2500')
  await sheet.getByLabel('تاريخ الإغلاق', { exact: true }).click()
  await expect(popover).toHaveAttribute('dir', 'rtl')
  await page.keyboard.press('Escape')
  await sheet.getByLabel('نوع الصفقة', { exact: true }).click()
  await expect(page.getByRole('listbox')).toHaveAttribute('dir', 'rtl')
  await page.getByRole('option', { name: 'أعمال جديدة', exact: true }).click()
  await sheet.getByLabel('الأولوية', { exact: true }).click()
  await page.getByRole('option', { name: '🔴 عالية', exact: true }).click()
  await page.screenshot({ path: test.info().outputPath('create-ar.png') })
  const created = page.waitForResponse(response => response.url().endsWith('/api/v1/deals') && response.request().method() === 'POST')
  await sheet.getByRole('button', { name: 'إنشاء', exact: true }).click()
  const createdResponse = await created
  expect(createdResponse.status()).toBe(201)
  expect(createdResponse.request().postDataJSON()).toMatchObject({
    pipeline_id: pipeline.id, stage_id: source.id, stage: 'new', title: 'صفقة D6 عربية', deal_type: 'New Business', priority: 'High',
  })
  await expect(sheet).not.toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('link', { name: 'صفقة D6 عربية', exact: true })).toBeVisible()
  await expect(page.locator('main [lang="ar"][dir="rtl"]').first()).toBeVisible()

  // Table selection opens the shared bulk UI with the same Arabic context.
  await page.getByRole('button', { name: 'عرض اللوحة', exact: true }).click()
  await page.getByRole('menuitem', { name: 'عرض الجدول', exact: true }).click()
  const row = page.getByRole('row').filter({ has: page.getByRole('link', { name: 'D6 Custom Title', exact: true }) })
  expect((await row.locator('td').nth(0).boundingBox())!.x).toBeGreaterThan((await row.locator('td').nth(1).boundingBox())!.x)
  await page.screenshot({ path: test.info().outputPath('table-ar.png') })
  await row.getByRole('button', { name: 'معاينة جانبية', exact: true }).click()
  await expect(page.getByText('المعلومات الأساسية', { exact: true })).toBeVisible()
  await expect(page.getByText('€', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'إغلاق المعاينة', exact: true }).click()
  await row.getByRole('button', { name: 'سجل الخصيصة', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('dialog').getByText('القيمة الجديدة', { exact: true })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'إغلاق', exact: true }).click()
  await page.getByRole('checkbox', { name: 'تحديد الكل', exact: true }).click()
  await expect(page.getByText('تم تحديد 2', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'تعديل', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('dialog').getByText('تعديل السجلات المحددة (2)', { exact: true })).toBeVisible()
  await page.getByRole('dialog').locator('[data-slot="select-trigger"]').first().click()
  await expect(page.getByRole('listbox')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('option', { name: 'جديدة', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByRole('button', { name: 'إلغاء', exact: true }).click()

  await page.getByRole('button', { name: 'تصدير', exact: true }).first().click()
  await expect(page.getByRole('dialog')).toHaveAttribute('dir', 'rtl')
  const exportButton = page.getByRole('dialog').getByRole('button', { name: 'تصدير 2 سجل', exact: true })
  await exportButton.click({ trial: true })
  await page.screenshot({ path: test.info().outputPath('export-ar.png') })
  const [downloaded] = await Promise.all([
    page.waitForEvent('download'),
    exportButton.click(),
  ])
  const csvPath = await downloaded.path()
  const csv = await readFile(csvPath!, 'utf8')
  expect(csv).toContain('Deal Name')
  expect(csv).toContain('صفقة D6 عربية')
  expect(csv).not.toContain('اسم الصفقة')

  await switchLanguage(page, 'en')
  await page.goto('/deals', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Deals', exact: true })).toBeVisible()
  await expect(page.locator('main [lang="en"][dir="ltr"]').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'صفقة D6 عربية', exact: true })).toBeVisible()
})
