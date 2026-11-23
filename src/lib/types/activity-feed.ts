export type ActivityFeedType =
  | 'all'
  | 'task'
  | 'call'
  | 'note'
  | 'email'
  | 'meeting'
  | 'system'

export type ActivityFeedSupportedType = 'task' | 'call' | 'note'

export type ActivityFeedRelatedRecordType = 'contact' | 'company' | 'deal' | 'ticket'

export interface ActivityFeedOwner {
  id: string
  name: string
}

export interface ActivityFeedRelatedRecord {
  type: ActivityFeedRelatedRecordType
  id: string
  name: string
}

export interface ActivityFeedItem {
  id: string
  source_id: string
  type: ActivityFeedSupportedType
  title: string
  description_excerpt: string
  owner: ActivityFeedOwner | null
  related_records: ActivityFeedRelatedRecord[]
  created_at: string
  updated_at: string
}

export interface ActivityFeedMeta {
  page: number
  limit: number
  total: number
  time_zone: string
}

export interface ActivityFeedTypeCapability {
  value: ActivityFeedType
  supported: boolean
  available: boolean
  reason_code: string | null
}

export interface ActivityFeedFilterMetadata {
  types: ActivityFeedTypeCapability[]
  subscribed_resources: string[]
  authorization_revision: number
  time_zone: string
}
