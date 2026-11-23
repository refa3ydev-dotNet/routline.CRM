import { test, expect, type Page } from '@playwright/test'

test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 180000 })

const memberId = 'b81113d3-4cbe-461e-8295-3cb6422a0096'
const workspaceId = '582a441a-f598-4261-aeef-846d54925d8a'
const propertyId = '11111111-1111-4111-8111-111111111111'
const groupId = '22222222-2222-4222-8222-222222222222'

async function mockSettings(page: Page, language = 'ar') {
  const writes: { method: string; path: string; body: Record<string, unknown> }[] = []
  const queries: URL[] = []
  let property = {
    id: propertyId, object_type: 'contact', name: 'referral_code', label: 'Referral code',
    field_type: 'dropdown_select', group_name: 'Sales qualifiers', description: 'Original description',
    is_required: false, is_archived: false, show_in_forms: true, created_by: 'Original Owner',
    access_level: 'all', options: [{ label: 'Original option', value: 'original_value', color: '#123456' }],
    created_at: '2026-01-01T12:00:00Z', updated_at: '2026-01-02T12:00:00Z',
  }
  const groups = [{ id: groupId, object_type: 'contact', name: 'Sales qualifiers',
    display_order: 0, property_count: 1, created_at: '2026-01-01T12:00:00Z' }]
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace('/api/v1', '')
    const method = request.method()
    if (method !== 'GET' && !path.startsWith('/auth/')) {
      writes.push({ method, path, body: request.postData() ? request.postDataJSON() : {} })
    }
    let body: unknown
    if (path === '/auth/csrf') body = { data: { token: 'test-csrf' } }
    else if (path === '/auth/refresh') body = { data: { access_token: 'test-token',
      expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path === '/auth/me') {
      const workspace = { id: workspaceId, name: 'Localization workspace', member_id: memberId, role: 'owner' }
      body = { data: { user: { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6',
        email: 'localization@example.test', first_name: 'Original', last_name: 'Owner', avatar_url: null },
      workspaces: [workspace], active_workspace: workspace, profile_id: memberId, role: 'owner' } }
    } else if (path === '/settings/profile') body = { data: {
      id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', first_name: 'Original', last_name: 'Owner',
      phone_number: null, language, date_format: 'us', phone_country: 'us', avatar_url: null,
    } }
    else if (path === '/settings/appearance') body = { data: { mode: 'light', color: 'rootline',
      chart_colors: ['blue', 'emerald', 'violet', 'amber', 'rose'], radius: 'medium' } }
    else if (path === '/permissions/current') body = { data: { member_id: memberId, role: 'owner',
      mode: 'legacy', authorization_revision: 1, permissions: [
        { resource: 'settings.properties', action: 'view', scope: 'all' },
        { resource: 'settings.properties', action: 'manage', scope: 'all' },
      ] } }
    else if (path === '/field-types') body = { fieldTypes: [
      { name: 'single_line_text', label: 'Single-line text', category: 'Text input', locked: false },
      { name: 'rich_text', label: 'Rich text', category: 'Text input', locked: false },
      { name: 'dropdown_select', label: 'Dropdown select', category: 'Choosing options', locked: false },
      { name: 'future_type', label: 'Future field', category: 'Future category', locked: true },
    ] }
    else if (path === '/workspace/members') body = { members: [] }
    else if (path === '/settings/property-groups') {
      if (method === 'POST') {
        const input = request.postDataJSON()
        const group = { ...groups[0], id: '33333333-3333-4333-8333-333333333333', name: input.name }
        groups.push(group)
        body = { group }
      } else body = { groups }
    } else if (path === '/settings/properties') {
      queries.push(url)
      if (method === 'POST') {
        property = { ...property, ...request.postDataJSON() }
        body = { property }
      } else if (url.searchParams.get('counts_only') === 'true') body = { activeCount: 1, archivedCount: 1 }
      else body = { properties: [property], meta: { page: 1, limit: 10, total: 1,
        totalPages: 1, activeCount: 1, archivedCount: 1 } }
    } else if (path === `/settings/properties/${propertyId}/rules`) body = { rules: {
      visibility: { show_in_forms: true }, validation: { type: 'basic', is_required: false },
    } }
    else if (path === `/settings/properties/${propertyId}`) {
      if (method === 'PATCH') property = { ...property, ...request.postDataJSON() }
      body = { property }
    } else if (path === '/settings/backups') body = [{
      id: 'backup-1', workspace_id: workspaceId, type: 'manual', status: 'ready',
      backup_date: '2026-01-01T12:00:00Z', expires_on: '2026-01-15T12:00:00Z',
      size: '12 MB', created_by: null, download_url: null, created_at: '2026-01-01T12:00:00Z',
    }]
    else if (path === '/settings/backup-schedule') body = {
      id: 'schedule-1', workspace_id: workspaceId, is_enabled: false, frequency: 'weekly',
      day_of_week: 'Monday', updated_at: '2026-01-01T12:00:00Z',
    }
    else if (path === '/settings/restore-history') body = []
    else {
      await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ title: 'Not implemented' }) })
      return
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
  return { writes, queries }
}

test('Arabic properties, groups and archived actions keep server identifiers and record names', async ({ page }) => {
  const flow = await mockSettings(page)
  await page.goto('/settings/properties?object_type=contact')
  await expect(page.getByRole('heading', { name: 'الخصائص', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Referral code', exact: true })).toBeVisible()
  await expect(page.getByText('قائمة منسدلة', { exact: true }).first()).toBeVisible()
  await page.screenshot({ path: '.artifacts/settings-arabic-properties.png' })
  const fieldFilter = page.getByRole('combobox').filter({ hasText: 'كل أنواع الحقول' })
  await fieldFilter.click()
  await expect(page.getByRole('listbox')).toHaveAttribute('dir', 'rtl')
  await page.getByRole('option', { name: 'قائمة منسدلة', exact: true }).click()
  await expect.poll(() => flow.queries.at(-1)?.searchParams.get('field_type')).toBe('dropdown_select')
  await page.getByRole('button', { name: 'إجراءات Referral code', exact: true }).click()
  await page.getByRole('menuitem', { name: 'أرشفة', exact: true }).click()
  await expect(page.getByRole('alertdialog')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('alertdialog')).toContainText('Referral code')
  await page.getByRole('alertdialog').getByRole('button', { name: 'إلغاء', exact: true }).click()
  expect(flow.writes.some(write => write.method === 'DELETE')).toBe(false)

  await page.goto('/settings/properties/groups?object_type=contact')
  await page.getByRole('button', { name: 'إنشاء مجموعة', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveAttribute('dir', 'rtl')
  await page.getByPlaceholder('مثال: معلومات جهة الاتصال').fill('Custom Sales')
  await page.getByRole('dialog').getByRole('button', { name: 'إنشاء', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Custom Sales', exact: true })).toBeVisible()
  expect(flow.writes.find(write => write.path === '/settings/property-groups')?.body)
    .toEqual({ object_type: 'contact', name: 'Custom Sales' })
  await page.screenshot({ path: '.artifacts/settings-arabic-property-groups.png' })

  await page.goto('/settings/properties/archived?object_type=contact')
  await expect(page.getByRole('columnheader', { name: 'نوع الحقل', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'قائمة منسدلة', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'إجراءات Referral code', exact: true }).click()
  await expect(page.getByRole('menu')).toHaveAttribute('dir', 'rtl')
  await page.getByRole('menuitem', { name: 'استعادة', exact: true }).click()
  await expect.poll(() => flow.writes.find(write => write.method === 'PATCH' && write.path.endsWith(propertyId))?.body)
    .toEqual({ restore: true })
  await page.screenshot({ path: '.artifacts/settings-arabic-property-archived.png' })
})

test('Arabic property editor and creation translate controls while preserving saved values', async ({ page }) => {
  const flow = await mockSettings(page)
  await page.goto(`/settings/properties/${propertyId}/edit`)
  await expect(page.getByRole('heading', { name: 'تفاصيل الخاصية', exact: true })).toBeVisible()
  await page.getByPlaceholder('اسم العرض للخاصية', { exact: true }).fill('Referral source')
  await page.getByRole('button', { name: 'حفظ التغييرات', exact: true }).click()
  await expect.poll(() => flow.writes.find(write => write.method === 'PATCH' && write.path.endsWith(propertyId))?.body.field_type).toBe('dropdown_select')
  expect(flow.writes.find(write => write.method === 'PATCH' && write.path.endsWith(propertyId))?.body.options)
    .toEqual([{ label: 'Original option', value: 'original_value', color: '#123456' }])
  await page.screenshot({ path: '.artifacts/settings-arabic-property-edit.png' })
  await page.getByRole('button', { name: 'القواعد', exact: true }).click()
  await expect(page.getByText('قواعد التحقق', { exact: true })).toBeVisible()
  await page.screenshot({ path: '.artifacts/settings-arabic-property-rules.png' })

  await page.getByRole('button', { name: 'نوع الحقل', exact: true }).click()
  await page.getByRole('combobox', { name: 'نوع الحقل', exact: true }).click()
  await page.getByRole('option', { name: 'نص منسّق', exact: true }).click()
  await expect(page.getByTitle('عريض', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'المزيد', exact: true }).click()
  await page.getByTitle('لون النص', { exact: true }).click()
  const palette = page.getByRole('dialog')
  await expect(palette).toHaveAttribute('dir', 'rtl')
  await palette.getByRole('tab', { name: 'متقدم', exact: true }).click()
  await expect(palette.getByRole('button', { name: 'تطبيق', exact: true })).toBeVisible()
  await page.screenshot({ path: '.artifacts/settings-arabic-property-color-picker.png' })
  await palette.press('Escape')

  await page.goto('/settings/properties/create?object_type=contact')
  await expect(page.getByText('إنشاء خاصية جديدة', { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox').first()).toHaveText('جهة اتصال')
  await page.getByPlaceholder('مثال: تقييم العميل المحتمل').fill('New score')
  await page.screenshot({ path: '.artifacts/settings-arabic-property-create.png' })
  for (let step = 0; step < 4; step++) await page.getByRole('button', { name: 'التالي', exact: true }).click()
  await expect(page.locator('[data-slot="badge"]').filter({ hasText: 'جهة اتصال' })).toBeVisible()
  await page.getByRole('button', { name: 'إنشاء خاصية', exact: true }).click()
  await expect.poll(() => flow.writes.find(write => write.method === 'POST' && write.path === '/settings/properties')?.body.field_type)
    .toBe('single_line_text')
  expect(flow.writes.find(write => write.method === 'POST' && write.path === '/settings/properties')?.body)
    .toMatchObject({ object_type: 'contact', label: 'New score', internal_name: 'new_score', group_name: 'Sales qualifiers' })
})

test('Arabic backup schedule and restore keep English API values and support keyboard date selection', async ({ page }) => {
  const flow = await mockSettings(page)
  await page.goto('/settings/backup-restore')
  await expect(page.getByRole('heading', { name: 'النسخ الاحتياطي والاستعادة', exact: true })).toBeVisible()
  await expect(page.getByText('جاهزة', { exact: true })).toBeVisible()
  expect(await page.getByRole('tab', { selected: true }).evaluate(element => getComputedStyle(element).direction)).toBe('rtl')
  await page.screenshot({ path: '.artifacts/settings-arabic-backup.png' })
  await page.getByRole('switch').click()
  const schedule = page.getByRole('dialog')
  await expect(schedule).toHaveAttribute('dir', 'rtl')
  await schedule.getByRole('combobox').click()
  await page.getByRole('option', { name: 'الجمعة', exact: true }).click()
  await schedule.getByRole('button', { name: 'حفظ', exact: true }).click()
  await expect.poll(() => flow.writes.find(write => write.path === '/settings/backup-schedule')?.body.day_of_week).toBe('Friday')
  expect(flow.writes.find(write => write.path === '/settings/backup-schedule')?.body.frequency).toBe('weekly')

  await page.getByRole('tab', { name: 'استعادة', exact: true }).click()
  await page.getByRole('button', { name: /استعادة السجلات المحذوفة/ }).click()
  const restore = page.getByRole('dialog')
  await restore.getByRole('button', { name: 'اختر كائنات', exact: true }).click()
  await restore.getByPlaceholder('بحث', { exact: true }).fill('جهات')
  await restore.getByLabel('جهات الاتصال', { exact: true }).check()
  await restore.getByText('الكائنات *', { exact: true }).click()
  const date = restore.locator('input[readonly]').first()
  await date.focus()
  await date.press('Enter')
  await expect(page.locator('[data-slot="calendar"]')).toHaveAttribute('dir', 'rtl')
  await page.locator('[data-slot="calendar"] button[data-day]:not([disabled])').first().click()
  await page.screenshot({ path: '.artifacts/settings-arabic-restore.png' })
  await restore.getByRole('button', { name: 'تجهيز المعاينة', exact: true }).click()
  const confirmation = page.getByRole('dialog').filter({ hasText: 'استعادة من نسخة احتياطية؟' })
  await expect(confirmation).toHaveAttribute('dir', 'rtl')
  await confirmation.getByRole('button', { name: 'نعم، جهّز المعاينة', exact: true }).click()
  await expect.poll(() => flow.writes.find(write => write.path === '/settings/restore-history')?.body.objects).toEqual(['Contacts'])
  expect(flow.writes.find(write => write.path === '/settings/restore-history')?.body)
    .toMatchObject({ restore_type: 'deleted_records', status: 'processing' })
})

test('Arabic settings mobile navigation and property picker remain usable from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockSettings(page)
  await page.goto('/settings/properties?object_type=contact')
  await expect.poll(() => page.locator('#main-content').evaluate(element => Math.round(element.getBoundingClientRect().width))).toBe(390)
  await page.getByRole('button', { name: 'فتح قائمة الإعدادات', exact: true }).click()
  const navigation = page.getByRole('navigation', { name: 'التنقل في الإعدادات', exact: true })
  await expect(navigation).toBeVisible()
  await page.getByRole('searchbox', { name: 'البحث في الإعدادات', exact: true }).fill('مجموعات غير موجودة')
  await expect(navigation.getByText('لا توجد إعدادات مطابقة.', { exact: true })).toBeVisible()
  await page.getByRole('searchbox').press('Escape')
  await expect(navigation.getByRole('link', { name: 'الخصائص', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'إغلاق القائمة الجانبية', exact: true }).click()
  await expect(page.getByRole('button', { name: 'فتح قائمة الإعدادات', exact: true })).toBeFocused()
  await expect(navigation).toBeHidden()
  const create = page.getByRole('button', { name: 'إنشاء خاصية', exact: true })
  await expect.poll(() => create.evaluate(element => {
    const bounds = element.getBoundingClientRect()
    return bounds.left >= 0 && bounds.right <= window.innerWidth
  })).toBe(true)
  await page.screenshot({ path: '.artifacts/settings-arabic-properties-mobile.png' })
  await create.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveAttribute('dir', 'rtl')
  await expect(dialog.getByText('نوع الكائن: جهة اتصال', { exact: true })).toBeVisible()
  await dialog.getByPlaceholder('أدخل اسم العرض للخاصية').fill('Keyboard field')
  const type = dialog.getByRole('button', { name: /^نوع الحقل/ })
  await type.click()
  const picker = dialog.getByRole('combobox', { name: 'نوع الحقل', exact: true })
  await picker.focus()
  await picker.press('Enter')
  await expect(page.getByRole('dialog').filter({ has: page.getByPlaceholder('البحث في أنواع الحقول…') })).toHaveAttribute('dir', 'rtl')
  await page.getByPlaceholder('البحث في أنواع الحقول…').fill('قائمة')
  await page.getByRole('option', { name: 'قائمة منسدلة', exact: true }).press('Enter')
  await expect(picker).toContainText('قائمة منسدلة')
  await expect(page.getByPlaceholder('البحث في أنواع الحقول…')).toBeHidden()
  await page.screenshot({ path: '.artifacts/settings-arabic-property-picker-mobile.png' })
})
