import { api } from '@/lib/api'

export interface PermissionRule {
  resource: string
  action: string
  scope: string
}

export interface PermissionSetSummary {
  id: string
  name: string
  description: string
  user_count: number
  version: string
  created_at: string
  updated_at: string
}

export interface PermissionSetDetail {
  id: string
  name: string
  description: string
  version: string
  rules: PermissionRule[]
  user_count: number
  created_at: string
  updated_at: string
}

export interface PermissionSetListResult {
  data: PermissionSetSummary[]
  total: number
  page: number
  limit: number
}

export interface PermissionSetMember {
  member_id: string
  name: string
  email: string
  role: string
  status: 'active' | 'inactive'
  team_id: string | null
  team_name: string | null
  assigned_at: string
  /** The version a removal must send back; it is the member's policy version. */
  permission_version: number
}

export interface PermissionSetMemberListResult {
  data: PermissionSetMember[]
  total: number
  page: number
  limit: number
}

/** A row of the assignment picker: narrow on purpose, and it owns the "already assigned" fact. */
export interface MemberLookupItem {
  member_id: string
  name: string
  email: string
  role: string
  status: 'active' | 'inactive'
  team_id: string | null
  team_name: string | null
  assigned: boolean
}

export interface MemberLookupResult {
  data: MemberLookupItem[]
  total: number
  page: number
  limit: number
}

export type EffectivePermission = PermissionRule

export interface MemberPolicy {
  member_id: string
  name: string
  role: string
  status: 'active' | 'inactive'
  mode: 'legacy' | 'sets'
  authorization_revision: number
  permission_version: number
  set_ids: string[]
  effective: EffectivePermission[]
}

export interface PreviewMember {
  member_id: string
  role: string
  mode: string
  is_active: boolean
  effective: EffectivePermission[]
}

export interface PermissionPreview {
  authorization_revision: number
  members: PreviewMember[]
}

export interface CurrentPermissions {
  member_id: string
  role: string
  mode: string
  authorization_revision: number
  permissions: EffectivePermission[]
}

export interface CatalogAction {
  action: string
  scope_kind: 'scoped' | 'flag' | 'locked'
  supported: boolean
  locked_reason: string | null
}

export interface CatalogResource {
  resource: string
  group: string
  actions: CatalogAction[]
}

export interface CatalogTemplate {
  key: string
  name: string
  description: string
  rules: PermissionRule[]
}

export interface PermissionCatalog {
  catalog_version: number
  scopes: string[]
  resources: CatalogResource[]
  templates: CatalogTemplate[]
}

export interface CreatePermissionSetInput {
  name: string
  description: string
  catalog_version: number
  rules: PermissionRule[]
  members: { member_id: string; expected_permission_version: number }[]
  expected_authorization_revision: number | null
}

export interface UpdatePermissionSetInput {
  name: string
  description: string
  catalog_version: number
  rules: PermissionRule[]
  expected_authorization_revision: number | null
}

export interface AssignmentChange {
  member_id: string
  expected_permission_version: number
  add: boolean
}

export interface AssignMembersInput {
  expected_authorization_revision: number
  changes: AssignmentChange[]
}

export interface PreviewInput {
  catalog_version: number
  permission_set_id?: string | null
  rules: PermissionRule[]
  member_ids: string[]
}

/** Keeps the server's status and machine code so the UI can tell a conflict from a refusal. */
export class PermissionSetApiError extends Error {
  readonly status: number
  readonly code: string | null

  constructor(message: string, status: number, code: string | null) {
    super(message)
    this.name = 'PermissionSetApiError'
    this.status = status
    this.code = code
  }

  /** 409/412 mean the review is stale; 428 means a required version was left out. */
  get isStale(): boolean {
    return this.status === 409 || this.status === 412
  }
}

interface Failure {
  error: string | null
  status?: number
  code?: string
}

function fail(result: Failure, fallback: string): never {
  throw new PermissionSetApiError(result.error || fallback, result.status ?? 0, result.code ?? null)
}

export const permissionSetsService = {
  async currentPermissions(): Promise<CurrentPermissions> {
    const { data, error, status, code } = await api.get<{ data: CurrentPermissions }>('/permissions/current')
    if (error || !data?.data) fail({ error, status, code }, 'Could not load your permissions.')
    return (data as { data: CurrentPermissions }).data
  },

  async catalog(): Promise<PermissionCatalog> {
    const { data, error, status, code } = await api.get<{ data: PermissionCatalog }>('/settings/permission-catalog')
    if (error || !data?.data) fail({ error, status, code }, 'Could not load the permission catalog.')
    return (data as { data: PermissionCatalog }).data
  },

  async list(params: { search?: string; sort?: string; order?: 'asc' | 'desc'; page: number; page_size: number }): Promise<PermissionSetListResult> {
    const { data, error, status, code } = await api.get<{ data: PermissionSetListResult }>('/settings/permission-sets', params)
    if (error || !data?.data) fail({ error, status, code }, 'Could not load permission sets.')
    return (data as { data: PermissionSetListResult }).data
  },

  async get(id: string): Promise<PermissionSetDetail> {
    const { data, error, status, code } = await api.get<{ data: PermissionSetDetail }>(`/settings/permission-sets/${id}`)
    if (error || !data?.data) fail({ error, status, code }, 'Could not load the permission set.')
    return (data as { data: PermissionSetDetail }).data
  },

  async members(id: string, params: { search?: string; sort?: string; order?: 'asc' | 'desc'; page: number; page_size: number }): Promise<PermissionSetMemberListResult> {
    const { data, error, status, code } = await api.get<{ data: PermissionSetMemberListResult }>(`/settings/permission-sets/${id}/members`, params)
    if (error || !data?.data) fail({ error, status, code }, 'Could not load the assigned members.')
    return (data as { data: PermissionSetMemberListResult }).data
  },

  /** The picker behind assignment, gated by the set's manage key instead of settings.members. */
  async memberLookup(params: { search?: string; permission_set_id?: string; page: number; page_size: number }): Promise<MemberLookupResult> {
    const { data, error, status, code } = await api.get<{ data: MemberLookupResult }>('/settings/permission-sets/member-lookup', params)
    if (error || !data?.data) fail({ error, status, code }, 'Could not list workspace members.')
    return (data as { data: MemberLookupResult }).data
  },

  async create(input: CreatePermissionSetInput): Promise<PermissionSetDetail> {
    const { data, error, status, code } = await api.post<{ data: PermissionSetDetail }>('/settings/permission-sets', input)
    if (error || !data?.data) fail({ error, status, code }, 'Could not create the permission set.')
    return (data as { data: PermissionSetDetail }).data
  },

  /** `ifMatch` is the exact tag the user reviewed; it is never refreshed here. */
  async update(id: string, input: UpdatePermissionSetInput, ifMatch: string): Promise<PermissionSetDetail> {
    const { data, error, status, code } = await api.put<{ data: PermissionSetDetail }>(`/settings/permission-sets/${id}`, input, { ifMatch })
    if (error || !data?.data) fail({ error, status, code }, 'Could not save the permission set.')
    return (data as { data: PermissionSetDetail }).data
  },

  async remove(id: string, ifMatch: string): Promise<void> {
    const { error, status, code } = await api.delete(`/settings/permission-sets/${id}`, { ifMatch })
    if (error) fail({ error, status, code }, 'Could not delete the permission set.')
  },

  async assign(id: string, input: AssignMembersInput, ifMatch: string): Promise<PermissionSetDetail> {
    const { data, error, status, code } = await api.post<{ data: PermissionSetDetail }>(`/settings/permission-sets/${id}/assignments`, input, { ifMatch })
    if (error || !data?.data) fail({ error, status, code }, 'Could not update the assignments.')
    return (data as { data: PermissionSetDetail }).data
  },

  async memberPolicy(memberId: string): Promise<MemberPolicy> {
    const { data, error, status, code } = await api.get<{ data: MemberPolicy }>(`/settings/members/${memberId}/permissions`)
    if (error || !data?.data) fail({ error, status, code }, 'Could not load this member permissions.')
    return (data as { data: MemberPolicy }).data
  },

  async preview(input: PreviewInput): Promise<PermissionPreview> {
    const { data, error, status, code } = await api.post<{ data: PermissionPreview }>('/settings/permission-sets/preview', input)
    if (error || !data?.data) fail({ error, status, code }, 'Could not preview this draft.')
    return (data as { data: PermissionPreview }).data
  },
}

export const PERMISSION_SETS_KEY = 'settings.permission-sets'

export function ruleKey(resource: string, action: string): string {
  return `${resource}:${action}`
}

/** The rules payload only carries grants; a missing key means `none`. */
export function toRuleList(draft: Record<string, string>): PermissionRule[] {
  return Object.entries(draft)
    .filter(([, scope]) => scope && scope !== 'none')
    .map(([key, scope]) => {
      const [resource, action] = key.split(':')
      return { resource, action, scope }
    })
    .sort((a, b) => `${a.resource}:${a.action}`.localeCompare(`${b.resource}:${b.action}`))
}
