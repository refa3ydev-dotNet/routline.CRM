// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY security data — static generated, mutable in
// memory. Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

// --- Audit Log ------------------------------------------------------

export interface AuditLogEntry {
  id: string
  timestamp: string
  actorName: string
  actorEmail: string
  action: string
  targetType: "Tenant" | "User" | "Invoice"
  targetId?: string
  targetLabel: string
  ipAddress: string
}

function buildAuditLog(): AuditLogEntry[] {
  const entries: Omit<AuditLogEntry, "id">[] = [
    { timestamp: "2026-07-05T15:42:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Marked invoice as paid", targetType: "Invoice", targetLabel: "INV-0034", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-05T15:30:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Deactivated user", targetType: "User", targetId: "u-012", targetLabel: "Tom Chen", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-05T14:55:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Updated tenant plan", targetType: "Tenant", targetId: "t-004", targetLabel: "Bright Minds Ltd", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-05T14:20:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Changed tenant status", targetType: "Tenant", targetId: "t-005", targetLabel: "Velocity Digital", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-05T13:45:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Created tenant", targetType: "Tenant", targetId: "t-018", targetLabel: "Apex Ventures", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-05T13:10:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Updated user limit", targetType: "Tenant", targetId: "t-012", targetLabel: "Heritage Holdings", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-05T12:30:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Marked invoice as paid", targetType: "Invoice", targetLabel: "INV-0029", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-05T11:50:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Reactivated user", targetType: "User", targetId: "u-008", targetLabel: "Emma Wilson", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-05T11:15:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Updated tenant plan", targetType: "Tenant", targetId: "t-002", targetLabel: "TechStart Inc", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-05T10:40:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Created tenant", targetType: "Tenant", targetId: "t-016", targetLabel: "Pinnacle Education", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-05T09:55:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Changed tenant status", targetType: "Tenant", targetId: "t-009", targetLabel: "Pacific Trading Co", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-04T16:30:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Deactivated user", targetType: "User", targetId: "u-023", targetLabel: "Lisa Nguyen", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-04T15:45:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Marked invoice as paid", targetType: "Invoice", targetLabel: "INV-0021", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-04T14:20:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Updated user limit", targetType: "Tenant", targetId: "t-006", targetLabel: "Summit Analytics", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-04T13:00:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Created tenant", targetType: "Tenant", targetId: "t-011", targetLabel: "DataStream Labs", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-04T11:30:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Changed tenant status", targetType: "Tenant", targetId: "t-003", targetLabel: "Global Solutions", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-04T10:15:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Marked invoice as paid", targetType: "Invoice", targetLabel: "INV-0018", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-03T16:45:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Reactivated user", targetType: "User", targetId: "u-005", targetLabel: "Sarah Mitchell", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-03T15:10:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Updated tenant plan", targetType: "Tenant", targetId: "t-013", targetLabel: "CloudBridge SaaS", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-03T14:00:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Deactivated user", targetType: "User", targetId: "u-031", targetLabel: "Kevin O'Brien", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-03T12:30:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Created tenant", targetType: "Tenant", targetId: "t-017", targetLabel: "Silverline Logistics", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-03T11:00:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Updated user limit", targetType: "Tenant", targetId: "t-001", targetLabel: "Acme Corp", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-02T16:20:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Marked invoice as paid", targetType: "Invoice", targetLabel: "INV-0012", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-02T15:00:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Changed tenant status", targetType: "Tenant", targetId: "t-014", targetLabel: "FreshBite Foods", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-02T13:30:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Deactivated user", targetType: "User", targetId: "u-019", targetLabel: "Daniel Rivera", ipAddress: "197.38.66.103" },
    { timestamp: "2026-07-02T12:00:00", actorName: "Sara Hassan", actorEmail: "sara@rootline-crm.example.com", action: "Created tenant", targetType: "Tenant", targetId: "t-015", targetLabel: "Atlas Consulting", ipAddress: "197.38.66.102" },
    { timestamp: "2026-07-02T10:30:00", actorName: "Ahmad El-Sayed", actorEmail: "ahmad@rootline-crm.example.com", action: "Updated tenant plan", targetType: "Tenant", targetId: "t-010", targetLabel: "Urban Spaces", ipAddress: "197.38.66.101" },
    { timestamp: "2026-07-01T16:00:00", actorName: "Omar Farouk", actorEmail: "omar@rootline-crm.example.com", action: "Marked invoice as paid", targetType: "Invoice", targetLabel: "INV-0007", ipAddress: "197.38.66.103" },
  ]

  return entries.map((e, i) => ({
    ...e,
    id: `AUD-${String(i + 1).padStart(4, "0")}`,
  }))
}

let cachedAuditLog: AuditLogEntry[] | null = null

export function getAuditLog(): AuditLogEntry[] {
  if (!cachedAuditLog) cachedAuditLog = buildAuditLog()
  return cachedAuditLog
}

// --- Security Settings (mutable mock state) -------------------------

export interface SecuritySettings {
  twoFactorRequired: boolean
  ipWhitelistEnabled: boolean
  whitelistedIps: string[]
  sessionTimeoutMinutes: number
}

let cachedSettings: SecuritySettings = {
  twoFactorRequired: true,
  ipWhitelistEnabled: false,
  whitelistedIps: ["197.38.66.0/24", "10.0.0.0/8"],
  sessionTimeoutMinutes: 60,
}

export function getSecuritySettings(): SecuritySettings {
  return { ...cachedSettings, whitelistedIps: [...cachedSettings.whitelistedIps] }
}

export function updateSecuritySettings(
  updates: Partial<SecuritySettings>
): SecuritySettings {
  cachedSettings = { ...cachedSettings, ...updates }
  if (updates.whitelistedIps) {
    cachedSettings.whitelistedIps = [...updates.whitelistedIps]
  }
  return getSecuritySettings()
}

// --- Active Sessions (mutable mock state) ---------------------------

export interface ActiveSession {
  id: string
  userName: string
  userEmail: string
  device: string
  ipAddress: string
  location: string
  lastActive: string
  isCurrentSession: boolean
}

let cachedSessions: ActiveSession[] = [
  { id: "sess-001", userName: "Ahmad El-Sayed", userEmail: "ahmad@rootline-crm.example.com", device: "Chrome on macOS", ipAddress: "197.38.66.101", location: "Cairo, Egypt", lastActive: "2 minutes ago", isCurrentSession: true },
  { id: "sess-002", userName: "Sara Hassan", userEmail: "sara@rootline-crm.example.com", device: "Firefox on Windows", ipAddress: "197.38.66.102", location: "Dubai, UAE", lastActive: "18 minutes ago", isCurrentSession: false },
  { id: "sess-003", userName: "Omar Farouk", userEmail: "omar@rootline-crm.example.com", device: "Safari on iPhone", ipAddress: "197.38.66.103", location: "London, UK", lastActive: "1 hour ago", isCurrentSession: false },
  { id: "sess-004", userName: "Ahmad El-Sayed", userEmail: "ahmad@rootline-crm.example.com", device: "Chrome on Windows", ipAddress: "197.38.64.50", location: "Cairo, Egypt", lastActive: "3 hours ago", isCurrentSession: false },
  { id: "sess-005", userName: "Layla Mahmoud", userEmail: "layla@rootline-crm.example.com", device: "Edge on Windows", ipAddress: "10.0.1.55", location: "Riyadh, KSA", lastActive: "5 hours ago", isCurrentSession: false },
  { id: "sess-006", userName: "Sara Hassan", userEmail: "sara@rootline-crm.example.com", device: "Chrome on Android", ipAddress: "197.38.66.200", location: "Dubai, UAE", lastActive: "1 day ago", isCurrentSession: false },
]

export function getActiveSessions(): ActiveSession[] {
  return [...cachedSessions]
}

export function revokeSession(id: string): boolean {
  const idx = cachedSessions.findIndex((s) => s.id === id)
  if (idx === -1 || cachedSessions[idx].isCurrentSession) return false
  cachedSessions = cachedSessions.filter((s) => s.id !== id)
  return true
}
