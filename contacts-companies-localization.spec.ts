import { test, expect, request, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Real accounts on an isolated workspace and an isolated PostgreSQL database: nothing here mocks a
// route. Every scenario drives the production build of the application.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })

// The isolated verification host has no internet access, so an avatar or logo on a third-party host
// would hold the load event open. Only the local application and its API may answer.
test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    const host = new URL(route.request().url()).hostname
    return host === '127.0.0.1' || host === 'localhost' ? route.fallback() : route.abort()
  })
})

const shots = '.artifacts/l6-browser/shots'
const stamp = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
const arabic = /[\u0600-\u06FF]/

interface Account {
  api: APIRequestContext
  headers: Record<string, string>
  email: string
  password: string
  workspaceId: string
}

async function signUp(language: 'ar' | 'en'): Promise<Account> {
  const api = await request.newContext({ baseURL: test.info().project.use.baseURL })
  const csrf = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  const email = `l6-${stamp()}@example.test`
  const password = `L6-${randomUUID()}!a1`
  const registered = await api.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': csrf },
    data: { email, password, first_name: 'Owner', last_name: 'L6', workspace_name: `L6 workspace ${stamp()}`, accepted_terms: true },
  })
  expect(registered.status(), await registered.text()).toBe(201)
  const login = await api.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': csrf }, data: { email, password } })
  expect(login.status(), await login.text()).toBe(200)
  const headers: Record<string, string> = {
    Authorization: `Bearer ${(await login.json()).data.access_token}`,
    'X-CSRF-TOKEN': csrf,
  }
  const me = (await (await api.get('/api/v1/auth/me', { headers })).json()).data
  const workspaceId = me.active_workspace?.id ?? me.workspaces[0].id
  headers['X-Workspace-Id'] = workspaceId
  const profile = await api.put('/api/v1/settings/profile', {
    headers,
    data: { first_name: 'Owner', last_name: 'L6', phone_number: null, language, date_format: 'us', phone_country: 'us' },
  })
  expect(profile.status(), await profile.text()).toBe(200)
  return { api, headers, email, password, workspaceId }
}

async function createContacts(account: Account, contacts: Array<Record<string, unknown>>) {
  const created: Array<Record<string, unknown>> = []
  for (let index = 0; index < contacts.length; index += 10) {
    const batch = contacts.slice(index, index + 10).map(contact => account.api.post('/api/v1/contacts', {
      headers: account.headers, data: contact,
    }).then(async response => {
      expect(response.status(), await response.text()).toBe(201)
      return (await response.json()).data as Record<string, unknown>
    }))
    created.push(...await Promise.all(batch))
  }
  return created
}

async function createCompanies(account: Account, companies: Array<Record<string, unknown>>) {
  const created: Array<Record<string, unknown>> = []
  for (const company of companies) {
    const response = await account.api.post('/api/v1/companies', { headers: account.headers, data: company })
    expect(response.status(), await response.text()).toBe(201)
    created.push((await response.json()).data as Record<string, unknown>)
  }
  return created
}

async function signIn(page: Page, account: Account) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Email', { exact: true }).fill(account.email)
  await page.locator('#password').fill(account.password)
  await page.getByRole('button', { name: /^Sign in$/i }).click()
  await page.waitForURL('**/contacts', { timeout: 90000 })
}

async function directionOf(locator: ReturnType<Page['locator']>) {
  return locator.evaluate(element => getComputedStyle(element).direction)
}

/**
 * The shell keeps `<main dir="ltr">` and `<html>` carries no direction, so the localized page's own
 * root is what declares the account language and reading order.
 */
async function expectPageRoot(page: Page, dir: 'ltr' | 'rtl', lang: 'ar' | 'en') {
  const root = page.locator('main [lang][dir]').first()
  await expect(root).toHaveAttribute('dir', dir)
  await expect(root).toHaveAttribute('lang', lang)
  expect(await directionOf(root)).toBe(dir)
}

const arabicContacts = (count: number) => Array.from({ length: count }, (_, index) => ({
  first_name: `جهة ${String(index + 1).padStart(2, '0')}`,
  last_name: 'اختبار',
  email: `l6-${index}-${stamp()}@example.test`,
}))

test('an Arabic account keeps the contacts list in Arabic and RTL after a direct link and a reload', async ({ page }) => {
  const account = await signUp('ar')
  await createContacts(account, [...arabicContacts(3), {
    first_name: 'أحمد', last_name: 'علي', email: `ahmad-${stamp()}@example.test`, phone: '+20 100 555 0199',
  }])
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })

  await expectPageRoot(page, 'rtl', 'ar')
  await expect(page.getByRole('heading', { name: 'جهات الاتصال' })).toBeVisible()
  await expect(page.getByText('كل جهات الاتصال', { exact: true })).toBeVisible()
  await expect(page.getByText('كل الشركات', { exact: true })).toHaveCount(0)
  await expect(page.getByPlaceholder('ابحث في جهات الاتصال...')).toBeVisible()
  // The pinned chips are labels too: the catalog's English field names must not survive here.
  await expect(page.getByRole('button', { name: 'مسؤول جهة الاتصال' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'حالة العميل المحتمل' })).toBeVisible()
  await expect(page.getByText('Contact owner', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Lead status', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: `${shots}/ar-contacts-desktop.png`, fullPage: false })

  await page.reload()
  await expect(page.getByRole('heading', { name: 'جهات الاتصال' })).toBeVisible()
  await expectPageRoot(page, 'rtl', 'ar')
  // The default column set splits the name, so each half is its own cell.
  await expect(page.getByText('أحمد', { exact: true })).toBeVisible()
  await expect(page.getByText('علي', { exact: true })).toBeVisible()
  await account.api.dispose()
})

test('an English account keeps the contacts list in English and LTR', async ({ page }) => {
  const account = await signUp('en')
  await createContacts(account, arabicContacts(3))
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })

  await expectPageRoot(page, 'ltr', 'en')
  await expect(page.getByRole('heading', { name: 'Contacts', exact: true })).toBeVisible()
  await expect(page.getByText('All contacts', { exact: true })).toBeVisible()
  await expect(page.getByText('ابحث في جهات الاتصال...')).toHaveCount(0)
  // The shell stays LTR and the English account gets no Arabic chrome from the page either.
  expect(await directionOf(page.locator('main').first())).toBe('ltr')
  await expect(page.getByRole('button', { name: 'Contact owner' })).toBeVisible()
  await page.screenshot({ path: `${shots}/en-contacts-desktop.png` })
  await account.api.dispose()
})

test('the companies list, its summary and its lifecycle menu read in Arabic', async ({ page }) => {
  const account = await signUp('ar')
  await createCompanies(account, [
    { name: 'شركة النور — فرع Cairo 2026', industry: 'Software', lifecycle_stage: 'lead' },
    { name: 'شركة القاهرة', industry: 'Retail', lifecycle_stage: 'customer' },
  ])
  await signIn(page, account)
  await page.goto('/companies', { waitUntil: 'domcontentloaded' })

  await expectPageRoot(page, 'rtl', 'ar')
  await expect(page.getByRole('heading', { name: 'الشركات' })).toBeVisible()
  await expect(page.getByText('كل الشركات', { exact: true })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: /اسم الشركة/ })).toBeVisible()
  // A name that mixes scripts is stored and shown exactly as typed.
  await expect(page.getByText('شركة النور — فرع Cairo 2026', { exact: true })).toBeVisible()
  await page.screenshot({ path: `${shots}/ar-companies-desktop.png` })
  await account.api.dispose()
})

test('tab counts and pagination keep SQL numbers while the pager reads in Arabic', async ({ page }) => {
  const account = await signUp('ar')
  await createContacts(account, arabicContacts(120))
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })

  const main = page.locator('main')
  await expect(page.getByText('كل جهات الاتصال', { exact: true }).locator('..')).toContainText('120')
  // The pager renders "عرض 1 – 25 من 120 سجل": the dash keeps the spaces around it.
  await expect(main).toContainText(/عرض\s*1\s*–\s*25\s*من\s*120\s*سجل/)

  const secondPage = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/contacts/query'
    && (response.request().postDataJSON() as { page?: { number?: number } } | null)?.page?.number === 2,
    { timeout: 60000 })
  await page.getByRole('button', { name: /التالي/ }).click()
  const request$ = await secondPage
  const body = request$.request().postDataJSON()
  expect(body.page.number).toBe(2)
  // The formatted Arabic count is display only; the filter document and paging never carry it.
  expect(JSON.stringify(body)).not.toMatch(/[٠-٩]/)
  const rows = await (await request$.json()).data as unknown[]
  expect(rows).toHaveLength(25)
  await expect(main).toContainText(/عرض\s*26\s*–\s*50\s*من\s*120\s*سجل/)
  await expect(page.getByRole('button', { name: /السابق/ })).toBeVisible()
  await page.screenshot({ path: `${shots}/ar-contacts-page-2.png` })
  await account.api.dispose()
})

test('Arabic and mixed text round-trips without change and the table keeps the number in order', async ({ page }) => {
  const account = await signUp('ar')
  const [contact] = await createContacts(account, [{
    first_name: 'أحمد', last_name: 'علي', email: `ahmad-${stamp()}@example.test`,
    phone: '+20 100 555 0199', street_address: '١٢ شارع النيل — فرع Cairo 2026',
  }])
  await createCompanies(account, [{ name: 'شركة النور', industry: 'Software' }])
  const stored = (await (await account.api.get(`/api/v1/contacts/${contact.id}`, { headers: account.headers })).json()).data
  expect(stored.first_name).toBe('أحمد')
  expect(stored.last_name).toBe('علي')
  // Mixed script comes back as typed: nothing normalised, no bidi marks added in transit.
  expect(stored.street_address).toBe('١٢ شارع النيل — فرع Cairo 2026')

  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('أحمد', { exact: true })).toBeVisible()
  await expect(page.getByText('علي', { exact: true })).toBeVisible()
  const row = page.locator('table tbody tr').filter({ hasText: '+20 100 555 0199' })
  await expect(row).toHaveCount(1)
  // The phone stays a value: its own cell declares LTR so the number is not reordered.
  expect(await row.locator('span[dir="ltr"]').first().innerText()).toBe('+20 100 555 0199')
  await page.screenshot({ path: `${shots}/ar-contacts-arabic-data.png` })
  await account.api.dispose()
})

test('a refused inline edit reports the conflict in Arabic, not the transport sentence', async ({ page }) => {
  const account = await signUp('ar')
  const [contact] = await createContacts(account, [{
    first_name: 'سارة', last_name: 'حسن', email: `sara-${stamp()}@example.test`,
  }])
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('سارة', { exact: true })).toBeVisible()

  // Another writer moves the record on, so the row the browser loaded is now stale.
  const current = await account.api.get(`/api/v1/contacts/${contact.id}`, { headers: account.headers })
  const tag = current.headers()['etag']
  const bumped = await account.api.fetch(`/api/v1/contacts/${contact.id}`, {
    method: 'PATCH',
    headers: { ...account.headers, 'If-Match': tag, 'Content-Type': 'application/json' },
    data: { first_name: 'سارة' },
  })
  expect(bumped.status(), await bumped.text()).toBe(200)

  const cell = page.locator('table tbody tr').filter({ hasText: 'sara-' })
    .getByRole('cell').filter({ hasText: 'sara-' }).first()
  // The editor is reached from the pencil the cell reveals on hover, not from a double click.
  await cell.hover()
  await cell.locator('button').click()
  const editor = page.locator('table input').first()
  await expect(editor).toBeVisible()
  await editor.fill(`changed-${stamp()}@example.test`)
  await editor.press('Enter')

  await expect(page.getByText('عُدّل هذا السجل في مكان آخر. أعد تحميله ثم أعد المحاولة.')).toBeVisible({ timeout: 30000 })
  await expect(page.getByText('The contact changed. Reload it before saving.')).toHaveCount(0)
  await expect(page.getByText('تم تحديث جهة الاتصال', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: `${shots}/ar-contacts-edit-conflict.png` })
  await account.api.dispose()
})

test('the advanced filter sheet opens in Arabic, RTL, and closes with Escape', async ({ page }) => {
  const account = await signUp('ar')
  await createContacts(account, arabicContacts(4))
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })

  await page.getByRole('button', { name: 'عوامل التصفية' }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText('عوامل التصفية')
  expect(await directionOf(sheet)).toBe('rtl')
  await page.screenshot({ path: `${shots}/ar-contacts-filter-sheet.png` })
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await account.api.dispose()
})

test('changing the account language re-words the screen and never rewrites the query', async ({ page }) => {
  const account = await signUp('en')
  await createContacts(account, [{ first_name: 'نور', last_name: 'الدين', email: `nour-${stamp()}@example.test` }])
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })

  // The screen re-queries while the user types, so the request that matters is the one whose
  // document actually carries the typed search — not whichever list call is still in flight.
  const searchQuery = (search: string) => page.waitForResponse(response => {
    if (new URL(response.url()).pathname !== '/api/v1/contacts/query') return false
    if (response.request().method() !== 'POST') return false
    const body = response.request().postDataJSON() as { search?: string } | null
    return body?.search === search
  }, { timeout: 60000 })
  const englishRequest = searchQuery('نور')
  await page.getByPlaceholder('Search contacts...').fill('نور')
  const englishBody = (await englishRequest).request().postDataJSON()
  expect(englishBody.search).toBe('نور')

  const writes: string[] = []
  page.on('request', request$ => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(request$.method())
      && new URL(request$.url()).pathname.startsWith('/api/v1/')) {
      writes.push(request$.method() + ' ' + new URL(request$.url()).pathname)
    }
  })

  await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
  await page.getByLabel(/Language|اللغة/).first().click()
  await page.getByRole('option', { name: /العربية/ }).click()
  await page.getByRole('button', { name: 'Save All Changes' }).click()
  // The save button is the signal: it is only re-worded after the server confirmed the switch.
  await expect(page.getByRole('button', { name: 'حفظ جميع التغييرات' })).toBeVisible({ timeout: 30000 })
  // A session refresh is not a change to the data under test, and the profile save is the one write
  // the user asked for. Any other write would mean the language switch rewrote something.
  const unexpectedWrites = writes.filter(entry =>
    entry !== 'PUT /api/v1/settings/profile' && !entry.startsWith('POST /api/v1/auth/'))
  expect(unexpectedWrites).toEqual([])
  expect(writes).toContain('PUT /api/v1/settings/profile')

  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'جهات الاتصال' })).toBeVisible()
  const arabicRequest = searchQuery('نور')
  await page.getByPlaceholder('ابحث في جهات الاتصال...').fill('نور')
  const arabicBody = (await arabicRequest).request().postDataJSON()
  expect(arabicBody).toEqual(englishBody)
  await account.api.dispose()
})

test('a phone-width Arabic list keeps its controls on screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const account = await signUp('ar')
  await createContacts(account, arabicContacts(30))
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })

  await expect(page.getByRole('heading', { name: 'جهات الاتصال' })).toBeVisible()
  const filters = page.getByRole('button', { name: 'عوامل التصفية' }).first()
  const box = await filters.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
  const search = await page.getByPlaceholder('ابحث في جهات الاتصال...').boundingBox()
  expect(search).not.toBeNull()
  expect(search!.x + search!.width).toBeLessThanOrEqual(390)
  await page.screenshot({ path: `${shots}/ar-contacts-mobile-390.png` })
  await account.api.dispose()
})

test('a module outside the two lists keeps its English defaults for an Arabic account', async ({ page }) => {
  const account = await signUp('ar')
  await signIn(page, account)
  await page.goto('/deals', { waitUntil: 'domcontentloaded' })

  // The shell does not flip for an unlocalized module, and no Arabic reaches its screen either.
  expect(await directionOf(page.locator('main').first())).toBe('ltr')
  const main = await page.locator('main').first().innerText()
  expect(main).not.toMatch(arabic)
  await account.api.dispose()
})


test('the quick preview rail opens in Arabic and RTL on the contacts list while preserving workspace data', async ({ page }) => {
  const account = await signUp('ar')
  await createContacts(account, [{
    first_name: 'سلمى', last_name: 'حجازي', email: `salma-${stamp()}@example.test`, phone: '+20 109 222 0188',
  }])
  await signIn(page, account)
  await page.goto('/contacts', { waitUntil: 'domcontentloaded' })

  const row = page.locator('tbody tr', { hasText: 'سلمى' }).first()
  await expect(row).toBeVisible()
  // The preview icon is the first icon button after the Property History icon button in the actions cell.
  const actionsCell = row.locator('td').last()
  await actionsCell.locator('button').nth(1).click()

  await expect(page.getByText('معاينة', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /عرض السجل/ })).toBeVisible()
  await expect(page.getByText('المعلومات الأساسية', { exact: true })).toBeVisible()
  await expect(page.getByText('السجل الأخير', { exact: true })).toBeVisible()
  await expect(page.getByText('View record', { exact: true })).toHaveCount(0)
  // Workspace data stays untouched inside the rail.
  await expect(page.getByText('سلمى حجازي')).toBeVisible()
  await page.screenshot({ path: `${shots}/ar-contacts-preview-panel.png` })

  // Opening the ticket quick action opens the localized ticket sheet in RTL.
  await page.getByRole('button', { name: 'تذكرة' }).first().click()
  const ticketSheet = page.getByRole('dialog')
  await expect(ticketSheet).toBeVisible()
  expect(await directionOf(ticketSheet)).toBe('rtl')
  await expect(ticketSheet).toContainText('تذكرة')
  await page.keyboard.press('Escape')
  await account.api.dispose()
})

test('the contact detail page, its Related rail, and its company sub-sheet follow the account language', async ({ page }) => {
  const account = await signUp('ar')
  const [created] = await createContacts(account, [{
    first_name: 'كريم', last_name: 'الشافعي', email: `karim-${stamp()}@example.test`, phone: '+20 101 777 0144',
  }])
  const contactId = String(created.id)
  await signIn(page, account)
  await page.goto(`/contacts/${contactId}`, { waitUntil: 'domcontentloaded' })

  await expectPageRoot(page, 'rtl', 'ar')
  await expect(page.getByRole('heading', { name: 'كريم الشافعي' })).toBeVisible()
  await expect(page.locator('[title="مسؤول جهة الاتصال"]')).toBeVisible()
  await expect(page.locator('[title="إجراءات أخرى"]')).toBeVisible()
  await expect(page.getByText('الملخص', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('نظرة عامة', { exact: true })).toBeVisible()
  await expect(page.getByText('انقر هنا لإضافة نشاط...')).toBeVisible()
  await page.screenshot({ path: `${shots}/ar-contact-detail.png` })

  // Switch the right rail to Related (`ذات الصلة`) and open the Add Company slide-over.
  await page.getByRole('button', { name: /^ذات الصلة/ }).click()
  await expect(page.getByText('لا توجد شركة مرتبطة.')).toBeVisible()
  await page.getByRole('button', { name: '+ إضافة شركة' }).click()
  await expect(page.getByText('إنشاء شركة')).toBeVisible()
  await expect(page.getByRole('button', { name: 'إنشاء جديد' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'إضافة موجود' })).toBeVisible()
  await expect(page.getByPlaceholder('مثال: شركة أكمي')).toBeVisible()
  await page.screenshot({ path: `${shots}/ar-contact-add-company-sheet.png` })
  await account.api.dispose()

  // An English account keeps the detail page in English and LTR.
  const englishAccount = await signUp('en')
  const [enContact] = await createContacts(englishAccount, [{
    first_name: 'Clara', last_name: 'Vance', email: `clara-${stamp()}@example.test`,
  }])
  await signIn(page, englishAccount)
  await page.goto(`/contacts/${String(enContact.id)}`, { waitUntil: 'domcontentloaded' })
  await expectPageRoot(page, 'ltr', 'en')
  await expect(page.getByRole('heading', { name: 'Clara Vance' })).toBeVisible()
  await expect(page.locator('[title="Contact owner"]')).toBeVisible()
  await expect(page.getByText('Click here to add an activity...')).toBeVisible()
  await englishAccount.api.dispose()
})

test('the company detail page, its Related rail, and its contact sub-sheet render in Arabic and RTL', async ({ page }) => {
  const account = await signUp('ar')
  const [company] = await createCompanies(account, [{
    name: 'شركة الرواد التقنية', domain: `rowad-${stamp()}.example.test`, industry: 'Technology',
  }])
  const companyId = String(company.id)
  await signIn(page, account)
  await page.goto(`/companies/${companyId}`, { waitUntil: 'domcontentloaded' })

  await expectPageRoot(page, 'rtl', 'ar')
  await expect(page.getByRole('heading', { name: 'شركة الرواد التقنية' })).toBeVisible()
  await expect(page.locator('[title="مسؤول الشركة"]')).toBeVisible()
  await expect(page.getByText('الملخص', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('نظرة عامة', { exact: true })).toBeVisible()
  await page.screenshot({ path: `${shots}/ar-company-detail.png` })

  await page.getByRole('button', { name: /^ذات الصلة/ }).click()
  await expect(page.getByText('لا توجد جهات اتصال مرتبطة.')).toBeVisible()
  await page.getByRole('button', { name: '+ إضافة جهة اتصال' }).click()
  await expect(page.getByText('إنشاء جهة اتصال')).toBeVisible()
  await expect(page.getByPlaceholder('مثال: أحمد')).toBeVisible()
  await account.api.dispose()
})

test('the internal record settings routes render in Arabic and RTL for an Arabic account', async ({ page }) => {
  const account = await signUp('ar')
  const [company] = await createCompanies(account, [{
    name: 'شركة المدار', domain: `madar-${stamp()}.example.test`,
  }])
  await signIn(page, account)

  await page.goto('/contacts/settings/record-fields', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'حقول السجل' })).toBeVisible()
  await expect(page.getByText('اختر ما يظهر في قسمي الملخص والتفاصيل في سجل جهة الاتصال.')).toBeVisible()
  expect(await directionOf(page.locator('main [dir="rtl"]').first())).toBe('rtl')
  await page.screenshot({ path: `${shots}/ar-contact-settings-fields.png` })

  await page.goto('/contacts/settings/form', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('تعديل نموذج جهة الاتصال')).toBeVisible()
  await expect(page.getByRole('button', { name: 'حفظ وخروج' })).toBeVisible()
  expect(await directionOf(page.locator('main [dir="rtl"]').first())).toBe('rtl')

  await page.goto('/contacts/settings/record-page', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('صفحة سجل جهة الاتصال')).toBeVisible()
  await expect(page.getByText('العرض الافتراضي')).toBeVisible()
  expect(await directionOf(page.locator('main [dir="rtl"]').first())).toBe('rtl')

  await page.goto(`/companies/${String(company.id)}/settings`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('عن هذه الشركة').first()).toBeVisible()
  expect(await directionOf(page.locator('main [dir="rtl"]').first())).toBe('rtl')
  await account.api.dispose()
})
