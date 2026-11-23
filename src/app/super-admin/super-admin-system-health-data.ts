import { getTenants } from "./super-admin-data"

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY system health data — static generated.
// Will be replaced by real monitoring/infrastructure API calls.
// ------------------------------------------------------------------

// --- Uptime ---------------------------------------------------------

export interface DailyUptime {
  date: string
  uptime: number
}

function buildDailyUptime(): DailyUptime[] {
  const days: DailyUptime[] = []
  const now = new Date("2026-07-05")
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split("T")[0]
    // Most days 100%, 2 days with minor dips
    let uptime = 100
    if (i === 12) uptime = 99.82
    else if (i === 5) uptime = 99.91
    days.push({ date: dateStr, uptime })
  }
  return days
}

let cachedUptime: DailyUptime[] | null = null

export function getDailyUptime(): DailyUptime[] {
  if (!cachedUptime) cachedUptime = buildDailyUptime()
  return cachedUptime
}

export function getOverallUptime(): number {
  const days = getDailyUptime()
  return +(days.reduce((s, d) => s + d.uptime, 0) / days.length).toFixed(2)
}

// --- API Response Time -----------------------------------------------

export interface HourlyResponseTime {
  hour: string
  avgMs: number
}

function buildHourlyResponseTime(): HourlyResponseTime[] {
  const points: HourlyResponseTime[] = []
  const now = new Date("2026-07-05T16:00:00")
  for (let i = 23; i >= 0; i--) {
    const h = new Date(now)
    h.setHours(h.getHours() - i)
    const label = h.toLocaleString("en-US", { hour: "numeric", hour12: true })
    // Base ~120-160ms with variation, one spike at hour 14
    let avgMs: number
    if (i === 9) {
      avgMs = 378 // spike
    } else {
      avgMs = 100 + Math.floor(((i * 7 + 13) % 17) * 10)
    }
    points.push({ hour: label, avgMs })
  }
  return points
}

let cachedResponseTime: HourlyResponseTime[] | null = null

export function getHourlyResponseTime(): HourlyResponseTime[] {
  if (!cachedResponseTime) cachedResponseTime = buildHourlyResponseTime()
  return cachedResponseTime
}

export function getAvgResponseTime(): number {
  const points = getHourlyResponseTime()
  return Math.round(points.reduce((s, p) => s + p.avgMs, 0) / points.length)
}

// --- Error Logs -----------------------------------------------------

export type LogLevel = "Error" | "Warning" | "Info"

export interface ErrorLog {
  id: string
  timestamp: string
  level: LogLevel
  message: string
  source: string
  tenantId?: string
}

function buildErrorLogs(): ErrorLog[] {
  const tenants = getTenants()
  const entries: Omit<ErrorLog, "id">[] = [
    { timestamp: "2026-07-05T15:42:00", level: "Error", message: "Failed to sync contact record with external CRM", source: "ContactSync", tenantId: "t-002" },
    { timestamp: "2026-07-05T15:38:00", level: "Warning", message: "Rate limit exceeded on /api/contacts endpoint", source: "API Gateway", tenantId: "t-006" },
    { timestamp: "2026-07-05T15:31:00", level: "Error", message: "Database connection timeout after 30s", source: "DatabasePool" },
    { timestamp: "2026-07-05T15:22:00", level: "Info", message: "Scheduled backup completed successfully", source: "BackupService" },
    { timestamp: "2026-07-05T15:15:00", level: "Warning", message: "Email delivery delay: queue depth exceeding threshold", source: "EmailService" },
    { timestamp: "2026-07-05T14:58:00", level: "Error", message: "Webhook delivery failed: connection refused", source: "WebhookWorker", tenantId: "t-012" },
    { timestamp: "2026-07-05T14:45:00", level: "Info", message: "User session cleanup completed: 47 expired sessions removed", source: "SessionManager" },
    { timestamp: "2026-07-05T14:30:00", level: "Warning", message: "Memory usage at 82% on worker node 2", source: "Infrastructure" },
    { timestamp: "2026-07-05T14:12:00", level: "Error", message: "Failed to generate report: query timed out", source: "ReportEngine", tenantId: "t-001" },
    { timestamp: "2026-07-05T13:55:00", level: "Info", message: "Pipeline stage migration completed: 0 errors", source: "MigrationService" },
    // TODO: replace with production domain before launch
    { timestamp: "2026-07-05T13:40:00", level: "Warning", message: "SSL certificate expires in 14 days for api.rootline-crm.example.com", source: "CertManager" },
    { timestamp: "2026-07-05T13:22:00", level: "Error", message: "Data export failed: file size limit exceeded", source: "ExportWorker", tenantId: "t-008" },
    { timestamp: "2026-07-05T13:05:00", level: "Info", message: "Cache invalidated for tenant configuration store", source: "CacheService" },
    { timestamp: "2026-07-05T12:48:00", level: "Warning", message: "Slow query detected: SELECT * FROM activities (4.2s)", source: "QueryMonitor" },
    { timestamp: "2026-07-05T12:30:00", level: "Info", message: "Rate limit counters reset for daily window", source: "API Gateway" },
    { timestamp: "2026-07-05T12:15:00", level: "Error", message: "Failed to send invoice email: SMTP connection refused", source: "EmailService", tenantId: "t-015" },
    { timestamp: "2026-07-05T11:50:00", level: "Info", message: "Automated health check passed: all services responding", source: "HealthMonitor" },
    { timestamp: "2026-07-05T11:30:00", level: "Warning", message: "Disk usage at 78% on primary database node", source: "Infrastructure" },
  ]

  return entries.map((e, i) => ({
    ...e,
    id: `LOG-${String(i + 1).padStart(4, "0")}`,
  }))
}

let cachedLogs: ErrorLog[] | null = null

export function getErrorLogs(): ErrorLog[] {
  if (!cachedLogs) cachedLogs = buildErrorLogs()
  return cachedLogs
}

// --- Background Jobs / Queues ---------------------------------------

export type QueueStatus = "Healthy" | "Delayed" | "Failing"

export interface JobQueue {
  name: string
  status: QueueStatus
  pendingCount: number
  failedCount24h: number
  avgProcessTime: string
}

function buildJobQueues(): JobQueue[] {
  return [
    { name: "Email Notifications", status: "Delayed", pendingCount: 142, failedCount24h: 3, avgProcessTime: "1.8s" },
    { name: "Report Generation", status: "Healthy", pendingCount: 8, failedCount24h: 0, avgProcessTime: "12.4s" },
    { name: "Data Export", status: "Healthy", pendingCount: 3, failedCount24h: 1, avgProcessTime: "8.7s" },
    { name: "Webhook Delivery", status: "Failing", pendingCount: 27, failedCount24h: 9, avgProcessTime: "3.2s" },
    { name: "Contact Sync", status: "Healthy", pendingCount: 15, failedCount24h: 2, avgProcessTime: "2.1s" },
  ]
}

let cachedQueues: JobQueue[] | null = null

export function getJobQueues(): JobQueue[] {
  if (!cachedQueues) cachedQueues = buildJobQueues()
  return cachedQueues
}

// --- Summary stats ---------------------------------------------------

export interface HealthSummary {
  uptime: number
  avgResponseTime: number
  totalErrors24h: number
  unhealthyQueueCount: number
}

export function getHealthSummary(): HealthSummary {
  const logs = getErrorLogs()
  const queues = getJobQueues()
  return {
    uptime: getOverallUptime(),
    avgResponseTime: getAvgResponseTime(),
    totalErrors24h: logs.filter((l) => l.level === "Error").length,
    unhealthyQueueCount: queues.filter((q) => q.status !== "Healthy").length,
  }
}
