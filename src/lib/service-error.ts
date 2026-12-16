import { applicationText } from '@/lib/application-i18n'
import type { ServiceError, ServiceErrorDetails } from '@/lib/types/crm'

/** Problem codes this module can say in Arabic. Anything else falls back to a neutral sentence. */
const CODE_KEYS: Record<string, string> = {
  invalid_saved_view: 'error.invalid_saved_view',
  saved_view_missing: 'error.not_found',
  saved_view_forbidden: 'error.forbidden',
  saved_view_too_large: 'error.saved_view_too_large',
  saved_view_limit: 'error.saved_view_limit',
  saved_views_mock_unavailable: 'error.saved_views_mock_unavailable',
  authorization_changed: 'error.authorization_changed',
  export_limit_exceeded: 'error.export_limit_exceeded',
  export_mock_unavailable: 'error.export_mock_unavailable',
  unauthorized: 'error.unauthorized',
  forbidden: 'error.forbidden',
  forbidden_scope: 'error.forbidden',
  not_found: 'error.not_found',
  version_conflict: 'error.version_conflict',
  version_required: 'error.version_required',
  record_in_use: 'error.record_in_use',
  value_not_unique: 'error.value_not_unique',
  sku_exists: 'error.sku_exists',
  invalid_currency: 'error.invalid_currency',
  product_not_found: 'error.not_found',
  product_in_use: 'error.record_in_use',
  task_not_found: 'error.task_not_found',
  invalid_due_date: 'error.invalid_due_date',
  invalid_task_reference: 'error.invalid_task_reference',
  note_not_found: 'error.note_not_found',
  invalid_note_reference: 'error.invalid_note_reference',
  ticket_not_found: 'error.ticket_not_found',
  invalid_ticket_reference: 'error.invalid_ticket_reference',
  call_not_found: 'error.call_not_found',
  call_version_conflict: 'error.version_conflict',
  invalid_call_reference: 'error.invalid_call_reference',
  order_not_found: 'error.order_not_found',
  invalid_filter: 'error.invalid_filter',
  invalid_query: 'error.invalid_query',
  unsupported_activity_type: 'error.unsupported_activity_type',
  invalid_activity_feed_query: 'error.invalid_activity_feed_query',
  rate_limited: 'error.rate_limited',
  csrf_invalid: 'error.unauthorized',
  file_too_large: 'error.file_too_large',
  unsupported_file_type: 'error.unsupported_file_type',
  storage_unavailable: 'error.storage_unavailable',
  upload_incomplete: 'error.upload_incomplete',
  document_not_found: 'error.document_not_found',
  folder_not_found: 'error.folder_not_found',
  folder_exists: 'error.folder_exists',
  link_exists: 'error.link_exists',
  link_not_found: 'error.link_not_found',
  invalid_record: 'error.invalid_request',
  invalid_version: 'error.version_required',
  permission_denied: 'error.forbidden',
  workspace_forbidden: 'error.forbidden',
  workspace_required: 'error.invalid_request',
  form_layout_conflict: 'error.form_layout_conflict',
  form_layout_changed: 'error.form_layout_changed',
  record_page_layout_conflict: 'error.record_page_layout_conflict',
  admin_mfa_required: 'error.admin_mfa_required',
  ip_not_allowed: 'error.ip_not_allowed',
  user_limit_below_active_members: 'error.user_limit_below_active_members',
  seat_limit_reached: 'error.seat_limit_reached',
  cannot_deactivate_self: 'error.cannot_deactivate_self',
  last_platform_admin: 'error.last_platform_admin',
  ip_whitelist_locks_out_caller: 'error.ip_whitelist_locks_out_caller',
  cannot_revoke_current_session: 'error.cannot_revoke_current_session',
  precondition_required: 'error.precondition_required',
  precondition_failed: 'error.precondition_failed',
  super_admin_mock_unavailable: 'error.super_admin_mock_unavailable',
  invalid_company_name: 'error.invalid_company_name',
  invalid_admin_name: 'error.invalid_admin_name',
  invalid_admin_email: 'error.invalid_admin_email',
  invalid_admin_phone: 'error.invalid_admin_phone',
  invalid_password: 'error.invalid_password',
  owner_account_rejected: 'error.owner_account_rejected',
  owner_inactive: 'error.owner_inactive',
  invalid_status: 'error.invalid_status',
  trial_end_date_required: 'error.trial_end_date_required',
  invalid_user_limit: 'error.invalid_user_limit',
  invalid_price: 'error.invalid_price',
  terms_not_accepted: 'error.terms_not_accepted',
}

/** Statuses without a code still describe the class of failure. A code wins when both exist. */
/** Property rules the server can name in `details.rule`, worded in Arabic around the property's label. */
const RULE_KEYS: Record<string, string> = {
  min_chars: 'error.rule.min_chars',
  max_chars: 'error.rule.max_chars',
  numbers_only: 'error.rule.numbers_only',
  no_symbols: 'error.rule.no_symbols',
  no_spaces: 'error.rule.no_spaces',
  no_edge_spaces: 'error.rule.no_edge_spaces',
  uppercase: 'error.rule.uppercase',
  lowercase: 'error.rule.lowercase',
  title_case: 'error.rule.title_case',
  pattern: 'error.rule.pattern',
  pattern_timeout: 'error.rule.pattern_timeout',
  pattern_invalid: 'error.rule.pattern_invalid',
  nothing_allowed: 'error.rule.nothing_allowed',
  required: 'error.rule.required',
  unique: 'error.rule.unique',
}

/**
 * Arabic for a broken Property rule. A pattern's own invalid-value message is the administrator's
 * words and is shown as written.
 */
function ruleText(details: ServiceErrorDetails | undefined): string | null {
  if (!details?.rule || !details.label) return null
  if (details.rule === 'pattern' && details.message) return details.message
  const key = RULE_KEYS[details.rule]
  return key ? applicationText('ar', key, { label: details.label, limit: details.limit ?? '' }) : null
}

const STATUS_KEYS: Record<number, string> = {
  400: 'error.invalid_request',
  401: 'error.unauthorized',
  403: 'error.forbidden',
  404: 'error.not_found',
  409: 'error.version_conflict',
  412: 'error.version_required',
  413: 'error.file_too_large',
  415: 'error.unsupported_file_type',
  428: 'error.version_required',
  429: 'error.rate_limited',
  500: 'error.server',
  502: 'error.server',
  503: 'error.server',
  504: 'error.server',
}

/**
 * The one visible sentence for a failed request. Arabic is chosen by the problem code, then the HTTP
 * status; the English UI keeps the message the server sent, byte for byte, so an untranslated code is
 * reported honestly instead of being replaced by a reassuring word.
 */
export function serviceErrorText(
  language: string,
  error: ServiceError | null | undefined,
  fallback?: string
): string | null {
  if (!error) return null
  if (language !== 'ar') return error.message || fallback || 'The request could not be completed.'
  const rule = ruleText(error.details)
  if (rule) return rule
  const key = (error.code ? CODE_KEYS[error.code] : undefined)
    ?? (error.status !== undefined ? STATUS_KEYS[error.status] : undefined)
    ?? 'error.unknown'
  return applicationText('ar', key)
}

/**
 * Adapts a failed transport answer (or a plain message from a hook or a guard) to the one error shape
 * every screen renders. The status and code travel only when the transport actually read them.
 */
export function toServiceError(
  message: string | null | undefined,
  status?: number,
  code?: string,
  details?: ServiceErrorDetails
): ServiceError | null {
  if (!message) return null
  return {
    message,
    ...(status !== undefined ? { status } : {}),
    ...(code !== undefined ? { code } : {}),
    ...(details !== undefined ? { details } : {}),
  }
}

/**
 * A failure raised as an exception for the calls that have no result envelope (`filterMetadata`). The
 * error carries the status and code, so a catcher translates it like any returned failure instead of
 * printing the transport's English sentence.
 */
export function thrownServiceError(message: string, status?: number, code?: string): Error {
  return Object.assign(new Error(message), toServiceError(message, status, code) ?? { message })
}

/**
 * Normalizes anything a `catch` can receive. A failure thrown by `thrownServiceError` keeps its status
 * and code; a bare string or `Error` keeps its text and gets the neutral sentence in Arabic.
 */
export function fromThrown(error: unknown, fallback = 'The request could not be completed.'): ServiceError {
  const candidate = typeof error === 'object' && error !== null ? error as Partial<ServiceError> : undefined
  const message = typeof candidate?.message === 'string' && candidate.message
    ? candidate.message
    : typeof error === 'string' && error ? error : fallback
  return toServiceError(
    message,
    typeof candidate?.status === 'number' ? candidate.status : undefined,
    typeof candidate?.code === 'string' ? candidate.code : undefined
  ) ?? { message: fallback }
}
