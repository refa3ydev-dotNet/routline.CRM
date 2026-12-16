import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const BASE_URL = (process.env.ROUTINE_E2E_BASE_URL || 'http://localhost:3100').replace(/\/$/, '')

test.use({
  baseURL: BASE_URL,
  viewport: { width: 1440, height: 900 },
  navigationTimeout: 60000,
  actionTimeout: 30000,
})

test.describe.configure({ timeout: 120000 })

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
  expect(identity.storage).toBe('TestStorageStore')
  expect(typeof identity.database).toBe('string')
  expect(identity.database.startsWith('RoutineCrm_E2E_')).toBe(true)

  const expectedInstanceId = process.env.ROUTINE_TEST_SERVER_INSTANCE_ID
  if (expectedInstanceId) {
    expect(identity.instance_id).toBe(expectedInstanceId)
  }
  const expectedDb = process.env.ROUTINE_TEST_SERVER_DB
  if (expectedDb) {
    expect(identity.database).toBe(expectedDb)
  }

  const testServerUrl = process.env.ROUTINE_TEST_SERVER_URL
  if (testServerUrl) {
    const directRes = await request.get(`${testServerUrl.replace(/\/$/, '')}/api/v1/test-server/identity`)
    expect(directRes.status()).toBe(200)
    const directIdentity = await directRes.json()
    expect(directIdentity.instance_id).toBe(identity.instance_id)
    expect(directIdentity.database).toBe(identity.database)
  }
}

/**
 * Registers a brand-new test user and isolated workspace through the real API/UI.
 * No routes are intercepted; all authentication, cookies, and tokens are authentic.
 */
async function registerTestAccount(page: Page, label: string) {
  const uid = randomUUID().slice(0, 8)
  const email = `test-${label}-${uid}@example.test`
  const password = 'Password123!@#'
  const workspaceName = `WS-${label}-${uid}`

  // 1. Visit /login to establish base cookies and environment
  await page.goto('/login', { waitUntil: 'domcontentloaded' })

  // 2. Register via real backend endpoint through Next.js proxy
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
          first_name: 'Test',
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

  // 3. Log in via UI on /login so useAuth, cookies, localStorage, SignalR are fully initialized
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()

  // Wait until login succeeds and the app leaves /login. "Checking session…" is shown only for the
  // moment before the redirect, so waiting for it raced the redirect and missed it.
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 30000 })

  // Navigate directly to /documents
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })

  return { email, password, workspaceName }
}

/**
 * Obtains an authentic access token and current workspace ID from the browser session.
 */
async function getBrowserAuth(page: Page) {
  return await page.evaluate(async () => {
    const csrfRes = await fetch('/api/v1/auth/csrf', { credentials: 'include' })
    const { data: { token: csrfToken } } = await csrfRes.json()
    const refreshRes = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'X-CSRF-TOKEN': csrfToken },
      credentials: 'include',
    })
    const { data: { access_token } } = await refreshRes.json()
    const workspaceId = localStorage.getItem('active_workspace_id') || ''
    return { token: access_token as string, workspaceId, csrfToken }
  })
}

test.describe('M6 Real Integration: Documents Module with Kestrel, PostgreSQL & SignalR', () => {
  test.beforeAll(async ({ request }) => {
    await assertIsolatedTestServer(request)
  })

  test('Case 1: Upload document, verify size and type, download via UI button, and match binary bytes', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept())

    await registerTestAccount(page, 'upload-dl')

    const pdfContent = '%PDF-1.7\n%Real-Browser-Verification-Payload-M6\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF'
    const pdfBuffer = Buffer.from(pdfContent, 'utf-8')
    const fileName = 'real-contract-' + randomUUID().slice(0, 6) + '.pdf'

    // 1. Open upload sheet
    await page.getByRole('button', { name: 'Upload document' }).first().click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()

    // 2. Select file and fill title
    await sheet.locator('input[type="file"]').setInputFiles({
      name: fileName,
      mimeType: 'application/pdf',
      buffer: pdfBuffer,
    })
    await sheet.locator('#title').fill(fileName)

    // 3. Select Document Type: "Contract"
    await sheet.locator('button:has-text("Select type"), button:has-text("General")').click()
    await page.getByRole('option', { name: 'Contract' }).click()

    // 4. Submit upload
    await sheet.getByRole('button', { name: 'Upload', exact: true }).click()

    // 5. Verify toast and row appearance with type and size
    await expect(page.locator('[data-sonner-toaster]')).toContainText(fileName, { timeout: 15000 })
    await expect(sheet).toHaveCount(0)

    const docRow = page.getByRole('row').filter({ hasText: fileName })
    await expect(docRow).toBeVisible({ timeout: 15000 })
    await expect(docRow).toContainText('Contract')
    await expect(docRow).toContainText(/\d+(\.\d+)?\s*(B|KB|MB)/)

    // 6. Click the UI Download button and verify both /download API response and actual browser download bytes
    await docRow.hover()
    const [download, downloadApiRes] = await Promise.all([
      page.context().waitForEvent('download'),
      page.waitForResponse(
        (res) => res.url().includes('/api/v1/documents/') && res.url().endsWith('/download') && res.request().method() === 'GET'
      ),
      docRow.locator('button[title="Download"]').click(),
    ])

    expect(downloadApiRes.status()).toBe(200)
    const dlJson = await downloadApiRes.json()
    expect(dlJson.data.url).toBeDefined()
    expect(dlJson.data.object_key).toBeUndefined()

    expect(download.suggestedFilename()).toBe(fileName)
    const stream = await download.createReadStream()
    expect(stream).not.toBeNull()
    const chunks: Buffer[] = []
    for await (const chunk of stream!) {
      chunks.push(Buffer.from(chunk))
    }
    const downloadedBuffer = Buffer.concat(chunks)
    const downloadedText = downloadedBuffer.toString('utf-8')

    expect(downloadedBuffer.length).toBe(pdfBuffer.length)
    expect(downloadedText).toBe(pdfContent)
    expect(downloadedText.startsWith('%PDF-1.7')).toBe(true)
    expect(downloadedText).toContain('%Real-Browser-Verification-Payload-M6')
    expect(downloadedText.trim().endsWith('%%EOF')).toBe(true)
  })

  test('Case 2: Change document type via UI and verify persistence', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept())
    await registerTestAccount(page, 'type-edit')

    const fileName = 'type-change-' + randomUUID().slice(0, 6) + '.pdf'
    const pdfContent = '%PDF-1.7\n%Type-Test\n%%EOF'

    // Upload with initial type "General"
    await page.getByRole('button', { name: 'Upload document' }).first().click()
    const sheet = page.getByRole('dialog')
    await sheet.locator('input[type="file"]').setInputFiles({
      name: fileName,
      mimeType: 'application/pdf',
      buffer: Buffer.from(pdfContent, 'utf-8'),
    })
    await sheet.locator('#title').fill(fileName)
    await sheet.getByRole('button', { name: 'Upload', exact: true }).click()
    await expect(sheet).toHaveCount(0)

    const docRow = page.getByRole('row').filter({ hasText: fileName })
    await expect(docRow).toBeVisible()
    await expect(docRow).toContainText('General')

    // Open document detail page via UI row click
    await docRow.getByText(fileName, { exact: true }).click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+/i, { timeout: 45000 })
    await expect(page.getByRole('heading', { name: fileName })).toBeVisible({ timeout: 20000 })

    // Edit "File type" in the Summary rail via UI
    const typeFieldRow = page.locator('div.group').filter({ has: page.locator('[aria-label="File type"]') }).first()
    await expect(typeFieldRow).toContainText('General')
    await typeFieldRow.getByRole('button', { name: 'General' }).click()

    const typeSelect = typeFieldRow.getByRole('combobox')
    await expect(typeSelect).toBeVisible()
    await typeSelect.click()

    const patchPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/') && res.request().method() === 'PATCH'
    )
    await page.getByRole('option', { name: 'Proposal', exact: true }).click()

    const patchRes = await patchPromise
    expect(patchRes.status()).toBe(200)
    expect(patchRes.request().postDataJSON()).toEqual({ document_type: 'Proposal' })
    await expect(page.locator('[data-sonner-toaster]')).toContainText('Document updated', { timeout: 15000 })
    await expect(typeFieldRow).toContainText('Proposal')

    // Navigate back to /documents via UI breadcrumb link and verify row updated & persisted across reload
    await page.locator('#main-content').getByRole('link', { name: 'Documents' }).click()
    await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 20000 })

    const updatedRow = page.getByRole('row').filter({ hasText: fileName })
    await expect(updatedRow).toBeVisible({ timeout: 15000 })
    await expect(updatedRow).toContainText('Proposal')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('row').filter({ hasText: fileName })).toContainText('Proposal', { timeout: 15000 })

    // Proposals tab filters server-side and displays the updated document
    await page.getByText('Proposals', { exact: true }).click()
    await expect(page.getByRole('row').filter({ hasText: fileName })).toBeVisible({ timeout: 15000 })
  })

  test('Case 3: Folder creation, moving existing document into folder via UI, and folder navigation', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept())
    await registerTestAccount(page, 'folder-mgmt')

    const folderName = 'Folder-' + randomUUID().slice(0, 6)
    const fileName = 'move-doc-' + randomUUID().slice(0, 6) + '.pdf'

    // 1. Create a new folder via UI
    await page.getByRole('button', { name: 'New folder' }).click()
    const folderModal = page.getByRole('dialog')
    await expect(folderModal).toBeVisible()
    await folderModal.locator('#name').fill(folderName)
    await folderModal.getByRole('button', { name: 'Create Folder' }).click()
    await expect(folderModal).toHaveCount(0)

    const folderBtn = page.getByRole('button').filter({ hasText: folderName })
    await expect(folderBtn).toBeVisible({ timeout: 15000 })
    await expect(folderBtn).toContainText('(0)')

    // 2. Upload a document at root level via UI
    await page.getByRole('button', { name: 'Upload document' }).first().click()
    const uploadSheet = page.getByRole('dialog')
    await uploadSheet.locator('input[type="file"]').setInputFiles({
      name: fileName,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7\nRoot document to be moved\n%%EOF', 'utf-8'),
    })
    await uploadSheet.locator('#title').fill(fileName)
    await uploadSheet.getByRole('button', { name: 'Upload', exact: true }).click()
    await expect(uploadSheet).toHaveCount(0)

    const rootDocRow = page.getByRole('row').filter({ hasText: fileName })
    await expect(rootDocRow).toBeVisible({ timeout: 15000 })

    // 3. Move document into the folder using the UI "Move to folder" action
    await rootDocRow.hover()
    await rootDocRow.getByRole('button', { name: 'Move to folder' }).click()

    const movePatchPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/') && res.request().method() === 'PATCH'
    )
    await page.getByRole('menuitem', { name: folderName, exact: true }).click()

    const moveRes = await movePatchPromise
    expect(moveRes.status()).toBe(200)
    expect(moveRes.request().headers()['if-match']).toBeTruthy()
    expect(moveRes.request().postDataJSON()?.folder_id).toBeTruthy()
    await expect(page.locator('[data-sonner-toaster]')).toContainText(`Moved "${fileName}" to "${folderName}"`, {
      timeout: 15000,
    })
    await expect(folderBtn).toContainText('(1)', { timeout: 15000 })

    // 4. Enter folder in the UI and verify moved document is listed
    await folderBtn.click()
    await expect(page.getByRole('button', { name: 'Back to all documents' })).toBeVisible()
    const inFolderRow = page.getByRole('row').filter({ hasText: fileName })
    await expect(inFolderRow).toBeVisible({ timeout: 15000 })

    // 5. Return to all documents, reload, and verify persistence inside folder
    await page.getByRole('button', { name: 'Back to all documents' }).click()
    await expect(page.getByRole('button', { name: 'Back to all documents' })).toHaveCount(0)
    await page.reload({ waitUntil: 'domcontentloaded' })
    const persistedFolderBtn = page.getByRole('button').filter({ hasText: folderName })
    await expect(persistedFolderBtn).toContainText('(1)', { timeout: 15000 })
    await persistedFolderBtn.click()
    await expect(page.getByRole('row').filter({ hasText: fileName })).toBeVisible({ timeout: 15000 })
  })

  test('Case 4: Deletion of document and folder (contained document moves to root)', async ({ page }) => {
    await registerTestAccount(page, 'delete-flow')

    const folderName = 'DelFolder-' + randomUUID().slice(0, 6)
    const deletedDocName = 'del-doc-' + randomUUID().slice(0, 6) + '.pdf'
    const folderDocName = 'folder-kept-' + randomUUID().slice(0, 6) + '.pdf'

    // Create folder
    await page.getByRole('button', { name: 'New folder' }).click()
    await page.getByRole('dialog').locator('#name').fill(folderName)
    await page.getByRole('dialog').getByRole('button', { name: 'Create Folder' }).click()
    const folderBtn = page.getByRole('button').filter({ hasText: folderName })
    await expect(folderBtn).toBeVisible({ timeout: 15000 })

    // Upload root document to delete
    await page.getByRole('button', { name: 'Upload document' }).first().click()
    await page.getByRole('dialog').locator('input[type="file"]').setInputFiles({
      name: deletedDocName,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7\nTo Delete\n%%EOF', 'utf-8'),
    })
    await page.getByRole('dialog').locator('#title').fill(deletedDocName)
    await page.getByRole('dialog').getByRole('button', { name: 'Upload', exact: true }).click()

    const docRow = page.getByRole('row').filter({ hasText: deletedDocName })
    await expect(docRow).toBeVisible({ timeout: 15000 })

    // Delete document
    await docRow.hover()
    await docRow.locator('button[title="Delete"]').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('[data-sonner-toaster]')).toContainText('Document deleted', { timeout: 15000 })
    await expect(docRow).toHaveCount(0)

    // Enter folder and upload a document inside it
    await folderBtn.click()
    await page.getByRole('button', { name: 'Upload document' }).first().click()
    await page.getByRole('dialog').locator('input[type="file"]').setInputFiles({
      name: folderDocName,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7\nKept When Folder Deleted\n%%EOF', 'utf-8'),
    })
    await page.getByRole('dialog').locator('#title').fill(folderDocName)
    await page.getByRole('dialog').getByRole('button', { name: 'Upload', exact: true }).click()
    await expect(page.getByRole('row').filter({ hasText: folderDocName })).toBeVisible({ timeout: 15000 })

    // Back to all documents, switch to Folders summary filter, and delete folder
    await page.getByRole('button', { name: 'Back to all documents' }).click()
    await page.getByRole('button', { name: /^\d+\s*folders$/i }).click()
    const folderRow = page.getByRole('row').filter({ hasText: folderName })
    await expect(folderRow).toBeVisible({ timeout: 15000 })
    await folderRow.hover()
    await folderRow.locator('button[title="Delete"]').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('[data-sonner-toaster]')).toContainText('deleted', { timeout: 15000 })
    await expect(folderRow).toHaveCount(0)

    // Switch back to all documents: document from deleted folder stays in workspace root
    await page.getByRole('button', { name: /^\d+\s*documents$/i }).click()
    await expect(page.getByRole('row').filter({ hasText: folderDocName })).toBeVisible({ timeout: 15000 })
  })

  test('Case 5: File rejection for unsupported media type (.exe -> 415) and spoofed PDF content', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept())
    await registerTestAccount(page, 'file-reject')

    await page.getByRole('button', { name: 'Upload document' }).first().click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()

    // Select executable file
    await sheet.locator('input[type="file"]').setInputFiles({
      name: 'malicious-binary.exe',
      mimeType: 'application/x-msdownload',
      buffer: Buffer.from('MZ-fake-pe-binary-header'),
    })
    await sheet.locator('#title').fill('malicious-binary.exe')

    const uploadResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/upload') && res.request().method() === 'POST'
    )
    await sheet.getByRole('button', { name: 'Upload', exact: true }).click()

    const uploadResponse = await uploadResponsePromise
    expect(uploadResponse.status()).toBe(415)

    // Verify real backend rejection toast with 415 contract message
    await expect(page.locator('[data-sonner-toaster]')).toContainText('This file type is not accepted.', { timeout: 15000 })

    // Also test a .pdf file with invalid magic bytes
    await sheet.locator('input[type="file"]').setInputFiles({
      name: 'spoofed.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('NOT-A-VALID-PDF-HEADER'),
    })
    await sheet.locator('#title').fill('spoofed.pdf')

    const spoofedResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/upload') && res.request().method() === 'POST'
    )
    await sheet.getByRole('button', { name: 'Upload', exact: true }).click()
    const spoofedRes = await spoofedResPromise
    expect(spoofedRes.status()).toBe(415)

    // Cancel out of upload sheet
    await sheet.getByRole('button', { name: 'Cancel' }).click()
    await expect(sheet).toHaveCount(0)

    // Verify rejected files are not in documents table
    await expect(page.getByRole('row').filter({ hasText: 'malicious-binary.exe' })).toHaveCount(0)
    await expect(page.getByRole('row').filter({ hasText: 'spoofed.pdf' })).toHaveCount(0)
  })

  test('Case 6: Cross-workspace isolation (Tenant A document refused with 404 to Tenant B)', async ({ page, browser }) => {
    page.on('dialog', (dialog) => dialog.accept())

    // 1. Tenant A uploads a private document
    await registerTestAccount(page, 'tenant-a')
    const secretFileName = 'tenant-a-secret-' + randomUUID().slice(0, 6) + '.pdf'

    await page.getByRole('button', { name: 'Upload document' }).first().click()
    const sheet = page.getByRole('dialog')
    await sheet.locator('input[type="file"]').setInputFiles({
      name: secretFileName,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7\nCONFIDENTIAL-TENANT-A\n%%EOF', 'utf-8'),
    })
    await sheet.locator('#title').fill(secretFileName)
    await sheet.getByRole('button', { name: 'Upload', exact: true }).click()
    await expect(sheet).toHaveCount(0)

    const docRow = page.getByRole('row').filter({ hasText: secretFileName })
    await expect(docRow).toBeVisible({ timeout: 15000 })

    // Get Tenant A's document ID through proxied API
    const authA = await getBrowserAuth(page)
    const listRes = await page.request.get('/api/v1/documents?limit=50', {
      headers: {
        Authorization: `Bearer ${authA.token}`,
        'X-Workspace-Id': authA.workspaceId,
      },
    })
    expect(listRes.status()).toBe(200)
    const listJson = await listRes.json()
    const docA = (listJson.data as Array<{ id: string; name: string }>).find((x) => x.name === secretFileName)
    expect(docA).toBeDefined()
    if (!docA) throw new Error(`Document ${secretFileName} not found in Tenant A list response.`)

    // 2. Tenant B registers in a completely separate browser context
    const tenantBContext = await browser.newContext({ baseURL: BASE_URL })
    const tenantBPage = await tenantBContext.newPage()
    await registerTestAccount(tenantBPage, 'tenant-b')
    const authB = await getBrowserAuth(tenantBPage)

    // Tenant B attempts to fetch Tenant A's document metadata & download URL: both must return 404
    const getAttempt = await tenantBPage.request.get(`/api/v1/documents/${docA.id}`, {
      headers: {
        Authorization: `Bearer ${authB.token}`,
        'X-Workspace-Id': authB.workspaceId,
      },
    })
    expect(getAttempt.status()).toBe(404)

    const downloadAttempt = await tenantBPage.request.get(`/api/v1/documents/${docA.id}/download`, {
      headers: {
        Authorization: `Bearer ${authB.token}`,
        'X-Workspace-Id': authB.workspaceId,
      },
    })
    expect(downloadAttempt.status()).toBe(404)

    // Tenant B attempts to navigate to Tenant A's document detail page: must report 404 error toast and not expose Tenant A's document
    await tenantBPage.goto(`/documents/${docA.id}`, { waitUntil: 'domcontentloaded' })
    await expect(tenantBPage.getByRole('heading', { name: 'Document not found' })).toBeVisible({ timeout: 15000 })
    await expect(tenantBPage.locator('[data-sonner-toaster]')).toContainText('Document not found.', { timeout: 15000 })
    await expect(tenantBPage.locator('body')).not.toContainText(secretFileName)

    await tenantBContext.close()
  })

  test('Case 7: Two-tab real-time synchronization via REAL SignalR only (no reload, no DOM events)', async ({ browser }) => {
    // Shared browser context to simulate two open tabs of the same logged-in user
    const context = await browser.newContext({ baseURL: BASE_URL })
    const tab1 = await context.newPage()
    const tab2 = await context.newPage()

    tab1.on('dialog', (dialog) => dialog.accept())
    tab2.on('dialog', (dialog) => dialog.accept())

    // Log in on Tab 1
    await registerTestAccount(tab1, 'realtime-sync')

    // Navigate Tab 2 to /documents under the same authenticated session and wait for SignalR negotiate
    const negotiatePromise = tab2.waitForResponse(
      (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
    )
    await tab2.goto('/documents', { waitUntil: 'domcontentloaded' })
    await expect(tab2.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 30000 })
    await negotiatePromise
    await tab2.waitForTimeout(1000)

    const sharedFileName = 'signalr-sync-' + randomUUID().slice(0, 6) + '.pdf'

    // Tab 1: Upload shared document
    await tab1.getByRole('button', { name: 'Upload document' }).first().click()
    const sheet1 = tab1.getByRole('dialog')
    await sheet1.locator('input[type="file"]').setInputFiles({
      name: sharedFileName,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7\nRealtime SignalR Sync Payload\n%%EOF', 'utf-8'),
    })
    await sheet1.locator('#title').fill(sharedFileName)
    await sheet1.getByRole('button', { name: 'Upload', exact: true }).click()
    await expect(sheet1).toHaveCount(0)

    // Tab 1 sees its document
    await expect(tab1.getByRole('row').filter({ hasText: sharedFileName })).toBeVisible({ timeout: 15000 })

    // Tab 2: WITHOUT any reload, WITHOUT any injected window events:
    // SignalR receives server push from Kestrel RealtimeDispatcher -> triggers refresh -> row appears!
    const tab2Row = tab2.getByRole('row').filter({ hasText: sharedFileName })
    await expect(tab2Row).toBeVisible({ timeout: 25000 })

    await context.close()
  })

  test('Case 8: Multi-selection bulk type change, folder move, and bulk delete via UI', async ({ page }) => {
    await registerTestAccount(page, 'bulk-flow')

    const folderName = 'BulkFolder-' + randomUUID().slice(0, 6)
    const docOne = 'bulk-a-' + randomUUID().slice(0, 6) + '.pdf'
    const docTwo = 'bulk-b-' + randomUUID().slice(0, 6) + '.pdf'

    // Create destination folder
    await page.getByRole('button', { name: 'New folder' }).click()
    await page.getByRole('dialog').locator('#name').fill(folderName)
    await page.getByRole('dialog').getByRole('button', { name: 'Create Folder' }).click()
    const folderBtn = page.getByRole('button').filter({ hasText: folderName })
    await expect(folderBtn).toBeVisible({ timeout: 15000 })

    // Upload two root documents
    for (const name of [docOne, docTwo]) {
      await page.getByRole('button', { name: 'Upload document' }).first().click()
      const sheet = page.getByRole('dialog')
      await sheet.locator('input[type="file"]').setInputFiles({
        name,
        mimeType: 'application/pdf',
        buffer: Buffer.from(`%PDF-1.7\n${name}\n%%EOF`, 'utf-8'),
      })
      await sheet.locator('#title').fill(name)
      await sheet.getByRole('button', { name: 'Upload', exact: true }).click()
      await expect(sheet).toHaveCount(0)
      await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible({ timeout: 15000 })
    }

    // Select both and bulk edit document_type to Contract
    const toolbar = page.getByRole('toolbar')
    await page.getByRole('checkbox', { name: 'Select all' }).click()
    await expect(toolbar.getByText('2 documents selected')).toBeVisible()
    await toolbar.getByRole('button', { name: 'Edit', exact: true }).click()
    const bulkSheet = page.getByRole('dialog')
    await bulkSheet.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'Contract', exact: true }).click()
    await bulkSheet.getByRole('button', { name: 'Save changes' }).click()
    await expect(bulkSheet).toHaveCount(0)
    await expect(page.getByRole('row').filter({ hasText: docOne })).toContainText('Contract')
    await expect(page.getByRole('row').filter({ hasText: docTwo })).toContainText('Contract')

    // Bulk move both documents to the new folder via POST /api/v1/documents/bulk
    await page.getByRole('checkbox', { name: 'Select all' }).click()
    await toolbar.getByRole('button', { name: 'Move to folder', exact: true }).click()
    const bulkMovePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/bulk') && res.request().method() === 'POST'
    )
    await page.getByRole('menuitem', { name: folderName, exact: true }).click()
    const bulkMoveRes = await bulkMovePromise
    expect(bulkMoveRes.status()).toBe(200)
    const sentMovePayload = bulkMoveRes.request().postDataJSON()
    const expectedFolderId = sentMovePayload?.fields?.folder_id
    expect(sentMovePayload?.action).toBe('update')
    expect(typeof expectedFolderId).toBe('string')
    expect(expectedFolderId).toBeTruthy()
    expect((await bulkMoveRes.json())?.data?.succeeded).toBe(2)

    await expect(page.locator('[data-sonner-toaster]')).toContainText('Moved 2 documents', { timeout: 15000 })
    // All documents stays an unfiltered list (unless no_folder=true), while the folder badge reflects (2).
    await expect(folderBtn).toContainText('(2)', { timeout: 15000 })
    await expect(page.getByRole('row').filter({ hasText: docOne })).toHaveCount(1)
    await expect(page.getByRole('row').filter({ hasText: docTwo })).toHaveCount(1)

    // Navigate into folder, verify both moved rows and persisted folder_id, then reload and re-check
    const folderListPromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/v1/documents?') &&
        res.url().includes(`folder_id=${expectedFolderId}`) &&
        res.request().method() === 'GET'
    )
    await folderBtn.click()
    const folderListRes = await folderListPromise
    expect(folderListRes.status()).toBe(200)
    const folderListRows = ((await folderListRes.json())?.data ?? []) as Array<{ name: string; folder_id: string | null }>
    expect(folderListRows.filter((r) => [docOne, docTwo].includes(r.name) && r.folder_id === expectedFolderId)).toHaveLength(2)
    await expect(page.getByRole('row').filter({ hasText: docOne })).toContainText('Contract')
    await expect(page.getByRole('row').filter({ hasText: docTwo })).toContainText('Contract')

    // Reload and enter folder again to confirm persistence in PostgreSQL
    await page.reload({ waitUntil: 'domcontentloaded' })
    const reloadedFolderBtn = page.getByRole('button').filter({ hasText: folderName })
    await expect(reloadedFolderBtn).toContainText('(2)', { timeout: 15000 })
    await reloadedFolderBtn.click()
    await expect(page.getByRole('row').filter({ hasText: docOne })).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('row').filter({ hasText: docTwo })).toBeVisible({ timeout: 15000 })

    // Select both inside the folder and bulk delete
    await page.getByRole('checkbox', { name: 'Select all' }).click()
    await toolbar.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: /delete 2 documents/i }).click()
    await expect(page.locator('[data-sonner-toaster]')).toContainText('Deleted 2 documents', { timeout: 15000 })
    await expect(page.getByRole('row').filter({ hasText: docOne })).toHaveCount(0)
    await expect(page.getByRole('row').filter({ hasText: docTwo })).toHaveCount(0)
    await page.getByRole('button', { name: 'Back to all documents' }).click()
    await expect(reloadedFolderBtn).toContainText('(0)', { timeout: 15000 })
    await expect(page.getByRole('row').filter({ hasText: docOne })).toHaveCount(0)
    await expect(page.getByRole('row').filter({ hasText: docTwo })).toHaveCount(0)
  })

  test('Case 9: Arabic localization via saved profile, RTL layout/mobile/dark theme, canonical mutations, real SignalR sync preserving draft/selection, and switch back to English', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    page.on('dialog', (dialog) => dialog.accept())
    await registerTestAccount(page, 'ar-e2e')

    // 1. Switch saved profile language to Arabic via Settings UI -> persisted in PostgreSQL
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
    await expect(page.locator('[data-sonner-toaster]')).toContainText('تم تحديث الملف الشخصي بنجاح.', { timeout: 15000 })

    // 2. Navigate to /documents and verify Arabic & RTL root + built-in tabs
    await page.goto('/documents', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'المستندات', exact: true })).toBeVisible({ timeout: 30000 })
    await expect(page.getByText('كل المستندات', { exact: true })).toBeVisible()
    await expect(page.getByText('عروض الأسعار', { exact: true })).toBeVisible()
    await expect(page.getByText('العقود', { exact: true })).toBeVisible()

    // 3. Create user folder in Arabic RTL dialog (user folder name remains untouched)
    const folderName = 'عقود 2026-' + randomUUID().slice(0, 4)
    const renamedFolderName = 'عقود مالية-' + randomUUID().slice(0, 4)
    await page.getByRole('button', { name: 'مجلد جديد' }).click()
    const folderModal = page.getByRole('dialog')
    await expect(folderModal).toHaveAttribute('dir', 'rtl')
    await folderModal.locator('#name').fill(folderName)
    await folderModal.getByRole('button', { name: 'إنشاء مجلد' }).click()
    await expect(folderModal).toHaveCount(0)
    const folderChip = page.getByRole('button').filter({ hasText: folderName })
    await expect(folderChip).toBeVisible({ timeout: 15000 })

    // 4. Upload Arabic filename and mixed Arabic/Latin filename selecting Arabic types
    const arabicDoc = 'عقد التوريد-' + randomUUID().slice(0, 4) + '.pdf'
    const mixedDoc = 'تقرير Q4-Final-' + randomUUID().slice(0, 4) + '.pdf'
    const pdfPayload = '%PDF-1.7\n%Arabic-RTL-Verification\n%%EOF'

    await page.getByRole('button', { name: 'رفع مستند' }).first().click()
    const uploadSheet = page.getByRole('dialog')
    await expect(uploadSheet).toHaveAttribute('dir', 'rtl')
    await uploadSheet.locator('input[type="file"]').setInputFiles({
      name: arabicDoc,
      mimeType: 'application/pdf',
      buffer: Buffer.from(pdfPayload, 'utf-8'),
    })
    await uploadSheet.locator('#title').fill(arabicDoc)
    await uploadSheet.getByRole('combobox').click()
    await page.getByRole('option', { name: 'عقد', exact: true }).click()
    const uploadPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/upload') && res.request().method() === 'POST'
    )
    await uploadSheet.getByRole('button', { name: 'رفع', exact: true }).click()
    const uploadRes = await uploadPromise
    expect(uploadRes.status()).toBe(201)
    expect((await uploadRes.json())?.data?.document_type).toBe('Contract')
    await expect(uploadSheet).toHaveCount(0)

    await page.getByRole('button', { name: 'رفع مستند' }).first().click()
    await page.getByRole('dialog').locator('input[type="file"]').setInputFiles({
      name: mixedDoc,
      mimeType: 'application/pdf',
      buffer: Buffer.from(pdfPayload, 'utf-8'),
    })
    await page.getByRole('dialog').locator('#title').fill(mixedDoc)
    await page.getByRole('dialog').getByRole('combobox').click()
    await page.getByRole('option', { name: 'عرض سعر', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'رفع', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    const arabicRow = page.getByRole('row').filter({ hasText: arabicDoc })
    const mixedRow = page.getByRole('row').filter({ hasText: mixedDoc })
    await expect(arabicRow).toContainText('عقد')
    await expect(arabicRow).toContainText(/(بايت|ك\.ب|م\.ب)/)
    await expect(mixedRow).toContainText('عرض سعر')

    // 5. Verify RTL filter sidebar + keyboard Escape close & move document into folder
    await page.getByRole('button', { name: 'عوامل التصفية' }).click()
    const filterSidebarDialog = page.getByRole('dialog')
    await expect(filterSidebarDialog).toHaveAttribute('dir', 'rtl')
    await expect(filterSidebarDialog.getByRole('heading', { name: 'عوامل التصفية المتقدمة' }).last()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(filterSidebarDialog).toHaveCount(0)

    await mixedRow.hover()
    await mixedRow.getByRole('button', { name: 'نقل إلى مجلد' }).click()
    await expect(page.getByRole('menu')).toHaveAttribute('dir', 'rtl')
    await page.getByRole('menuitem', { name: folderName, exact: true }).click()
    await expect(folderChip).toContainText('(1)', { timeout: 15000 })

    // Navigate into folder, then back to all documents
    await folderChip.click()
    await expect(page.getByRole('button', { name: 'العودة إلى كل المستندات' })).toBeVisible()
    await page.getByRole('button', { name: 'العودة إلى كل المستندات' }).click()

    // Rename folder in Folders view
    await page.getByRole('button', { name: /^\d+\s*مجلدات$/ }).click()
    const folderRow = page.getByRole('row').filter({ hasText: folderName })
    await folderRow.hover()
    await folderRow.locator('button[title="إعادة تسمية"]').click()
    const renameInput = page.locator('tbody input[type="text"]').first()
    await expect(renameInput).toHaveValue(folderName)
    await renameInput.fill(renamedFolderName)
    await renameInput.press('Enter')
    await expect(page.getByRole('row').filter({ hasText: renamedFolderName })).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: /^\d+\s*مستندات$/ }).click()

    // 6. Detail page in Arabic: inline type change sends canonical "Invoice", download works with Arabic filename
    await arabicRow.getByText(arabicDoc, { exact: true }).click()
    await expect(page).toHaveURL(/\/documents\/[^/?]+/, { timeout: 60000 })
    await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 20000 })
    await expect(page.getByRole('heading', { name: arabicDoc })).toBeVisible({ timeout: 20000 })

    const typeFieldRow = page.locator('div.group').filter({ has: page.locator('[aria-label="نوع الملف"]') }).first()
    await expect(typeFieldRow).toContainText('عقد')
    await typeFieldRow.getByRole('button', { name: 'عقد' }).click()
    await typeFieldRow.getByRole('combobox').click()
    const detailPatchPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/') && res.request().method() === 'PATCH'
    )
    await page.getByRole('option', { name: 'فاتورة', exact: true }).click()
    const detailPatchRes = await detailPatchPromise
    expect(detailPatchRes.status()).toBe(200)
    expect(detailPatchRes.request().postDataJSON()).toEqual({ document_type: 'Invoice' })
    await expect(typeFieldRow).toContainText('فاتورة')

    await page.getByRole('button', { name: /^مرتبط/ }).click()
    const [detailDownload] = await Promise.all([
      page.context().waitForEvent('download'),
      page.getByRole('button', { name: 'تنزيل' }).first().click(),
    ])
    expect(detailDownload.suggestedFilename()).toBe(arabicDoc)

    // Back via Arabic breadcrumb
    await page.locator('#main-content').getByRole('link', { name: 'المستندات' }).click()
    await expect(page.getByRole('heading', { name: 'المستندات', exact: true })).toBeVisible({ timeout: 20000 })

    // 7. Bulk edit both records in Arabic -> sends canonical "Contract"
    await page.getByRole('checkbox', { name: 'تحديد الكل' }).click()
    const toolbar = page.getByRole('toolbar')
    await expect(toolbar).toContainText('تم تحديد 2')
    await toolbar.getByRole('button', { name: 'تعديل', exact: true }).click()
    const bulkSheet = page.getByRole('dialog')
    await expect(bulkSheet).toHaveAttribute('dir', 'rtl')
    await bulkSheet.getByRole('combobox').first().click()
    await page.getByRole('option', { name: 'عقد', exact: true }).click()
    const bulkPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/documents/bulk') && res.request().method() === 'POST'
    )
    await bulkSheet.getByRole('button', { name: /حفظ/ }).click()
    const bulkRes = await bulkPromise
    expect(bulkRes.request().postDataJSON()?.fields).toEqual({ document_type: 'Contract' })
    await expect(bulkSheet).toHaveCount(0)

    // 8. Check desktop & mobile (390x844) + dark theme layout without horizontal clipping
    for (const theme of ['light', 'dark'] as const) {
      await page.evaluate((t) => {
        document.documentElement.classList.toggle('dark', t === 'dark')
      }, theme)
      await page.setViewportSize({ width: 1440, height: 900 })
      const desktopOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
      expect(desktopOverflow).toBeLessThanOrEqual(4)

      await page.setViewportSize({ width: 390, height: 844 })
      const uploadBtnBox = await page.getByRole('button', { name: 'رفع مستند' }).first().boundingBox()
      expect(uploadBtnBox).not.toBeNull()
      expect(uploadBtnBox!.x).toBeGreaterThanOrEqual(0)
      expect(uploadBtnBox!.x + uploadBtnBox!.width).toBeLessThanOrEqual(392)
    }
    await page.evaluate(() => document.documentElement.classList.remove('dark'))
    await page.setViewportSize({ width: 1440, height: 900 })

    // 9. Two-tab real SignalR sync in Arabic: second tab keeps active draft and row selection valid
    const tab2 = await page.context().newPage()
    tab2.on('dialog', (d) => d.accept())
    const negotiatePromise = tab2.waitForResponse(
      (res) => res.url().includes('/hubs/realtime/negotiate') && res.status() === 200
    )
    await tab2.goto('/documents', { waitUntil: 'domcontentloaded' })
    await expect(tab2.getByRole('heading', { name: 'المستندات', exact: true })).toBeVisible({ timeout: 30000 })
    await negotiatePromise
    await tab2.waitForTimeout(800)

    const tab2DocCheckbox = tab2.getByRole('row').filter({ hasText: arabicDoc }).getByRole('checkbox')
    await tab2DocCheckbox.click()
    await expect(tab2.getByRole('toolbar')).toContainText('تم تحديد 1')

    await tab2.getByRole('button', { name: 'مجلد جديد' }).click()
    const tab2DraftInput = tab2.getByRole('dialog').locator('#name')
    await tab2DraftInput.fill('مسودة مجلد حي')

    // Tab 1 uploads a new document; SignalR notifies Tab 2 without reload
    const syncDoc = 'مستند فوري Sync-' + randomUUID().slice(0, 4) + '.pdf'
    await page.getByRole('button', { name: 'رفع مستند' }).first().click()
    await page.getByRole('dialog').locator('input[type="file"]').setInputFiles({
      name: syncDoc,
      mimeType: 'application/pdf',
      buffer: Buffer.from(pdfPayload, 'utf-8'),
    })
    await page.getByRole('dialog').locator('#title').fill(syncDoc)
    await page.getByRole('dialog').getByRole('button', { name: 'رفع', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await expect(tab2.locator('tbody')).toContainText(syncDoc, { timeout: 25000 })
    await expect(tab2DraftInput).toHaveValue('مسودة مجلد حي')
    await tab2.keyboard.press('Escape')
    await expect(tab2.getByRole('dialog')).toHaveCount(0)
    await expect(tab2DocCheckbox).toBeChecked()
    await expect(tab2.getByRole('toolbar')).toContainText('تم تحديد 1')
    await tab2.close()

    // 10. Switch saved profile language back to English and verify English UI returns
    await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
    const arLangCombobox = page.getByRole('combobox', { name: 'اللغة' })
    await expect(arLangCombobox).toBeEnabled({ timeout: 20000 })
    await arLangCombobox.click()
    await page.getByRole('option', { name: 'English (US)' }).click()
    const saveEnPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/settings/profile') && res.request().method() === 'PUT'
    )
    await page.getByRole('button', { name: 'حفظ جميع التغييرات' }).click()
    expect((await saveEnPromise).status()).toBe(200)

    await page.goto('/documents', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#main-content [lang="en"][dir="ltr"]').first()).toBeVisible({ timeout: 30000 })
    await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible()
    await expect(page.getByText('All documents', { exact: true })).toBeVisible()
  })
})
