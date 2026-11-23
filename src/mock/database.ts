// Local In-Memory Database - No localStorage, no Supabase
// Pure frontend data layer using module-level arrays
export interface MockEntity {
  id: string
  created_at: string
  updated_at: string
  workspace_id?: string | null
}

// In-memory store: entity name -> array of records
// Persists for the duration of the session (resets on page refresh)
const store: Map<string, any[]> = new Map()

// Seed flag to avoid double-seeding during the session
const seededEntities = new Set<string>()

function getCollection<T extends MockEntity>(entity: string): T[] {
  if (!store.has(entity)) {
    store.set(entity, [])
  }
  return store.get(entity) as T[]
}

function setCollection<T extends MockEntity>(entity: string, items: T[]): void {
  store.set(entity, items as any[])
}

export const mockDb = {
  /** Seed an entity with initial data (idempotent per session). */
  seed<T extends MockEntity>(entity: string, items: T[]): void {
    if (seededEntities.has(entity)) return
    // Replace existing collection with seed data
    setCollection(entity, items)
    seededEntities.add(entity)
  },

  /** Reset a single entity's collection to empty and clear seed flag. */
  clearEntity(entity: string): void {
    setCollection(entity, [])
    seededEntities.delete(entity)
  },

  getAll<T extends MockEntity>(entity: string): T[] {
    return getCollection<T>(entity).map(item => ({ ...item }))
  },

  getById<T extends MockEntity>(entity: string, id: string): T | null {
    const item = getCollection<T>(entity).find(item => item.id === id)
    return item ? { ...item } : null
  },

  create<T extends MockEntity>(entity: string, item: Omit<T, 'created_at' | 'updated_at'>): T {
    const items = getCollection<T>(entity)
    const now = new Date().toISOString()
    const newItem = {
      ...item,
      id: item.id || `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      created_at: now,
      updated_at: now
    } as T
    items.push(newItem)
    return { ...newItem }
  },

  update<T extends MockEntity>(entity: string, id: string, updates: Partial<T>): T | null {
    const items = getCollection<T>(entity)
    const index = items.findIndex(item => item.id === id)
    if (index === -1) return null

    const updatedItem = {
      ...items[index],
      ...updates,
      updated_at: new Date().toISOString()
    }
    items[index] = updatedItem
    return { ...updatedItem }
  },

  delete<T extends MockEntity>(entity: string, id: string): boolean {
    const items = getCollection<T>(entity)
    const filteredItems = items.filter(item => item.id !== id)
    if (filteredItems.length === items.length) return false
    setCollection(entity, filteredItems)
    return true
  },

  search<T extends MockEntity>(entity: string, query: string, fields: (keyof T)[]): T[] {
    const items = getCollection<T>(entity)
    const lowerQuery = query.toLowerCase()
    return items
      .filter(item =>
        fields.some(field => {
          const value = item[field]
          return value && String(value).toLowerCase().includes(lowerQuery)
        })
      )
      .map(item => ({ ...item }))
  },

  paginate<T extends MockEntity>(items: T[], page: number, limit: number): { data: T[]; meta: { total: number; page: number; limit: number } } {
    const start = (page - 1) * limit
    const end = start + limit
    return {
      data: items.slice(start, end).map(item => ({ ...item })),
      meta: {
        total: items.length,
        page,
        limit
      }
    }
  }
}
