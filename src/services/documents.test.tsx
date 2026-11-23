import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { httpApi, resetApiSession, setApiWorkspace } from "@/lib/http-api"

vi.mock("@/lib/api", async () => ({ api: (await import("@/lib/http-api")).httpApi }))

import { documentsService } from "@/services/documents"
import type { Document } from "@/lib/types/crm"

const bulkDoc = (id: string, name: string, version: string): Document => ({
  id,
  name,
  type: "General",
  size: 10,
  url: "",
  views_count: 0,
  links_count: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  version,
})

let sentTag: string | null
let folderReads: number
const row = (version: string) => ({
  id: "record-a",
  name: "Document",
  document_type: null,
  size: 10,
  version,
  links: [],
})

beforeEach(async () => {
  sentTag = null
  folderReads = 0
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL, init: RequestInit = {}) => {
      const path = new URL(String(url), "http://localhost").pathname
      if (path.endsWith("/auth/csrf")) return Response.json({ data: { token: "test-csrf" } })
      if (path.endsWith("/auth/login")) {
        return Response.json({
          data: { access_token: "test-token", expires_at: "2099-01-01T00:00:00Z", token_type: "Bearer" },
        })
      }
      if (init.method === "GET" && path.endsWith("/documents")) {
        return Response.json({ data: [row("AAAAAAAAAAA=")], meta: { total: 1 } })
      }
      if (init.method === "GET" && path.endsWith("/document-folders")) {
        return Response.json({ data: [row(++folderReads === 1 ? "AAAAAAAAAAA=" : "BBBBBBBBBBB=")] })
      }
      if (init.method === "GET") return Response.json({ data: row("BBBBBBBBBBB=") })
      sentTag = new Headers(init.headers).get("If-Match")
      return Response.json({ data: row("CCCCCCCCCCC=") })
    })
  )
  setApiWorkspace("workspace-a")
  expect((await httpApi.post("/auth/login", {})).error).toBeNull()
})

afterEach(() => {
  resetApiSession()
  vi.unstubAllGlobals()
})

it.each(["document update", "document delete", "folder rename"])(
  "preserves the displayed revision for %s after a later read",
  async (action) => {
    if (action === "folder rename") {
      await documentsService.getFolders()
      await documentsService.getFolders()
      await documentsService.updateFolder("record-a", "My old draft", { ifMatch: '"AAAAAAAAAAA="' })
    } else {
      const displayed = (await documentsService.getAll()).data[0]
      await documentsService.getById(displayed.id)
      if (action === "document update") {
        await documentsService.update(displayed.id, { name: "My old draft" }, { ifMatch: '"' + displayed.version + '"' })
      } else {
        await documentsService.delete(displayed.id, { ifMatch: '"' + displayed.version + '"' })
      }
    }
    expect(sentTag).toBe('"AAAAAAAAAAA="')
  }
)

it("preserves no type rather than inventing the General type", async () => {
  const document = (await documentsService.getAll()).data[0]
  expect(document.document_type).toBeNull()
  expect(document.type).not.toBe("General")
})

it("rejects a missing explicit revision even if the transport cached a newer tag", async () => {
  await documentsService.getById("record-a")
  const response = await documentsService.update("record-a", { name: "Old draft" }, { ifMatch: undefined })
  expect(response.error).toMatchObject({ status: 428, code: "version_required" })
  expect(sentTag).toBeNull()
})

it("sends bulk updates with quoted versions and returns per-record results", async () => {
  let capturedBody: Record<string, unknown> | null = null
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL, init: RequestInit = {}) => {
      const path = new URL(String(url), "http://localhost").pathname
      if (path.endsWith("/documents/bulk")) {
        capturedBody = JSON.parse(String(init.body))
        return Response.json({
          data: {
            results: [
              { id: "doc-1", ok: true, code: null },
              { id: "doc-2", ok: false, code: "version_conflict" },
            ],
            succeeded: 1,
            failed: 1,
          },
        })
      }
      return Response.json({ data: [] })
    })
  )

  const response = await documentsService.bulk(
    "update",
    [bulkDoc("doc-1", "A.pdf", "REV-1"), bulkDoc("doc-2", "B.pdf", "REV-2")],
    { fields: { folder_id: "folder-9", document_type: "Contract" } }
  )

  expect(capturedBody).toEqual({
    action: "update",
    ids: ["doc-1", "doc-2"],
    versions: { "doc-1": '"REV-1"', "doc-2": '"REV-2"' },
    fields: { folder_id: "folder-9", document_type: "Contract" },
  })
  expect(response.error).toBeNull()
  expect(response.data).toEqual({
    results: [
      { id: "doc-1", ok: true, code: null },
      { id: "doc-2", ok: false, code: "version_conflict" },
    ],
    succeeded: 1,
    failed: 1,
  })
})

it("propagates server errors from POST /documents/bulk cleanly", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ title: "You do not have permission.", code: "permission_denied" }, { status: 403 })
    )
  )

  const response = await documentsService.bulk("delete", [
    bulkDoc("doc-1", "A.pdf", "REV-1"),
  ])

  expect(response.data).toBeNull()
  expect(response.error).toMatchObject({
    status: 403,
    code: "permission_denied",
    message: "You do not have permission.",
  })
})
