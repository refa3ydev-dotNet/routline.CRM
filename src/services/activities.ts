import { api } from '@/lib/api'
import { toServiceError } from '@/lib/service-error'
import { callsService } from './calls'
import { notesService } from './notes'
import { tasksService } from './tasks'
import type { Activity, PaginationMeta, ServiceResponse, ServiceListResponse } from '@/lib/types/crm'

const isCallLikePayload = (updates: Record<string, unknown>) =>
  updates.type === 'call' ||
  'call_direction' in updates ||
  'call_outcome' in updates ||
  'call_duration' in updates ||
  'duration_seconds' in updates ||
  'recording_url' in updates ||
  'call_recording_url' in updates

const isTaskLikePayload = (updates: Record<string, unknown>) =>
  updates.type === 'task' ||
  'task_type' in updates ||
  'task_subtype' in updates ||
  'priority' in updates ||
  'task_priority' in updates ||
  'queue' in updates ||
  'task_queue' in updates ||
  'reminder' in updates ||
  'task_reminder' in updates ||
  'repeat' in updates ||
  'task_repeat' in updates ||
  'due_date' in updates ||
  'due_time' in updates ||
  'completed' in updates ||
  'owner_id' in updates ||
  'assignee_id' in updates

async function resolveTaskVersion(id: string, version?: string): Promise<string | undefined> {
  if (version) return version
  const latest = await tasksService.getById(id)
  return latest.data?.version
}

async function resolveCallVersion(id: string, version?: string): Promise<string | undefined> {
  if (version) return version
  const latest = await callsService.getById(id)
  return latest.data?.version
}

export const activitiesService = {
  async getAll({
    type,
    owner_id,
    workspace_id,
    completed,
    search,
    contact_id,
    deal_id,
    company_id,
    ticket_id,
    limit = 50,
    page = 1,
  }: {
    type?: string
    owner_id?: string
    workspace_id: string
    completed?: boolean
    search?: string
    contact_id?: string
    deal_id?: string
    company_id?: string
    ticket_id?: string
    limit?: number
    page?: number
  }) {
    if (!workspace_id) throw new Error('workspace_id is required')

    const clampedLimit = Math.min(Math.max(limit, 1), 100)

    if (type === 'call') {
      const res = await callsService.getAll({
        page,
        limit: clampedLimit,
        q: search,
        owner_ids: owner_id ? [owner_id] : undefined,
        contact_id,
        deal_id,
        company_id,
        ticket_id,
      })
      return {
        data: (res.data ?? []) as unknown as Activity[],
        error: res.error,
        meta: {
          page: res.meta.page,
          limit: res.meta.limit,
          total: res.meta.total,
        },
      } as ServiceListResponse<Activity>
    }

    const shouldUseTasksOnly =
      type === 'task' || (!type && completed !== undefined && !ticket_id)

    if (shouldUseTasksOnly) {
      const res = await tasksService.getAll(
        {
          search,
          completed,
          ownerIds: owner_id ? [owner_id] : undefined,
          contactId: contact_id,
          dealId: deal_id,
          companyId: company_id,
        },
        { page, limit: clampedLimit, workspace_id }
      )
      return {
        data: (res.data ?? []) as unknown as Activity[],
        error: res.error,
        meta: {
          page: res.meta.page,
          limit: res.meta.limit,
          total: res.meta.total,
        },
      } as ServiceListResponse<Activity>
    }

    if (!type && (!!contact_id || !!deal_id || !!company_id || !!ticket_id)) {
      const callsPromise = callsService.getAll({
        page,
        limit: clampedLimit,
        q: search,
        owner_ids: owner_id ? [owner_id] : undefined,
        contact_id,
        deal_id,
        company_id,
        ticket_id,
      })
      if (ticket_id) {
        const callRes = await callsPromise
        return {
          data: (callRes.data ?? []) as unknown as Activity[],
          error: callRes.error,
          meta: {
            page: callRes.meta.page,
            limit: callRes.meta.limit,
            total: callRes.meta.total,
          },
        } as ServiceListResponse<Activity>
      }
      const tasksPromise = tasksService.getAll(
        {
          search,
          ownerIds: owner_id ? [owner_id] : undefined,
          contactId: contact_id,
          dealId: deal_id,
          companyId: company_id,
        },
        { page, limit: clampedLimit, workspace_id }
      )
      const [tasksRes, callsRes] = await Promise.all([tasksPromise, callsPromise])
      const merged = [
        ...((tasksRes.data ?? []) as unknown as Activity[]),
        ...((callsRes.data ?? []) as unknown as Activity[]),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      const combinedError = tasksRes.error && callsRes.error ? (tasksRes.error ?? callsRes.error) : null
      return {
        data: merged.slice(0, clampedLimit),
        error: combinedError,
        meta: {
          page,
          limit: clampedLimit,
          total: (tasksRes.meta?.total ?? 0) + (callsRes.meta?.total ?? 0),
        },
      } as ServiceListResponse<Activity>
    }

    const params: Record<string, string | number | boolean> = { page, limit }
    if (search) params.q = search
    if (type) params.type = type
    if (owner_id) params.owner_id = owner_id
    if (completed !== undefined) params.completed = completed
    if (contact_id) params.contact_id = contact_id
    if (deal_id) params.deal_id = deal_id
    if (company_id) params.company_id = company_id
    if (ticket_id) params.ticket_id = ticket_id

    const { data, error, status, code } = await api.get<{ data: Activity[]; meta: PaginationMeta }>(
      '/activities',
      params
    )

    if (error) return { data: [], error: toServiceError(error, status, code), meta: { total: 0, page, limit } } as ServiceListResponse<Activity>

    return {
      data: data?.data ?? [],
      error: null,
      meta: data?.meta ?? { total: 0, page, limit },
    } as ServiceListResponse<Activity>
  },

  async getById(id: string, _workspace_id?: string, type?: string) {
    if (type === 'note') {
      const res = await notesService.getById(id)
      return { data: res.data as unknown as Activity | null, error: res.error } as ServiceResponse<Activity>
    }
    if (type === 'call') {
      const res = await callsService.getById(id)
      return { data: res.data as unknown as Activity | null, error: res.error } as ServiceResponse<Activity>
    }
    if (!type || type === 'task') {
      const res = await tasksService.getById(id)
      if (!res.error || type === 'task') {
        return { data: res.data as unknown as Activity | null, error: res.error } as ServiceResponse<Activity>
      }
      const callRes = await callsService.getById(id)
      if (!callRes.error) {
        return { data: callRes.data as unknown as Activity | null, error: callRes.error } as ServiceResponse<Activity>
      }
    }
    const { data, error, status, code } = await api.get<{ data: Activity }>(`/activities/${id}`)
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Activity>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Activity>
  },

  async getByDealId(dealId: string, workspace_id: string) {
    return this.getAll({ workspace_id, deal_id: dealId, limit: 100 })
  },

  async getByContactId(contactId: string, workspace_id: string) {
    return this.getAll({ workspace_id, contact_id: contactId, limit: 100 })
  },

  async create(activity: Partial<Activity>) {
    if (activity.type === 'note') {
      const { description, ...rest } = activity as Record<string, unknown>
      delete rest.type
      const payload = {
        ...rest,
        content: rest.content ?? description ?? '',
      }
      const res = await notesService.create(payload)
      return { data: res.data as unknown as Activity | null, error: res.error } as ServiceResponse<Activity>
    }
    const rawActivity = activity as Record<string, unknown>
    if (isCallLikePayload(rawActivity)) {
      const payload: Record<string, unknown> = { ...rawActivity }
      delete payload.type
      if (payload.call_recording_url !== undefined && payload.recording_url === undefined) {
        payload.recording_url = payload.call_recording_url
      }
      if (payload.due_date !== undefined && payload.call_at === undefined) {
        payload.call_at = payload.due_date
      }
      const res = await callsService.create(payload)
      return { data: res.data as unknown as Activity | null, error: res.error } as ServiceResponse<Activity>
    }
    if (activity.type === 'task') {
      const payload = { ...(activity as Record<string, unknown>) }
      delete payload.type
      const res = await tasksService.create(payload)
      return { data: res.data as unknown as Activity | null, error: res.error } as ServiceResponse<Activity>
    }
    const { data, error, status, code } = await api.post<{ data: Activity }>('/activities', activity)
    if (error) return { data: null, error: toServiceError(error, status, code) } as ServiceResponse<Activity>
    return { data: data?.data ?? null, error: null } as ServiceResponse<Activity>
  },

  async update(id: string, updates: Partial<Activity>, _workspace_id: string, version?: string) {
    const rawUpdates = updates as Record<string, unknown>
    if (rawUpdates.type === 'note') {
      const { version: embeddedVersion, description, ...rest } = rawUpdates
      delete rest.type
      const payload: Record<string, unknown> = { ...rest }
      if (description !== undefined && payload.content === undefined) {
        payload.content = description
      }
      const res = await notesService.update(
        id,
        payload,
        version ?? (typeof embeddedVersion === 'string' ? embeddedVersion : undefined)
      )
      return { data: res.data as unknown as Activity | null, error: res.error }
    }
    if (isCallLikePayload(rawUpdates)) {
      const { version: embeddedVersion, ...rest } = rawUpdates
      delete rest.type
      const resolvedVersion = await resolveCallVersion(
        id,
        version ?? (typeof embeddedVersion === 'string' ? embeddedVersion : undefined)
      )
      const res = await callsService.update(id, rest, resolvedVersion)
      return { data: res.data as unknown as Activity | null, error: res.error }
    }
    if (isTaskLikePayload(rawUpdates)) {
      const { version: embeddedVersion, ...rest } = rawUpdates
      delete rest.type
      const resolvedVersion = await resolveTaskVersion(id, version ?? (typeof embeddedVersion === 'string' ? embeddedVersion : undefined))
      const res = await tasksService.update(id, rest, resolvedVersion)
      return { data: res.data as unknown as Activity | null, error: res.error }
    }
    const ifMatch = version ? (version.startsWith('"') ? version : `"${version}"`) : undefined
    const { data, error, status, code } = await api.patch<{ data: Activity }>(`/activities/${id}`, updates, { ifMatch })
    return { data: data?.data ?? null, error: toServiceError(error, status, code) }
  },

  async complete(id: string, _workspace_id: string, version?: string) {
    const resolvedVersion = await resolveTaskVersion(id, version)
    const res = await tasksService.update(id, { completed: true }, resolvedVersion)
    return { data: res.data as unknown as Activity | null, error: res.error } as ServiceResponse<Activity>
  },

  async delete(id: string, _workspace_id: string, version?: string, type?: string) {
    if (type === 'call') {
      const resolvedVersion = await resolveCallVersion(id, version)
      return callsService.delete(id, resolvedVersion)
    }
    if (type === 'note') {
      return notesService.delete(id, version)
    }
    if (type === 'task') {
      const resolvedVersion = await resolveTaskVersion(id, version)
      return tasksService.delete(id, resolvedVersion)
    }
    const resolvedTaskVersion = await resolveTaskVersion(id, version)
    if (resolvedTaskVersion) {
      return tasksService.delete(id, resolvedTaskVersion)
    }
    const resolvedCallVersion = await resolveCallVersion(id, version)
    if (resolvedCallVersion) {
      return callsService.delete(id, resolvedCallVersion)
    }
    const { error, status, code } = await api.delete(`/activities/${id}`)
    return { error: toServiceError(error, status, code) }
  },

  async logSystemActivity({
    title,
    description,
    type = 'system',
    workspace_id,
    owner_id,
    contact_id,
    deal_id,
    ticket_id,
    company_id,
  }: {
    title: string
    description: string
    type?: string
    workspace_id?: string | null
    owner_id?: string
    contact_id?: string
    deal_id?: string
    ticket_id?: string
    company_id?: string
  }) {
    return this.create({
      type: type as Activity['type'],
      title,
      description,
      workspace_id: workspace_id ?? undefined,
      owner_id,
      contact_id,
      deal_id,
      ticket_id,
      company_id,
      completed: true,
    })
  },
}
