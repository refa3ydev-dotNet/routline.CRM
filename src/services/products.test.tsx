import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { httpApi, resetApiSession, setApiWorkspace } from "@/lib/http-api"

vi.mock("@/lib/api", async () => ({ api: (await import("@/lib/http-api")).httpApi }))

import { productsService } from "@/services/products"
import type { Product } from "@/lib/types/crm"

let sentHeaders: Headers | null = null
let sentMethod: string | null = null
let sentBody: string | null = null
let requestedUrl: string | null = null

const sampleProduct: Product = {
  id: "prod-1",
  workspace_id: "ws-1",
  name: "Routine Pro",
  sku: "ROUTINE-PRO",
  product_description: "Pro subscription",
  unit_price: 99.0,
  unit_cost: 20.0,
  margin: 79.0,
  currency: "USD",
  status: "active",
  product_type: "Subscription",
  product_folder: "Software",
  billing_frequency: "Monthly",
  url: "https://routine.app",
  owner_id: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  version: "AAAAAAAAAAA=",
}

beforeEach(async () => {
  sentHeaders = null
  sentMethod = null
  sentBody = null
  requestedUrl = null

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL, init: RequestInit = {}) => {
      requestedUrl = String(url)
      sentMethod = init.method || "GET"
      sentHeaders = new Headers(init.headers)
      sentBody = init.body ? String(init.body) : null

      const path = new URL(String(url), "http://localhost").pathname

      if (path.endsWith("/auth/csrf")) {
        return Response.json({ data: { token: "test-csrf" } })
      }
      if (path.endsWith("/auth/login")) {
        return Response.json({
          data: { access_token: "test-token", expires_at: "2099-01-01T00:00:00Z", token_type: "Bearer" },
        })
      }
      if (sentMethod === "GET" && path.endsWith("/products")) {
        return Response.json({
          data: [sampleProduct],
          meta: {
            page: 1,
            limit: 25,
            total: 1,
            view_total: 1,
            workspace_total: 1,
            counts: { all: 1, active: 1, archived: 0, no_sku: 0, duplicates: 0 },
            workspace_today: "2026-11-11",
          },
        })
      }
      if (sentMethod === "GET" && path.endsWith("/products/search")) {
        return Response.json({
          data: [{ id: sampleProduct.id, name: sampleProduct.name, sku: sampleProduct.sku, unit_price: sampleProduct.unit_price, currency: "USD", status: "active" }],
          meta: { total: 1 },
        })
      }
      if (sentMethod === "GET" && path.includes("/products/prod-1")) {
        return Response.json({ data: sampleProduct })
      }
      if (sentMethod === "POST" && path.endsWith("/products")) {
        return Response.json({ data: sampleProduct }, { status: 201 })
      }
      if (sentMethod === "PATCH" && path.includes("/products/prod-1")) {
        return Response.json({ data: { ...sampleProduct, name: "Updated Name", version: "BBBBBBBBBBB=" } })
      }
      if (sentMethod === "DELETE" && path.includes("/products/prod-1")) {
        return new Response(null, { status: 204 })
      }
      if (sentMethod === "POST" && path.endsWith("/products/bulk")) {
        return Response.json({ data: { succeeded: 1, failed: 0, results: [{ id: "prod-1", ok: true }] } })
      }
      if (sentMethod === "POST" && path.endsWith("/products/export")) {
        return Response.json({
          data: { file_name: "products.csv", csv: "name,sku\nRoutine Pro,ROUTINE-PRO", count: 1 },
        })
      }

      return Response.json({ message: "Not found" }, { status: 404 })
    })
  )

  setApiWorkspace("ws-1")
  await httpApi.post("/auth/login", {})
})

afterEach(() => {
  resetApiSession()
  vi.unstubAllGlobals()
})

it("lists products and passes server pagination, sort, and filters", async () => {
  const result = await productsService.getAll(
    {
      search: "Routine",
      statuses: ["active"],
      productFolders: ["Software"],
      priceMin: 50,
      priceMax: 150,
    },
    { page: 2, limit: 10, sortBy: "unit_price", sortDir: "asc" }
  )

  expect(result.data).toHaveLength(1)
  expect(result.data[0].name).toBe("Routine Pro")
  expect(result.meta.counts?.active).toBe(1)
  expect(requestedUrl).toContain("q=Routine")
  expect(requestedUrl).toContain("page=2")
  expect(requestedUrl).toContain("limit=10")
  expect(requestedUrl).toContain("sort_by=unit_price")
  expect(requestedUrl).toContain("sort_dir=asc")
})

it("searches products via quick search", async () => {
  const result = await productsService.search("Routine", "active", 10)
  expect(result.data).toHaveLength(1)
  expect(result.data?.[0].sku).toBe("ROUTINE-PRO")
  expect(requestedUrl).toContain("q=Routine")
  expect(requestedUrl).toContain("status=active")
})

it("fetches single product by ID", async () => {
  const result = await productsService.getById("prod-1")
  expect(result.data?.id).toBe("prod-1")
  expect(result.error).toBeNull()
})

it("creates product and parses response", async () => {
  const result = await productsService.create({ name: "New Product", unit_price: 49.99 })
  expect(result.data?.id).toBe("prod-1")
  expect(sentMethod).toBe("POST")
  expect(sentBody).toContain("New Product")
})

it("updates product with optimistic concurrency If-Match", async () => {
  const result = await productsService.update("prod-1", { name: "Updated Name" }, "AAAAAAAAAAA=")
  expect(result.data?.version).toBe("BBBBBBBBBBB=")
  expect(sentHeaders?.get("If-Match")).toBe('"AAAAAAAAAAA="')
})

it("deletes product sending If-Match", async () => {
  const result = await productsService.delete("prod-1", "AAAAAAAAAAA=")
  expect(result.error).toBeNull()
  expect(sentMethod).toBe("DELETE")
  expect(sentHeaders?.get("If-Match")).toBe('"AAAAAAAAAAA="')
})

it("performs bulk operations (delete and update)", async () => {
  const deleteRes = await productsService.bulk("delete", ["prod-1"])
  expect(deleteRes.data?.succeeded).toBe(1)
  expect(sentBody).toContain('"action":"delete"')

  const updateRes = await productsService.bulk("update", ["prod-1"], { fields: { status: "archived" } })
  expect(updateRes.data?.succeeded).toBe(1)
  expect(sentBody).toContain('"action":"update"')
})

it("exports products and receives CSV result", async () => {
  const res = await productsService.export(
    { statuses: ["active"] },
    { scope: "filtered", columns: ["name", "sku"] }
  )
  expect(res.data?.csv).toContain("Routine Pro")
  expect(res.data?.count).toBe(1)
})
