import { api } from '@/lib/api'

// Transport for the property-definition pages. Every call goes through lib/api so the auth,
// refresh and CSRF rules stay in one place, and each method throws instead of returning an
// empty list, because an empty list is a real answer here.

export interface PropertyDefinitionItem {
  id: string
  object_type: string
  name: string
  label: string
  field_type: string
  group_name: string
  description: string
  is_required: boolean
  is_archived: boolean
  created_by: string
  access_level: string
  options: unknown[]
  created_at: string
  updated_at: string
}

export interface PropertyGroupItem {
  id: string
  object_type: string
  name: string
  display_order: number
  created_at: string
}

export interface PropertyFieldTypeItem {
  name: string
  label: string
  category: string
  locked: boolean
}

export interface PropertyListMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  activeCount: number
  archivedCount: number
}

// The three orders the list headers expose; the server rejects anything else.
export type PropertySort = 'name' | 'group' | 'created_by'

export interface PropertyListParams {
  object_type: string
  page: number
  limit: number
  archived?: boolean
  search?: string
  group?: string
  field_type?: string
  user_filter?: string
  access_filter?: string
  sort?: PropertySort
  descending?: boolean
}

export const propertiesService = {
  async list(params: PropertyListParams): Promise<{ properties: PropertyDefinitionItem[]; meta: PropertyListMeta }> {
    const query: Record<string, string | number | boolean | undefined> = {
      object_type: params.object_type,
      page: params.page,
      limit: params.limit,
      archived: params.archived || undefined,
      search: params.search || undefined,
      group: params.group,
      field_type: params.field_type,
      user_filter: params.user_filter,
      access_filter: params.access_filter,
      sort: params.sort,
      descending: params.descending || undefined,
    }
    const { data, error } = await api.get<{ properties: PropertyDefinitionItem[]; meta: PropertyListMeta }>('/settings/properties', query)
    if (error || !data) throw new Error(error || 'Could not load properties.')
    return { properties: data.properties || [], meta: data.meta }
  },

  async groups(objectType: string): Promise<PropertyGroupItem[]> {
    const { data, error } = await api.get<{ groups: PropertyGroupItem[] }>('/settings/property-groups', { object_type: objectType })
    if (error || !data) throw new Error(error || 'Could not load property groups.')
    return data.groups || []
  },

  async fieldTypes(): Promise<PropertyFieldTypeItem[]> {
    const { data, error } = await api.get<{ fieldTypes: PropertyFieldTypeItem[] }>('/field-types')
    if (error || !data) throw new Error(error || 'Could not load the field type catalog.')
    return (data.fieldTypes || []).map((type) => ({ ...type, locked: Boolean(type.locked) }))
  },

  // Archiving is the plain DELETE; a permanent purge needs ?permanent=true and is a separate call.
  async archive(id: string): Promise<void> {
    const { error } = await api.delete(`/settings/properties/${id}`)
    if (error) throw new Error(error)
  },

  async restore(id: string): Promise<void> {
    const { error } = await api.patch(`/settings/properties/${id}`, { restore: true })
    if (error) throw new Error(error)
  },

  async setRequired(id: string, isRequired: boolean): Promise<void> {
    const { error } = await api.patch('/settings/properties', { id, is_required: isRequired })
    if (error) throw new Error(error)
  },
}
