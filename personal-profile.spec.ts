import { test, expect, type Page } from '@playwright/test'

const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'profile@example.test', first_name: 'Original', last_name: 'Owner', avatar_url: null as string | null }
const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Profile workspace', member_id: 'b81113d3-4cbe-461e-8295-3cb6422a0096', role: 'owner' }
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64')

async function choose(page: Page, label: string, value: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click()
  await page.getByRole('option', { name: value, exact: true }).click()
}

async function setup(page: Page, failLoad = false, failSave = false, manageDefaults = true) {
  const currentWorkspace = { ...workspace, role: manageDefaults ? 'owner' : 'member' }
  let profile = { ...user, phone_number: '12345678', language: 'en', date_format: 'us', phone_country: 'us' }
  let loadFails = failLoad
  const paths: string[] = []
  const writes: Record<string, unknown>[] = []
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    paths.push(path)
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user: { ...user, first_name: profile.first_name, last_name: profile.last_name, avatar_url: profile.avatar_url },
      workspaces: [currentWorkspace], active_workspace: currentWorkspace, profile_id: workspace.member_id, role: currentWorkspace.role } }
    else if (path.endsWith('/settings/profile/avatar')) {
      profile = { ...profile, avatar_url: '/api/v1/avatars/profile-test' }
      body = { data: profile }
    } else if (path.endsWith('/avatars/profile-test')) {
      await route.fulfill({ status: 200, contentType: 'image/png', body: png })
      return
    } else if (path.endsWith('/settings/profile')) {
      if (request.method() === 'PUT') {
        const value = request.postDataJSON() as Record<string, unknown>
        writes.push(value)
        if (failSave) { status = 400; body = { title: 'Profile update was rejected.' } }
        else { profile = { ...profile, ...value }; body = { data: profile } }
      } else if (loadFails) { status = 500; body = { title: 'Profile could not be loaded.' } }
      else body = { data: profile }
    } else if (path.endsWith('/permissions/current')) body = { data: { member_id: workspace.member_id,
      role: currentWorkspace.role, mode: 'legacy', authorization_revision: 1,
      permissions: [{ resource: 'settings.account-defaults', action: 'view', scope: 'all' },
        ...(manageDefaults ? [{ resource: 'settings.account-defaults', action: 'manage', scope: 'all' }] : [])] } }
    else if (path.endsWith('/settings/account-defaults')) body = { data: { account_name: 'Account',
      timezone: 'America/New_York', fiscal_year_start: 'jan', fiscal_year_end: 'dec', company_name: '',
      company_domain: '', company_address: '', company_address2: '', city: '', state: '', zip: '',
      country: '', industry: '', default_language: 'en', date_format: 'us', currency: 'USD', version: 'v1' } }
    else if (path.endsWith('/currencies')) body = { data: [{ code: 'USD', name: 'US Dollar', symbol: '$' }] }
    else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/settings/general')
  return { paths, writes, allowLoad: () => { loadFails = false } }
}

test('personal application language and remembered public language stay independent', async ({ page }) => {
  test.setTimeout(240000)
  await page.addInitScript(() => {
    if (!localStorage.getItem('landing-locale')) localStorage.setItem('landing-locale', 'en')
  })
  await setup(page)
  await choose(page, 'Language', 'العربية (Arabic)')
  await page.getByRole('button', { name: 'Save All Changes', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'التفضيلات الشخصية', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'جهات الاتصال', exact: true })).toBeVisible()
  expect(await page.getByRole('link', { name: 'جهات الاتصال', exact: true })
    .evaluate(element => getComputedStyle(element).direction)).toBe('rtl')
  await expect(page.getByRole('textbox', { name: 'البحث العام', exact: true })).toBeVisible()
  await page.screenshot({ path: '.artifacts/application-language-arabic.png' })
  await page.goto('/')
  const landing = page.locator('div.min-h-screen[lang]')
  await expect(landing).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Toggle language', exact: true }).click()
  await expect(landing).toHaveAttribute('lang', 'ar')
  await page.reload()
  await expect(landing).toHaveAttribute('lang', 'ar')
  await page.goto('/about')
  await expect(page.locator('div.min-h-screen[lang]')).toHaveAttribute('lang', 'ar')
  await page.getByRole('button', { name: 'Toggle language', exact: true }).click()
  await page.goto('/contact')
  await expect(page.locator('div.min-h-screen[lang]')).toHaveAttribute('lang', 'en')
  await page.goto('/settings/general')
  await expect(page.getByRole('combobox', { name: 'اللغة', exact: true })).toHaveText('العربية (Arabic)')
  expect(await page.evaluate(() => localStorage.getItem('landing-locale'))).toBe('en')
})

test('members without management permission cannot see or open company defaults', async ({ page }) => {
  const flow = await setup(page, false, false, false)
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Original')
  await expect(page.getByRole('link', { name: 'Account Defaults', exact: true })).toHaveCount(0)
  const before = flow.paths.filter(path => path.endsWith('/settings/account-defaults')).length
  for (const tab of ['general', 'user-defaults', 'currency']) {
    await page.goto(`/settings/account-defaults/${tab}`)
    await expect(page).toHaveURL(/\/settings\/general$/)
    await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Original')
  }
  expect(flow.paths.filter(path => path.endsWith('/settings/account-defaults')).length).toBe(before)
  expect(flow.writes).toHaveLength(0)
})

test('general settings saves every visible field and updates the header after a reload', async ({ page }) => {
  const flow = await setup(page)
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Original')
  await page.getByLabel('First Name', { exact: true }).fill('Updated')
  await page.getByLabel('Last Name', { exact: true }).fill('Person')
  await page.getByLabel('Phone Number', { exact: true }).fill('06 12 34 56 78')
  await choose(page, 'Language', 'Français')
  await choose(page, 'Date and number format', 'France')
  await choose(page, 'Phone country', '🇫🇷 +33')
  await page.getByRole('button', { name: 'Save All Changes', exact: true }).click()
  await expect(page.getByText('Profile updated successfully.', { exact: true })).toBeVisible()
  expect(flow.writes).toEqual([{ first_name: 'Updated', last_name: 'Person', phone_number: '06 12 34 56 78', language: 'fr', date_format: 'fr', phone_country: 'fr' }])
  await expect(page.locator('header').getByTitle('Open profile')).toContainText('Updated')
  await page.reload()
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Updated')
  await expect(page.getByLabel('Phone Number', { exact: true })).toHaveValue('06 12 34 56 78')
  await expect(page.getByRole('combobox', { name: 'Language', exact: true })).toHaveText('Français')
  expect(flow.paths.some(path => /user-preferences|user-work-schedule/.test(path))).toBe(false)
})

test('failed load disables saving and can be retried', async ({ page }) => {
  const flow = await setup(page, true)
  await expect(page.getByRole('alert').filter({ hasText: 'Profile could not be loaded.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save All Changes', exact: true })).toBeDisabled()
  flow.allowLoad()
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Original')
  await expect(page.getByRole('button', { name: 'Save All Changes', exact: true })).toBeEnabled()
})

test('rejected save preserves the edited fields and reports the error', async ({ page }) => {
  await setup(page, false, true)
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Original')
  await page.getByLabel('First Name', { exact: true }).fill('Unsaved')
  await page.getByRole('button', { name: 'Save All Changes', exact: true }).click()
  await expect(page.getByText('Profile update was rejected.', { exact: true })).toBeVisible()
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Unsaved')
  await expect(page.locator('header').getByTitle('Open profile')).toContainText('Original')
})

test('uploading a photo preserves the current unsaved draft and rejects oversized files', async ({ page }) => {
  const flow = await setup(page)
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Original')
  await page.getByLabel('First Name', { exact: true }).fill('Draft')
  await page.getByLabel('Profile photo file').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png })
  await expect(page.getByText('Profile photo updated.', { exact: true })).toBeVisible()
  await expect(page.locator('header').getByAltText('Your profile photo')).toBeVisible()
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Draft')
  expect(flow.paths.filter(path => path.endsWith('/settings/profile/avatar'))).toHaveLength(1)
  await page.getByLabel('Profile photo file').setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) })
  await expect(page.getByText('Choose a JPG, GIF or PNG image no larger than 2MB.', { exact: true })).toBeVisible()
  expect(flow.paths.filter(path => path.endsWith('/settings/profile/avatar'))).toHaveLength(1)
})

test('Arabic translates the settings section, flips its direction, and can be reversed', async ({ page }) => {
  await setup(page)
  await choose(page, 'Language', 'العربية (Arabic)')
  await page.getByRole('button', { name: 'Save All Changes', exact: true }).click()
  // Nothing switches until the save is confirmed, and then the whole section switches together.
  await expect(page.getByRole('heading', { name: 'التفضيلات الشخصية', exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'اللغة', exact: true })).toHaveText('العربية (Arabic)')
  const nav = page.getByRole('navigation', { name: 'التنقل في الإعدادات' })
  await expect(nav.getByRole('link', { name: 'افتراضيات الحساب', exact: true })).toBeVisible()
  expect(await nav.evaluate(el => getComputedStyle(el).direction)).toBe('rtl')
  // The direction is scoped to settings: the rest of the application keeps reading left to right.
  expect(await page.evaluate(() => getComputedStyle(document.body).direction)).toBe('ltr')

  await page.goto('/settings/account-defaults/user-defaults')
  await expect(page.getByRole('heading', { name: 'افتراضيات الحساب', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'افتراضيات المستخدمين', exact: true })).toBeVisible()
  expect(await page.getByRole('heading', { name: 'افتراضيات المستخدمين', exact: true })
    .evaluate(el => getComputedStyle(el).direction)).toBe('rtl')

  // The account-defaults tab pages are translated too, option labels included.
  await page.goto('/settings/account-defaults/general')
  await expect(page.getByText('إعدادات الحساب', { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'السنة المالية', exact: true })).toHaveText('يناير - ديسمبر')
  await expect(page.getByRole('button', { name: 'حفظ التغييرات', exact: true })).toBeVisible()

  // The actions menu on the currency page is drawn by a portal outside the section, so it is the
  // case that would silently stay left-to-right if direction were only inherited.
  await page.goto('/settings/account-defaults/currency')
  await expect(page.getByText('العملات المتاحة', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'إجراءات', exact: true }).click()
  const currencyMenu = page.getByRole('button', { name: 'تعديل عملة الشركة', exact: true })
  await expect(currencyMenu).toBeVisible()
  expect(await currencyMenu.evaluate(el => getComputedStyle(el).direction)).toBe('rtl')

  // The saved language outlives a reload, and switching back to English is a normal save.
  await page.goto('/settings/general')
  await expect(page.getByRole('combobox', { name: 'اللغة', exact: true })).toHaveText('العربية (Arabic)')
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'اللغة', exact: true })).toHaveText('العربية (Arabic)')
  await choose(page, 'اللغة', 'English (US)')
  await page.getByRole('button', { name: 'حفظ جميع التغييرات', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Personal Preferences', exact: true })).toBeVisible()
})

test('Arabic covers security, workspace, appearance and notification topics', async ({ page }) => {
  // The topics are saved by their stored identifiers, so the write is typed by what it must carry.
  const writes: { topic_preferences: { name: string }[] }[] = []
  const profile = { ...user, phone_number: '12345678', language: 'ar', date_format: 'us', phone_country: 'us' }
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace], active_workspace: workspace, profile_id: workspace.member_id, role: 'owner' } }
    else if (path.endsWith('/settings/profile')) body = { data: profile }
    else if (path.endsWith('/permissions/current')) body = { data: { member_id: workspace.member_id,
      role: 'owner', mode: 'legacy', authorization_revision: 1,
      permissions: [{ resource: 'settings.workspace', action: 'manage', scope: 'all' }] } }
    else if (path.endsWith('/settings/personal-security/factors'))
      body = { data: { two_factor_enabled: false, recovery_codes_remaining: 0, passkeys: [] } }
    else if (path.endsWith('/settings/personal-security')) body = { data: { email: 'profile@example.test',
      email_confirmed: true, has_password: true, password_policy: { required_length: 12,
        require_digit: true, require_lowercase: true, require_uppercase: true,
        require_non_alphanumeric: true, required_unique_chars: 4, maximum_length: 128 } } }
    else if (path.endsWith('/auth/sessions')) body = { data: [{ id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeffff0000',
      created_at: '2026-10-30T09:00:00Z', expires_at: '2026-10-31T09:00:00Z', current: true }] }
    else if (path.endsWith('/settings/workspace')) body = { data: { id: workspace.id, name: workspace.name,
      created_at: '2026-01-14T10:00:00Z', plan: 'free', member_count: 4, logo_url: null } }
    else if (path.endsWith('/settings/appearance')) body = { data: { mode: 'light', color: 'rootline',
      chart_colors: ['blue', 'emerald', 'violet', 'amber', 'rose'], radius: 'medium' } }
    else if (path.endsWith('/settings/notifications')) {
      if (request.method() === 'PUT') writes.push(request.postDataJSON() as { topic_preferences: { name: string }[] })
      body = { data: { new_leads: true, task_reminders: true, weekly_digest: false, browser_alerts: true } }
    } else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })

  // Security: the password policy and the session table are rendered from server data in Arabic.
  await page.goto('/settings/personal-security')
  await expect(page.getByText('profile@example.test', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'تعديل البريد الإلكتروني', exact: true })).toBeVisible()
  await expect(page.getByText(/يجب أن تتضمن من 12 إلى 128 حرفًا/)).toBeVisible()
  await expect(page.getByText('تطبيق المصادقة: غير مُمكّن', { exact: true })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'الجلسة', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'إنهاء هذه الجلسة', exact: true })).toBeVisible()
  expect(await page.getByRole('table').first().evaluate(el => getComputedStyle(el).direction)).toBe('rtl')

  // Workspace: values still come from the API, but every label around them is translated.
  await page.goto('/settings/workspace')
  await expect(page.getByRole('heading', { name: 'إعداد مساحة العمل', exact: true })).toBeVisible()
  await expect(page.getByLabel('اسم مساحة العمل', { exact: true })).toHaveValue('Profile workspace')
  await expect(page.getByRole('button', { name: 'نسخ معرّف مساحة العمل', exact: true })).toBeVisible()
  await expect(page.getByText('مجانية', { exact: true })).toBeVisible()
  expect(await page.getByLabel('معرّف مساحة العمل', { exact: true }).evaluate(el => getComputedStyle(el).direction)).toBe('ltr')

  // Appearance: the color menu is portalled, so it is the case that would stay left-to-right.
  await page.goto('/settings/appearance')
  await expect(page.getByRole('heading', { name: 'معاينة', exact: true })).toBeVisible()
  await expect(page.getByText('مراحل الصفقات', { exact: true })).toBeVisible()
  await page.getByText('اللون', { exact: true }).click()
  const colorMenu = page.getByRole('menu').first()
  await expect(colorMenu).toBeVisible()
  expect(await colorMenu.evaluate(el => getComputedStyle(el).direction)).toBe('rtl')
  await expect(colorMenu.getByTitle('Rootline CRM', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')

  // Notifications: topic labels are translated, but the identifiers saved back stay as stored.
  await page.goto('/settings/notifications')
  await expect(page.getByText('كيف تصلك الإشعارات', { exact: true })).toBeVisible()
  await expect(page.getByText('سجلات التدقيق', { exact: true })).toBeVisible()
  await page.getByText('سجلات التدقيق', { exact: true }).click()
  await expect(page.getByText('محاولات الدخول الفاشلة', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'إيقاف جميع الموضوعات', exact: true }).click()
  await page.getByRole('button', { name: 'حفظ التغييرات', exact: true }).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0].topic_preferences.map(topic => topic.name))
    .toEqual(['Audit Logs', 'Auth', 'Comments', 'Contacts and companies', 'Data Restore', 'Deals', 'General', 'Leads', 'Security'])
})

test('Arabic renders the audit log while the filters keep the stored identifiers', async ({ page }) => {
  // The filters are SQL values, so the request is what proves the Arabic label did not leak into it.
  const queries: URLSearchParams[] = []
  const profile = { ...user, phone_number: '12345678', language: 'ar', date_format: 'us', phone_country: 'us' }
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace], active_workspace: workspace, profile_id: workspace.member_id, role: 'owner' } }
    else if (path.endsWith('/settings/profile')) body = { data: profile }
    else if (path.endsWith('/permissions/current')) body = { data: { member_id: workspace.member_id,
      role: 'owner', mode: 'legacy', authorization_revision: 1,
      permissions: [{ resource: 'settings.workspace', action: 'manage', scope: 'all' }] } }
    else if (path.endsWith('/audit-log/activity')) {
      queries.push(url.searchParams)
      body = { data: { total: 4, logs: [
        { id: 'aaaaaaaa-0000-0000-0000-000000000001', category: 'Deal', subcategory: 'Deal',
          action: 'Update', modified_by_name: 'Original Owner', modified_by_email: 'profile@example.test',
          modified_by_avatar: null, assisted_by: null, source: 'Acme renewal',
          source_url: 'https://example.test/deals/1', date_of_change: '2026-06-15T12:00:00Z' },
        { id: 'aaaaaaaa-0000-0000-0000-000000000002', category: 'Login', subcategory: 'Login Failed',
          action: 'Perform', modified_by_name: null, modified_by_email: null, modified_by_avatar: null,
          assisted_by: null, source: null, source_url: null, date_of_change: '2026-06-14T12:00:00Z' },
        { id: 'aaaaaaaa-0000-0000-0000-000000000003', category: 'Login', subcategory: 'Login Succeeded',
          action: 'Perform', modified_by_name: 'Original Owner', modified_by_email: 'profile@example.test',
          modified_by_avatar: null, assisted_by: null, source: 'Signed in', source_url: null,
          date_of_change: '2026-06-13T12:00:00Z' },
        { id: 'aaaaaaaa-0000-0000-0000-000000000004', category: 'Security', subcategory: 'Setting',
          action: 'Perform', modified_by_name: 'Original Owner', modified_by_email: 'profile@example.test',
          modified_by_avatar: null, assisted_by: null, source: 'Session revoked', source_url: null,
          date_of_change: '2026-06-12T12:00:00Z' },
      ] } }
    } else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })

  await page.goto('/settings/audit-log')
  await expect(page.getByRole('heading', { name: 'سجل التدقيق', exact: true })).toBeVisible()
  // The date column carries its sort arrow in the same header, so its name is matched apart from it.
  await expect(page.getByRole('columnheader', { name: 'تاريخ التغيير' })).toBeVisible()
  // Server values are translated for display: the stored "Deal"/"Update" read as Arabic labels.
  await expect(page.getByRole('cell', { name: 'صفقة', exact: true })).toHaveCount(2)
  await expect(page.getByRole('cell', { name: 'تعديل', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'دخول فاشل', exact: true })).toBeVisible()
  await expect(page.getByText('غير معروف', { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'تم تسجيل الدخول', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'أُلغيت الجلسة', exact: true })).toBeVisible()
  await expect(page.getByText(/15 يونيو 2026/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Acme renewal', exact: true })).toBeVisible()
  await page.screenshot({ path: '.artifacts/audit-localization-complete.png', fullPage: true })

  expect(queries[0].get('category')).toBeNull()
  expect(queries[0].get('page_size')).toBe('50')

  await page.getByRole('button', { name: 'الفئة: الكل', exact: true }).click()
  const categoryMenu = page.getByRole('menu').first()
  await expect(categoryMenu).toBeVisible()
  expect(await categoryMenu.evaluate(el => getComputedStyle(el).direction)).toBe('rtl')
  await categoryMenu.getByRole('menuitem', { name: 'صفقة', exact: true }).click()

  // Development replays the initial effect, so only the newest request is a stable assertion.
  await expect.poll(() => queries[queries.length - 1].get('category')).toBe('Deal')
  await expect(page.getByRole('button', { name: 'الفئة: صفقة', exact: true })).toBeVisible()
})

test('Arabic renders users and permission sets while the requests keep the stored identifiers', async ({ page }) => {
  // Filter, sort and role values are SQL values, so the requests are what prove the Arabic labels
  // only changed the interface.
  const memberQueries: URLSearchParams[] = []
  const profile = { ...user, phone_number: '12345678', language: 'ar', date_format: 'us', phone_country: 'us' }
  const teamId = 'cccccccc-0000-0000-0000-000000000001'
  const setId = 'dddddddd-0000-0000-0000-000000000001'
  const members = [
    { id: 'bbbbbbbb-0000-0000-0000-000000000001', user_id: 'eeeeeeee-0000-0000-0000-000000000001',
      name: 'Original Owner', email: 'owner@example.test', role: 'owner', status: 'active',
      team_id: teamId, team_name: 'Revenue', avatar_url: null, joined_at: '2026-01-14T10:00:00Z', is_current: true },
    { id: 'bbbbbbbb-0000-0000-0000-000000000002', user_id: 'eeeeeeee-0000-0000-0000-000000000002',
      name: 'Second Admin', email: 'admin@example.test', role: 'admin', status: 'active',
      team_id: null, team_name: null, avatar_url: null, joined_at: '2026-02-20T10:00:00Z', is_current: false },
  ]
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    const path = url.pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace], active_workspace: workspace, profile_id: workspace.member_id, role: 'owner' } }
    else if (path.endsWith('/settings/profile')) body = { data: profile }
    else if (path.endsWith('/permissions/current')) body = { data: { member_id: workspace.member_id,
      role: 'owner', mode: 'legacy', authorization_revision: 1,
      permissions: [
        { resource: 'settings.members', action: 'manage', scope: 'all' },
        { resource: 'settings.teams', action: 'manage', scope: 'all' },
        { resource: 'settings.permission-sets', action: 'view', scope: 'all' },
        { resource: 'settings.permission-sets', action: 'manage', scope: 'all' },
      ] } }
    else if (path.endsWith('/settings/members')) {
      memberQueries.push(url.searchParams)
      body = { data: { data: members, total: 2, active_total: 2, inactive_total: 0, page: 0, limit: 50 } }
    }
    else if (path.endsWith('/settings/teams')) body = { data: [
      { id: teamId, name: 'Revenue', description: '', member_count: 1, created_at: '2026-01-14T10:00:00Z' } ] }
    else if (path.endsWith('/settings/permission-catalog')) body = { data: { catalog_version: 1,
      scopes: ['none', 'own', 'team', 'all'],
      resources: [
        { resource: 'contacts', group: 'crm', actions: [
          { action: 'view', scope_kind: 'scoped', supported: true, locked_reason: null },
          { action: 'merge', scope_kind: 'locked', supported: false,
            locked_reason: 'Merging records is not implemented yet.' } ] },
        { resource: 'settings.members', group: 'settings', actions: [
          { action: 'view', scope_kind: 'scoped', supported: true, locked_reason: null } ] },
      ],
      templates: [{ key: 'view_only', name: 'View only', description: '', rules: [] }] } }
    else if (path.endsWith(`/settings/permission-sets/${setId}/members`)) body = { data: { data: [
      { member_id: members[0].id, name: members[0].name, email: members[0].email, role: 'owner',
        status: 'active', team_id: teamId, team_name: 'Revenue',
        assigned_at: '2026-03-02T10:00:00Z', permission_version: 3 } ], total: 1, page: 0, limit: 25 } }
    else if (path.endsWith(`/settings/permission-sets/${setId}`)) body = { data: { id: setId,
      name: 'Field sales', description: 'Field team access', version: '2026-03-02T10:00:00Z',
      rules: [{ resource: 'contacts', action: 'view', scope: 'all' }], user_count: 1,
      created_at: '2026-03-01T10:00:00Z', updated_at: '2026-03-02T10:00:00Z' } }
    else if (path.endsWith('/settings/permission-sets')) body = { data: { data: [{ id: setId,
      name: 'Field sales', description: 'Field team access', user_count: 1,
      version: '2026-03-02T10:00:00Z', created_at: '2026-03-01T10:00:00Z', updated_at: '2026-03-02T10:00:00Z' }],
      total: 1, page: 0, limit: 50 } }
    else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })

  await page.goto('/settings/users-teams')
  await expect(page.getByRole('heading', { name: 'المستخدمون والفرق', exact: true })).toBeVisible()
  // The stored role is rendered through the dictionary; the row data itself is untouched.
  await expect(page.getByRole('cell', { name: 'المالك', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'مدير', exact: true })).toBeVisible()
  await expect(page.getByText('Revenue', { exact: true })).toBeVisible()
  expect(await page.getByRole('table').first().evaluate(el => getComputedStyle(el).direction)).toBe('rtl')

  // The view label is translated, and the status it sends is still the stored identifier.
  await page.getByRole('button', { name: /المستخدمون النشطون/ }).click()
  await expect.poll(() => memberQueries[memberQueries.length - 1].get('status')).toBe('active')
  expect(memberQueries[memberQueries.length - 1].get('sort')).toBe('name')

  await page.getByRole('tab', { name: 'الفرق', exact: true }).click()
  await expect(page.getByRole('button', { name: 'إنشاء فريق', exact: true })).toBeVisible()

  await page.getByRole('tab', { name: 'مجموعات الصلاحيات', exact: true }).click()
  await expect(page.getByRole('columnheader', { name: 'الاسم' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Field sales', exact: true })).toBeVisible()

  // The editor reads the catalog's identifiers and shows the dictionary's labels for them.
  await page.goto(`/settings/users-teams/permission-sets/${setId}`)
  await expect(page.getByLabel('اسم مجموعة الصلاحيات', { exact: true })).toHaveValue('Field sales')
  await expect(page.getByRole('button', { name: 'الوصول', exact: true })).toBeVisible()
  await expect(page.getByText('جهات الاتصال', { exact: true })).toBeVisible()
  await expect(page.getByText('كل السجلات', { exact: true })).toBeVisible()
  await expect(page.getByText('دمج السجلات غير مُنفّذ بعد.', { exact: true })).toBeVisible()
  await expect(page.getByText('اختر قالبًا', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'المستخدمون', exact: true }).click()
  await expect(page.getByText('الأعضاء المسندون', { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'المالك', exact: true })).toBeVisible()

  // An untouched draft has nothing to review, which the tab states instead of inventing a request.
  await page.getByRole('button', { name: 'المراجعة', exact: true }).click()
  await expect(page.getByText('لم يتغير شيء، لذا لا يوجد طلب لإرساله من هذه المسودة.', { exact: true })).toBeVisible()
})

test('Arabic renders the objects lifecycle settings while the saved values stay identifiers', async ({ page }) => {
  // Stage names, ids and display styles are stored values, so the request is what proves only the
  // interface changed.
  const writes: Record<string, unknown>[] = []
  const profile = { ...user, phone_number: '12345678', language: 'ar', date_format: 'us', phone_country: 'us' }
  const stages = [
    { id: 'contact-new', name: 'New', color: '#3b82f6', order: 0, is_default: true, is_active: true, calculated_props: false, used_in: 3 },
    { id: 'contact-in-progress', name: 'In Progress', color: '#f59e0b', order: 1, is_default: false, is_active: true, calculated_props: false, used_in: 0 },
  ]
  await page.route('**/api/v1/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    let status = 200
    let body: unknown
    if (path.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (path.endsWith('/auth/refresh')) body = { data: { access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    else if (path.endsWith('/auth/me')) body = { data: { user, workspaces: [workspace], active_workspace: workspace, profile_id: workspace.member_id, role: 'owner' } }
    else if (path.endsWith('/settings/profile')) body = { data: profile }
    else if (path.endsWith('/permissions/current')) body = { data: { member_id: workspace.member_id,
      role: 'owner', mode: 'legacy', authorization_revision: 1,
      permissions: [{ resource: 'settings.objects', action: 'view', scope: 'all' },
        { resource: 'settings.objects', action: 'manage', scope: 'all' }] } }
    else if (path.endsWith('/settings/appearance')) body = { data: { mode: 'light', color: 'rootline',
      chart_colors: ['blue', 'emerald', 'violet', 'amber', 'rose'], radius: 'medium' } }
    else if (path.endsWith('/settings/object-configs')) {
      if (request.method() === 'PUT') {
        writes.push(request.postDataJSON())
        body = { lifecycle_stages: stages, display_style: 'colored_dot', version: 'v2' }
      } else body = { lifecycle_stages: stages, display_style: 'colored_badge', version: 'v1' }
    } else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })

  await page.goto('/settings/objects')
  await expect(page.getByRole('heading', { name: 'الكائنات', exact: true })).toBeVisible()
  await expect(page.getByText('اختر كائنًا:', { exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'مرحلة دورة الحياة', exact: true })).toBeVisible()
  await expect(page.getByText('خصّص مراحل دورة الحياة', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'اعرض جهات الاتصال في نموذج البيانات' })).toBeVisible()
  // Columns are translated, while the rows keep the stored stage names and ids.
  await expect(page.getByRole('columnheader', { name: 'اسم المرحلة' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'الخصائص المحسوبة' })).toBeVisible()
  await expect(page.getByLabel('اسم المرحلة contact-new', { exact: true })).toHaveValue('New')
  await expect(page.getByLabel('إعادة ترتيب New', { exact: true })).toBeVisible()
  // A used stage cannot be deleted, so its tooltip explains the block instead of the action.
  await expect(page.getByRole('button', { name: 'حذف New', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'حذف In Progress', exact: true })).toBeEnabled()
  await expect(page.getByRole('switch', { name: 'الخصائص المحسوبة لـNew', exact: true }))
    .toHaveAttribute('title', 'حسابات مدة دورة الحياة غير متاحة بعد.')

  // The object picker is portalled, so its direction is what RTL can break here.
  await page.getByRole('combobox').filter({ hasText: 'جهات الاتصال' }).click()
  const objectList = page.getByRole('listbox').first()
  await expect(objectList).toBeVisible()
  expect(await objectList.evaluate(el => getComputedStyle(el).direction)).toBe('rtl')
  await expect(page.getByRole('option', { name: 'الشركات', exact: true })).toBeEnabled()
  await page.keyboard.press('Escape')

  // Changing the display style is a draft: nothing is sent until Save, and the payload keeps the
  // stored stage names, ids and the display-style identifier.
  await page.getByRole('button', { name: 'نص مع نقطة ملوّنة', exact: true }).click()
  await expect(page.getByRole('button', { name: 'تجاهل التغييرات', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'حفظ التغييرات', exact: true }).click()
  await expect(page.getByText('حُفظت مراحل دورة حياة جهات الاتصال.', { exact: true })).toBeVisible()
  expect(writes).toHaveLength(1)
  expect(writes[0].object_type).toBe('contact')
  expect(writes[0].display_style).toBe('colored_dot')
  expect((writes[0].lifecycle_stages as { name: string }[]).map(stage => stage.name)).toEqual(['New', 'In Progress'])
})

test('a rejected save keeps the section in the previous language', async ({ page }) => {
  await setup(page, false, true)
  await choose(page, 'Language', 'العربية (Arabic)')
  await page.getByRole('button', { name: 'Save All Changes', exact: true }).click()
  await expect(page.getByText('Profile update was rejected.', { exact: true })).toBeVisible()
  // The draft choice survives, but an unsaved language is never applied to the interface.
  await expect(page.getByRole('combobox', { name: 'Language', exact: true })).toHaveText('العربية (Arabic)')
  await expect(page.getByRole('heading', { name: 'Personal Preferences', exact: true })).toBeVisible()
  expect(await page.getByRole('navigation', { name: 'Settings navigation' })
    .evaluate(el => getComputedStyle(el).direction)).toBe('ltr')
})

test('personal profile persists against ASP.NET and PostgreSQL across reloads and workspaces', async ({ page }) => {
  test.skip(!process.env.ROUTINE_PROFILE_API_ORIGIN, 'Requires the isolated PostgreSQL integration harness.')
  test.setTimeout(120000)
  const origin = process.env.ROUTINE_PROFILE_API_ORIGIN!
  // Forward to the harness's isolated API, never to the application's database.
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    const response = await route.fetch({ url: origin + url.pathname + url.search }).catch(() => {
      throw new Error(`Isolated API forwarding failed for ${route.request().method()} ${url.pathname}`)
    })
    await route.fulfill({ response })
  })
  const suffix = Date.now().toString(36)
  const email = `profile-${suffix}@example.test`
  const password = 'Profile-Live-Password-123!'
  // The API context shares browser cookies. Bootstrap a real session in the isolated database.
  const csrf = await (await page.request.get(origin + '/api/v1/auth/csrf')).json() as { data: { token: string } }
  const headers = { 'X-CSRF-TOKEN': csrf.data.token }
  expect((await page.request.post(origin + '/api/v1/auth/register', { headers,
    data: { email, password, first_name: 'Live', last_name: 'Profile', workspace_name: 'Profile ' + suffix } })).status()).toBe(201)
  expect((await page.request.post(origin + '/api/v1/auth/login', { headers, data: { email, password } })).status()).toBe(200)
  await page.goto('/settings/general')
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Live', { timeout: 30000 })
  await page.getByLabel('First Name', { exact: true }).fill('Persisted')
  await page.getByLabel('Phone Number', { exact: true }).fill('0612345678')
  await choose(page, 'Language', 'Français')
  await choose(page, 'Date and number format', 'France')
  await choose(page, 'Phone country', '🇫🇷 +33')
  await page.getByRole('button', { name: 'Save All Changes', exact: true }).click()
  await expect(page.getByText('Profile updated successfully.', { exact: true })).toBeVisible()
  await expect(page.locator('header').getByTitle('Open profile')).toContainText('Persisted')
  await page.getByLabel('Profile photo file').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png })
  await expect(page.getByText('Profile photo updated.', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Persisted')
  await expect(page.getByLabel('Phone Number', { exact: true })).toHaveValue('0612345678')
  await expect(page.getByRole('combobox', { name: 'Language', exact: true })).toHaveText('Français')
  await expect(page.locator('img[src*="/api/v1/avatars/"]').first()).toBeVisible()
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click()
  await page.getByLabel('New workspace name').fill('Second profile ' + suffix)
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Workspace', exact: true })).toContainText('Second profile ' + suffix)
  await expect(page.getByLabel('First Name', { exact: true })).toHaveValue('Persisted')
  await expect(page.getByRole('combobox', { name: 'Date and number format', exact: true })).toHaveText('France')
})
