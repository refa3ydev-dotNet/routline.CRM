import { test, expect, type Page } from '@playwright/test'

test.use({ baseURL: 'http://localhost:3000' })

declare global {
  interface Window { __loginDraws: WeakMap<HTMLCanvasElement, number> }
}

const workspace = { id: '582a441a-f598-4261-aeef-846d54925d8a', name: 'Login test workspace',
  member_id: 'b81113d3-4cbe-461e-8295-3cb6422a0096', role: 'owner' }
const user = { id: '5edbdd9d-b900-4c1c-8fcf-e370d7b93fa6', email: 'login-performance@example.test',
  first_name: 'Login', last_name: 'Test' }

async function setup(page: Page, failLogin: boolean) {
  const clockWarnings: string[] = []
  page.on('console', message => {
    if (message.text().includes('THREE.Clock')) clockWarnings.push(message.text())
  })
  await page.addInitScript(() => {
    localStorage.setItem('active_workspace_id', 'forbidden-workspace')
    window.__loginDraws = new WeakMap()
    const record = (context: WebGLRenderingContext | WebGL2RenderingContext) => {
      const canvas = context.canvas as HTMLCanvasElement
      window.__loginDraws.set(canvas, (window.__loginDraws.get(canvas) || 0) + 1)
    }
    for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const arrays = Context.prototype.drawArrays
      Context.prototype.drawArrays = function (mode, first, count) {
        record(this)
        arrays.call(this, mode, first, count)
      }
      const elements = Context.prototype.drawElements
      Context.prototype.drawElements = function (mode, count, type, offset) {
        record(this)
        elements.call(this, mode, count, type, offset)
      }
    }
  })
  let releaseLogin!: () => void
  const loginGate = new Promise<void>(resolve => { releaseLogin = resolve })
  let beforeNavigationMe = 0
  const contactWorkspaces: string[] = []
  await page.route('**/api/v1/**', async route => {
    const req = route.request()
    const pathname = new URL(req.url()).pathname
    let status = 200
    let body: unknown
    if (pathname.endsWith('/auth/csrf')) body = { data: { token: 'test-csrf' } }
    else if (pathname.endsWith('/auth/refresh')) { status = 401; body = { title: 'No session' } }
    else if (pathname.endsWith('/auth/login')) {
      await loginGate
      status = failLogin ? 401 : 200
      body = failLogin ? { title: 'Invalid email or password.' } :
        { data: { access_token: 'test-token', expires_at: new Date(Date.now() + 900000).toISOString(), token_type: 'Bearer' } }
    } else if (pathname.endsWith('/auth/me')) {
      if (new URL(page.url()).pathname === '/login') beforeNavigationMe++
      const selected = req.headers()['x-workspace-id'] === workspace.id
      body = { data: { user, workspaces: [workspace], active_workspace: selected ? workspace : null,
        profile_id: selected ? workspace.member_id : null, role: selected ? workspace.role : null } }
    } else if (pathname.endsWith('/contacts')) {
      contactWorkspaces.push(req.headers()['x-workspace-id'])
      body = { data: [], meta: { page: 1, limit: 20, total: 0 } }
    } else if (pathname.endsWith('/workspace/members')) body = { data: [] }
    else { status = 404; body = { title: 'Not implemented' } }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/login', { waitUntil: 'networkidle' })
  const canvas = page.locator('.liquid-ether-container canvas')
  await expect(canvas).toBeVisible()
  const drawCount = () => canvas.evaluate(element => window.__loginDraws.get(element as HTMLCanvasElement) || 0)
  await expect.poll(drawCount).toBeGreaterThan(0)
  expect(clockWarnings).toEqual([])
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.locator('#password').fill('LoginPerformance!2026')
  const loginRequest = page.waitForRequest(req => new URL(req.url()).pathname.endsWith('/auth/login'))
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await loginRequest
  await expect(page.locator('button[type=submit]')).toBeDisabled()
  // Let the in-flight frame finish, then ensure the background stops consuming rendering work.
  await page.waitForTimeout(150)
  const pausedDrawCount = await drawCount()
  await page.waitForTimeout(250)
  expect(await drawCount()).toBe(pausedDrawCount)
  return { releaseLogin, drawCount, pausedDrawCount, bootstrapCalls: () => beforeNavigationMe, contactWorkspaces }
}

test('login pauses WebGL and selects a verified membership with one account request', async ({ page }) => {
  const flow = await setup(page, false)
  flow.releaseLogin()
  await expect(page).toHaveURL(/\/contacts$/)
  await expect.poll(() => flow.contactWorkspaces.length).toBeGreaterThan(0)
  expect(flow.bootstrapCalls()).toBe(1)
  expect(flow.contactWorkspaces.every(id => id === workspace.id)).toBe(true)
})

test('failed login shows the API error and resumes the existing background canvas', async ({ page }) => {
  const flow = await setup(page, true)
  flow.releaseLogin()
  await expect(page.getByText('Invalid email or password.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled()
  await expect.poll(flow.drawCount).toBeGreaterThan(flow.pausedDrawCount)
  await expect(page).toHaveURL(/\/login$/)
})
