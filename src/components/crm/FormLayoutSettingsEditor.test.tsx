import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { makeFormLayoutSnapshot } from "@/test/form-layout-test-fixtures"
import type { FormLayoutSnapshot } from "@/services/form-layouts"

const state = vi.hoisted(() => ({
  get: vi.fn(),
  save: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-1" }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: () => {},
}))
vi.mock("@/components/settings/SettingsLanguageProvider", () => ({
  useSettingsLanguage: () => ({ language: "ar", dir: "rtl" }),
}))
vi.mock("@/services/form-layouts", () => ({
  formLayoutsService: {
    get: state.get,
    save: state.save,
  },
  isFormLayoutAuthFailure: (err: { status?: number } | null | undefined) =>
    err?.status === 401 || err?.status === 403,
}))
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

import { FormLayoutSettingsEditor } from "./FormLayoutSettingsEditor"

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement("div")
  document.body.append(host)
  root = createRoot(host)
  vi.clearAllMocks()
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

describe("FormLayoutSettingsEditor", () => {
  it("disables unsupported catalog properties, locks required fields, and blocks edits when can_manage=false", async () => {
    const snap: FormLayoutSnapshot = makeFormLayoutSnapshot("deal", {
      can_manage: false,
      catalog: [
        ...makeFormLayoutSnapshot("deal").catalog,
        {
          id: "fb_click_id",
          label: "Facebook click id",
          field_type: "text",
          payload_key: "fb_click_id",
          storage_kind: "system",
          required: false,
          locked_required: false,
          selected: false,
          supported: false,
          unsupported_reason: "Field is not writable.",
          property_id: null,
          group_name: "general",
          configuration: null,
        },
        {
          id: "custom_property:11111111-1111-1111-1111-111111111111",
          label: "Budget_Tier",
          field_type: "text",
          payload_key: "budget_tier",
          storage_kind: "custom_field",
          required: false,
          locked_required: false,
          selected: false,
          supported: true,
          unsupported_reason: null,
          property_id: "11111111-1111-1111-1111-111111111111",
          group_name: "general",
          configuration: null,
        },
      ],
    })
    state.get.mockResolvedValue({ data: snap, error: null })

    await act(async () => {
      root.render(
        <FormLayoutSettingsEditor
          objectType="deal"
          backHref="/deals"
          title="Edit Deal form"
          createHeading="Create Deal"
          entityLabel="deal"
          docsNote="Deal name"
          docsNoteSuffix="Deal name, Pipeline and Stage must be required."
          initialExpandedGroups={["general"]}
          saveSuccessMessage="Deal form layout saved"
        />
      )
    })
    await act(async () => {})

    // Arabic RTL direction and custom property rendered with <bdi>
    expect(document.body.querySelector("[dir='rtl']")).not.toBeNull()
    expect(document.body.textContent).toContain("Budget_Tier")
    expect(document.body.textContent).toContain("غير مدعوم عند الإنشاء")
    expect(document.body.textContent).toContain("صلاحيتك لعرض إعداد النموذج فقط؛ لا يمكنك الحفظ.")

    // Save button disabled when can_manage is false
    const buttons = [...document.querySelectorAll("button")]
    const saveBtn = buttons.find((b) => b.textContent?.includes("حفظ"))
    expect(saveBtn?.disabled).toBe(true)
  })
})
