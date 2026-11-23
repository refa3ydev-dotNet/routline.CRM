// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY — platform-wide settings, email templates, API
// keys, and webhooks for the Super Admin "Settings" page. In-memory
// mutable store, resets on every page reload.
// Will be replaced by real Laravel API calls once the backend exists.
// ------------------------------------------------------------------

// --- General Platform Settings ----------------------------------------

export interface GeneralPlatformSettings {
  platformName: string
  supportEmail: string
  defaultTrialDays: number
  defaultPlan: "starter" | "pro" | "enterprise"
}

let cachedGeneralSettings: GeneralPlatformSettings = {
  platformName: "Rootline CRM",
  // TODO: replace with production email before launch
  supportEmail: "support@rootline-crm.example.com",
  defaultTrialDays: 14,
  defaultPlan: "pro",
}

export function getGeneralSettings(): GeneralPlatformSettings {
  return { ...cachedGeneralSettings }
}

export function updateGeneralSettings(
  updates: Partial<GeneralPlatformSettings>
): GeneralPlatformSettings {
  cachedGeneralSettings = { ...cachedGeneralSettings, ...updates }
  return getGeneralSettings()
}

// --- Email Templates -------------------------------------------------

export interface EmailTemplate {
  id: string
  name: string
  subject: string
  body: string
  lastEditedAt: string
}

const cachedEmailTemplates: EmailTemplate[] = [
  {
    id: "et-001",
    name: "Welcome Email",
    subject: "Welcome to {{companyName}}, {{userName}}!",
    body: "Hi {{userName}},\n\nWelcome to {{companyName}}! We're excited to have you on board.\n\nYour account is now active and you can start exploring the platform. If you have any questions, don't hesitate to reach out to our support team.\n\nBest regards,\nThe {{companyName}} Team",
    lastEditedAt: "2026-06-20",
  },
  {
    id: "et-002",
    name: "Invoice Receipt",
    subject: "Payment received — Invoice #{{invoiceId}}",
    body: "Hi {{userName}},\n\nWe've received your payment of {{amount}} for Invoice #{{invoiceId}}.\n\nThank you for your business! Your next billing date is {{nextBillingDate}}.\n\nBest regards,\nThe {{companyName}} Team",
    lastEditedAt: "2026-06-18",
  },
  {
    id: "et-003",
    name: "Password Reset",
    subject: "Reset your {{companyName}} password",
    body: "Hi {{userName}},\n\nWe received a request to reset your password. Click the link below to set a new one:\n\n{{resetLink}}\n\nIf you didn't request this, you can safely ignore this email. The link expires in 24 hours.\n\nBest regards,\nThe {{companyName}} Team",
    lastEditedAt: "2026-06-15",
  },
  {
    id: "et-004",
    name: "Trial Ending Reminder",
    subject: "Your {{companyName}} trial ends in {{daysLeft}} days",
    body: "Hi {{userName}},\n\nYour {{companyName}} trial is ending in {{daysLeft}} days. To keep using the platform, please choose a plan that fits your needs.\n\nYou can view pricing and upgrade at any time from your dashboard.\n\nBest regards,\nThe {{companyName}} Team",
    lastEditedAt: "2026-06-10",
  },
  {
    id: "et-005",
    name: "Account Suspended",
    subject: "Your {{companyName}} account has been suspended",
    body: "Hi {{userName}},\n\nYour {{companyName}} account has been suspended due to {{reason}}.\n\nIf you believe this is an error, please contact our support team at {{supportEmail}}.\n\nBest regards,\nThe {{companyName}} Team",
    lastEditedAt: "2026-06-08",
  },
]

export function getEmailTemplates(): EmailTemplate[] {
  return cachedEmailTemplates.map((t) => ({ ...t }))
}

export function updateEmailTemplate(
  id: string,
  updates: Partial<Pick<EmailTemplate, "subject" | "body">>
): EmailTemplate | undefined {
  const template = cachedEmailTemplates.find((t) => t.id === id)
  if (!template) return undefined
  Object.assign(template, updates, { lastEditedAt: new Date().toISOString().split("T")[0] })
  return { ...template }
}

// --- API Keys --------------------------------------------------------

export interface ApiKey {
  id: string
  name: string
  keyPreview: string
  createdAt: string
  lastUsedAt: string
  status: "Active" | "Revoked"
}

let nextApiKeyNum = 5

let cachedApiKeys: ApiKey[] = [
  {
    id: "ak-001",
    name: "Production Key",
    keyPreview: "sk_live_••••••4a2f",
    createdAt: "2026-01-10",
    lastUsedAt: "2026-07-05",
    status: "Active",
  },
  {
    id: "ak-002",
    name: "Zapier Integration",
    keyPreview: "sk_live_••••••8b3e",
    createdAt: "2026-02-14",
    lastUsedAt: "2026-07-04",
    status: "Active",
  },
  {
    id: "ak-003",
    name: "Staging Key",
    keyPreview: "sk_test_••••••1d7a",
    createdAt: "2026-03-01",
    lastUsedAt: "2026-06-30",
    status: "Active",
  },
  {
    id: "ak-004",
    name: "Legacy Integration",
    keyPreview: "sk_live_••••••6f9c",
    createdAt: "2025-11-20",
    lastUsedAt: "2026-04-12",
    status: "Revoked",
  },
]

export function getApiKeys(): ApiKey[] {
  return cachedApiKeys.map((k) => ({ ...k }))
}

function generateFakeKey(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789"
  let result = "sk_live_"
  for (let i = 0; i < 24; i++) {
    result += chars[Math.floor(Math.random() * chars.length)]
  }
  return result
}

export function createApiKey(
  name: string
): { key: ApiKey; fullKey: string } {
  const fullKey = generateFakeKey()
  const preview = fullKey.slice(0, 7) + "••••••" + fullKey.slice(-4)
  const key: ApiKey = {
    id: `ak-${String(nextApiKeyNum++).padStart(3, "0")}`,
    name,
    keyPreview: preview,
    createdAt: new Date().toISOString().split("T")[0],
    lastUsedAt: "Never",
    status: "Active",
  }
  cachedApiKeys = [key, ...cachedApiKeys]
  return { key: { ...key }, fullKey }
}

export function revokeApiKey(id: string): ApiKey | undefined {
  const key = cachedApiKeys.find((k) => k.id === id)
  if (!key) return undefined
  key.status = "Revoked"
  return { ...key }
}

// --- Webhooks --------------------------------------------------------

export interface Webhook {
  id: string
  url: string
  events: string[]
  status: "Active" | "Disabled"
  lastTriggeredAt: string
}

export const WEBHOOK_EVENTS = [
  "tenant.created",
  "invoice.paid",
  "user.deactivated",
  "ticket.created",
  "broadcast.sent",
] as const

let nextWebhookNum = 4

let cachedWebhooks: Webhook[] = [
  {
    id: "wh-001",
    url: "https://api.example.com/webhooks/tenant-events",
    events: ["tenant.created", "user.deactivated"],
    status: "Active",
    lastTriggeredAt: "2026-07-05T14:30:00",
  },
  {
    id: "wh-002",
    url: "https://hooks.zapier.com/hooks/catch/123456/abcdef",
    events: ["invoice.paid", "ticket.created"],
    status: "Active",
    lastTriggeredAt: "2026-07-05T09:15:00",
  },
  {
    id: "wh-003",
    // TODO: replace with production URL before launch
    url: "https://internal.company.com/rootline-crm/broadcasts",
    events: ["broadcast.sent"],
    status: "Disabled",
    lastTriggeredAt: "2026-06-28T16:45:00",
  },
]

export function getWebhooks(): Webhook[] {
  return cachedWebhooks.map((w) => ({ ...w, events: [...w.events] }))
}

export function createWebhook(
  url: string,
  events: string[]
): Webhook {
  const webhook: Webhook = {
    id: `wh-${String(nextWebhookNum++).padStart(3, "0")}`,
    url,
    events: [...events],
    status: "Active",
    lastTriggeredAt: "Never",
  }
  cachedWebhooks = [webhook, ...cachedWebhooks]
  return { ...webhook, events: [...webhook.events] }
}

export function toggleWebhookStatus(id: string): Webhook | undefined {
  const webhook = cachedWebhooks.find((w) => w.id === id)
  if (!webhook) return undefined
  webhook.status = webhook.status === "Active" ? "Disabled" : "Active"
  return { ...webhook, events: [...webhook.events] }
}

export function deleteWebhook(id: string): boolean {
  const idx = cachedWebhooks.findIndex((w) => w.id === id)
  if (idx === -1) return false
  cachedWebhooks = cachedWebhooks.filter((w) => w.id !== id)
  return true
}
