import { api } from '@/lib/api'
import { isMockMode } from '@/lib/api-mode'
import type {
  Document,
  DocumentFolder,
  DocumentListMeta,
  ServiceResponse,
  ServiceListResponse,
  ServiceError,
} from '@/lib/types/crm'

export interface DocumentListOptions {
  workspace_id?: string
  limit?: number
  page?: number
  type?: string
  document_type?: string | string[]
  search?: string
  q?: string
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
  folder_id?: string | null
  no_folder?: boolean
  owner_ids?: string[]
  owner_unassigned?: boolean
  uploaded_from?: string
  uploaded_to?: string
  no_type?: boolean
  duplicates?: boolean
  summary?: string
  contact_id?: string
  company_id?: string
  deal_id?: string
}

export interface DocumentListResult extends ServiceListResponse<Document> {
  meta: DocumentListMeta
}

export interface DocumentUploadMetadata {
  name?: string
  document_type?: string
  folder_id?: string
  contact_id?: string
  company_id?: string
  deal_id?: string
}

export type DocumentBulkAction = 'update' | 'delete' | 'assign'

export interface DocumentBulkItemResult {
  id: string
  ok: boolean
  code: string | null
}

export interface DocumentBulkResult {
  results: DocumentBulkItemResult[]
  succeeded: number
  failed: number
}

export interface DocumentBulkOptions {
  fields?: {
    document_type?: string | null
    folder_id?: string | null
    owner_id?: string | null
  }
  ownerId?: string
}

function normalizeDocument(doc: Document): Document {
  const firstLink = doc.links && doc.links.length > 0 ? doc.links[0] : null
  return {
    ...doc,
    document_type: doc.document_type ?? null,
    type: doc.document_type ?? doc.type ?? undefined,
    parent_folder_id: doc.folder_id ?? doc.parent_folder_id ?? null,
    related_type: doc.related_type || (firstLink ? firstLink.kind : null),
    related_id: doc.related_id || (firstLink ? firstLink.target_id : null),
  }
}

export const documentsService = {
  async getAll(options: DocumentListOptions = {}): Promise<DocumentListResult> {
    const params: Record<string, string | number | boolean | string[]> = {
      page: options.page ?? 1,
      limit: options.limit ?? 25,
    }

    const q = options.q || options.search
    if (q) params.q = q

    const docType = options.document_type || options.type
    if (docType) params.document_type = docType

    if (options.sort_by) params.sort_by = options.sort_by
    if (options.sort_dir) params.sort_dir = options.sort_dir
    if (options.folder_id) params.folder_id = options.folder_id
    if (options.no_folder) params.no_folder = true
    if (options.owner_ids && options.owner_ids.length > 0) params.owner_ids = options.owner_ids
    if (options.owner_unassigned) params.owner_unassigned = true
    if (options.uploaded_from) params.uploaded_from = options.uploaded_from
    if (options.uploaded_to) params.uploaded_to = options.uploaded_to
    if (options.no_type) params.no_type = true
    if (options.duplicates) params.duplicates = true
    if (options.summary) params.summary = options.summary
    if (options.contact_id) params.contact_id = options.contact_id
    if (options.company_id) params.company_id = options.company_id
    if (options.deal_id) params.deal_id = options.deal_id

    const defaultMeta: DocumentListMeta = {
      page: Number(params.page),
      limit: Number(params.limit),
      total: 0,
      workspace_total: 0,
      counts: { documents: 0, folders: 0, no_type: 0, duplicates: 0, proposal: 0, contract: 0 },
    }

    const { data, error, code, status } = await api.get<{
      data: Document[]
      meta: DocumentListMeta
    }>('/documents', params as Record<string, string | number>)

    if (error) {
      return {
        data: [],
        error: { message: error, code, status },
        meta: defaultMeta,
      }
    }

    return {
      data: (data?.data ?? []).map(normalizeDocument),
      error: null,
      meta: data?.meta ?? defaultMeta,
    }
  },

  async getById(id: string): Promise<ServiceResponse<Document>> {
    const { data, error, code, status } = await api.get<{ data: Document }>(`/documents/${id}`)
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ? normalizeDocument(data.data) : null, error: null }
  },

  async upload(
    file: File,
    metadata: DocumentUploadMetadata = {}
  ): Promise<ServiceResponse<Document>> {
    const formData = new FormData()
    formData.append('file', file)
    if (metadata.name) formData.append('name', metadata.name)
    if (metadata.document_type) formData.append('document_type', metadata.document_type)
    if (metadata.folder_id) formData.append('folder_id', metadata.folder_id)
    if (metadata.contact_id) formData.append('contact_id', metadata.contact_id)
    if (metadata.company_id) formData.append('company_id', metadata.company_id)
    if (metadata.deal_id) formData.append('deal_id', metadata.deal_id)

    const { data, error, code, status } = await api.upload<{ data: Document }>(
      '/documents/upload',
      formData
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ? normalizeDocument(data.data) : null, error: null }
  },

  async update(
    id: string,
    updates: Partial<Document> & { ifMatch?: string },
    options?: { ifMatch?: string }
  ): Promise<ServiceResponse<Document>> {
    const hasIfMatch = (options && 'ifMatch' in options) || ('ifMatch' in updates)
    const ifMatch = options && 'ifMatch' in options ? options.ifMatch : updates.ifMatch
    const payload: Record<string, unknown> = {}
    if ('name' in updates && updates.name !== undefined) payload.name = updates.name
    if ('document_type' in updates && updates.document_type !== undefined)
      payload.document_type = updates.document_type
    else if ('type' in updates && updates.type !== undefined)
      payload.document_type = updates.type
    if ('folder_id' in updates) payload.folder_id = updates.folder_id
    else if ('parent_folder_id' in updates) payload.folder_id = updates.parent_folder_id
    if ('owner_id' in updates) payload.owner_id = updates.owner_id ?? null

    const reqOptions = hasIfMatch ? { ifMatch } : undefined
    const { data, error, code, status } = await api.patch<{ data: Document }>(
      `/documents/${id}`,
      payload,
      reqOptions
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ? normalizeDocument(data.data) : null, error: null }
  },

  async delete(
    id: string,
    options?: { ifMatch?: string }
  ): Promise<{ error: ServiceError | null }> {
    const { error, code, status } = await api.delete(`/documents/${id}`, options)
    return { error: error ? { message: error, code, status } : null }
  },

  /**
   * One batch of update/delete/assign. Real mode posts quoted If-Match versions and returns
   * server-evaluated `{ id, ok, code }` outcomes per record; mock mode only runs on explicit opt-in.
   */
  async bulk(
    action: DocumentBulkAction,
    items: Document[],
    options: DocumentBulkOptions = {}
  ): Promise<ServiceResponse<DocumentBulkResult>> {
    if (items.length === 0) return { data: { results: [], succeeded: 0, failed: 0 }, error: null }

    if (isMockMode) {
      const results: DocumentBulkItemResult[] = []
      for (const doc of items) {
        const ifMatch = doc.version ? `"${doc.version}"` : undefined
        const outcome =
          action === 'delete'
            ? await documentsService.delete(doc.id, { ifMatch })
            : await documentsService.update(
                doc.id,
                action === 'assign' ? { owner_id: options.ownerId ?? null } : (options.fields ?? {}),
                { ifMatch }
              )
        results.push({ id: doc.id, ok: outcome.error === null, code: outcome.error?.code ?? null })
      }
      const succeeded = results.filter((r) => r.ok).length
      return { data: { results, succeeded, failed: results.length - succeeded }, error: null }
    }

    const body: Record<string, unknown> = { action, ids: items.map((d) => d.id) }
    const versions: Record<string, string> = {}
    for (const doc of items) if (doc.version) versions[doc.id] = `"${doc.version}"`
    body.versions = versions
    if (action === 'update') body.fields = options.fields ?? {}
    if (action === 'assign') body.owner_id = options.ownerId

    const { data, error, status, code } = await api.post<{ data: DocumentBulkResult }>(
      '/documents/bulk',
      body
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ?? null, error: null }
  },

  async getDownloadUrl(
    id: string
  ): Promise<ServiceResponse<{ url: string; expires_in: number }>> {
    const { data, error, code, status } = await api.get<{
      data: { url: string; expires_in: number }
    }>(`/documents/${id}/download`)
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ?? null, error: null }
  },

  async addLink(
    id: string,
    link: { contact_id?: string; company_id?: string; deal_id?: string }
  ): Promise<ServiceResponse<Document>> {
    const { data, error, code, status } = await api.post<{ data: Document }>(
      `/documents/${id}/links`,
      link
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ? normalizeDocument(data.data) : null, error: null }
  },

  async removeLink(id: string, linkId: string): Promise<ServiceResponse<Document>> {
    const { data, error, code, status } = await api.delete<{ data: Document }>(
      `/documents/${id}/links/${linkId}`
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ? normalizeDocument(data.data) : null, error: null }
  },

  // ── Folders API ──

  async getFolders(): Promise<ServiceResponse<DocumentFolder[]>> {
    const { data, error, code, status } = await api.get<{ data: DocumentFolder[] }>(
      '/document-folders'
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ?? [], error: null }
  },

  async createFolder(name: string): Promise<ServiceResponse<DocumentFolder>> {
    const { data, error, code, status } = await api.post<{ data: DocumentFolder }>(
      '/document-folders',
      { name }
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ?? null, error: null }
  },

  async updateFolder(
    id: string,
    name: string,
    options?: { ifMatch?: string }
  ): Promise<ServiceResponse<DocumentFolder>> {
    const { data, error, code, status } = await api.patch<{ data: DocumentFolder }>(
      `/document-folders/${id}`,
      { name },
      options
    )
    if (error) return { data: null, error: { message: error, code, status } }
    return { data: data?.data ?? null, error: null }
  },

  async deleteFolder(
    id: string,
    options?: { ifMatch?: string }
  ): Promise<{ error: ServiceError | null }> {
    const { error, code, status } = await api.delete(`/document-folders/${id}`, options)
    return { error: error ? { message: error, code, status } : null }
  },
}
