import { test, expect, type APIRequestContext, type Page } from '@playwright/test'

test.use({ navigationTimeout: 120000, actionTimeout: 30000 })

const Password = 'Permission-Sets-Password-123!'

async function csrfToken(request: APIRequestContext, origin: string): Promise<string> {
  const response = await request.get(origin + '/api/v1/auth/csrf')
  expect(response.ok()).toBeTruthy()
  return ((await response.json()) as { data: { token: string } }).data.token
}

async function login(request: APIRequestContext, origin: string, email: string): Promise<string> {
  const response = await request.post(origin + '/api/v1/auth/login', {
    headers: { 'X-CSRF-TOKEN': await csrfToken(request, origin) },
    data: { email, password: Password },
  })
  expect(response.status()).toBe(200)
  return ((await response.json()) as { data: { access_token: string } }).data.access_token
}

function headers(token: string, workspaceId: string, extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${token}`, 'X-Workspace-Id': workspaceId, ...extra }
}

/** Proxies the app's API calls to the isolated harness, like the other live specs do. */
async function proxyApi(page: Page, origin: string) {
  await page.route('**/api/v1/**', async route => {
    const url = new URL(route.request().url())
    await route.fulfill({ response: await route.fetch({ url: origin + url.pathname + url.search }) })
  })
}

test('A permission set is created, assigned, revoked, and actually denies the member', async ({ page, browser }) => {
  test.skip(!process.env.ROUTINE_PERMISSION_SETS_API_ORIGIN,
    'Requires the isolated PostgreSQL harness (set ROUTINE_PERMISSION_SETS_API_ORIGIN).')
  test.setTimeout(420000)
  const origin = process.env.ROUTINE_PERMISSION_SETS_API_ORIGIN!
  await proxyApi(page, origin)

  const suffix = Date.now().toString(36)
  const ownerEmail = `sets-owner-${suffix}@example.test`
  const memberEmail = `sets-member-${suffix}@example.test`
  const setName = `Denied access ${suffix}`

  // 1. Owner account and workspace directly against the harness.
  const csrf = await csrfToken(page.request, origin)
  expect((await page.request.post(origin + '/api/v1/auth/register', {
    headers: { 'X-CSRF-TOKEN': csrf },
    data: { email: ownerEmail, password: Password, first_name: 'Sets', last_name: 'Owner', workspace_name: `Sets ${suffix}` },
  })).status()).toBe(201)
  const ownerToken = await login(page.request, origin, ownerEmail)
  const me = await page.request.get(origin + '/api/v1/auth/me',
    { headers: { Authorization: `Bearer ${ownerToken}` } })
  expect(me.ok()).toBeTruthy()
  const workspaceId = ((await me.json()) as { data: { workspaces: { id: string }[] } }).data.workspaces[0].id
  const ownerHeaders = headers(ownerToken, workspaceId)

  const created = await page.request.post(origin + '/api/v1/settings/members', {
    headers: headers(ownerToken, workspaceId, { 'X-CSRF-TOKEN': await csrfToken(page.request, origin) }),
    data: { name: `Denied Member ${suffix}`, email: memberEmail, password: Password, role: 'member' },
  })
  expect(created.status()).toBe(201)
  const memberId = ((await created.json()) as { data: { id: string } }).data.id

  // 2. Legacy membership: the member can read contacts before any set exists.
  const memberContext = await browser.newContext()
  const memberToken = await login(memberContext.request, origin, memberEmail)
  const memberHeaders = headers(memberToken, workspaceId)
  const contactsUrl = origin + '/api/v1/contacts?page=1&limit=20'
  expect((await memberContext.request.get(contactsUrl, { headers: memberHeaders })).status()).toBe(200)

  // 3. Create the set through the UI and assign the member in the same review.
  await page.goto('/settings/users-teams')
  await page.getByRole('tab', { name: 'Permission sets' }).click()
  await expect(page.getByText('No permission sets yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Create permission set' }).click()
  await page.getByLabel('Permission set name').fill(setName)

  await page.getByRole('button', { name: 'Users', exact: true }).click()
  await page.getByLabel('Search members').fill(`Denied Member ${suffix}`)
  const addRow = page.locator('section').filter({ hasText: 'Add members' })
    .getByRole('row').filter({ hasText: memberEmail })
  await addRow.getByRole('button', { name: 'Add' }).click()
  await expect(page.locator('section').filter({ hasText: 'Waiting to be added' })).toContainText(memberEmail)

  // 4. Review shows the exact payload that the create call will send.
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  const reviewPayload = page.getByTestId('review-payload-0')
  await expect(reviewPayload).toBeVisible()
  const payloadText = await reviewPayload.innerText()
  const payload = JSON.parse(payloadText) as {
    name: string
    catalog_version: number
    rules: unknown[]
    members: { member_id: string; expected_permission_version: number }[]
    expected_authorization_revision: number
  }
  expect(payload.name).toBe(setName)
  expect(payload.rules).toEqual([])
  expect(payload.members).toEqual([{ member_id: memberId, expected_permission_version: 0 }])
  expect(typeof payload.expected_authorization_revision).toBe('number')

  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page).toHaveURL(/\/settings\/users-teams\/permission-sets\/[0-9a-f-]{36}$/)
  const setId = page.url().split('/').pop()!
  await expect(page.getByLabel('Permission set name')).toHaveValue(setName)

  // The review payload is what was persisted.
  const detail = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`, { headers: ownerHeaders })
  const saved = ((await detail.json()) as { data: { name: string; rules: unknown[]; user_count: number } }).data
  expect(saved.name).toBe(payload.name)
  expect(saved.rules).toEqual([])
  expect(saved.user_count).toBe(1)

  // 5. The assignment actually denies the member.
  const denied = await memberContext.request.get(contactsUrl, { headers: memberHeaders })
  expect(denied.status()).toBe(403)
  expect(((await denied.json()) as { code: string }).code).toBe('permission_denied')

  // 6. Revoke through the UI: the removal is its own reviewed payload, with the tag and revision
  // the review displayed. Rules did not change, so this save is one request.
  await page.getByRole('button', { name: 'Users', exact: true }).click()
  const assignedSection = page.locator('section').filter({ hasText: 'Assigned members' })
  await expect(assignedSection).toContainText(memberEmail)
  await assignedSection.getByRole('row').filter({ hasText: memberEmail })
    .getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  const assignmentPayload = page.getByTestId('review-payload-0')
  await expect(assignmentPayload).toBeVisible()
  const removal = JSON.parse(await assignmentPayload.innerText()) as {
    expected_authorization_revision: number
    changes: { member_id: string; expected_permission_version: number; add: boolean }[]
  }
  // The reviewed version is the member's real policy version, not a guessed number.
  const policyBefore = await page.request.get(
    `${origin}/api/v1/settings/members/${memberId}/permissions`, { headers: ownerHeaders })
  const versionBefore = ((await policyBefore.json()) as { data: { permission_version: number } })
    .data.permission_version
  expect(removal.changes).toEqual([
    { member_id: memberId, expected_permission_version: versionBefore, add: false },
  ])
  expect(typeof removal.expected_authorization_revision).toBe('number')
  await expect(page.getByTestId('review-payload-1')).toHaveCount(0)
  // The review shows the denial the removal produces, not only the request.
  const removalRow = page.getByRole('row').filter({ hasText: `Denied Member ${suffix}` }).last()
  await expect(removalRow).toContainText('Removing this set')
  await expect(removalRow.getByRole('cell').last()).toHaveText('Denied')

  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Member access saved.')).toBeVisible()
  await expect(page.locator('section').filter({ hasText: 'Assigned members' }))
    .not.toContainText(memberEmail, { timeout: 20000 })

  // Removing the last set keeps the member on sets with denied access.
  const policy = await page.request.get(`${origin}/api/v1/settings/members/${memberId}/permissions`,
    { headers: ownerHeaders })
  const policyData = ((await policy.json()) as { data: { mode: string; set_ids: string[] } }).data
  expect(policyData.mode).toBe('sets')
  expect(policyData.set_ids).toEqual([])
  expect((await memberContext.request.get(contactsUrl, { headers: memberHeaders })).status()).toBe(403)

  // 7. Rules and members in one draft: the rules are saved first, then the member change is
  // reviewed against the version and revision that save produced. Nothing is re-tagged silently.
  await page.getByRole('button', { name: 'Access', exact: true }).click()
  await page.getByLabel('contacts view access').click()
  await page.getByRole('option', { name: 'all', exact: true }).click()
  await page.getByRole('button', { name: 'Users', exact: true }).click()
  await page.getByLabel('Search members').fill(`Denied Member ${suffix}`)
  await page.getByRole('row').filter({ hasText: memberEmail })
    .getByRole('button', { name: 'Add' }).click()
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  await expect(page.getByTestId('pending-assignment')).toBeVisible()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Access rules saved. Review the member changes to apply them.')).toBeVisible()

  const afterRules = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`,
    { headers: ownerHeaders })
  const savedRules = ((await afterRules.json()) as {
    data: { rules: { resource: string; action: string; scope: string }[] }
  }).data.rules
  expect(savedRules).toContainEqual({ resource: 'contacts', action: 'view', scope: 'all' })
  // The member change is still pending, so it cannot have been written by the rules save.
  expect((await memberContext.request.get(contactsUrl, { headers: memberHeaders })).status()).toBe(403)

  await page.getByRole('button', { name: 'Review', exact: true }).click()
  await expect(page.getByTestId('review-payload-0')).toContainText('"add": true')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Member access saved.')).toBeVisible()
  // The saved rules are live for the member that now holds the set.
  await expect.poll(async () =>
    (await memberContext.request.get(contactsUrl, { headers: memberHeaders })).status(),
    { timeout: 20000 }).toBe(200)

  // 8. A stale review is refused, and Reload is the only way forward.
  const current = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`, { headers: ownerHeaders })
  const currentVersion = ((await current.json()) as { data: { version: string } }).data.version
  const renamed = await page.request.put(`${origin}/api/v1/settings/permission-sets/${setId}`, {
    headers: headers(ownerToken, workspaceId, { 'If-Match': `"${currentVersion}"`,
      'X-CSRF-TOKEN': await csrfToken(page.request, origin) }),
    data: { name: 'Renamed elsewhere', description: '', catalog_version: payload.catalog_version, rules: [] },
  })
  expect(renamed.status()).toBe(200)

  await page.getByLabel('Permission set name').fill(`${setName} again`)
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByTestId('conflict-banner')).toContainText('version_conflict')
  const afterStale = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`, { headers: ownerHeaders })
  expect(((await afterStale.json()) as { data: { name: string } }).data.name).toBe('Renamed elsewhere')

  await page.getByTestId('conflict-banner').getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByLabel('Permission set name')).toHaveValue('Renamed elsewhere')
  await expect(page.getByTestId('conflict-banner')).toHaveCount(0)

  // 9. More assigned members than one page: the list is paged by the server, and a member chosen
  // on page two is still a real removal target with its own policy version.
  const pagedIds: string[] = []
  const writeToken = await csrfToken(page.request, origin)
  for (let index = 1; index <= 26; index += 1) {
    const label = `Paged Member ${String(index).padStart(2, '0')} ${suffix}`
    const createdMember = await page.request.post(origin + '/api/v1/settings/members', {
      headers: headers(ownerToken, workspaceId, { 'X-CSRF-TOKEN': writeToken }),
      data: { name: label, email: `paged-${index}-${suffix}@example.test`, password: Password, role: 'viewer' },
    })
    expect(createdMember.status()).toBe(201)
    pagedIds.push(((await createdMember.json()) as { data: { id: string } }).data.id)
  }
  const lastMemberId = pagedIds[pagedIds.length - 1]
  const lastMemberLabel = `Paged Member 26 ${suffix}`

  const beforeBatch = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`,
    { headers: ownerHeaders })
  const batchVersion = ((await beforeBatch.json()) as { data: { version: string } }).data.version
  const revisionProbe = await page.request.get(origin + '/api/v1/permissions/current', { headers: ownerHeaders })
  const batchRevision = ((await revisionProbe.json()) as { data: { authorization_revision: number } })
    .data.authorization_revision
  const batch = await page.request.post(`${origin}/api/v1/settings/permission-sets/${setId}/assignments`, {
    headers: headers(ownerToken, workspaceId, { 'If-Match': `"${batchVersion}"`, 'X-CSRF-TOKEN': writeToken }),
    data: {
      expected_authorization_revision: batchRevision,
      changes: pagedIds.map(id => ({ member_id: id, expected_permission_version: 0, add: true })),
    },
  })
  expect(batch.status()).toBe(200)

  // The assigned list reports 27 people across two pages, and moving between them keeps working.
  await page.reload()
  await page.getByRole('button', { name: 'Users', exact: true }).click()
  const pagedSection = page.locator('section').filter({ hasText: 'Assigned members' })
  await expect(pagedSection).toContainText('of 27')
  await page.getByLabel('Next assigned page').click()
  await expect(pagedSection).toContainText(lastMemberLabel)
  await expect(pagedSection).not.toContainText(`Paged Member 01 ${suffix}`)
  await pagedSection.getByRole('row').filter({ hasText: lastMemberLabel })
    .getByRole('button', { name: 'Remove' }).click()

  // 10. Rules and a removal in one draft: the save only sends the rules, so the review must not
  // show this member as denied yet - the removal is deferred to its own request.
  await page.getByRole('button', { name: 'Access', exact: true }).click()
  await page.getByLabel('contacts view access').click()
  await page.getByRole('option', { name: 'all', exact: true }).click()
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  await expect(page.getByTestId('pending-assignment')).toBeVisible()
  const deferredRow = page.getByRole('row').filter({ hasText: lastMemberLabel }).first()
  await expect(deferredRow).toContainText('Removal deferred')
  await expect(deferredRow).not.toContainText('Denied')

  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Access rules saved. Review the member changes to apply them.')).toBeVisible()
  const stillAssigned = await page.request.get(
    `${origin}/api/v1/settings/permission-sets/${setId}/members?search=${encodeURIComponent(lastMemberLabel)}`,
    { headers: ownerHeaders })
  expect(((await stillAssigned.json()) as { data: { total: number } }).data.total).toBe(1)

  // 11. The deferred removal now reviews on its own, with the policy version the save produced.
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  const deferredPayload = JSON.parse(await page.getByTestId('review-payload-0').innerText()) as {
    changes: { member_id: string; expected_permission_version: number; add: boolean }[]
  }
  const lastPolicy = await page.request.get(`${origin}/api/v1/settings/members/${lastMemberId}/permissions`,
    { headers: ownerHeaders })
  const lastVersion = ((await lastPolicy.json()) as { data: { permission_version: number } })
    .data.permission_version
  expect(deferredPayload.changes).toEqual([
    { member_id: lastMemberId, expected_permission_version: lastVersion, add: false },
  ])
  const deniedRow = page.getByRole('row').filter({ hasText: lastMemberLabel }).last()
  await expect(deniedRow).toContainText('Removing this set')
  await expect(deniedRow.getByRole('cell').last()).toHaveText('Denied')

  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Member access saved.')).toBeVisible()
  const afterRemoval = await page.request.get(
    `${origin}/api/v1/settings/permission-sets/${setId}/members?search=${encodeURIComponent(lastMemberLabel)}`,
    { headers: ownerHeaders })
  expect(((await afterRemoval.json()) as { data: { total: number } }).data.total).toBe(0)
  const removedPolicy = await page.request.get(`${origin}/api/v1/settings/members/${lastMemberId}/permissions`,
    { headers: ownerHeaders })
  const removedData = ((await removedPolicy.json()) as { data: { mode: string; set_ids: string[] } }).data
  expect(removedData.mode).toBe('sets')
  expect(removedData.set_ids).toEqual([])

  // 12. A catalog template replaces the draft with exactly the shipped rules, and the set that is
  // saved is the one the review showed.
  await page.getByRole('button', { name: 'Access', exact: true }).click()
  await page.getByLabel('Start from a template').click()
  await page.getByRole('option', { name: 'View only' }).click()
  await expect(page.getByText('3 permissions granted')).toBeVisible()
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  const templatePayload = JSON.parse(await page.getByTestId('review-payload-0').innerText()) as {
    rules: { resource: string; action: string; scope: string }[]
  }
  // The draft is normalized by resource:action, so the payload is in that order too.
  expect(templatePayload.rules).toEqual([
    { resource: 'companies', action: 'view', scope: 'all' },
    { resource: 'contacts', action: 'view', scope: 'all' },
    { resource: 'deals', action: 'view', scope: 'all' },
  ])
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Permission set saved.')).toBeVisible()
  const templated = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`,
    { headers: ownerHeaders })
  expect(((await templated.json()) as { data: { rules: unknown[] } }).data.rules).toEqual(templatePayload.rules)
  // The template is live for the member that holds the set.
  await expect.poll(async () =>
    (await memberContext.request.get(contactsUrl, { headers: memberHeaders })).status(),
    { timeout: 20000 }).toBe(200)

  // 13. Two tabs: the other tab's write moves the authorization revision without moving this set's
  // version, so the reviewed request is refused with 409 authorization_changed, not re-versioned.
  await page.getByRole('button', { name: 'Access', exact: true }).click()
  await page.getByLabel('contacts edit access').click()
  await page.getByRole('option', { name: 'own', exact: true }).click()
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  await expect(page.getByTestId('review-payload-0')).toContainText('"action": "edit"')

  const otherTab = await page.context().newPage()
  // Routes are page-scoped, so the new tab needs the same harness proxy.
  await proxyApi(otherTab, origin)
  await otherTab.goto('/settings/users-teams')
  await otherTab.getByRole('tab', { name: 'Permission sets' }).click()
  await otherTab.getByRole('button', { name: 'Create permission set' }).click()
  await otherTab.getByLabel('Permission set name').fill(`Second set ${suffix}`)
  await otherTab.getByRole('button', { name: 'Review', exact: true }).click()
  await otherTab.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(otherTab).toHaveURL(/\/settings\/users-teams\/permission-sets\/[0-9a-f-]{36}$/)
  await otherTab.close()

  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByTestId('conflict-banner')).toContainText('authorization_changed')
  const afterConflict = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`,
    { headers: ownerHeaders })
  expect(((await afterConflict.json()) as { data: { rules: { resource: string; action: string }[] } })
    .data.rules.map(rule => `${rule.resource}.${rule.action}`)).toEqual(['companies.view', 'contacts.view', 'deals.view'])

  // Reload adopts the server state and drops the reviewed revision, so the change needs a new review.
  await page.getByTestId('conflict-banner').getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByTestId('conflict-banner')).toHaveCount(0)
  await page.getByRole('button', { name: 'Access', exact: true }).click()
  await expect(page.getByLabel('contacts edit access')).toHaveText('none')
  await page.getByLabel('contacts edit access').click()
  await page.getByRole('option', { name: 'own', exact: true }).click()
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Permission set saved.')).toBeVisible()
  const afterRetry = await page.request.get(`${origin}/api/v1/settings/permission-sets/${setId}`,
    { headers: ownerHeaders })
  const retriedDetail = ((await afterRetry.json()) as {
    data: { version: string; rules: { resource: string; action: string }[] }
  }).data
  const retriedRules = retriedDetail.rules.map(rule => `${rule.resource}.${rule.action}`)
  expect(retriedRules).toContain('contacts.edit')
  expect(retriedRules).toHaveLength(4)

  // 14. A read-only account: a viewer whose only grant is settings.permission-sets view can read
  // the same editor, and is refused every write by the server, not just by hidden buttons.
  const readerEmail = `sets-reader-${suffix}@example.test`
  const readerCreated = await page.request.post(origin + '/api/v1/settings/members', {
    headers: headers(ownerToken, workspaceId, { 'X-CSRF-TOKEN': await csrfToken(page.request, origin) }),
    data: { name: `Sets Reader ${suffix}`, email: readerEmail, password: Password, role: 'viewer' },
  })
  expect(readerCreated.status()).toBe(201)
  const readerId = ((await readerCreated.json()) as { data: { id: string } }).data.id
  const ownerCurrent = await page.request.get(origin + '/api/v1/permissions/current', { headers: ownerHeaders })
  const ownerRevision = ((await ownerCurrent.json()) as { data: { authorization_revision: number } })
    .data.authorization_revision
  const catalogProbe = await page.request.get(origin + '/api/v1/settings/permission-catalog',
    { headers: ownerHeaders })
  const catalogVersion = ((await catalogProbe.json()) as { data: { catalog_version: number } })
    .data.catalog_version
  const readerSet = await page.request.post(origin + '/api/v1/settings/permission-sets', {
    headers: headers(ownerToken, workspaceId, { 'X-CSRF-TOKEN': await csrfToken(page.request, origin) }),
    data: {
      name: `Settings reader ${suffix}`, description: '', catalog_version: catalogVersion,
      rules: [{ resource: 'settings.permission-sets', action: 'view', scope: 'all' }],
      members: [{ member_id: readerId, expected_permission_version: 0 }],
      expected_authorization_revision: ownerRevision,
    },
  })
  expect(readerSet.status()).toBe(201)

  const readerContext = await browser.newContext()
  const readerToken = await login(readerContext.request, origin, readerEmail)
  const readerHeaders = headers(readerToken, workspaceId)
  const readerPage = await readerContext.newPage()
  await proxyApi(readerPage, origin)
  // The list is reachable for reading, and it says so instead of offering the create action.
  await readerPage.goto('/settings/users-teams')
  await readerPage.getByRole('tab', { name: 'Permission sets' }).click()
  await expect(readerPage.getByText('You can review these permission sets but not change them.'))
    .toBeVisible()
  await expect(readerPage.getByRole('button', { name: 'Create permission set' })).toHaveCount(0)
  await expect(readerPage.getByRole('row').filter({ hasText: 'Renamed elsewhere' })).toHaveCount(1)

  await readerPage.goto(`/settings/users-teams/permission-sets/${setId}`)
  await expect(readerPage.getByText('Read-only: your role can review this set but not change it.'))
    .toBeVisible()
  await expect(readerPage.getByLabel('Permission set name')).toBeDisabled()
  await expect(readerPage.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  await expect(readerPage.getByRole('button', { name: 'Delete' })).toHaveCount(0)
  await expect(readerPage.getByLabel('Start from a template')).toBeDisabled()
  // Reading still works: the catalog row is there, only locked.
  await expect(readerPage.getByLabel('contacts view access')).toBeDisabled()
  await readerPage.getByRole('button', { name: 'Users', exact: true }).click()
  await expect(readerPage.getByRole('heading', { name: 'Add members' })).toHaveCount(0)
  await expect(readerPage.getByRole('button', { name: 'Remove' })).toHaveCount(0)

  const readerWrite = await readerContext.request.put(`${origin}/api/v1/settings/permission-sets/${setId}`, {
    headers: headers(readerToken, workspaceId, {
      'If-Match': `"${retriedDetail.version}"`,
      'X-CSRF-TOKEN': await csrfToken(readerContext.request, origin),
    }),
    data: { name: 'Reader edit', description: '', catalog_version: catalogVersion, rules: [],
      expected_authorization_revision: ownerRevision },
  })
  expect(readerWrite.status()).toBe(403)
  expect(((await readerWrite.json()) as { code: string }).code).toBe('permission_denied')
  // The assignment picker follows the manage key too; a viewer is refused here as well.
  expect((await readerContext.request.get(
    origin + '/api/v1/settings/permission-sets/member-lookup', { headers: readerHeaders })).status()).toBe(403)
  await readerContext.close()
})
