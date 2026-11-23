import { getTenants, getTenantById, type Tenant } from "./super-admin-data"

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY billing data — generated once from tenant
// store, then cached. Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

// --- Plan pricing (monthly) -----------------------------------------

export const PLAN_PRICE: Record<Tenant["plan"], number> = {
  starter: 49,
  pro: 149,
  enterprise: 399,
}

// --- MRR / ARR ------------------------------------------------------

export interface BillingSummary {
  mrr: number
  arr: number
  overdueInvoiceCount: number
  avgRevenuePerTenant: number
  activeTenantCount: number
}

export function getBillingSummary(): BillingSummary {
  const tenants = getTenants()
  const activeTenants = tenants.filter((t) => t.status === "active")
  const mrr = activeTenants.reduce((sum, t) => sum + PLAN_PRICE[t.plan], 0)
  const invoices = getInvoices()
  const overdueInvoiceCount = invoices.filter(
    (inv) => inv.status === "Overdue"
  ).length

  return {
    mrr,
    arr: mrr * 12,
    overdueInvoiceCount,
    avgRevenuePerTenant: activeTenants.length > 0 ? Math.round(mrr / activeTenants.length) : 0,
    activeTenantCount: activeTenants.length,
  }
}

// --- Invoices -------------------------------------------------------

export type InvoiceStatus = "Paid" | "Pending" | "Overdue"

export interface Invoice {
  id: string
  tenantId: string
  tenantName: string
  amount: number
  status: InvoiceStatus
  issuedDate: string
  dueDate: string
  paidDate?: string
}

function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807 + 0) % 2147483647
    return s / 2147483647
  }
}

function buildInvoices(): Invoice[] {
  const tenants = getTenants()
  const now = new Date("2026-07-05")
  // Generate invoices for active + suspended tenants (historical billing)
  const billable = tenants.filter(
    (t) => t.status === "active" || t.status === "suspended"
  )
  const invoices: Invoice[] = []
  let invCounter = 1

  billable.forEach((tenant, tIdx) => {
    const rand = seededRandom(tIdx * 555 + 7)
    const price = PLAN_PRICE[tenant.plan]
    // 3–4 invoices per tenant, going back a few months
    const count = 3 + Math.floor(rand() * 2)
    for (let i = 0; i < count; i++) {
      const monthsAgo = i
      const issued = new Date(now)
      issued.setMonth(issued.getMonth() - monthsAgo)
      issued.setDate(1)
      const due = new Date(issued)
      due.setDate(due.getDate() + 30)

      // Derive status from dates: paid if historical, overdue if past due, pending otherwise
      let status: InvoiceStatus
      let paidDate: string | undefined
      if (due < now) {
        // Past due: most are paid (manual transfer received), a few are overdue
        const roll = rand()
        if (roll < 0.85) {
          status = "Paid"
          // Paid on or shortly after due date
          const paid = new Date(due)
          paid.setDate(paid.getDate() + Math.floor(rand() * 5))
          paidDate = paid.toISOString().split("T")[0]
        } else {
          status = "Overdue"
        }
      } else {
        // Not yet due
        status = "Pending"
      }

      invoices.push({
        id: `INV-${String(invCounter++).padStart(4, "0")}`,
        tenantId: tenant.id,
        tenantName: tenant.companyName,
        amount: price,
        status,
        issuedDate: issued.toISOString().split("T")[0],
        dueDate: due.toISOString().split("T")[0],
        paidDate,
      })
    }
  })

  // Sort by issued date descending (most recent first)
  invoices.sort((a, b) => b.issuedDate.localeCompare(a.issuedDate))
  return invoices
}

let cachedInvoices: Invoice[] | null = null

export function getInvoices(): Invoice[] {
  if (!cachedInvoices) cachedInvoices = buildInvoices()
  return cachedInvoices
}

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY — mutate cached invoice in-memory.
// Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

export function markInvoiceAsPaid(id: string): Invoice | undefined {
  const invoices = getInvoices()
  const invoice = invoices.find((inv) => inv.id === id)
  if (invoice) {
    invoice.status = "Paid"
    invoice.paidDate = "2026-07-05"
  }
  return invoice
}

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY — manually create an invoice in-memory.
// Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

let nextInvoiceNum: number | null = null

function getNextInvoiceNum(): number {
  if (nextInvoiceNum === null) {
    const invoices = getInvoices()
    // Extract the numeric part from the last invoice ID (e.g. "INV-0017" → 17)
    const maxNum = invoices.reduce((max, inv) => {
      const match = inv.id.match(/INV-(\d+)/)
      return match ? Math.max(max, parseInt(match[1], 10)) : max
    }, 0)
    nextInvoiceNum = maxNum + 1
  }
  return nextInvoiceNum++
}

export function addInvoice(input: {
  tenantId: string
  amount: number
  issuedDate: string
  dueDate: string
  paidDate?: string
}): Invoice {
  const tenant = getTenantById(input.tenantId)
  const tenantName = tenant?.companyName ?? "Unknown Tenant"

  let status: InvoiceStatus
  if (input.paidDate) {
    status = "Paid"
  } else {
    const today = new Date("2026-07-05")
    const due = new Date(input.dueDate)
    status = due < today ? "Overdue" : "Pending"
  }

  const invoice: Invoice = {
    id: `INV-${String(getNextInvoiceNum()).padStart(4, "0")}`,
    tenantId: input.tenantId,
    tenantName,
    amount: input.amount,
    status,
    issuedDate: input.issuedDate,
    dueDate: input.dueDate,
    paidDate: input.paidDate,
  }

  const invoices = getInvoices()
  invoices.unshift(invoice)
  return { ...invoice }
}

// --- Plan distribution ----------------------------------------------

export interface PlanDistribution {
  plan: string
  count: number
}

export function getPlanDistribution(): PlanDistribution[] {
  const tenants = getTenants()
  const plans: Tenant["plan"][] = ["starter", "pro", "enterprise"]
  return plans.map((plan) => ({
    plan: plan.charAt(0).toUpperCase() + plan.slice(1),
    count: tenants.filter((t) => t.plan === plan).length,
  }))
}

// --- Revenue trend (quarterly MRR over time) ------------------------

export interface RevenueTrendPoint {
  month: string
  mrr: number
}

export function getRevenueTrend(): RevenueTrendPoint[] {
  const tenants = getTenants()

  const quarters = [
    "Jan 2023", "Apr 2023", "Jul 2023", "Oct 2023",
    "Jan 2024", "Apr 2024", "Jul 2024", "Oct 2024",
    "Jan 2025", "Apr 2025", "Jul 2025", "Oct 2025",
    "Jan 2026", "Apr 2026", "Jul 2026",
  ]

  // Map each active tenant to the quarter they joined
  const activeTenants = tenants.filter(
    (t) => t.status === "active" || t.status === "suspended"
  )

  return quarters.map((month) => {
    // Sum plan prices for all tenants that existed by this quarter
    const qDate = new Date(month)
    const mrr = activeTenants
      .filter((t) => new Date(t.createdAt) <= qDate)
      .reduce((sum, t) => sum + PLAN_PRICE[t.plan], 0)
    return { month, mrr }
  })
}
