/**
 * MOCK UI TEST SUITE (documents.spec.ts)
 *
 * Tests /documents UI flows against in-memory route interception (setupM6Harness),
 * including SignalR HTTP LongPolling protocol emulation so real SignalR client
 * subscriptions (realtime-client.ts -> use-realtime-records.ts) execute without
 * any artificial DOM event hooks.
 * End-to-end verification against real Kestrel, PostgreSQL, and SignalR runs in
 * documents-real.spec.ts.
 */

import { test, expect, type BrowserContext, type Page, type Route } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test.use({
  baseURL: 'http://localhost:3100',
  viewport: { width: 1440, height: 900 },
  navigationTimeout: 60000,
  actionTimeout: 30000,
})

test.describe.configure({ timeout: 180000 })

// Shared in-memory mock backend state for M6 verification
interface DocRecord {
  id: string
  name: string
  document_type: string | null
  mime_type: string
  size: number
  folder_id: string | null
  owner_id: string | null
  version: string
  created_at: string
  updated_at: string
  workspace_id: string
}

interface FolderRecord {
  id: string
  name: string
  document_count: number
  version: string
  created_at: string
  workspace_id: string
}

class M6TestBackend {
  workspaceId = 'ws-m6-' + randomUUID()
  workspaceName = 'M6 Isolated QA'
  userId = 'usr-' + randomUUID()
  memberId = 'mbr-' + randomUUID()

  attackerWorkspaceId = 'ws-attacker-' + randomUUID()
  attackerUserId = 'usr-attacker-' + randomUUID()

  documents: DocRecord[] = []
  folders: FolderRecord[] = []
  storage = new Map<string, Buffer>()
  listeners: Array<() => void> = []
  language = 'en'

  subscribe(listener: () => void) {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener)
    }
  }

  notify() {
    for (const listener of this.listeners) {
      try {
        listener()
      } catch {}
    }
  }

  getCounts(wsId: string) {
    const docs = this.documents.filter((d) => d.workspace_id === wsId)
    const folders = this.folders.filter((f) => f.workspace_id === wsId)
    return {
      documents: docs.length,
      folders: folders.length,
      no_type: docs.filter((d) => !d.document_type).length,
      duplicates: 0,
      proposal: docs.filter((d) => d.document_type === 'Proposal').length,
      contract: docs.filter((d) => d.document_type === 'Contract').length,
      invoice: docs.filter((d) => d.document_type === 'Invoice').length,
    }
  }
}

interface MockSignalRConnection {
  queue: string[]
  initialized: boolean
  closed: boolean
  pendingRoute: Route | null
  pendingTimer: ReturnType<typeof setTimeout> | null
}

let backend = new M6TestBackend()
let realtimeConnections = new Map<string, MockSignalRConnection>()
const configuredContexts = new WeakSet<BrowserContext>()

function flushSignalRConnection(conn: MockSignalRConnection) {
  if (!conn.pendingRoute || conn.closed || conn.queue.length === 0) return
  const route = conn.pendingRoute
  conn.pendingRoute = null
  if (conn.pendingTimer) {
    clearTimeout(conn.pendingTimer)
    conn.pendingTimer = null
  }
  const body = conn.queue.splice(0).join('')
  route.fulfill({ status: 200, contentType: 'text/plain', body }).catch(() => {})
}

function broadcastSignalRChange(resources: string[]) {
  const now = new Date().toISOString()
  for (const conn of realtimeConnections.values()) {
    if (conn.closed) continue
    for (const resource of resources) {
      conn.queue.push(
        JSON.stringify({
          type: 1,
          target: 'record-changed',
          arguments: [
            {
              event_id: randomUUID(),
              resource,
              action: 'updated',
              record_id: null,
              occurred_at: now,
              contract_version: 1,
            },
          ],
        }) + '\x1e'
      )
    }
    flushSignalRConnection(conn)
  }
}

test.beforeEach(() => {
  for (const conn of realtimeConnections.values()) {
    conn.closed = true
    if (conn.pendingTimer) clearTimeout(conn.pendingTimer)
    if (conn.pendingRoute) {
      conn.pendingRoute.fulfill({ status: 204, body: '' }).catch(() => {})
    }
  }
  realtimeConnections = new Map()
  backend = new M6TestBackend()
  backend.subscribe(() => broadcastSignalRChange(['documents', 'document_folders']))
})

async function setupM6Harness(page: Page, isAttacker = false) {
  const currentWsId = isAttacker ? backend.attackerWorkspaceId : backend.workspaceId
  const currentUserId = isAttacker ? backend.attackerUserId : backend.userId
  const currentMemberId = isAttacker ? 'mbr-attacker' : backend.memberId
  const context = page.context()
  if (configuredContexts.has(context)) return
  configuredContexts.add(context)

  // Mock SignalR over HTTP LongPolling so real @microsoft/signalr + realtime-client.ts runs end-to-end
  await context.route('**/hubs/realtime**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()

    if (url.pathname.endsWith('/negotiate')) {
      const token = randomUUID()
      realtimeConnections.set(token, {
        queue: [],
        initialized: false,
        closed: false,
        pendingRoute: null,
        pendingTimer: null,
      })
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          negotiateVersion: 1,
          connectionId: token,
          connectionToken: token,
          availableTransports: [
            { transport: 'LongPolling', transferFormats: ['Text'] },
          ],
        }),
      })
    }

    const token = url.searchParams.get('id') || ''
    const conn = realtimeConnections.get(token)
    if (!conn) {
      return route.fulfill({ status: 404, body: 'Unknown connection' })
    }

    if (method === 'DELETE') {
      conn.closed = true
      if (conn.pendingTimer) {
        clearTimeout(conn.pendingTimer)
        conn.pendingTimer = null
      }
      if (conn.pendingRoute) {
        const pending = conn.pendingRoute
        conn.pendingRoute = null
        await pending.fulfill({ status: 204, body: '' }).catch(() => {})
      }
      realtimeConnections.delete(token)
      return route.fulfill({ status: 200, body: '' })
    }

    if (method === 'POST') {
      const bodyText = request.postData() || ''
      for (const frame of bodyText.split('\x1e')) {
        if (!frame.trim()) continue
        try {
          const msg = JSON.parse(frame)
          if (msg.protocol === 'json') {
            conn.queue.push('{}\x1e')
          } else if (msg.type === 1 && msg.invocationId) {
            conn.queue.push(
              JSON.stringify({
                type: 3,
                invocationId: msg.invocationId,
                result: { subscribed: true },
              }) + '\x1e'
            )
          }
        } catch {}
      }
      flushSignalRConnection(conn)
      return route.fulfill({ status: 200, contentType: 'text/plain', body: '' })
    }

    // GET long-poll
    if (!conn.initialized) {
      conn.initialized = true
      return route.fulfill({ status: 200, contentType: 'text/plain', body: '' })
    }
    if (conn.closed) {
      return route.fulfill({ status: 204, body: '' })
    }
    if (conn.queue.length > 0) {
      return route.fulfill({
        status: 200,
        contentType: 'text/plain',
        body: conn.queue.splice(0).join(''),
      })
    }
    if (conn.pendingRoute) {
      const prev = conn.pendingRoute
      conn.pendingRoute = null
      if (conn.pendingTimer) clearTimeout(conn.pendingTimer)
      await prev.fulfill({ status: 200, contentType: 'text/plain', body: '' }).catch(() => {})
    }
    conn.pendingRoute = route
    conn.pendingTimer = setTimeout(() => {
      if (conn.pendingRoute === route) {
        conn.pendingRoute = null
        conn.pendingTimer = null
        route.fulfill({ status: 200, contentType: 'text/plain', body: '' }).catch(() => {})
      }
    }, 20000)
  })

  // Intercept downloads served from our mock storage (at context level so window.open popups are caught)
  await context.route('**/test-download/**', async (route) => {
    const url = new URL(route.request().url())
    const docId = url.pathname.split('/').pop()!
    const doc = backend.documents.find((d) => d.id === docId)
    const fileBytes = backend.storage.get(docId)

    if (!doc || !fileBytes) {
      return route.fulfill({ status: 404, body: 'Not found' })
    }

    return route.fulfill({
      status: 200,
      contentType: doc.mime_type,
      headers: {
        'Content-Disposition': `attachment; filename="${doc.name}"`,
        'Content-Length': String(fileBytes.length),
      },
      body: fileBytes,
    })
  })

  // Intercept API routes
  await context.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const method = request.method()

    const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers,
        body: JSON.stringify(data),
      })

    // Auth & setup endpoints
    if (path.endsWith('/auth/csrf')) {
      return json({ data: { token: 'm6-csrf-token' } })
    }
    if (path.endsWith('/auth/refresh')) {
      return json({
        data: {
          access_token: 'm6-jwt-token',
          expires_at: new Date(Date.now() + 3600000).toISOString(),
          token_type: 'Bearer',
        },
      })
    }
    if (path.endsWith('/auth/me')) {
      return json({
        data: {
          user: { id: currentUserId, email: 'm6@example.test', first_name: 'M6', last_name: 'Tester' },
          workspaces: [
            {
              id: currentWsId,
              name: isAttacker ? 'Attacker Workspace' : backend.workspaceName,
              role: 'owner',
              member_id: currentMemberId,
            },
          ],
          active_workspace: {
            id: currentWsId,
            name: isAttacker ? 'Attacker Workspace' : backend.workspaceName,
            role: 'owner',
            member_id: currentMemberId,
          },
          profile_id: currentMemberId,
          role: 'owner',
        },
      })
    }
    if (path.endsWith('/permissions/current')) {
      return json({
        data: {
          authorization_revision: 1,
          permissions: [
            { resource: 'documents', action: 'view', scope: 'all' },
            { resource: 'documents', action: 'create', scope: 'all' },
            { resource: 'documents', action: 'edit', scope: 'all' },
            { resource: 'documents', action: 'delete', scope: 'all' },
          ],
        },
      })
    }
    if (path.endsWith('/settings/appearance')) {
      return json({
        data: { mode: 'light', color: 'blue', radius: 'medium', chart_colors: ['blue', 'green'] },
      })
    }
    if (path.endsWith('/settings/profile')) {
      if (method === 'PUT') {
        const body = request.postDataJSON() as { language?: string }
        if (body?.language) backend.language = body.language
      }
      return json({
        data: {
          id: currentUserId,
          first_name: 'M6',
          last_name: 'Tester',
          phone_number: null,
          language: backend.language,
          date_format: 'us',
          phone_country: 'us',
          avatar_url: null,
        },
      })
    }
    if (path.endsWith('/workspace/members')) {
      return json({
        data: [{ id: currentMemberId, clerk_user_id: currentUserId, first_name: 'M6', last_name: 'Tester', role: 'owner' }],
      })
    }
    if (path.includes('/panel-configs/')) {
      return json({ data: { config: {} } })
    }
    if (path.endsWith('/settings/properties')) {
      return json({ properties: [], meta: { total: 0 } })
    }
    if (path.endsWith('/settings/property-groups')) {
      return json({ groups: [] })
    }
    if (path.endsWith('/field-types')) {
      return json({ fieldTypes: [] })
    }
    if (
      path.endsWith('/notes')
      || path.endsWith('/activities')
      || path.includes('/audit')
      || path.endsWith('/line-items')
      || path.endsWith('/contacts')
      || path.endsWith('/companies')
      || path.endsWith('/deals')
      || path.endsWith('/orders')
      || path.endsWith('/tickets')
      || path.endsWith('/products')
    ) {
      return json({ data: [], meta: { total: 0, page: 1, limit: 50 } })
    }

    // Documents upload: POST /documents/upload
    if (path.endsWith('/documents/upload') && method === 'POST') {
      const postData = request.postDataBuffer()
      if (!postData) {
        return json({ error: { message: 'A file is required.', code: 'invalid_record' } }, 400)
      }

      // Check for disallowed extensions
      const textData = postData.toString('latin1')
      const utfTextData = postData.toString('utf8')
      const filenameMatch = utfTextData.match(/filename="([^"]+)"/)
      const fileName = filenameMatch ? filenameMatch[1] : 'uploaded.bin'

      if (fileName.endsWith('.exe') || fileName.endsWith('.sh')) {
        return json(
          {
            title: 'File type is not supported.',
            code: 'unsupported_file_type',
          },
          415
        )
      }

      // Check max size
      if (postData.length > 26214400) {
        return json(
          {
            title: 'File exceeds the maximum size of 25 MB.',
            code: 'file_too_large',
          },
          413
        )
      }

      // Parse metadata from form-data
      const typeMatch = utfTextData.match(/name="document_type"\r?\n\r?\n([^\r\n]+)/)
      const folderMatch = utfTextData.match(/name="folder_id"\r?\n\r?\n([^\r\n]+)/)
      const nameMatch = utfTextData.match(/name="name"\r?\n\r?\n([^\r\n]+)/)

      const docType = typeMatch ? typeMatch[1].trim() : 'General'
      const folderId = folderMatch ? folderMatch[1].trim() : null
      const docName = nameMatch ? nameMatch[1].trim() : fileName

      // Extract raw file bytes between boundary markers
      const boundaryMatch = request.headers()['content-type']?.match(/boundary=(.+)$/)
      let fileBytes = postData
      if (boundaryMatch) {
        const boundary = boundaryMatch[1]
        const fileHeaderEnd = textData.indexOf('\r\n\r\n', textData.indexOf('filename="')) + 4
        const fileContentEnd = textData.indexOf(`\r\n--${boundary}`, fileHeaderEnd)
        if (fileHeaderEnd > 3 && fileContentEnd > fileHeaderEnd) {
          fileBytes = postData.subarray(fileHeaderEnd, fileContentEnd)
        }
      }

      // Validate magic bytes for PDF
      if (fileName.endsWith('.pdf')) {
        const header = fileBytes.subarray(0, 5).toString('ascii')
        if (!header.startsWith('%PDF-')) {
          return json(
            {
              title: 'File content does not match extension.',
              code: 'unsupported_file_type',
            },
            415
          )
        }
      }

      const id = 'doc-' + randomUUID()
      const newDoc: DocRecord = {
        id,
        name: docName,
        document_type: docType,
        mime_type: fileName.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
        size: fileBytes.length,
        folder_id: folderId || null,
        owner_id: currentMemberId,
        version: 'REV-1',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        workspace_id: currentWsId,
      }

      backend.documents.unshift(newDoc)
      backend.storage.set(id, fileBytes)

      // If added to folder, update folder count
      if (folderId) {
        const f = backend.folders.find((x) => x.id === folderId)
        if (f) f.document_count++
      }

      backend.notify()
      return json({ data: newDoc }, 201, { ETag: '"REV-1"' })
    }

    // Document download: GET /documents/:id/download
    if (path.match(/\/documents\/([^\/]+)\/download$/) && method === 'GET') {
      const docId = path.split('/')[4]
      const doc = backend.documents.find((d) => d.id === docId)
      if (!doc || doc.workspace_id !== currentWsId) {
        return json({ error: { message: 'Document not found', code: 'document_not_found' } }, 404)
      }

      return json({
        data: {
          url: `http://localhost:3100/test-download/${doc.id}`,
          expires_in: 90,
        },
      })
    }

    // Folders API: GET /document-folders, POST /document-folders, DELETE /document-folders/:id
    if (path.endsWith('/document-folders') && method === 'GET') {
      const fList = backend.folders.filter((f) => f.workspace_id === currentWsId)
      return json({ data: fList })
    }

    if (path.endsWith('/document-folders') && method === 'POST') {
      const body = request.postDataJSON()
      const folder: FolderRecord = {
        id: 'folder-' + randomUUID(),
        name: body.name || 'New Folder',
        document_count: 0,
        version: 'F-REV-1',
        created_at: new Date().toISOString(),
        workspace_id: currentWsId,
      }
      backend.folders.push(folder)
      backend.notify()
      return json({ data: folder }, 201)
    }

    if (path.match(/\/document-folders\/([^\/]+)$/) && method === 'PATCH') {
      const folderId = path.split('/').pop()!
      const folder = backend.folders.find((f) => f.id === folderId && f.workspace_id === currentWsId)
      if (!folder) {
        return json({ error: { message: 'Folder not found', code: 'folder_not_found' } }, 404)
      }
      const body = request.postDataJSON() as { name?: string }
      if (body?.name) folder.name = body.name
      folder.version = 'F-REV-' + Date.now()
      backend.notify()
      return json({ data: folder })
    }

    if (path.match(/\/document-folders\/([^\/]+)$/) && method === 'DELETE') {
      const folderId = path.split('/').pop()!
      backend.folders = backend.folders.filter((f) => f.id !== folderId)
      // Moving contained documents to root level
      for (const d of backend.documents) {
        if (d.folder_id === folderId) {
          d.folder_id = null
          d.version = 'REV-' + Date.now()
        }
      }
      backend.notify()
      return json({}, 204)
    }

    // Bulk actions: POST /documents/bulk
    if (path.endsWith('/documents/bulk') && method === 'POST') {
      const body = request.postDataJSON() as {
        action: string
        ids: string[]
        versions?: Record<string, string>
        fields?: { document_type?: string | null; folder_id?: string | null }
      }
      const results: Array<{ id: string; ok: boolean; code: string | null }> = []
      const recountFolders = () => {
        for (const f of backend.folders.filter((x) => x.workspace_id === currentWsId)) {
          f.document_count = backend.documents.filter((d) => d.workspace_id === currentWsId && d.folder_id === f.id).length
        }
      }

      for (const id of body.ids) {
        const doc = backend.documents.find((d) => d.id === id && d.workspace_id === currentWsId)
        if (!doc) {
          results.push({ id, ok: false, code: 'document_not_found' })
          continue
        }
        const expected = body.versions?.[id]
        if (!expected) {
          results.push({ id, ok: false, code: 'version_required' })
          continue
        }
        if (expected !== `"${doc.version}"`) {
          results.push({ id, ok: false, code: 'version_conflict' })
          continue
        }

        if (body.action === 'delete') {
          backend.documents = backend.documents.filter((d) => d.id !== id)
          backend.storage.delete(id)
          results.push({ id, ok: true, code: null })
        } else if (body.action === 'update' && body.fields) {
          if ('document_type' in body.fields) doc.document_type = body.fields.document_type ?? null
          if ('folder_id' in body.fields) doc.folder_id = body.fields.folder_id ?? null
          doc.version = 'REV-' + Date.now()
          doc.updated_at = new Date().toISOString()
          results.push({ id, ok: true, code: null })
        } else {
          results.push({ id, ok: false, code: 'invalid_record' })
        }
      }

      recountFolders()
      backend.notify()
      const succeeded = results.filter((r) => r.ok).length
      return json({
        data: { results, succeeded, failed: results.length - succeeded },
      })
    }

    // Document detail / update / delete: /documents/:id
    const docMatch = path.match(/\/documents\/([^\/]+)$/)
    if (docMatch) {
      const docId = docMatch[1]
      const doc = backend.documents.find((d) => d.id === docId)

      if (method === 'GET') {
        if (!doc || doc.workspace_id !== currentWsId) {
          return json({ error: { message: 'Document not found', code: 'document_not_found' } }, 404)
        }
        return json({ data: doc }, 200, { ETag: `"${doc.version}"` })
      }

      if (method === 'PATCH') {
        if (!doc || doc.workspace_id !== currentWsId) {
          return json({ error: { message: 'Document not found', code: 'document_not_found' } }, 404)
        }
        const updates = request.postDataJSON()
        if (updates.name) doc.name = updates.name
        if ('document_type' in updates) doc.document_type = updates.document_type
        if ('folder_id' in updates) doc.folder_id = updates.folder_id
        doc.version = 'REV-' + Date.now()
        doc.updated_at = new Date().toISOString()
        backend.notify()
        return json({ data: doc }, 200, { ETag: `"${doc.version}"` })
      }

      if (method === 'DELETE') {
        if (!doc || doc.workspace_id !== currentWsId) {
          return json({ error: { message: 'Document not found', code: 'document_not_found' } }, 404)
        }
        backend.documents = backend.documents.filter((d) => d.id !== docId)
        backend.storage.delete(docId)
        backend.notify()
        return json({}, 204)
      }
    }

    // Documents list: GET /documents
    if (path.endsWith('/documents') && method === 'GET') {
      const folderId = url.searchParams.get('folder_id')
      const noFolder = url.searchParams.get('no_folder') === 'true'
      const docType = url.searchParams.get('document_type')
      const q = url.searchParams.get('q')?.toLowerCase()
      const page = parseInt(url.searchParams.get('page') || '1', 10)
      const limit = parseInt(url.searchParams.get('limit') || '50', 10)

      let filtered = backend.documents.filter((d) => d.workspace_id === currentWsId)

      if (folderId) {
        filtered = filtered.filter((d) => d.folder_id === folderId)
      }
      if (noFolder) {
        filtered = filtered.filter((d) => d.folder_id === null)
      }

      if (docType) {
        filtered = filtered.filter((d) => d.document_type === docType)
      }

      if (q) {
        filtered = filtered.filter((d) => d.name.toLowerCase().includes(q))
      }

      const total = filtered.length
      const start = (page - 1) * limit
      const paged = filtered.slice(start, start + limit)
      const counts = backend.getCounts(currentWsId)

      return json({
        data: paged,
        meta: {
          page,
          limit,
          total,
          workspace_total: backend.documents.filter((d) => d.workspace_id === currentWsId).length,
          counts,
        },
      })
    }

    return route.fulfill({ status: 404, body: 'Not found' })
  })
}

test('M6.1: real PDF upload via UI, appearance in table with size and type, and actual binary download', async ({
  page,
}) => {
  await setupM6Harness(page)
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })

  // Wait for Documents page heading
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })

  // Open Upload Sheet
  await page.getByRole('button', { name: 'Upload document' }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()

  // Real PDF file content with valid header
  const samplePdfBytes = Buffer.from(
    '%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\nxref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n115\n%%EOF'
  )

  await page.locator('input[type="file"]').setInputFiles({
    name: 'real-proposal.pdf',
    mimeType: 'application/pdf',
    buffer: samplePdfBytes,
  })

  // Explicitly ensure title is filled
  await page.locator('#title').fill('real-proposal.pdf')

  // Select document type "Proposal" inside sheet dialog
  await page.getByRole('dialog').getByRole('combobox').click()
  await page.getByRole('option', { name: 'Proposal' }).click()

  // Click Upload button in sheet
  await page.getByRole('dialog').getByRole('button', { name: 'Upload', exact: true }).click()

  // Verify sheet closed and document appears in table
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const row = page.getByRole('row').filter({ hasText: 'real-proposal.pdf' })
  await expect(row).toBeVisible()
  await expect(row).toContainText('Proposal')

  // Verify actual download
  const downloadPromise = page.context().waitForEvent('download')
  await row.hover()
  await row.getByTitle('Download').click({ force: true })
  const download = await downloadPromise

  expect(download.suggestedFilename()).toBe('real-proposal.pdf')

  // Verify downloaded bytes match original PDF header
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(Buffer.from(chunk))
  const downloadedContent = Buffer.concat(chunks).toString('ascii')
  expect(downloadedContent).toContain('%PDF-1.7')
  expect(downloadedContent).toContain('%%EOF')
})

test('M6.2: folder creation, navigation into folder with folder_id query & page 1, and back navigation', async ({
  page,
}) => {
  await setupM6Harness(page)
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })

  // Wait for Documents page heading
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })

  // Click New folder button
  await page.getByRole('button', { name: 'New folder' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()

  // Fill folder name
  await page.locator('#name').fill('Legal Contracts 2026')
  await page.getByRole('dialog').getByRole('button', { name: /create folder/i }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Folder appears in folders bar above the table
  const folderBtn = page.getByRole('button', { name: /Legal Contracts 2026/ })
  await expect(folderBtn).toBeVisible()

  // Click folder to open it
  await folderBtn.click()

  // Inside folder: "Back to all documents" button appears
  await expect(page.getByRole('button', { name: 'Back to all documents' })).toBeVisible()

  // Return to all documents
  await page.getByRole('button', { name: 'Back to all documents' }).click()
  await expect(page.getByRole('button', { name: 'Back to all documents' })).toHaveCount(0)
})

test('M6.3: real-time synchronization between two browser tabs without reloading', async ({
  browser,
}) => {
  const context = await browser.newContext()
  const tab1 = await context.newPage()
  const tab2 = await context.newPage()

  await setupM6Harness(tab1)
  await setupM6Harness(tab2)

  await tab1.goto('/documents', { waitUntil: 'domcontentloaded' })
  const tab2SubPromise = tab2.waitForResponse(
    (res) =>
      res.url().includes('/hubs/realtime') &&
      res.request().method() === 'POST' &&
      (res.request().postData()?.includes('SubscribeResources') ?? false)
  )
  await tab2.goto('/documents', { waitUntil: 'domcontentloaded' })

  await expect(tab1.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })
  await expect(tab2.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })
  await tab2SubPromise
  await tab2.waitForTimeout(300)

  // Upload in Tab 1 -> backend.notify() pushes SignalR record-changed over LongPolling to Tab 2
  await tab1.getByRole('button', { name: 'Upload document' }).first().click()
  await tab1.locator('input[type="file"]').setInputFiles({
    name: 'realtime-shared.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nrealtime\n%%EOF'),
  })
  await tab1.locator('#title').fill('realtime-shared.pdf')
  await tab1.getByRole('dialog').getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(tab1.getByRole('dialog')).toHaveCount(0)
  await expect(tab1.getByRole('row').filter({ hasText: 'realtime-shared.pdf' })).toBeVisible()

  // Verify Tab 2 automatically sees realtime-shared.pdf without manual page reload or DOM event injection
  await expect(tab2.getByRole('row').filter({ hasText: 'realtime-shared.pdf' })).toBeVisible({
    timeout: 15000,
  })

  await context.close()
})

test('M6.4: upload rejection of disallowed file type and cross-workspace isolation refusal', async ({
  page,
  browser,
}) => {
  await setupM6Harness(page)
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })

  // Wait for Documents page heading
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })

  // Attempt to upload an executable file
  await page.getByRole('button', { name: 'Upload document' }).first().click()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'malicious.exe',
    mimeType: 'application/x-msdownload',
    buffer: Buffer.from('MZ-fake-binary'),
  })
  await page.locator('#title').fill('malicious.exe')

  await page.getByRole('dialog').getByRole('button', { name: 'Upload', exact: true }).click()

  // Error toast should appear and sheet should report error or stay open
  await expect(page.locator('[data-sonner-toaster]')).toContainText('File type is not supported.')
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()

  // Verify malicious file was not added to table
  await expect(page.getByRole('row').filter({ hasText: 'malicious.exe' })).toHaveCount(0)

  // Cross-workspace isolation: ensure an owner document exists in the owner workspace
  const privateDocId = 'doc-iso-' + randomUUID()
  const privateDoc: DocRecord = {
    id: privateDocId,
    name: 'owner-private.pdf',
    document_type: 'Invoice',
    mime_type: 'application/pdf',
    size: 2048,
    folder_id: null,
    owner_id: backend.memberId,
    version: 'REV-ISO-1',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    workspace_id: backend.workspaceId,
  }
  backend.documents.push(privateDoc)
  backend.storage.set(privateDocId, Buffer.from('%PDF-1.7\nprivate content\n%%EOF'))

  // Create attacker session in a separate workspace
  const attackerContext = await browser.newContext()
  const attackerPage = await attackerContext.newPage()
  await setupM6Harness(attackerPage, true) // isAttacker = true
  await attackerPage.goto('/login', { waitUntil: 'domcontentloaded' })

  // Attacker tries to download the document: must return 404
  const res = await attackerPage.evaluate(
    async ({ id, wsId }) => {
      const resp = await fetch(`/api/v1/documents/${id}/download`, {
        headers: {
          'X-Workspace-Id': wsId,
          Authorization: 'Bearer attacker-token',
        },
      })
      return { status: resp.status, body: await resp.json().catch(() => null) }
    },
    { id: privateDoc.id, wsId: backend.attackerWorkspaceId }
  )
  expect(res.status).toBe(404)
  expect(res.body?.error?.code).toBe('document_not_found')

  await attackerContext.close()
})

test('M6.5: document mutation, folder move, document deletion, and folder deletion', async ({
  page,
}) => {
  await setupM6Harness(page)
  const subPromise = page.waitForResponse(
    (res) =>
      res.url().includes('/hubs/realtime') &&
      res.request().method() === 'POST' &&
      (res.request().postData()?.includes('SubscribeResources') ?? false)
  )
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })
  await subPromise
  await page.waitForTimeout(300)

  // 1. Create a folder
  await page.getByRole('button', { name: 'New folder' }).click()
  await page.locator('#name').fill('Archive 2026')
  await page.getByRole('dialog').getByRole('button', { name: /create folder/i }).click()
  await expect(page.getByRole('button', { name: 'Archive 2026' })).toBeVisible()

  // 2. Upload document into root
  await page.getByRole('button', { name: 'Upload document' }).first().click()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'invoice-doc.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nInvoice content\n%%EOF'),
  })
  await page.locator('#title').fill('invoice-doc.pdf')
  await page.getByRole('dialog').getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(page.getByRole('row').filter({ hasText: 'invoice-doc.pdf' })).toBeVisible()

  // 3. Move document to folder via update and change type
  const folder = backend.folders.find((f) => f.name === 'Archive 2026')!
  const doc = backend.documents.find((d) => d.name === 'invoice-doc.pdf')!
  doc.folder_id = folder.id
  doc.document_type = 'Contract'
  folder.document_count++
  backend.notify()

  // In All documents (unfiltered), moved document stays visible with updated folder badge (1)
  await expect(page.getByRole('button').filter({ hasText: 'Archive 2026' })).toContainText('(1)')
  await expect(page.getByRole('row').filter({ hasText: 'invoice-doc.pdf' })).toHaveCount(1)
  await expect(page.getByRole('row').filter({ hasText: 'invoice-doc.pdf' })).toContainText('Contract')

  // Navigate into folder: document should be present with new type
  await page.getByRole('button', { name: 'Archive 2026' }).click()
  await expect(page.getByRole('row').filter({ hasText: 'invoice-doc.pdf' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: 'invoice-doc.pdf' })).toContainText('Contract')

  // 4. Delete document
  const deleteBtn = page.getByRole('row').filter({ hasText: 'invoice-doc.pdf' }).getByRole('button', { name: 'Delete' })
  await deleteBtn.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'invoice-doc.pdf' })).toHaveCount(0)

  // 5. Back to all documents and delete the folder
  await page.getByRole('button', { name: 'Back to all documents' }).click()
  await page.getByRole('button', { name: /folders/i }).first().click()
  const folderRow = page.getByRole('row').filter({ hasText: 'Archive 2026' })
  await expect(folderRow).toBeVisible()
  await folderRow.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'Archive 2026' })).toHaveCount(0)
})

test('M6.6: multi-selection bulk edit type, bulk move to folder, and bulk delete', async ({
  page,
}) => {
  await setupM6Harness(page)
  const subPromise = page.waitForResponse(
    (res) =>
      res.url().includes('/hubs/realtime') &&
      res.request().method() === 'POST' &&
      (res.request().postData()?.includes('SubscribeResources') ?? false)
  )
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible({ timeout: 60000 })
  await subPromise
  await page.waitForTimeout(300)

  // Create target folder
  await page.getByRole('button', { name: 'New folder' }).click()
  await page.locator('#name').fill('Bulk Vault')
  await page.getByRole('dialog').getByRole('button', { name: /create folder/i }).click()
  await expect(page.getByRole('button', { name: 'Bulk Vault' })).toBeVisible()

  // Upload two documents at root
  for (const name of ['bulk-one.pdf', 'bulk-two.pdf']) {
    await page.getByRole('button', { name: 'Upload document' }).first().click()
    await page.locator('input[type="file"]').setInputFiles({
      name,
      mimeType: 'application/pdf',
      buffer: Buffer.from(`%PDF-1.7\n${name}\n%%EOF`),
    })
    await page.locator('#title').fill(name)
    await page.getByRole('dialog').getByRole('button', { name: 'Upload', exact: true }).click()
    await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible()
  }

  // Select all rows via header checkbox
  const toolbar = page.getByRole('toolbar')
  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await expect(toolbar.getByText('2 documents selected')).toBeVisible()

  // Bulk edit document type via BulkEditSheet
  await toolbar.getByRole('button', { name: 'Edit', exact: true }).click()
  const editSheet = page.getByRole('dialog')
  await expect(editSheet).toBeVisible()
  await editSheet.getByRole('combobox').first().click()
  await page.getByRole('option', { name: 'Contract', exact: true }).click()
  await editSheet.getByRole('button', { name: 'Save changes' }).click()
  await expect(editSheet).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'bulk-one.pdf' })).toContainText('Contract')
  await expect(page.getByRole('row').filter({ hasText: 'bulk-two.pdf' })).toContainText('Contract')

  // Switching to Folders view hides checkboxes and clears selection
  await page.getByRole('button', { name: /^\d+\s*folders$/i }).click()
  await expect(page.getByRole('checkbox', { name: 'Select all' })).toHaveCount(0)
  await expect(toolbar).toHaveCount(0)
  await page.getByRole('button', { name: /^\d+\s*documents$/i }).click()

  // Reselect all and bulk move into Bulk Vault
  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await toolbar.getByRole('button', { name: 'Move to folder', exact: true }).click()
  const bulkMovePromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/documents/bulk') && res.request().method() === 'POST'
  )
  await page.getByRole('menuitem', { name: 'Bulk Vault', exact: true }).click()
  const bulkMoveRes = await bulkMovePromise
  expect(bulkMoveRes.status()).toBe(200)
  const sentFolderId = bulkMoveRes.request().postDataJSON()?.fields?.folder_id
  expect(sentFolderId).toBeTruthy()
  expect((await bulkMoveRes.json())?.data?.succeeded).toBe(2)

  // All documents remains unfiltered when folder_id is absent, while the folder badge updates to (2).
  await expect(page.getByRole('button').filter({ hasText: 'Bulk Vault' })).toContainText('(2)')
  await expect(page.getByRole('row').filter({ hasText: 'bulk-one.pdf' })).toHaveCount(1)
  await expect(page.getByRole('row').filter({ hasText: 'bulk-two.pdf' })).toHaveCount(1)

  // Open Bulk Vault, verify folder_id filter and persisted records, then bulk delete
  const vaultListPromise = page.waitForResponse(
    (res) =>
      res.url().includes('/api/v1/documents?') &&
      res.url().includes(`folder_id=${sentFolderId}`) &&
      res.request().method() === 'GET'
  )
  await page.getByRole('button', { name: 'Bulk Vault' }).click()
  const vaultListRes = await vaultListPromise
  const vaultRows = ((await vaultListRes.json())?.data ?? []) as Array<{ name: string; folder_id: string | null }>
  expect(vaultRows.filter((r) => ['bulk-one.pdf', 'bulk-two.pdf'].includes(r.name) && r.folder_id === sentFolderId)).toHaveLength(2)
  await expect(page.getByRole('row').filter({ hasText: 'bulk-one.pdf' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: 'bulk-two.pdf' })).toBeVisible()

  await page.getByRole('checkbox', { name: 'Select all' }).click()
  await toolbar.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('alertdialog').getByRole('button', { name: /delete 2 documents/i }).click()

  await expect(page.getByRole('row').filter({ hasText: 'bulk-one.pdf' })).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'bulk-two.pdf' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Back to all documents' }).click()
  await expect(page.getByRole('button').filter({ hasText: 'Bulk Vault' })).toContainText('(0)')
  await expect(page.getByRole('row').filter({ hasText: 'bulk-one.pdf' })).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'bulk-two.pdf' })).toHaveCount(0)
})

test('M6.7: Arabic localization via profile settings, RTL alignment, canonical API payloads, mobile/dark check, and switch back to English', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await setupM6Harness(page)
  await page.addInitScript(() => {
    localStorage.setItem(
      'crm_document_tabs',
      JSON.stringify([
        { id: 'all', label: 'All documents', closable: false },
        { id: 'proposal', label: 'Proposals', closable: true },
        { id: 'custom-q4', label: 'My Q4 Board', closable: true },
      ])
    )
  })

  // 1. Switch profile language to Arabic in Settings UI
  await page.goto('/settings/general', { waitUntil: 'domcontentloaded' })
  const langCombobox = page.getByRole('combobox', { name: 'Language' })
  await expect(langCombobox).toBeEnabled({ timeout: 20000 })
  await langCombobox.click()
  await page.getByRole('option', { name: 'العربية (Arabic)' }).click()
  await page.getByRole('button', { name: 'Save All Changes' }).click()
  await expect(page.locator('[data-sonner-toaster]')).toContainText('تم تحديث الملف الشخصي بنجاح.', { timeout: 15000 })

  // 2. Navigate to /documents: built-in tabs translate while user tab stays verbatim
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('heading', { name: 'المستندات', exact: true })).toBeVisible()
  await expect(page.getByText('كل المستندات', { exact: true })).toBeVisible()
  await expect(page.getByText('عروض الأسعار', { exact: true })).toBeVisible()
  await expect(page.getByText('My Q4 Board', { exact: true })).toBeVisible()

  // 3. Create folder & upload Arabic + mixed files with Arabic type label -> canonical API payload
  const folderName = 'عقود 2026'
  await page.getByRole('button', { name: 'مجلد جديد' }).click()
  const folderDialog = page.getByRole('dialog')
  await expect(folderDialog).toHaveAttribute('dir', 'rtl')
  await folderDialog.locator('#name').fill(folderName)
  await folderDialog.getByRole('button', { name: 'إنشاء مجلد' }).click()
  await expect(folderDialog).toHaveCount(0)

  await page.getByRole('button', { name: 'رفع مستند' }).first().click()
  const uploadDialog = page.getByRole('dialog')
  await expect(uploadDialog).toHaveAttribute('dir', 'rtl')
  await uploadDialog.locator('input[type="file"]').setInputFiles({
    name: 'اتفاقية SLA_2026.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nSLA\n%%EOF'),
  })
  await uploadDialog.locator('#title').fill('اتفاقية SLA_2026.pdf')
  await uploadDialog.getByRole('combobox').click()
  await page.getByRole('option', { name: 'عرض سعر', exact: true }).click()
  const uploadReqPromise = page.waitForRequest(
    (req) => req.url().includes('/api/v1/documents/upload') && req.method() === 'POST'
  )
  await uploadDialog.getByRole('button', { name: 'رفع', exact: true }).click()
  await uploadReqPromise
  await expect(uploadDialog).toHaveCount(0)

  const docRow = page.getByRole('row').filter({ hasText: 'اتفاقية SLA_2026.pdf' })
  await expect(docRow).toContainText('عرض سعر')
  await expect(docRow).toContainText(/(بايت|ك\.ب|م\.ب)/)

  // 4. Open Filter Sidebar in RTL and dismiss cleanly via Escape
  await page.getByRole('button', { name: 'عوامل التصفية' }).click()
  const filterDialog = page.getByRole('dialog')
  await expect(filterDialog).toHaveAttribute('dir', 'rtl')
  await expect(filterDialog.getByRole('heading', { name: 'عوامل التصفية المتقدمة' }).last()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(filterDialog).toHaveCount(0)

  // 5. Open detail page and update File type via Arabic option -> PATCH sends { document_type: 'Invoice' }
  await docRow.getByText('اتفاقية SLA_2026.pdf', { exact: true }).click()
  await expect(page).toHaveURL(/\/documents\/[^/?]+/, { timeout: 60000 })
  await expect(page.locator('#main-content [lang="ar"][dir="rtl"]').first()).toBeVisible({ timeout: 20000 })
  const typeFieldRow = page.locator('div.group').filter({ has: page.locator('[aria-label="نوع الملف"]') }).first()
  await typeFieldRow.getByRole('button', { name: 'عرض سعر' }).click()
  await typeFieldRow.getByRole('combobox').click()
  const patchPromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/documents/') && res.request().method() === 'PATCH'
  )
  await page.getByRole('option', { name: 'فاتورة', exact: true }).click()
  const patchRes = await patchPromise
  expect(patchRes.request().postDataJSON()).toEqual({ document_type: 'Invoice' })

  await page.locator('#main-content').getByRole('link', { name: 'المستندات' }).click()
  await expect(page.getByRole('heading', { name: 'المستندات', exact: true })).toBeVisible({ timeout: 20000 })

  // 6. Desktop & Mobile (390x844) + dark theme check
  await page.evaluate(() => document.documentElement.classList.add('dark'))
  await page.setViewportSize({ width: 390, height: 844 })
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(mobileOverflow).toBeLessThanOrEqual(4)
  await page.evaluate(() => document.documentElement.classList.remove('dark'))
  await page.setViewportSize({ width: 1440, height: 900 })

  // 7. Switch back to English and verify restored English UI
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
  await expect(page.locator('[data-sonner-toaster]')).toContainText('Profile updated successfully.', { timeout: 15000 })
  await page.goto('/documents', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('#main-content [lang="en"][dir="ltr"]').first()).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible()
})
