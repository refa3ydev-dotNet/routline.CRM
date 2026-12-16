import { test, expect, type APIRequestContext, type Page, type WebSocketRoute } from '@playwright/test'
import { randomUUID } from 'node:crypto'

// Real accounts and API; run only through playwright.real.config.ts against the isolated TestServer.
test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
test.describe.configure({ timeout: 240000 })
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) await page.screenshot({ path: info.outputPath('failure.png') })
})

type Headers = Record<string, string>

async function session(api: APIRequestContext, email: string, password: string): Promise<Headers> {
  const token = (await (await api.get('/api/v1/auth/csrf')).json()).data.token
  const response = await api.post('/api/v1/auth/login', { headers: { 'X-CSRF-TOKEN': token }, data: { email, password } })
  expect(response.status()).toBe(200)
  const access = (await response.json()).data.access_token
  const me = (await (await api.get('/api/v1/auth/me', { headers: { Authorization: `Bearer ${access}` } })).json()).data
  return { Authorization: `Bearer ${access}`, 'X-CSRF-TOKEN': token, 'X-Workspace-Id': me.workspaces[0].id }
}
async function owner(page: Page) {
  const email = `c4-${randomUUID()}@example.test`, password = `C4-${randomUUID()}!a1`
  const token = (await (await page.request.get('/api/v1/auth/csrf')).json()).data.token
  const created = await page.request.post('/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': token }, data: { email, password, first_name: 'C4', last_name: 'Owner', workspace_name: 'C4 isolated QA', accepted_terms: true },
  })
  expect(created.status()).toBe(201)
  return session(page.request, email, password)
}
async function create(api: APIRequestContext, headers: Headers, name: string) {
  const response = await api.post('/api/v1/companies', { headers, data: { name } })
  expect(response.status()).toBe(201)
  return (await response.json()).data as { id: string; name: string; version: string }
}
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })

async function addMember(page: Page, headers: Headers, role: 'member' | 'admin') {
  const email = `${role}-${randomUUID()}@example.test`, password = `C4-${randomUUID()}!a1`
  const created = await page.request.post('/api/v1/settings/members', { headers,
    data: { name: `Second ${role}`, email, password, role } })
  expect(created.status()).toBe(201)
  return { id: (await created.json()).data.id as string, email, password }
}

/** Lets a test cut the realtime link and keep it down: sockets close and the hub's HTTP fallbacks fail. */
async function controllableHub(page: Page) {
  const state = { blocked: false, sockets: [] as WebSocketRoute[] }
  await page.routeWebSocket(/\/hubs\/realtime/, ws => {
    if (state.blocked) { void ws.close({ code: 4000, reason: 'blocked by test' }); return }
    ws.connectToServer()
    state.sockets.push(ws)
  })
  await page.route(/\/hubs\/realtime/, route => state.blocked ? route.abort() : route.continue())
  return {
    async drop() {
      state.blocked = true
      for (const ws of state.sockets.splice(0)) await ws.close({ code: 4000, reason: 'dropped by test' })
    },
    restore() { state.blocked = false },
  }
}

/** Upper bound of commit→visible: from sending the write until the row is on screen. */
async function visibleAfter(page: Page, name: string, started: number) {
  await expect(link(page, name)).toBeVisible({ timeout: 15000 })
  return Date.now() - started
}

test('two users see company changes live, keep an inline draft, and lose a deleted selection', async ({ page, browser }) => {
  const headers = await owner(page)
  const seed = await create(page.request, headers, 'Live seed')
  const email = `viewer-${randomUUID()}@example.test`, password = `C4-${randomUUID()}!a1`
  const member = await page.request.post('/api/v1/settings/members', { headers,
    data: { name: 'Second Member', email, password, role: 'member' } })
  expect(member.status()).toBe(201)

  const viewer = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  try {
    const viewerHeaders = await session(viewer.request, email, password)
    const second = await viewer.newPage()
    for (const [label, tab] of [['owner', page], ['member', second]] as const) {
      tab.on('pageerror', error => console.log(`[C4 pageerror:${label}] ${error.message}\n${error.stack ?? ''}`))
      tab.on('response', response => {
        if (response.status() >= 400 && response.url().includes('/api/')) console.log(`[C4 http:${label}] ${response.status()} ${response.request().method()} ${response.url()}`)
      })
    }
    await page.goto('/companies', { waitUntil: 'domcontentloaded' })
    await second.goto('/companies', { waitUntil: 'domcontentloaded' })
    for (const tab of [page, second]) {
      await expect(link(tab, 'Live seed')).toBeVisible({ timeout: 90000 })
      await expect(tab.getByText('Live updates are reconnecting.', { exact: true })).toHaveCount(0)
    }

    // A company created by one user appears for both, without a reload.
    const timings: number[] = []
    let started = Date.now()
    const remote = await create(viewer.request, viewerHeaders, 'Remote company')
    timings.push(await visibleAfter(page, 'Remote company', started), await visibleAfter(second, 'Remote company', started))

    // A rename by the other user replaces the name in place.
    started = Date.now()
    const renamed = await page.request.patch(`/api/v1/companies/${remote.id}`, {
      headers: { ...headers, 'If-Match': `"${remote.version}"` }, data: { name: 'Remote renamed' },
    })
    expect(renamed.status()).toBe(200)
    timings.push(await visibleAfter(page, 'Remote renamed', started), await visibleAfter(second, 'Remote renamed', started))
    await expect(link(second, 'Remote company')).toHaveCount(0)
    const current = (await renamed.json()).data as { version: string }

    // A selected row deleted elsewhere leaves the list and the selection.
    const seedRow = second.getByRole('row').filter({ has: link(second, 'Live seed') })
    await seedRow.getByRole('checkbox').click()
    await expect(second.getByText(/^1 compan(y|ies) selected$/)).toBeVisible()
    const deleted = await page.request.delete(`/api/v1/companies/${seed.id}`, { headers: { ...headers, 'If-Match': `"${seed.version}"` } })
    expect(deleted.status()).toBe(204)
    for (const tab of [page, second]) await expect(link(tab, 'Live seed')).toHaveCount(0)
    await expect(second.getByText(/^1 compan(y|ies) selected$/)).toHaveCount(0)

    // An open inline edit holds the rows it was opened on; the update waits until it closes.
    const row = page.getByRole('row').filter({ has: link(page, 'Remote renamed') })
    const industry = row.locator('td').nth(2)
    await industry.hover()
    await industry.getByRole('button').click()
    const input = row.locator('input:not([type="checkbox"])')
    await input.fill('Draft industry')
    await create(viewer.request, viewerHeaders, 'Created while editing')
    await expect(page.getByText('Updates available. Close the editor or preview to refresh.', { exact: true })).toBeVisible()
    await expect(input).toHaveValue('Draft industry')
    await expect(link(page, 'Created while editing')).toHaveCount(0)
    await expect(link(second, 'Created while editing')).toBeVisible()
    await input.press('Escape')
    await expect(link(page, 'Created while editing')).toBeVisible()
    await expect(page.getByText('Updates available. Close the editor or preview to refresh.', { exact: true })).toHaveCount(0)

    // The draft was discarded, not written onto any company.
    const stored = await page.request.get(`/api/v1/companies/${remote.id}`, { headers })
    expect((await stored.json()).data.industry ?? null).not.toBe('Draft industry')
    expect(current.version).toBeTruthy()

    test.info().annotations.push({ type: 'commit-to-visible-ms', description: timings.join(',') })
    console.log(`[C4] commit-to-visible upper bounds (ms): ${timings.join(', ')}`)
    await page.screenshot({ path: test.info().outputPath('owner-tab.png') })
    await second.screenshot({ path: test.info().outputPath('member-tab.png') })
  } finally { await viewer.close() }
})

test('a dropped connection catches up on reconnect, and revoked access clears the list', async ({ page, browser }) => {
  const headers = await owner(page)
  await create(page.request, headers, 'Before drop')
  const hub = await controllableHub(page)
  await page.goto('/companies', { waitUntil: 'domcontentloaded' })
  await expect(link(page, 'Before drop')).toBeVisible({ timeout: 90000 })
  await expect(page.getByText('Live updates are reconnecting.', { exact: true })).toHaveCount(0)

  // While the link is down no notice can arrive: the write made meanwhile is not on screen yet.
  await hub.drop()
  await expect(page.getByText('Live updates are reconnecting.', { exact: true })).toBeVisible()
  await create(page.request, headers, 'Created while offline')
  await page.waitForTimeout(2000)
  await expect(link(page, 'Created while offline')).toHaveCount(0)
  // Reconnecting re-subscribes and re-reads, which recovers the change missed while disconnected.
  hub.restore()
  await expect(link(page, 'Created while offline')).toBeVisible({ timeout: 45000 })
  await expect(page.getByText('Live updates are reconnecting.', { exact: true })).toHaveCount(0)

  // A member whose companies access is withdrawn loses the rows on the open page.
  const member = await addMember(page, headers, 'member')
  const viewer = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  try {
    const viewerHeaders = await session(viewer.request, member.email, member.password)
    const second = await viewer.newPage()
    await second.goto('/companies', { waitUntil: 'domcontentloaded' })
    await expect(link(second, 'Created while offline')).toBeVisible({ timeout: 90000 })
    await expect(second.getByText('Live updates are reconnecting.', { exact: true })).toHaveCount(0)

    const revision = (await (await page.request.get('/api/v1/permissions/current', { headers })).json()).data.authorization_revision
    const catalog = (await (await page.request.get('/api/v1/settings/permission-catalog', { headers })).json()).data.catalog_version
    const assigned = await page.request.post('/api/v1/settings/permission-sets', { headers, data: {
      name: `Contacts only ${randomUUID()}`, description: '', catalog_version: catalog,
      rules: [{ resource: 'contacts', action: 'view', scope: 'all' }],
      members: [{ member_id: member.id, expected_permission_version: 0 }],
      expected_authorization_revision: revision,
    } })
    expect(assigned.status()).toBe(201)
    await expect(link(second, 'Created while offline')).toHaveCount(0, { timeout: 20000 })
    await expect(link(second, 'Before drop')).toHaveCount(0)
    expect((await viewer.request.get('/api/v1/companies', { headers: viewerHeaders })).status()).toBe(403)
    // The owner keeps receiving updates on the same workspace.
    await create(page.request, headers, 'After revoke')
    await expect(link(page, 'After revoke')).toBeVisible({ timeout: 15000 })
    await second.screenshot({ path: test.info().outputPath('revoked-member.png') })
  } finally { await viewer.close() }
})

test('commit-to-visible under a stream of writes from two users', async ({ page, browser }) => {
  const headers = await owner(page)
  for (let i = 0; i < 120; i++) await create(page.request, headers, `Seed ${String(i).padStart(3, '0')}`)
  const member = await addMember(page, headers, 'admin')
  const viewer = await browser.newContext({ baseURL: test.info().project.use.baseURL })
  try {
    const viewerHeaders = await session(viewer.request, member.email, member.password)
    const second = await viewer.newPage()
    const tabs = [page, second]
    // Per tab: when each change notice frame arrived, and when each list re-read started and finished.
    const probes = tabs.map(tab => {
      const probe = { events: new Map<string, number>(), reads: [] as { start: number; end: number }[] }
      const starts = new Map<object, number>()
      tab.on('websocket', ws => ws.on('framereceived', frame => {
        const at = Date.now()
        for (const part of String(frame.payload).split('\u001e')) {
          if (!part.includes('record-changed')) continue
          try {
            for (const arg of JSON.parse(part).arguments ?? []) {
              const id = arg.recordId ?? arg.record_id
              if (id && !probe.events.has(id)) probe.events.set(id, at)
            }
          } catch { /* a partial or non-JSON frame is not a notice */ }
        }
      }))
      const isList = (url: string) => /\/api\/v1\/companies\?/.test(url)
      tab.on('request', request => { if (request.method() === 'GET' && isList(request.url())) starts.set(request, Date.now()) })
      tab.on('requestfinished', request => {
        const start = starts.get(request)
        if (start !== undefined) probe.reads.push({ start, end: Date.now() })
      })
      return probe
    })
    for (const tab of tabs) {
      await tab.goto('/companies', { waitUntil: 'domcontentloaded' })
      await expect(link(tab, 'Seed 119')).toBeVisible({ timeout: 90000 })
      await expect(tab.getByText('Live updates are reconnecting.', { exact: true })).toHaveCount(0)
      // Records the first moment each tracked row is in the DOM, independent of the test's polling.
      await tab.evaluate(() => {
        const seen: Record<string, number> = {}
        ;(window as unknown as { __c4Seen: Record<string, number> }).__c4Seen = seen
        const scan = () => {
          for (const a of document.querySelectorAll('a')) {
            const name = a.textContent?.trim() ?? ''
            if (name.startsWith('Load ') && !(name in seen)) seen[name] = Date.now()
          }
        }
        new MutationObserver(scan).observe(document.body, { childList: true, subtree: true, characterData: true })
      })
    }

    // Two writers: tracked creates alternate between users, while untracked edits keep the outbox busy.
    const sent: Record<string, number> = {}
    const ids: Record<string, string> = {}
    const noise = (async () => {
      const ids: { id: string; version: string }[] = []
      for (let i = 0; i < 6; i++) ids.push(await create(viewer.request, viewerHeaders, `Noise ${i}`))
      for (let round = 0; round < 5; round++) {
        await Promise.all(ids.map(async (row, index) => {
          const response = await viewer.request.patch(`/api/v1/companies/${row.id}`, {
            headers: { ...viewerHeaders, 'If-Match': `"${row.version}"` }, data: { industry: `Noise ${round}` } })
          if (response.status() === 200) ids[index] = (await response.json()).data
        }))
      }
    })()
    for (let i = 0; i < 20; i++) {
      const name = `Load ${String(i).padStart(2, '0')}`
      const [api, h] = i % 2 === 0 ? [page.request, headers] : [viewer.request, viewerHeaders]
      sent[name] = Date.now()
      ids[name] = (await create(api, h, name)).id
      await page.waitForTimeout(250)
    }
    await noise

    const latencies: number[] = []
    const parts = { server: [] as number[], coalesce: [] as number[], http: [] as number[], render: [] as number[] }
    for (const [index, tab] of tabs.entries()) {
      await expect.poll(async () => Object.keys(await tab.evaluate(() =>
        (window as unknown as { __c4Seen: Record<string, number> }).__c4Seen)).length, { timeout: 30000 }).toBe(20)
      const seen = await tab.evaluate(() => (window as unknown as { __c4Seen: Record<string, number> }).__c4Seen)
      for (const [name, at] of Object.entries(seen)) {
        latencies.push(at - sent[name])
        const event = probes[index].events.get(ids[name])
        // The read that put the row on screen is the last one to finish before it appeared.
        const read = probes[index].reads.filter(r => r.end <= at).sort((a, b) => b.end - a.end)[0]
        if (event === undefined || !read) continue
        parts.server.push(event - sent[name])
        parts.coalesce.push(read.start - event)
        parts.http.push(read.end - read.start)
        parts.render.push(at - read.end)
      }
    }
    const stat = (values: number[]) => {
      const sorted = [...values].sort((a, b) => a - b)
      const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)]
      return `n=${sorted.length} p50=${at(0.5)} p95=${at(0.95)} max=${sorted.at(-1)}`
    }
    for (const [segment, values] of Object.entries(parts)) console.log(`[C4 part] ${segment}: ${stat(values)}`)
    latencies.sort((a, b) => a - b)
    const pick = (q: number) => latencies[Math.min(latencies.length - 1, Math.ceil(q * latencies.length) - 1)]
    const summary = `n=${latencies.length} p50=${pick(0.5)} p95=${pick(0.95)} max=${latencies.at(-1)} within2s=${latencies.filter(x => x <= 2000).length}`
    console.log(`[C4 load] ${summary} all=${latencies.join(',')}`)
    test.info().annotations.push({ type: 'c4-load', description: summary })
    expect(latencies.length).toBe(40)
  } finally { await viewer.close() }
})
