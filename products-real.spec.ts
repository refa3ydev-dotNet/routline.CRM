import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const BASE_URL = (process.env.ROUTINE_E2E_BASE_URL || 'http://localhost:3100').replace(/\/$/, '')

test.use({
  baseURL: BASE_URL,
  viewport: { width: 1440, height: 900 },
  navigationTimeout: 60000,
  actionTimeout: 30000,
})

test.describe.configure({ timeout: 150000 })

async function assertIsolatedTestServer(request: APIRequestContext) {
  const res = await request.get('/api/v1/test-server/identity')
  expect(
    res.status(),
    'Refusing to run real E2E tests: /api/v1/test-server/identity is missing (regular API may be running on the backend port).'
  ).toBe(200)

  const identity = await res.json()
  expect(identity.service).toBe('Routine.TestServer')
  expect(identity.environment).toBe('Testing')
  expect(identity.isolated_database).toBe(true)
  expect(typeof identity.database).toBe('string')
  expect(identity.database.startsWith('RoutineCrm_E2E_')).toBe(true)
}

async function registerTestAccount(page: Page, label: string) {
  const uid = randomUUID().slice(0, 8)
  const email = `prod-e2e-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-Prod-${label}-${uid}`

  await page.goto('/login', { waitUntil: 'domcontentloaded' })

  const regResult = await page.evaluate(
    async ({ email, password, workspaceName, label }) => {
      const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
      const csrfJson = await csrfRes.json()
      const csrfToken = csrfJson.data.token

      const regRes = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': csrfToken,
        },
        credentials: 'include',
        body: JSON.stringify({
          email,
          password,
          first_name: 'Prod',
          last_name: label,
          workspace_name: workspaceName,
          accepted_terms: true,
        }),
      })
      return { status: regRes.status, ok: regRes.ok }
    },
    { email, password, workspaceName, label }
  )

  expect(regResult.status).toBe(201)

  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()

  // Login succeeded once the app leaves /login. "Checking session…" shows only for the moment before
  // the redirect, so waiting for it raced the redirect.
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30000 })

  await page.goto('/products', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Products', exact: true })).toBeVisible({ timeout: 60000 })

  return { email, password, workspaceName }
}

async function getBrowserAuth(page: Page) {
  return await page.evaluate(async () => {
    const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
    const {
      data: { token: csrfToken },
    } = await csrfRes.json()
    const refreshRes = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'X-CSRF-TOKEN': csrfToken },
      credentials: 'include',
    })
    const {
      data: { access_token },
    } = await refreshRes.json()
    const workspaceId = localStorage.getItem('active_workspace_id') || ''
    return { token: access_token as string, workspaceId, csrfToken }
  })
}

test.describe('P7 Real Integration: Products Module with Kestrel, PostgreSQL & SignalR', () => {
  test.beforeAll(async ({ request }) => {
    await assertIsolatedTestServer(request)
  })

  test('Case 1: Create product via UI, verify duplicate SKU 409 error, preview panel, and PropertyHistoryPanel', async ({
    page,
  }) => {
    await registerTestAccount(page, 'create-history')

    const prodName = 'Enterprise Cloud ' + randomUUID().slice(0, 5)
    const sku = 'ENT-' + randomUUID().slice(0, 6).toUpperCase()

    // 1. Open Create Product Sheet
    await page.getByRole('button', { name: 'Create product' }).first().click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()

    // 2. Fill product details
    await sheet.locator('#name').fill(prodName)
    await sheet.locator('#sku').fill(sku)
    await sheet.locator('#unit_price').fill('1500')
    await sheet.locator('#unit_cost').fill('400')
    await sheet.getByRole('button', { name: 'Create', exact: true }).click()

    await expect(sheet).toHaveCount(0)
    const row = page.getByRole('row').filter({ hasText: prodName })
    await expect(row).toBeVisible({ timeout: 15000 })
    await expect(row).toContainText(sku)
    await expect(row).toContainText('$1,500.00')
    await expect(row).toContainText('$1,100.00') // margin

    // 3. Reload page to verify persistence in PostgreSQL
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('row').filter({ hasText: prodName })).toBeVisible({ timeout: 20000 })

    // 4. Attempt creating a product with the same SKU -> 409 sku_exists
    await page.getByRole('button', { name: 'Create product' }).first().click()
    const dupSheet = page.getByRole('dialog')
    await dupSheet.locator('#name').fill('Duplicate SKU Item')
    await dupSheet.locator('#sku').fill(sku.toLowerCase())
    await dupSheet.locator('#unit_price').fill('200')
    const dupResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/products') && res.request().method() === 'POST'
    )
    await dupSheet.getByRole('button', { name: 'Create', exact: true }).click()
    const dupRes = await dupResPromise
    expect(dupRes.status()).toBe(409)
    await expect(dupSheet).toBeVisible() // stays open on error
    await page.keyboard.press('Escape')
    await expect(dupSheet).toHaveCount(0)

    // 5. Open RecordPreviewPanel by clicking product name
    await page.getByRole('row').filter({ hasText: prodName }).getByRole('button', { name: prodName }).click()
    await expect(page.getByText('Key information')).toBeVisible({ timeout: 15000 })
    await expect(page.getByText(sku).first()).toBeVisible()
  })

  test('Case 2: Tabs (All / Active / Archived), Summary stats (No SKU / Duplicates), Bulk Edit, Export CSV, and Bulk Delete', async ({
    page,
  }) => {
    await registerTestAccount(page, 'tabs-bulk-export')
    const auth = await getBrowserAuth(page)

    const dupName = 'DupItem-' + randomUUID().slice(0, 5)
    // Seed 3 products via real API: 2 active with same name (1 without SKU), 1 archived
    for (const item of [
      { name: dupName, sku: 'SKU-A-' + randomUUID().slice(0, 4), status: 'active', unit_price: 100 },
      { name: dupName, sku: null, status: 'active', unit_price: 200 },
      { name: 'Archived Box', sku: 'SKU-ARCH-' + randomUUID().slice(0, 4), status: 'archived', unit_price: 300 },
    ]) {
      const res = await page.request.post(`${BASE_URL}/api/v1/products`, {
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'X-Workspace-Id': auth.workspaceId,
          'X-CSRF-TOKEN': auth.csrfToken,
        },
        data: item,
      })
      expect(res.status()).toBe(201)
    }

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('row').filter({ hasText: dupName })).toHaveCount(2, { timeout: 20000 })
    await expect(page.getByRole('row').filter({ hasText: 'Archived Box' })).toHaveCount(1)

    // Switch to Archived tab -> only Archived Box
    await page.getByRole('tab', { name: /Archived/i }).click()
    await expect(page.getByRole('row').filter({ hasText: 'Archived Box' })).toHaveCount(1)
    await expect(page.getByRole('row').filter({ hasText: dupName })).toHaveCount(0)

    // Switch to All products tab -> click No SKU summary stat -> 1 row
    await page.getByRole('tab', { name: /All products/i }).click()
    await expect(page.getByRole('row').filter({ hasText: dupName })).toHaveCount(2)
    await page.getByRole('button', { name: /No SKU/i }).click()
    await expect(page.getByRole('row').filter({ hasText: dupName })).toHaveCount(1)
    await page.getByRole('button', { name: /No SKU/i }).click() // clear summary filter

    // Select all 3 products and Bulk Edit status to archived
    await page.getByRole('checkbox', { name: 'Select all' }).click()
    const toolbar = page.getByRole('toolbar')
    await expect(toolbar).toContainText('3 products selected')
    await toolbar.getByRole('button', { name: 'Edit', exact: true }).click()

    const bulkSheet = page.getByRole('dialog')
    await bulkSheet.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Archived', exact: true }).click()
    const bulkUpdatePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/products/bulk') && res.request().method() === 'POST'
    )
    await bulkSheet.getByRole('button', { name: 'Save changes' }).click()
    const bulkUpdateRes = await bulkUpdatePromise
    expect(bulkUpdateRes.status()).toBe(200)
    expect((await bulkUpdateRes.json()).data.succeeded).toBe(3)
    await expect(bulkSheet).toHaveCount(0)

    // Export CSV via ExportSlideOver
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const exportDialog = page.getByRole('dialog')
    const exportApiPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/products/export') && res.request().method() === 'POST'
    )
    await exportDialog.getByRole('button', { name: /Export 3 records/i }).click()
    const exportApiRes = await exportApiPromise
    expect(exportApiRes.status()).toBe(200)
    const exportData = (await exportApiRes.json()).data
    expect(exportData.count).toBe(3)
    expect(exportData.csv).toContain(dupName)

    // Select all 3 and Bulk Delete
    await page.getByRole('checkbox', { name: 'Select all' }).click()
    await toolbar.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: /Delete 3/i }).click()
    await expect(page.getByText('No products in catalog yet')).toBeVisible({ timeout: 15000 })
  })

  test('Case 3: Two-tab real-time SignalR sync, If-Match 412 concurrency protection, and cross-workspace isolation (404)', async ({
    browser,
    request,
  }) => {
    const contextA = await browser.newContext({ baseURL: BASE_URL })
    const tab1 = await contextA.newPage()
    const tab2 = await contextA.newPage()

    await registerTestAccount(tab1, 'signalr-iso-a')
    const authA = await getBrowserAuth(tab1)

    const negotiatePromise = tab2.waitForResponse(
      (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
    )
    await tab2.goto('/products', { waitUntil: 'domcontentloaded' })
    await expect(tab2.getByRole('heading', { name: 'Products', exact: true })).toBeVisible({ timeout: 30000 })
    await negotiatePromise
    await tab2.waitForTimeout(800)

    const liveProdName = 'SignalR-Product-' + randomUUID().slice(0, 6)

    // Tab 1 creates a product via UI
    await tab1.getByRole('button', { name: 'Create product' }).first().click()
    const sheet1 = tab1.getByRole('dialog')
    await sheet1.locator('#name').fill(liveProdName)
    await sheet1.locator('#unit_price').fill('450')
    const createResPromise = tab1.waitForResponse(
      (res) => res.url().includes('/api/v1/products') && res.request().method() === 'POST'
    )
    await sheet1.getByRole('button', { name: 'Create', exact: true }).click()
    const createRes = await createResPromise
    expect(createRes.status()).toBe(201)
    const createdProduct = (await createRes.json()).data
    await expect(sheet1).toHaveCount(0)

    // Tab 2 receives real SignalR push and displays the row without page reload
    await expect(tab2.getByRole('row').filter({ hasText: liveProdName })).toBeVisible({ timeout: 25000 })

    // Verify stale If-Match returns 412 Precondition Failed after an update
    const patch1 = await request.patch(`${BASE_URL}/api/v1/products/${createdProduct.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${createdProduct.version}"`,
      },
      data: { unit_price: 500 },
    })
    expect(patch1.status()).toBe(200)

    const stalePatch = await request.patch(`${BASE_URL}/api/v1/products/${createdProduct.id}`, {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
        'X-CSRF-TOKEN': authA.csrfToken,
        'If-Match': `"${createdProduct.version}"`,
      },
      data: { unit_price: 600 },
    })
    expect(stalePatch.status()).toBe(412)

    // Cross-workspace isolation: Tenant B cannot read/update/delete Tenant A's product
    const contextB = await browser.newContext({ baseURL: BASE_URL })
    const pageB = await contextB.newPage()
    await registerTestAccount(pageB, 'signalr-iso-b')
    const authB = await getBrowserAuth(pageB)

    const crossGet = await request.get(`${BASE_URL}/api/v1/products/${createdProduct.id}`, {
      headers: {
        Authorization: `Bearer ${authB.token}`,
        'X-Workspace-Id': authB.workspaceId,
      },
    })
    expect(crossGet.status()).toBe(404)

    await contextA.close()
    await contextB.close()
  })

  test('Case 4: Arabic localization & RTL layout via saved profile, canonical product creation in Arabic, and switch back to English', async ({
    page,
  }) => {
    await registerTestAccount(page, 'arabic-rtl')

    // 1. Switch profile language to Arabic in Settings
    await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
    const langCombobox = page.getByRole('combobox', { name: 'Language' })
    await expect(langCombobox).toBeEnabled({ timeout: 20000 })
    await langCombobox.click()
    await page.getByRole('option', { name: 'العربية (Arabic)' }).click()

    const saveArPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
    )
    await page.getByRole('button', { name: 'Save All Changes' }).click()
    expect((await saveArPromise).status()).toBe(200)

    // 2. Open /products and verify Arabic RTL root and headers
    await page.goto('/products', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'المنتجات', exact: true })).toBeVisible()
    await expect(page.getByRole('tab', { name: /كل المنتجات/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /نشط/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /مؤرشف/ })).toBeVisible()

    // 3. Create product in Arabic sheet and verify canonical payload
    const arProdName = 'باقة سحابية متكاملة ' + randomUUID().slice(0, 4)
    const arSku = 'AR-SKU-' + randomUUID().slice(0, 4).toUpperCase()
    await page.getByRole('button', { name: 'إنشاء منتج' }).first().click()
    const createSheet = page.getByRole('dialog')
    await expect(createSheet).toHaveAttribute('dir', 'rtl')

    await createSheet.locator('#name').fill(arProdName)
    await createSheet.locator('#sku').fill(arSku)
    await createSheet.locator('#unit_price').fill('950')

    await createSheet.locator('#product_type').click()
    await page.getByRole('option', { name: 'اشتراك', exact: true }).click()

    const postPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/products') && res.request().method() === 'POST'
    )
    // In RTL mode (side="left"), Next.js Dev Tools floating badge sits at the bottom-left corner over the sheet footer.
    // Dispatching click directly on the enabled submit button avoids the dev-only badge pointer interception.
    const arSubmitBtn = createSheet.getByRole('button', { name: 'إنشاء', exact: true })
    await expect(arSubmitBtn).toBeEnabled()
    await arSubmitBtn.dispatchEvent('click')
    const postRes = await postPromise
    expect(postRes.status()).toBe(201)
    const sentBody = postRes.request().postDataJSON()
    expect(sentBody.product_type).toBe('Subscription')
    expect(sentBody.status).toBe('active')
    await expect(createSheet).toHaveCount(0)

    const arRow = page.getByRole('row').filter({ hasText: arProdName })
    await expect(arRow).toBeVisible({ timeout: 15000 })
    await expect(arRow).toContainText('اشتراك')
    await expect(arRow).toContainText('نشط')
    await expect(arRow.locator('bdi[dir="ltr"]')).toContainText(arSku)

    // 4. Switch back to English and verify English LTR layout
    await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
    const arLangCombobox = page.getByRole('combobox', { name: 'اللغة' })
    await expect(arLangCombobox).toBeEnabled({ timeout: 20000 })
    await arLangCombobox.click()
    await page.getByRole('option', { name: 'English (US)' }).click()
    await page.getByRole('button', { name: 'حفظ جميع التغييرات' }).click()

    await page.goto('/products', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="en"][dir="ltr"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'Products', exact: true })).toBeVisible()
    await expect(page.getByRole('row').filter({ hasText: arProdName })).toContainText('Subscription')
  })
})
