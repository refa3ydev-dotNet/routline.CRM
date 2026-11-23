import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { httpApi, resetApiSession, setApiWorkspace } from "@/lib/http-api"

vi.mock("@/lib/api", async () => ({ api: (await import("@/lib/http-api")).httpApi }))

import { tasksService } from "@/services/tasks"
import type { TaskRecord } from "@/lib/types/crm"

let sentHeaders: Headers | null = null
let sentMethod: string | null = null
let sentBody: string | null = null
let requestedUrl: string | null = null

const sampleTask: TaskRecord = {
  id: "task-1",
  workspace_id: "ws-1",
  type: "task",
  title: "Follow up contract",
  description: "<p>Call client</p>",
  task_type: "follow_up",
  task_subtype: "follow_up",
  priority: "high",
  task_priority: "high",
  queue: "sales",
  task_queue: "sales",
  reminder: "15_min",
  task_reminder: "15_min",
  repeat: false,
  task_repeat: false,
  due_date: "2026-11-20",
  due_time: "09:30 AM",
  due_at: "2026-11-20T07:30:00Z",
  completed: false,
  completed_at: null,
  owner_id: "member-1",
  contact_id: null,
  company_id: null,
  deal_id: null,
  owner: { id: "member-1", first_name: "Nadia", last_name: "Hassan", role: "admin", created_at: "2026-11-01T00:00:00Z" },
  contact: null,
  company: null,
  deal: null,
  custom_fields: {},
  created_at: "2026-11-10T00:00:00Z",
  updated_at: "2026-11-10T00:00:00Z",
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
      if (sentMethod === "GET" && path.endsWith("/tasks")) {
        return Response.json({
          data: [sampleTask],
          meta: {
            page: 1,
            limit: 25,
            total: 1,
            view_total: 1,
            workspace_total: 1,
            counts: { all: 1, my: 1, overdue: 0, upcoming: 1, completed: 0, unassigned: 0, duplicates: 0 },
            workspace_today: "2026-11-13",
          },
        })
      }
      if (sentMethod === "GET" && path.endsWith("/tasks/filter-fields")) {
        return Response.json({
          data: {
            fields: [
              { key: "title", label: "Title", group: "Details", type: "text", operators: ["contains"], available: true, reason: null },
            ],
            queues: ["general", "support", "sales"],
            date_presets: ["today", "this_week"],
            time_zone: "UTC",
          },
        })
      }
      if (sentMethod === "GET" && path.includes("/tasks/task-1")) {
        return Response.json({ data: sampleTask })
      }
      if (sentMethod === "POST" && path.endsWith("/tasks")) {
        return Response.json({ data: sampleTask }, { status: 201 })
      }
      if (sentMethod === "PATCH" && path.includes("/tasks/task-1")) {
        return Response.json({ data: { ...sampleTask, completed: true, version: "BBBBBBBBBBB=" } })
      }
      if (sentMethod === "DELETE" && path.includes("/tasks/task-1")) {
        return new Response(null, { status: 204 })
      }
      if (sentMethod === "POST" && path.endsWith("/tasks/search")) {
        return Response.json({
          data: [sampleTask],
          meta: { page: 1, limit: 25, total: 1, view_total: 1, workspace_total: 1, counts: { all: 1, my: 1, overdue: 0, upcoming: 1, completed: 0, unassigned: 0, duplicates: 0 } },
        })
      }
      if (sentMethod === "POST" && path.endsWith("/tasks/bulk")) {
        return Response.json({ data: { succeeded: 1, failed: 0, results: [{ id: "task-1", ok: true }] } })
      }
      if (sentMethod === "POST" && path.endsWith("/tasks/export")) {
        return Response.json({
          data: { file_name: "tasks.csv", csv: "title,priority\nFollow up contract,high", count: 1 },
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

it("lists tasks and passes server pagination, sort, base_view, and filters", async () => {
  const result = await tasksService.getAll(
    {
      search: "Follow up",
      baseView: "overdue",
      taskTypes: ["follow_up"],
      priorities: ["high"],
      queues: ["sales"],
      ownerIds: ["member-1"],
    },
    { page: 2, limit: 15, sortBy: "due_date", sortDir: "asc" }
  )

  expect(result.data).toHaveLength(1)
  expect(result.data[0].title).toBe("Follow up contract")
  expect(result.meta.counts?.upcoming).toBe(1)
  expect(requestedUrl).toContain("q=Follow+up")
  expect(requestedUrl).toContain("base_view=overdue")
  expect(requestedUrl).toContain("task_type=follow_up")
  expect(requestedUrl).toContain("priority=high")
  expect(requestedUrl).toContain("queue=sales")
  expect(requestedUrl).toContain("owner_ids=member-1")
  expect(requestedUrl).toContain("page=2")
  expect(requestedUrl).toContain("limit=15")
  expect(requestedUrl).toContain("sort_by=due_date")
  expect(requestedUrl).toContain("sort_dir=asc")
})

it("fetches single task and filter metadata", async () => {
  const single = await tasksService.getById("task-1")
  expect(single.data?.id).toBe("task-1")
  expect(single.error).toBeNull()

  const meta = await tasksService.filterFields()
  expect(meta.queues).toContain("sales")
})

it("creates task and parses canonical response", async () => {
  const res = await tasksService.create({ title: "New Task", task_type: "call", priority: "high" })
  expect(res.data?.id).toBe("task-1")
  expect(sentMethod).toBe("POST")
  expect(sentBody).toContain("New Task")
})

it("updates and deletes task with optimistic concurrency If-Match", async () => {
  const updated = await tasksService.update("task-1", { completed: true }, "AAAAAAAAAAA=")
  expect(updated.data?.completed).toBe(true)
  expect(updated.data?.version).toBe("BBBBBBBBBBB=")
  expect(sentHeaders?.get("If-Match")).toBe('"AAAAAAAAAAA="')

  const deleted = await tasksService.delete("task-1", "BBBBBBBBBBB=")
  expect(deleted.error).toBeNull()
  expect(sentMethod).toBe("DELETE")
  expect(sentHeaders?.get("If-Match")).toBe('"BBBBBBBBBBB="')
})

it("performs advanced search, bulk operations with versions, and CSV export", async () => {
  const searchRes = await tasksService.advancedSearch({
    filter: { logic: "and", conditions: [{ field: "priority", op: "equals", value: "high" }] },
  })
  expect(searchRes.data).toHaveLength(1)

  const bulkRes = await tasksService.bulk("complete", ["task-1"], {
    completed: true,
    versions: { "task-1": "AAAAAAAAAAA=" },
  })
  expect(bulkRes.data?.succeeded).toBe(1)
  expect(sentBody).toContain('"action":"complete"')
  expect(sentBody).toContain('"\\"AAAAAAAAAAA=\\""')

  const exportRes = await tasksService.export(
    { priorities: ["high"] },
    { scope: "filtered", columns: ["title", "priority"] }
  )
  expect(exportRes.data?.csv).toContain("Follow up contract")
  expect(exportRes.data?.count).toBe(1)
})
