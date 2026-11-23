// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY — generates cross-tenant user records for the
// Super Admin "Users" page. Derived from each tenant's currentUserCount.
// Will be replaced by real Laravel API calls once the backend exists.
// ------------------------------------------------------------------

import { getTenants, Tenant } from "./super-admin-data"

export interface SuperAdminUser {
  id: string
  name: string
  email: string
  tenantId: string
  tenantName: string
  role: "Admin" | "Member"
  status: "Active" | "Deactivated"
  createdAt: string
}

// Deterministic seed-based pseudo-random for consistent mock data
function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 16807 + 0) % 2147483647
    return (s - 1) / 2147483646
  }
}

const FIRST_NAMES = [
  "Aisha", "Ben", "Carmen", "David", "Elena", "Fatima", "Gabriel", "Hana",
  "Ibrahim", "Julia", "Kenji", "Lina", "Marco", "Nadia", "Oscar", "Priya",
  "Quinn", "Rosa", "Sami", "Tara", "Umar", "Vera", "Wael", "Xena", "Yusuf", "Zara",
  "Alex", "Bianca", "Carlos", "Diana", "Emilio", "Farah", "George", "Hiba",
  "Ivan", "Jana", "Khalid", "Layla", "Miguel", "Nora", "Omar", "Paula",
  "Rami", "Sofia", "Tariq", "Ula", "Victor", "Wendy", "Xavier", "Yara",
]

const LAST_NAMES = [
  "Ahmad", "Bennett", "Cruz", "Diaz", "El-Amin", "Fernandez", "Garcia",
  "Hassan", "Ibrahim", "Jones", "Kim", "Lee", "Martinez", "Nguyen",
  "Okafor", "Patel", "Quinn", "Rivera", "Singh", "Torres", "Udo",
  "Vargas", "Wang", "Xu", "Yilmaz", "Zhang", "Ali", "Brown", "Chen",
  "Daoud", "Evans", "Fischer", "Green", "Huang", "Inoue", "Jensen",
]

function generateUsersForTenant(tenant: Tenant, rand: () => number): SuperAdminUser[] {
  const users: SuperAdminUser[] = []
  const count = tenant.currentUserCount

  if (count === 0) return users

  // First user = tenant admin (reuses admin info for consistency)
  users.push({
    id: `${tenant.id}-u-1`,
    name: tenant.adminFullName,
    email: tenant.adminEmail,
    tenantId: tenant.id,
    tenantName: tenant.companyName,
    role: "Admin",
    status: "Active",
    createdAt: tenant.createdAt,
  })

  // Remaining users = generated members
  for (let i = 1; i < count; i++) {
    const firstName = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]
    const lastName = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]
    const name = `${firstName} ${lastName}`
    const emailPrefix = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`
    const domain = tenant.adminEmail.split("@")[1] || "example.com"

    users.push({
      id: `${tenant.id}-u-${i + 1}`,
      name,
      email: `${emailPrefix}@${domain}`,
      tenantId: tenant.id,
      tenantName: tenant.companyName,
      role: "Member",
      status: rand() > 0.05 ? "Active" : "Deactivated",
      createdAt: tenant.createdAt,
    })
  }

  return users
}

let cachedUsers: SuperAdminUser[] | null = null

export function generateAllUsers(): SuperAdminUser[] {
  if (cachedUsers) return cachedUsers

  const tenants = getTenants()
  const allUsers: SuperAdminUser[] = []

  tenants.forEach((tenant, idx) => {
    const rand = seededRandom(idx * 1000 + 42)
    allUsers.push(...generateUsersForTenant(tenant, rand))
  })

  cachedUsers = allUsers
  return allUsers
}

// ------------------------------------------------------------------
// TEMPORARY MOCK-ONLY store functions — mutate the cached users array
// in-memory. Will be replaced by real Laravel API calls.
// ------------------------------------------------------------------

export function getUserById(id: string): SuperAdminUser | undefined {
  const users = generateAllUsers()
  return users.find((u) => u.id === id)
}

export function updateUserStatus(
  id: string,
  status: "Active" | "Deactivated"
): SuperAdminUser | undefined {
  const users = generateAllUsers()
  const user = users.find((u) => u.id === id)
  if (user) user.status = status
  return user
}
