import { applicationText } from '@/lib/application-i18n'
import type { ReportGroupBy, ReportMetric, ReportPreset, ReportSectionKey } from '@/services/reports'

export const REPORT_SECTION_TITLES: Record<ReportSectionKey, string> = {
  executive: 'Executive Summary',
  sales: 'Sales Reports',
  customers: 'Customers Reports',
  'orders-products': 'Orders & Products',
  support: 'Support Reports',
  productivity: 'Productivity Reports',
  'calls-log': 'Calls Log Reports',
}

export const REPORT_PRESET_LABELS: Record<ReportPreset, string> = {
  this_month: 'This month',
  last_month: 'Last month',
  this_quarter: 'This quarter',
  last_quarter: 'Last quarter',
  this_year: 'This year',
  last_year: 'Last year',
  custom: 'Custom range',
}

export const REPORT_GROUP_BY_LABELS: Record<ReportGroupBy, string> = {
  auto: 'Auto',
  day: 'Daily',
  week: 'Weekly',
  month: 'Monthly',
}

export const REPORT_METRIC_LABELS: Record<string, string> = {
  total_revenue: 'Total Revenue',
  new_deals: 'New Deals',
  new_customers: 'New Customers',
  open_tickets: 'Open Tickets',
  tickets_resolved: 'Tickets Resolved',
  tasks_completed: 'Tasks Completed',
  total_pipeline_value: 'Total Pipeline Value',
  won_deals_revenue: 'Won Deals Revenue',
  win_rate: 'Win Rate',
  average_deal_size: 'Average Deal Size',
  total_contacts: 'Total Contacts',
  active_companies: 'Active Companies',
  customer_retention: 'Customer Retention',
  total_orders: 'Total Orders',
  orders_revenue: 'Orders Revenue',
  matched_product_revenue: 'Selected Product Revenue',
  average_order_value: 'Average Order Value',
  fulfillment_rate: 'Fulfillment Rate',
  resolved_tickets: 'Resolved Tickets',
  avg_resolution_hours: 'Avg Resolution Time',
  first_response_time: 'First Response Time',
  csat_score: 'CSAT Score',
  task_completion_rate: 'Task Completion Rate',
  overdue_tasks: 'Overdue Tasks',
  calls_logged: 'Calls Logged',
  notes_created: 'Notes Created',
  total_calls: 'Total Calls',
  connected_calls: 'Connected Calls',
  avg_call_duration_seconds: 'Average Call Duration',
  missed_calls: 'Missed / Unanswered Calls',
}

export const REPORT_REASON_MESSAGES: Record<string, string> = {
  no_observations: 'No observations in the selected period.',
  source_not_implemented: 'Not available yet — no source data model exists in CRM.',
  history_incomplete: 'History incomplete — some records lack historical snapshots.',
  permission_denied: 'Restricted by your workspace permissions.',
  not_applicable_with_product_filter: 'Order-level total is excluded while a product filter is active.',
}

export const REPORT_ENUM_LABELS: Record<string, string> = {
  draft: 'Draft',
  confirmed: 'Confirmed',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
  open: 'Open',
  in_progress: 'In progress',
  waiting: 'Waiting',
  pending: 'Pending',
  resolved: 'Resolved',
  closed: 'Closed',
  none: 'None',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
  won: 'Won',
  lost: 'Lost',
  completed: 'Completed',
  overdue: 'Overdue',
  inbound: 'Inbound',
  outbound: 'Outbound',
  connected: 'Connected',
  voicemail: 'Voicemail',
  busy: 'Busy',
  no_answer: 'No answer',
  wrong_number: 'Wrong number',
  unspecified: 'Unspecified',
  other: 'Other',
}

export function reportText(language: string, key: string, params?: Record<string, string | number>): string {
  return applicationText(language, key, params)
}

export function reportMetricLabel(language: string, code: string): string {
  const english = REPORT_METRIC_LABELS[code] ?? code
  return applicationText(language, english)
}

export function reportReasonLabel(language: string, reason: string | null | undefined): string | null {
  if (!reason) return null
  const english = REPORT_REASON_MESSAGES[reason] ?? reason
  return applicationText(language, english)
}

export function reportEnumLabel(language: string, key: string | null | undefined): string {
  if (!key) return applicationText(language, 'Unspecified')
  const normalized = key.trim().toLowerCase()
  const english = REPORT_ENUM_LABELS[normalized] ?? key
  return applicationText(language, english)
}

export function formatReportCurrency(language: string, value: number, currency: string): string {
  const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency.toUpperCase(),
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)
    return `${num} ${currency.toUpperCase()}`
  }
}

export function formatReportNumber(language: string, value: number, maximumFractionDigits = 1): string {
  const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value)
}

export function formatDurationSeconds(language: string, seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—'
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  const pad = `${m}:${String(s).padStart(2, '0')}`
  return language === 'ar' ? `${pad} د` : pad
}

export function formatMetricScalar(language: string, metric: ReportMetric): string {
  if (metric.status === 'unavailable' || metric.value === null) return '—'
  if (metric.unit === 'percent') return `${formatReportNumber(language, metric.value, 1)}%`
  if (metric.unit === 'hours') {
    const num = formatReportNumber(language, metric.value, 1)
    return language === 'ar' ? `${num} ساعة` : `${num}h`
  }
  if (metric.unit === 'seconds') return formatDurationSeconds(language, metric.value)
  return formatReportNumber(language, metric.value, 2)
}

export function formatReportDate(language: string, iso: string, timeZone?: string): string {
  const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
  const date = iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      ...(timeZone && iso.length > 10 ? { timeZone } : {}),
    }).format(date)
  } catch {
    return iso
  }
}

export function formatReportDateTime(language: string, iso: string, timeZone?: string): string {
  const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      ...(timeZone ? { timeZone } : {}),
    }).format(date)
  } catch {
    return iso
  }
}

export function formatBucketLabel(language: string, bucketKey: string, groupBy: string): string {
  const locale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'
  if (groupBy === 'month' && /^\d{4}-\d{2}$/.test(bucketKey)) {
    const [y, m] = bucketKey.split('-').map(Number)
    const d = new Date(Date.UTC(y, m - 1, 15))
    return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d)
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(bucketKey)) {
    const d = new Date(`${bucketKey}T12:00:00Z`)
    return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(d)
  }
  return bucketKey
}
