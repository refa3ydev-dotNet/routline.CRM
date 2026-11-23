import { getTenants } from "./super-admin-data"

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY analytics data — generated once from tenant
// store, then cached. Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

// --- Growth over time (quarterly, Jan 2023 → Jul 2026) ---------------

export interface GrowthDataPoint {
  month: string
  newTenants: number
  totalActiveUsers: number
}

function buildGrowthData(): GrowthDataPoint[] {
  const tenants = getTenants()
  const activeTenants = tenants.filter((t) => t.status !== "churned")

  // Quarterly labels matching callsOvertimeData pattern
  const quarters = [
    "Jan 2023", "Apr 2023", "Jul 2023", "Oct 2023",
    "Jan 2024", "Apr 2024", "Jul 2024", "Oct 2024",
    "Jan 2025", "Apr 2025", "Jul 2025", "Oct 2025",
    "Jan 2026", "Apr 2026", "Jul 2026",
  ]

  // Seed: assume 2 tenants existed before Jan 2023 (Heritage t-012, Summit t-006)
  let cumulativeTenants = 2
  let cumulativeUsers = 35

  // Map each tenant to the quarter it was created in
  const tenantByQuarter: Record<string, number> = {}
  tenants.forEach((t) => {
    const d = new Date(t.createdAt)
    const qMonth = Math.floor(d.getMonth() / 3) * 3
    const label = d.toLocaleString("en-US", { month: "short", year: "numeric" })
    // Snap to nearest quarter label
    const qLabel = quarters.find((ql) => ql === label)
    if (qLabel) {
      tenantByQuarter[qLabel] = (tenantByQuarter[qLabel] || 0) + 1
    } else {
      // Find closest quarter
      const qDate = new Date(d.getFullYear(), qMonth, 1)
      const closest = quarters.reduce((prev, curr) => {
        const currDate = new Date(curr)
        return Math.abs(currDate.getTime() - qDate.getTime()) <
          Math.abs(new Date(prev).getTime() - qDate.getTime())
          ? curr
          : prev
      })
      tenantByQuarter[closest] = (tenantByQuarter[closest] || 0) + 1
    }
  })

  return quarters.map((month) => {
    const added = tenantByQuarter[month] || 0
    cumulativeTenants += added
    // Users grow roughly proportionally: new tenants add 5-15 users each
    const usersAdded = added > 0 ? added * (8 + Math.floor(Math.random() * 8)) : 0
    // Existing tenants also grow slightly (organic user adds)
    const organicGrowth = Math.floor(cumulativeUsers * 0.03)
    cumulativeUsers += usersAdded + organicGrowth

    return {
      month,
      newTenants: added,
      totalActiveUsers: cumulativeUsers,
    }
  })
}

let cachedGrowth: GrowthDataPoint[] | null = null

export function getGrowthData(): GrowthDataPoint[] {
  if (!cachedGrowth) cachedGrowth = buildGrowthData()
  return cachedGrowth
}

// --- Per-tenant usage (last 30 days) --------------------------------

export interface TenantUsage {
  tenantId: string
  tenantName: string
  apiCalls: number
  storageUsed: string
  messagesSent: number
}

function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807 + 0) % 2147483647
    return s / 2147483647
  }
}

function buildTenantUsage(): TenantUsage[] {
  const tenants = getTenants()
  return tenants.map((t, idx) => {
    const rand = seededRandom(idx * 777 + 13)
    const users = t.currentUserCount
    // Churned tenants have 0 usage
    if (t.status === "churned") {
      return {
        tenantId: t.id,
        tenantName: t.companyName,
        apiCalls: 0,
        storageUsed: "0 MB",
        messagesSent: 0,
      }
    }
    const apiCalls = Math.round(users * (800 + rand() * 1700))
    const storageGB = users * (0.1 + rand() * 0.4)
    const storageUsed =
      storageGB >= 1
        ? `${storageGB.toFixed(1)} GB`
        : `${Math.round(storageGB * 1024)} MB`
    const messagesSent = Math.round(users * (200 + rand() * 600))
    return { tenantId: t.id, tenantName: t.companyName, apiCalls, storageUsed, messagesSent }
  })
}

let cachedUsage: TenantUsage[] | null = null

export function getTenantUsage(): TenantUsage[] {
  if (!cachedUsage) cachedUsage = buildTenantUsage()
  return cachedUsage
}

// --- Feature adoption ------------------------------------------------

export interface FeatureAdoption {
  feature: string
  adopted: number
  total: number
}

const FEATURES = [
  "Deals Pipeline",
  "Reports",
  "Calls Log",
  "Companies",
  "Contacts",
  "Tasks",
]

function buildFeatureAdoption(): FeatureAdoption[] {
  const tenants = getTenants()
  const activeCount = tenants.filter((t) => t.status !== "churned").length
  return FEATURES.map((feature, idx) => {
    const rand = seededRandom(idx * 333 + 99)
    // 50–100% adoption
    const pct = 0.5 + rand() * 0.5
    const adopted = Math.round(activeCount * pct)
    return { feature, adopted, total: activeCount }
  })
}

let cachedAdoption: FeatureAdoption[] | null = null

export function getFeatureAdoption(): FeatureAdoption[] {
  if (!cachedAdoption) cachedAdoption = buildFeatureAdoption()
  return cachedAdoption
}

// --- Summary stats ---------------------------------------------------

export interface SummaryStats {
  totalTenants: number
  totalActiveUsers: number
  avgUsersPerTenant: number
  churnRate: number
  churnedCount: number
  activeTenantCount: number
}

export function getSummaryStats(): SummaryStats {
  const tenants = getTenants()
  const totalTenants = tenants.length
  const totalActiveUsers = tenants.reduce((sum, t) => sum + t.currentUserCount, 0)
  const churnedCount = tenants.filter((t) => t.status === "churned").length
  const activeTenantCount = totalTenants - churnedCount
  return {
    totalTenants,
    totalActiveUsers,
    avgUsersPerTenant: totalTenants > 0 ? Math.round(totalActiveUsers / totalTenants) : 0,
    churnRate: totalTenants > 0 ? Math.round((churnedCount / totalTenants) * 100) : 0,
    churnedCount,
    activeTenantCount,
  }
}
