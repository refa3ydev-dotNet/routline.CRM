import { test, expect, Page } from '@playwright/test'
import { createHmac } from 'node:crypto'

test.use({ navigationTimeout: 120000, actionTimeout: 30000 })
function totp(key: string) {
  let buffer = 0, bits = 0
  const bytes: number[] = []
  for (const char of key) {
    buffer = (buffer << 5) | 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(char)
    bits += 5
    if (bits >= 8) { bits -= 8; bytes.push((buffer >> bits) & 255) }
  }
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest()
  const offset = hash[19] & 15
  return ((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).toString().padStart(6, '0')
}
const password = 'Factor-Browser-Password-123!'
async function prepare(page: Page) {
  const origin = process.env.ROUTINE_FACTORS_API_ORIGIN!
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    await route.fulfill({ response: await route.fetch({ url: origin + url.pathname + url.search }) })
  })
  const email = `factors-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}@example.test`
  for (const action of ['register', 'login']) {
    const csrf = await (await page.request.get(origin + '/api/v1/auth/csrf')).json() as { data: { token: string } }
    const response = await page.request.post(origin + '/api/v1/auth/' + action, { headers: { 'X-CSRF-TOKEN': csrf.data.token },
      data: { email, password, first_name: 'Factor', last_name: 'Browser', workspace_name: 'Factor browser' } })
    expect(response.status()).toBe(action === 'register' ? 201 : 200)
  }
  await page.goto('/settings/personal-security')
  await expect(page.getByRole('button', { name: 'Set up authenticator', exact: true })).toBeVisible()
  return email
}
async function passwordStep(page: Page, email: string) {
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/auth/login' && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  return (await response).json() as Promise<{ data: { requires_two_factor?: boolean; access_token?: string } }>
}
async function signedPasskey(page: Page, origin: string) {
  const csrf = await (await page.request.get(origin + '/api/v1/auth/csrf')).json() as { data: { token: string } }
  const response = await page.request.post(origin + '/api/v1/auth/passkeys/login/options', { headers: { 'X-CSRF-TOKEN': csrf.data.token } })
  expect(response.status()).toBe(200)
  const { data } = await response.json() as { data: { challenge_token: string; options: PublicKeyCredentialRequestOptionsJSON } }
  const credential_json = await page.evaluate(async options => {
    const credential = await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options) })
    if (!(credential instanceof PublicKeyCredential)) throw new Error('Virtual authenticator returned no credential.')
    return JSON.stringify(credential.toJSON())
  }, data.options)
  return { challenge_token: data.challenge_token, credential_json }
}

test('Authenticator setup, recovery login, code regeneration and disable work against ASP.NET', async ({ page }) => {
  test.skip(!process.env.ROUTINE_FACTORS_API_ORIGIN, 'Requires the isolated PostgreSQL integration harness.')
  test.setTimeout(420000)
  const email = await prepare(page)
  await page.getByRole('button', { name: 'Set up authenticator', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Current password', { exact: true }).fill(password)
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click()
  const key = await dialog.getByLabel('Setup key', { exact: true }).inputValue()
  await expect(dialog.getByAltText('Authenticator setup QR code')).toBeVisible()
  await dialog.getByLabel('Authenticator code', { exact: true }).fill(totp(key))
  await dialog.getByRole('button', { name: 'Enable authenticator', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Save your recovery codes' })).toBeVisible()
  const codes = await dialog.getByRole('listitem').allTextContents()
  expect(codes).toHaveLength(10)
  await dialog.getByLabel('I saved my recovery codes').check()
  await dialog.getByRole('button', { name: 'Continue to sign in' }).click()
  await expect(page).toHaveURL(/\/login$/)
  const pending = await passwordStep(page, email)
  expect(pending.data.requires_two_factor).toBe(true)
  expect(pending.data.access_token).toBeUndefined()
  await page.getByRole('button', { name: 'Use a recovery code', exact: true }).click()
  await page.getByLabel('Recovery code', { exact: true }).fill(codes[0])
  await page.getByRole('button', { name: 'Verify code', exact: true }).click()
  await expect(page).toHaveURL(/\/contacts(?:\?.*)?$/, { timeout: 120000 })
  await page.goto('/settings/personal-security')
  await expect(page.getByText('9 recovery codes remaining.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Generate new recovery codes', exact: true }).click()
  await dialog.getByLabel('Current password', { exact: true }).fill(password)
  await dialog.getByLabel('Authenticator code', { exact: true }).fill(totp(key))
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Save your recovery codes' })).toBeVisible()
  const newCodes = await dialog.getByRole('listitem').allTextContents()
  expect(newCodes).not.toEqual(codes)
  await dialog.getByLabel('I saved my recovery codes').check()
  await dialog.getByRole('button', { name: 'Continue to sign in' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await passwordStep(page, email)
  await page.getByLabel('Authenticator code', { exact: true }).fill(totp(key))
  await page.getByRole('button', { name: 'Verify code', exact: true }).click()
  await expect(page).toHaveURL(/\/contacts(?:\?.*)?$/, { timeout: 120000 })
  await page.goto('/settings/personal-security')
  await page.getByRole('button', { name: 'Disable authenticator', exact: true }).click()
  await dialog.getByLabel('Current password', { exact: true }).fill(password)
  await dialog.getByLabel('Authenticator code', { exact: true }).fill(totp(key))
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  const direct = await passwordStep(page, email)
  expect(direct.data.access_token).toBeTruthy()
  await expect(page).toHaveURL(/\/contacts(?:\?.*)?$/, { timeout: 120000 })
})

test('Native WebAuthn passkey registration, sign-in, replay prevention and removal work against ASP.NET', async ({ page, context }) => {
  test.skip(!process.env.ROUTINE_FACTORS_API_ORIGIN, 'Requires the isolated PostgreSQL integration harness.')
  test.setTimeout(420000)
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true,
    hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  const email = await prepare(page)
  await page.getByRole('button', { name: 'Register passkey', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Current password', { exact: true }).fill(password)
  await dialog.getByLabel('Passkey name', { exact: true }).fill('Browser security key')
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/, { timeout: 120000 })
  const completion = page.waitForRequest(r => new URL(r.url()).pathname === '/api/v1/auth/passkeys/login/complete' && r.method() === 'POST')
  await page.getByRole('button', { name: 'Sign in with a passkey', exact: true }).click()
  const replayBody: unknown = (await completion).postDataJSON()
  await expect(page).toHaveURL(/\/contacts(?:\?.*)?$/, { timeout: 120000 })
  const origin = process.env.ROUTINE_FACTORS_API_ORIGIN!
  const csrf = await (await page.request.get(origin + '/api/v1/auth/csrf')).json() as { data: { token: string } }
  const replay = await page.request.post(origin + '/api/v1/auth/passkeys/login/complete', { headers: { 'X-CSRF-TOKEN': csrf.data.token }, data: replayBody })
  expect(replay.status()).toBe(401)
  const signed = await signedPasskey(page, origin)
  const altered = JSON.parse(signed.credential_json) as { response: { signature: string } }
  const signature = Buffer.from(altered.response.signature, 'base64url'); signature[0] ^= 1
  altered.response.signature = signature.toString('base64url')
  const invalidSignature = await page.request.post(origin + '/api/v1/auth/passkeys/login/complete', { headers: { 'X-CSRF-TOKEN': csrf.data.token },
    data: { ...signed, credential_json: JSON.stringify(altered) } })
  expect(invalidSignature.status()).toBe(401)
  await page.goto('/settings/personal-security')
  await expect(page.getByText('Browser security key', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Browser security key', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove passkey Browser security key', exact: true }).click()
  await dialog.getByLabel('Current password', { exact: true }).fill(password)
  const removal = page.waitForResponse(r => /\/factors\/passkeys\/[^/]+\/remove$/.test(new URL(r.url()).pathname))
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click()
  expect((await removal).status()).toBe(204)
  await expect(page).toHaveURL(/\/login$/)
  const removedCredential = await signedPasskey(page, origin)
  const removedAttempt = await page.request.post(origin + '/api/v1/auth/passkeys/login/complete', { headers: { 'X-CSRF-TOKEN': csrf.data.token }, data: removedCredential })
  expect(removedAttempt.status()).toBe(401)
  await passwordStep(page, email)
  await expect(page).toHaveURL(/\/contacts(?:\?.*)?$/, { timeout: 120000 })
  await page.goto('/settings/personal-security')
  await expect(page.getByText('No passkeys registered.', { exact: true })).toBeVisible()
})
