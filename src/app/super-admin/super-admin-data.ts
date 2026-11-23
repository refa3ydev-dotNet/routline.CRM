// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY DATA STORE — in-memory, not persisted.
// Resets on every server restart / page reload. This is a stand-in
// so the UI can be developed and tested without a real backend.
// Will be replaced by real Laravel API calls once the backend exists.
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// TEMPORARY — hard-coded "current tenant" for the main CRM app.
// Represents "the logged-in company." Will be replaced by real
// session/auth data once the Laravel backend exists.
// ------------------------------------------------------------------
export const CURRENT_TENANT_ID = "t-002"

export interface Tenant {
  id: string
  companyName: string
  adminFullName: string
  adminEmail: string
  adminPhone?: string
  plan: "starter" | "pro" | "enterprise"
  userLimit: number
  currentUserCount: number
  status: "active" | "trial" | "suspended" | "churned"
  trialEndDate?: string
  createdAt: string
}

let MOCK_TENANTS: Tenant[] = [
  {
    id: "t-001",
    companyName: "Acme Corp",
    adminFullName: "James Carter",
    adminEmail: "admin@acmecorp.com",
    plan: "enterprise",
    userLimit: 100,
    currentUserCount: 78,
    status: "active",
    createdAt: "2024-01-15",
  },
  {
    id: "t-002",
    companyName: "TechStart Inc",
    adminFullName: "Priya Sharma",
    adminEmail: "hello@techstart.io",
    adminPhone: "+1-555-0102",
    plan: "pro",
    userLimit: 25,
    currentUserCount: 18,
    status: "active",
    createdAt: "2024-02-20",
  },
  {
    id: "t-003",
    companyName: "Global Solutions",
    adminFullName: "Maria Gonzalez",
    adminEmail: "trial@globalsolutions.com",
    plan: "enterprise",
    userLimit: 50,
    currentUserCount: 12,
    status: "trial",
    trialEndDate: "2025-08-10",
    createdAt: "2025-06-10",
  },
  {
    id: "t-004",
    companyName: "Bright Minds Ltd",
    adminFullName: "Tom Chen",
    adminEmail: "info@brightminds.co",
    plan: "starter",
    userLimit: 5,
    currentUserCount: 3,
    status: "active",
    createdAt: "2024-05-03",
  },
  {
    id: "t-005",
    companyName: "Velocity Digital",
    adminFullName: "Sarah Mitchell",
    adminEmail: "ops@velocitydigital.com",
    adminPhone: "+1-555-0105",
    plan: "pro",
    userLimit: 30,
    currentUserCount: 22,
    status: "suspended",
    createdAt: "2023-11-12",
  },
  {
    id: "t-006",
    companyName: "Summit Analytics",
    adminFullName: "David Park",
    adminEmail: "admin@summitanalytics.io",
    plan: "enterprise",
    userLimit: 80,
    currentUserCount: 65,
    status: "active",
    createdAt: "2023-09-28",
  },
  {
    id: "t-007",
    companyName: "GreenLeaf Partners",
    adminFullName: "Emma Wilson",
    adminEmail: "contact@greenleaf.co",
    plan: "starter",
    userLimit: 5,
    currentUserCount: 2,
    status: "trial",
    trialEndDate: "2025-07-25",
    createdAt: "2025-06-25",
  },
  {
    id: "t-008",
    companyName: "NexGen Robotics",
    adminFullName: "Alex Kim",
    adminEmail: "team@nexgenrobotics.com",
    plan: "pro",
    userLimit: 40,
    currentUserCount: 31,
    status: "active",
    createdAt: "2024-03-14",
  },
  {
    id: "t-009",
    companyName: "Pacific Trading Co",
    adminFullName: "Robert Tanaka",
    adminEmail: "admin@pacifictrading.com",
    plan: "enterprise",
    userLimit: 60,
    currentUserCount: 0,
    status: "churned",
    createdAt: "2023-06-01",
  },
  {
    id: "t-010",
    companyName: "Urban Spaces",
    adminFullName: "Lisa Nguyen",
    adminEmail: "hello@urbanspaces.io",
    plan: "starter",
    userLimit: 10,
    currentUserCount: 7,
    status: "active",
    createdAt: "2024-08-19",
  },
  {
    id: "t-011",
    companyName: "DataStream Labs",
    adminFullName: "Omar Patel",
    adminEmail: "trial@datalabs.dev",
    plan: "pro",
    userLimit: 20,
    currentUserCount: 8,
    status: "trial",
    trialEndDate: "2025-08-01",
    createdAt: "2025-07-01",
  },
  {
    id: "t-012",
    companyName: "Heritage Holdings",
    adminFullName: "Jennifer Adams",
    adminEmail: "it@heritageholdings.com",
    plan: "enterprise",
    userLimit: 120,
    currentUserCount: 95,
    status: "active",
    createdAt: "2023-03-07",
  },
  {
    id: "t-013",
    companyName: "CloudBridge SaaS",
    adminFullName: "Michael Brown",
    adminEmail: "support@cloudbridge.io",
    plan: "pro",
    userLimit: 35,
    currentUserCount: 28,
    status: "active",
    createdAt: "2024-01-30",
  },
  {
    id: "t-014",
    companyName: "FreshBite Foods",
    adminFullName: "Anna Kowalski",
    adminEmail: "admin@freshbite.com",
    plan: "starter",
    userLimit: 5,
    currentUserCount: 0,
    status: "churned",
    createdAt: "2023-12-15",
  },
  {
    id: "t-015",
    companyName: "Atlas Consulting",
    adminFullName: "Daniel Rivera",
    adminEmail: "team@atlasconsulting.com",
    plan: "pro",
    userLimit: 25,
    currentUserCount: 19,
    status: "active",
    createdAt: "2024-06-22",
  },
  {
    id: "t-016",
    companyName: "Pinnacle Education",
    adminFullName: "Rachel Green",
    adminEmail: "trial@pinnacleedu.org",
    plan: "enterprise",
    userLimit: 200,
    currentUserCount: 45,
    status: "trial",
    trialEndDate: "2025-07-18",
    createdAt: "2025-06-18",
  },
  {
    id: "t-017",
    companyName: "Silverline Logistics",
    adminFullName: "Kevin O'Brien",
    adminEmail: "ops@silverlinelogistics.com",
    plan: "starter",
    userLimit: 8,
    currentUserCount: 5,
    status: "active",
    createdAt: "2024-10-05",
  },
  {
    id: "t-018",
    companyName: "Apex Ventures",
    adminFullName: "Sofia Martinez",
    adminEmail: "admin@apexventures.io",
    plan: "pro",
    userLimit: 30,
    currentUserCount: 24,
    status: "active",
    createdAt: "2024-04-11",
  },
]

let nextId = MOCK_TENANTS.length + 1

export function getTenants(): Tenant[] {
  return MOCK_TENANTS
}

export function addTenant(
  input: Omit<Tenant, "id" | "currentUserCount" | "createdAt">
): Tenant {
  const tenant: Tenant = {
    ...input,
    id: `t-${String(nextId++).padStart(3, "0")}`,
    currentUserCount: 0,
    createdAt: new Date().toISOString().split("T")[0],
  }
  MOCK_TENANTS = [tenant, ...MOCK_TENANTS]
  return tenant
}

export function getTenantById(id: string): Tenant | undefined {
  return MOCK_TENANTS.find((t) => t.id === id)
}

export function updateTenant(
  id: string,
  updates: Partial<Omit<Tenant, "id" | "createdAt" | "currentUserCount">>
): Tenant | undefined {
  const idx = MOCK_TENANTS.findIndex((t) => t.id === id)
  if (idx === -1) return undefined
  MOCK_TENANTS[idx] = { ...MOCK_TENANTS[idx], ...updates }
  return MOCK_TENANTS[idx]
}
