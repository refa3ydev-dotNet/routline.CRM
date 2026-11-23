import { getTenants } from "./super-admin-data"

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY support data — mutable in-memory store.
// Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

// --- Support Tickets ------------------------------------------------

export type TicketStatus = "Open" | "In Progress" | "Resolved" | "Closed"
export type TicketPriority = "Low" | "Medium" | "High" | "Urgent"

export interface SupportTicket {
  id: string
  tenantId: string
  tenantName: string
  subject: string
  description: string
  status: TicketStatus
  priority: TicketPriority
  createdAt: string
  updatedAt: string
  assignedTo: string
}

const ASSIGNED_TO = ["Ahmad El-Sayed", "Sara Hassan", "Omar Farouk", "Layla Mahmoud"]

function buildTickets(): SupportTicket[] {
  const tenants = getTenants()
  const t = (name: string) => tenants.find((tn) => tn.companyName === name)?.id || tenants[0].id
  const tn = (name: string) => name

  const entries: Omit<SupportTicket, "id">[] = [
    { tenantId: t("Acme Corp"), tenantName: tn("Acme Corp"), subject: "Unable to import contacts from CSV", description: "Getting a timeout error when uploading a CSV with 5000+ contacts. The import starts but fails at around 3000 records.", status: "Open", priority: "High", createdAt: "2026-07-04T14:30:00", updatedAt: "2026-07-05T09:15:00", assignedTo: "Ahmad El-Sayed" },
    { tenantId: t("TechStart Inc"), tenantName: tn("TechStart Inc"), subject: "Billing question about invoice INV-0023", description: "Received an invoice for $399 but we're on the Pro plan ($149). Please review and correct.", status: "In Progress", priority: "Medium", createdAt: "2026-07-03T11:20:00", updatedAt: "2026-07-04T16:45:00", assignedTo: "Sara Hassan" },
    { tenantId: t("Global Solutions"), tenantName: tn("Global Solutions"), subject: "Feature request: custom fields for deals", description: "We need the ability to add custom fields to the Deals module. Our sales process requires tracking fields that aren't available by default.", status: "Open", priority: "Low", createdAt: "2026-07-02T09:00:00", updatedAt: "2026-07-02T09:00:00", assignedTo: "Omar Farouk" },
    { tenantId: t("Bright Minds Ltd"), tenantName: tn("Bright Minds Ltd"), subject: "Login issues after password reset", description: "User locked out after resetting password. Reset email received and new password set, but login still fails with 'invalid credentials'.", status: "Resolved", priority: "Urgent", createdAt: "2026-07-01T16:45:00", updatedAt: "2026-07-02T10:30:00", assignedTo: "Ahmad El-Sayed" },
    { tenantId: t("Velocity Digital"), tenantName: tn("Velocity Digital"), subject: "API rate limiting too aggressive", description: "We're hitting rate limits during normal business hours. Our team of 22 users makes reasonable API calls but keeps getting 429 errors.", status: "Closed", priority: "High", createdAt: "2026-06-28T13:10:00", updatedAt: "2026-07-01T14:20:00", assignedTo: "Sara Hassan" },
    { tenantId: t("Summit Analytics"), tenantName: tn("Summit Analytics"), subject: "Report generation timing out", description: "Monthly sales report has been timing out for the past week. It used to take 30 seconds, now it hangs indefinitely.", status: "In Progress", priority: "High", createdAt: "2026-07-03T08:30:00", updatedAt: "2026-07-05T11:00:00", assignedTo: "Layla Mahmoud" },
    { tenantId: t("GreenLeaf Partners"), tenantName: tn("GreenLeaf Partners"), subject: "How to set up email integration", description: "We'd like to connect our Gmail accounts for email tracking. Is there a setup guide available?", status: "Closed", priority: "Low", createdAt: "2026-06-25T10:00:00", updatedAt: "2026-06-27T15:30:00", assignedTo: "Omar Farouk" },
    { tenantId: t("NexGen Robotics"), tenantName: tn("NexGen Robotics"), subject: "Data export failing for large datasets", description: "When exporting more than 10,000 records, the export process fails with a generic error. Smaller exports work fine.", status: "Open", priority: "Medium", createdAt: "2026-07-04T10:15:00", updatedAt: "2026-07-04T10:15:00", assignedTo: "Ahmad El-Sayed" },
    { tenantId: t("Pacific Trading Co"), tenantName: tn("Pacific Trading Co"), subject: "Request to delete account", description: "We've churned and need our data deleted per GDPR requirements. Please confirm the process and timeline.", status: "Resolved", priority: "Medium", createdAt: "2026-06-20T09:30:00", updatedAt: "2026-06-25T11:00:00", assignedTo: "Sara Hassan" },
    { tenantId: t("Urban Spaces"), tenantName: tn("Urban Spaces"), subject: "Mobile app crashing on Android", description: "Multiple users reporting crashes when opening the deals pipeline on Android 14. iOS works fine.", status: "Open", priority: "Urgent", createdAt: "2026-07-05T07:45:00", updatedAt: "2026-07-05T08:00:00", assignedTo: "Layla Mahmoud" },
    { tenantId: t("DataStream Labs"), tenantName: tn("DataStream Labs"), subject: "Question about plan upgrade", description: "We're on the trial Pro plan and want to understand what happens when we upgrade to Enterprise before the trial ends.", status: "Closed", priority: "Low", createdAt: "2026-06-29T14:00:00", updatedAt: "2026-06-30T09:15:00", assignedTo: "Omar Farouk" },
    { tenantId: t("Heritage Holdings"), tenantName: tn("Heritage Holdings"), subject: "Webhook delivery failures", description: "Our webhook endpoint is receiving 500 errors from your side. The endpoint is verified and works with other services.", status: "In Progress", priority: "Urgent", createdAt: "2026-07-04T16:20:00", updatedAt: "2026-07-05T10:30:00", assignedTo: "Ahmad El-Sayed" },
    { tenantId: t("CloudBridge SaaS"), tenantName: tn("CloudBridge SaaS"), subject: "Cannot delete custom properties", description: "The delete button for custom properties is grayed out. We created some test properties and need to remove them.", status: "Resolved", priority: "Low", createdAt: "2026-06-30T11:45:00", updatedAt: "2026-07-02T13:00:00", assignedTo: "Sara Hassan" },
    { tenantId: t("FreshBite Foods"), tenantName: tn("FreshBite Foods"), subject: "Invoice not received", description: "We were charged but haven't received an invoice email. Can you resend it to billing@freshbite.com?", status: "Closed", priority: "Medium", createdAt: "2026-06-27T08:00:00", updatedAt: "2026-06-28T10:30:00", assignedTo: "Omar Farouk" },
    { tenantId: t("Atlas Consulting"), tenantName: tn("Atlas Consulting"), subject: "Feature request: bulk contact edit", description: "We need to edit multiple contact fields at once. Currently we have to open each contact individually which is very slow.", status: "Open", priority: "Low", createdAt: "2026-07-01T13:30:00", updatedAt: "2026-07-01T13:30:00", assignedTo: "Layla Mahmoud" },
    { tenantId: t("Pinnacle Education"), tenantName: tn("Pinnacle Education"), subject: "SSO integration not working", description: "SAML-based SSO configuration fails at the callback step. We've followed the docs but keep getting a certificate mismatch error.", status: "Open", priority: "Urgent", createdAt: "2026-07-05T06:00:00", updatedAt: "2026-07-05T06:30:00", assignedTo: "Ahmad El-Sayed" },
    { tenantId: t("Silverline Logistics"), tenantName: tn("Silverline Logistics"), subject: "Dashboard not loading for new users", description: "New team members see a blank dashboard. Existing users are fine. Happens on Chrome and Firefox.", status: "In Progress", priority: "High", createdAt: "2026-07-03T15:00:00", updatedAt: "2026-07-05T09:45:00", assignedTo: "Sara Hassan" },
    { tenantId: t("Apex Ventures"), tenantName: tn("Apex Ventures"), subject: "How to migrate data from Rootline", description: "We're switching from Rootline and need guidance on migrating our contacts, deals, and activity history.", status: "Closed", priority: "Medium", createdAt: "2026-06-26T12:00:00", updatedAt: "2026-06-29T14:30:00", assignedTo: "Omar Farouk" },
    { tenantId: t("Acme Corp"), tenantName: tn("Acme Corp"), subject: "Pipeline stages duplicated", description: "After the last update, our pipeline shows duplicate stages. We have 2 'Negotiation' stages and 2 'Closed Won' stages.", status: "Open", priority: "High", createdAt: "2026-07-05T10:00:00", updatedAt: "2026-07-05T10:00:00", assignedTo: "Layla Mahmoud" },
    { tenantId: t("Summit Analytics"), tenantName: tn("Summit Analytics"), subject: "Audit log missing entries", description: "Several admin actions from last week don't appear in the audit log. We need a complete trail for compliance.", status: "Open", priority: "Medium", createdAt: "2026-07-04T11:30:00", updatedAt: "2026-07-04T11:30:00", assignedTo: "Ahmad El-Sayed" },
    { tenantId: t("NexGen Robotics"), tenantName: tn("NexGen Robotics"), subject: "Request for dedicated account manager", description: "As an Enterprise customer, we'd like a dedicated account manager for onboarding and ongoing support.", status: "Resolved", priority: "Low", createdAt: "2026-06-22T09:00:00", updatedAt: "2026-06-25T16:00:00", assignedTo: "Sara Hassan" },
    { tenantId: t("Heritage Holdings"), tenantName: tn("Heritage Holdings"), subject: "Automated backup not running", description: "Our daily automated backups haven't run for the past 3 days. Manual backup works but this should be automatic.", status: "In Progress", priority: "High", createdAt: "2026-07-04T08:00:00", updatedAt: "2026-07-05T14:00:00", assignedTo: "Omar Farouk" },
  ]

  return entries.map((e, i) => ({
    ...e,
    id: `TKT-${String(i + 1).padStart(4, "0")}`,
  }))
}

let cachedTickets: SupportTicket[] | null = null

export function getTickets(): SupportTicket[] {
  if (!cachedTickets) cachedTickets = buildTickets()
  return cachedTickets
}

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY — mutate cached ticket in-memory.
// Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

export function updateTicketStatus(id: string, status: TicketStatus): SupportTicket | undefined {
  const tickets = getTickets()
  const ticket = tickets.find((t) => t.id === id)
  if (ticket) {
    ticket.status = status
    ticket.updatedAt = new Date().toISOString()
  }
  return ticket
}

// --- Broadcast Messages ----------------------------------------------

export type BroadcastAudience = "All Tenants" | "Active Only" | "Trial Only"

export interface BroadcastMessage {
  id: string
  title: string
  message: string
  sentAt: string
  sentBy: string
  audience: BroadcastAudience
  recipientCount: number
}

function buildBroadcasts(): BroadcastMessage[] {
  return [
    { id: "BC-001", title: "Scheduled maintenance this weekend", message: "We'll be performing maintenance on Saturday July 12 from 2:00 AM to 6:00 AM UTC. The platform may be briefly unavailable during this window.", sentAt: "2026-07-04T10:00:00", sentBy: "Ahmad El-Sayed", audience: "All Tenants", recipientCount: 18 },
    { id: "BC-002", title: "New feature: Calls Log now available", message: "The Calls Log module is now live. Track and log all your team's call activity directly from the CRM. Check the Reports section for the new Calls Log report.", sentAt: "2026-07-02T14:00:00", sentBy: "Sara Hassan", audience: "Active Only", recipientCount: 12 },
    { id: "BC-003", title: "Reminder: update your payment method", message: "Your payment method on file is expiring soon. Please update it in Settings > Billing to avoid any service interruptions.", sentAt: "2026-06-30T09:00:00", sentBy: "Omar Farouk", audience: "Active Only", recipientCount: 12 },
    { id: "BC-004", title: "New feature: Custom Fields for Deals", message: "You can now add custom fields to the Deals module. Configure them in Settings > Properties > Deals. Available on Pro and Enterprise plans.", sentAt: "2026-06-28T11:00:00", sentBy: "Ahmad El-Sayed", audience: "All Tenants", recipientCount: 18 },
    { id: "BC-005", title: "Trial ending soon — upgrade to keep your data", message: "Your trial period ends in 7 days. Upgrade to a paid plan to retain your data and continue using the platform. Contact support if you have questions.", sentAt: "2026-06-25T08:00:00", sentBy: "Layla Mahmoud", audience: "Trial Only", recipientCount: 4 },
    { id: "BC-006", title: "Platform update: improved import performance", message: "CSV imports are now up to 3x faster. Large imports (10K+ records) should complete without timeouts. Let us know if you encounter any issues.", sentAt: "2026-06-22T15:00:00", sentBy: "Sara Hassan", audience: "All Tenants", recipientCount: 18 },
    { id: "BC-007", title: "Security notice: enable 2FA", message: "We recommend all team members enable two-factor authentication for enhanced security. Guide: Settings > Personal Security > 2FA.", sentAt: "2026-06-20T10:30:00", sentBy: "Omar Farouk", audience: "Active Only", recipientCount: 12 },
  ]
}

let cachedBroadcasts: BroadcastMessage[] | null = null

export function getBroadcasts(): BroadcastMessage[] {
  if (!cachedBroadcasts) cachedBroadcasts = buildBroadcasts()
  return cachedBroadcasts
}

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY — prepend to cached broadcasts in-memory.
// Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

let broadcastCounter = 8

export function addBroadcastMessage(
  input: Omit<BroadcastMessage, "id" | "sentAt" | "recipientCount">
): BroadcastMessage {
  const tenants = getTenants()
  let recipientCount: number
  if (input.audience === "All Tenants") {
    recipientCount = tenants.length
  } else if (input.audience === "Active Only") {
    recipientCount = tenants.filter((t) => t.status === "active").length
  } else {
    recipientCount = tenants.filter((t) => t.status === "trial").length
  }

  const msg: BroadcastMessage = {
    ...input,
    id: `BC-${String(broadcastCounter++).padStart(3, "0")}`,
    sentAt: new Date().toISOString(),
    recipientCount,
  }

  const broadcasts = getBroadcasts()
  cachedBroadcasts = [msg, ...broadcasts]
  return msg
}
