import { api } from '@/lib/api'
import { ActivityComment, ServiceResponse } from '@/lib/types/crm'

export const activityCommentsService = {
  async getByTarget(targetId: string, targetType: 'note' | 'activity', workspace_id: string) {
    if (!workspace_id) throw new Error('workspace_id is required')

    const { data, error } = await api.get<{ data: ActivityComment[] }>(
      '/activity-comments',
      { target_id: targetId, target_type: targetType }
    )

    if (error) return { data: null, error: { message: error } } as ServiceResponse<ActivityComment[]>
    return { data: data?.data ?? null, error: null } as ServiceResponse<ActivityComment[]>
  },

  async create(comment: Partial<ActivityComment>, workspace_id: string) {
    if (!workspace_id) throw new Error('workspace_id is required')

    const { data, error } = await api.post<{ data: ActivityComment }>('/activity-comments', {
      ...comment,
      workspace_id,
    })

    if (error) return { data: null, error: { message: error } } as ServiceResponse<ActivityComment>
    return { data: data?.data ?? null, error: null } as ServiceResponse<ActivityComment>
  },

  async delete(id: string, workspace_id: string) {
    if (!workspace_id) throw new Error('workspace_id is required')

    const { error } = await api.delete(`/activity-comments/${id}`)
    return { error: error ? { message: error } : null } as { error: { message: string } | null }
  }
}
