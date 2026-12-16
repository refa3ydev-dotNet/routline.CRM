// @vitest-environment jsdom
import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  createNote: vi.fn(),
  createActivity: vi.fn(),
  createTask: vi.fn(),
  listProfiles: vi.fn(),
}))

vi.mock("@/services/notes", () => ({
  notesService: { create: (...args: unknown[]) => mocks.createNote(...args) },
}))
vi.mock("@/services/activities", () => ({
  activitiesService: { create: (...args: unknown[]) => mocks.createActivity(...args) },
}))
vi.mock("@/services/tasks", () => ({
  tasksService: { create: (...args: unknown[]) => mocks.createTask(...args) },
}))
vi.mock("@/services/auth", () => ({
  authService: { listProfiles: (...args: unknown[]) => mocks.listProfiles(...args) },
}))
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ workspaceId: "ws-1", user: { id: "user-1" }, loading: false }),
}))
vi.mock("@/hooks/use-realtime-records", () => ({
  useRealtimeRecords: () => {},
}))
vi.mock("@/services/form-layouts", async () => {
  const { makeFormLayoutSnapshot } = await import("@/test/form-layout-test-fixtures")
  return {
    formLayoutsService: {
      get: async () => ({ data: makeFormLayoutSnapshot("task"), error: null }),
    },
    isFormLayoutAuthFailure: () => false,
  }
})
vi.mock("@/components/settings/SettingsLanguageProvider", () => ({
  useSettingsLanguage: () => ({ language: "ar", dir: "rtl" }),
}))
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock("@/components/editor/tiptap-editor", () => ({
  sanitizeRichText: (html: string) => html,
  TiptapEditor: ({
    content,
    onChange,
    placeholder,
  }: {
    content: string
    onChange: (v: string) => void
    placeholder?: string
  }) => (
    <textarea
      data-testid="mock-tiptap"
      placeholder={placeholder}
      value={content}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))
vi.mock("next/dynamic", () => ({
  default: () => {
    const MockDynamicEditor = ({
      content,
      onChange,
      placeholder,
    }: {
      content: string
      onChange: (v: string) => void
      placeholder?: string
    }) => (
      <textarea
        data-testid="mock-tiptap"
        placeholder={placeholder}
        value={content}
        onChange={(e) => onChange(e.target.value)}
      />
    )
    return MockDynamicEditor
  },
}))

import { NoteEditorSheet } from "./NoteEditorSheet"
import { TaskEditorSheet } from "./TaskEditorSheet"
import { CallEditorSheet } from "./CallEditorSheet"

const ENGLISH_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
  input.dispatchEvent(new Event("change", { bubbles: true }))
}

function collectUiStrings(root: ParentNode): string {
  const parts: string[] = [root.textContent ?? ""]
  const elements = root.querySelectorAll("*")
  for (const el of elements) {
    for (const attr of ["placeholder", "aria-label", "title"]) {
      const val = el.getAttribute(attr)
      if (val) parts.push(val)
    }
  }
  return parts.join(" | ")
}

describe("Activity editors Arabic localization (company context)", () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: () => ({
        matches: false,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
      }),
    })
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    mocks.createNote.mockReset()
    mocks.createActivity.mockReset()
    mocks.createTask.mockReset()
    mocks.listProfiles.mockReset()
    mocks.listProfiles.mockResolvedValue({ data: [] })

    host = document.createElement("div")
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    host.remove()
  })

  it("renders NoteEditorSheet fully in Arabic RTL with no known English system strings", async () => {
    await act(async () => {
      root.render(
        <NoteEditorSheet
          open
          onClose={vi.fn()}
          onSaved={vi.fn()}
          entityType="company"
          entityId="comp-1"
          workspaceId="ws-1"
          language="ar"
          dir="rtl"
        />
      )
    })

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute("dir")).toBe("rtl")
    expect(dialog.getAttribute("lang")).toBe("ar")

    // Trigger empty validation message
    const submitBtn = Array.from(dialog.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("إنشاء ملاحظة")
    ) as HTMLButtonElement
    expect(submitBtn).toBeTruthy()
    await act(async () => {
      submitBtn.click()
    })

    const allStrings = collectUiStrings(dialog)
    expect(allStrings).toContain("ملاحظة")
    expect(allStrings).toContain("الشركة")
    expect(allStrings).toContain("ابدأ الكتابة لترك ملاحظة...")
    expect(allStrings).toContain("محتوى الملاحظة مطلوب")
    expect(allStrings).toContain("إنشاء ملاحظة")
    expect(allStrings).toContain("مرتبطة بسجل واحد")
    expect(allStrings).toContain("خلال 3 أيام عمل")
    expect(allStrings).toContain("إغلاق")

    for (const forbidden of [
      "Create note",
      "Note content is required",
      "Start typing to leave a note",
      "Associated with 1 record",
      "In 3 business days",
      "task to follow up",
      "Create a",
      "GMT+2",
      "Close",
      ...ENGLISH_MONTHS,
    ]) {
      expect(allStrings, `unexpected English string: ${forbidden}`).not.toContain(forbidden)
    }
  })

  it("renders TaskEditorSheet fully in Arabic RTL including date picker and validation", async () => {
    await act(async () => {
      root.render(
        <TaskEditorSheet
          open
          onClose={vi.fn()}
          onSaved={vi.fn()}
          entityType="company"
          entityId="comp-1"
          workspaceId="ws-1"
          language="ar"
          dir="rtl"
        />
      )
    })
    await act(async () => {})

    const panel = document.body.querySelector('[dir="rtl"][lang="ar"]') as HTMLElement
    expect(panel).not.toBeNull()

    // Trigger required title validation
    const createBtn = Array.from(panel.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "إنشاء"
    ) as HTMLButtonElement
    expect(createBtn).toBeTruthy()
    await act(async () => {
      createBtn.click()
    })

    // Open the DateTimePicker calendar popover and verify RTL + localized calendar
    const dateBtn = panel.querySelector('[role="button"][aria-label="تاريخ الاستحقاق"]') as HTMLElement
    expect(dateBtn).not.toBeNull()
    await act(async () => {
      dateBtn.click()
    })
    const calendarPopover = document.body.querySelector('[data-slot="popover-content"]') as HTMLElement
    expect(calendarPopover).not.toBeNull()
    expect(calendarPopover.getAttribute("dir")).toBe("rtl")

    const allStrings = collectUiStrings(panel) + " | " + collectUiStrings(calendarPopover)
    expect(allStrings).toContain("مهمة")
    expect(allStrings).toContain("عنوان المهمة")
    expect(allStrings).toContain("عنوان المهمة مطلوب")
    expect(allStrings).toContain("نوع المهمة")
    expect(allStrings).toContain("الأولوية")
    expect(allStrings).toContain("مُعيّن إلى")
    expect(allStrings).toContain("تاريخ الاستحقاق")
    expect(allStrings).toContain("الوقت")
    expect(allStrings).toContain("توسيع")
    expect(allStrings).toContain("إغلاق")
    expect(allStrings).toContain("مرتبطة بسجل واحد")
    expect(allStrings).toContain("الشركة")

    for (const forbidden of [
      "Task Title",
      "Task title is required",
      "Enter your task",
      "Assigned To",
      "Task Type",
      "Due date",
      "Associated with 1 record",
      "Expand",
      "Collapse",
      "Close",
      "mm/dd/yyyy",
      ...ENGLISH_MONTHS,
    ]) {
      expect(allStrings, `unexpected English string: ${forbidden}`).not.toContain(forbidden)
    }
    expect(panel.querySelector('[aria-label="Time"]')).toBeNull()
  })

  it("renders CallEditorSheet fully in Arabic RTL including date picker and validation", async () => {
    await act(async () => {
      root.render(
        <CallEditorSheet
          open
          onClose={vi.fn()}
          onSaved={vi.fn()}
          entityType="company"
          entityId="comp-1"
          workspaceId="ws-1"
          language="ar"
          dir="rtl"
        />
      )
    })

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute("dir")).toBe("rtl")
    expect(dialog.getAttribute("lang")).toBe("ar")

    // Trigger validation messages
    const durationInput = dialog.querySelector("#call-editor-duration") as HTMLInputElement
    const phoneInput = dialog.querySelector("#call-editor-phone") as HTMLInputElement
    await act(async () => {
      setInputValue(durationInput, "abc")
      setInputValue(phoneInput, "!!!")
    })

    const submitBtn = Array.from(dialog.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "تسجيل مكالمة"
    ) as HTMLButtonElement
    expect(submitBtn).toBeTruthy()
    await act(async () => {
      submitBtn.click()
    })

    // Open date picker popover
    const dateBtn = dialog.querySelector('[role="button"][aria-label="تاريخ ووقت المكالمة"]') as HTMLElement
    expect(dateBtn).not.toBeNull()
    await act(async () => {
      dateBtn.click()
    })
    const calendarPopover = document.body.querySelector('[data-slot="popover-content"]') as HTMLElement
    expect(calendarPopover).not.toBeNull()
    expect(calendarPopover.getAttribute("dir")).toBe("rtl")

    const allStrings = collectUiStrings(dialog) + " | " + collectUiStrings(calendarPopover)
    expect(allStrings).toContain("تسجيل مكالمة")
    expect(allStrings).toContain("اتجاه المكالمة")
    expect(allStrings).toContain("نتيجة المكالمة")
    expect(allStrings).toContain("تاريخ ووقت المكالمة")
    expect(allStrings).toContain("مدة المكالمة")
    expect(allStrings).toContain("رقم الهاتف")
    expect(allStrings).toContain("عنوان المكالمة")
    expect(allStrings).toContain("ملاحظات المكالمة")
    expect(allStrings).toContain("إلغاء")
    expect(allStrings).toContain("إغلاق")
    expect(allStrings).toContain("الوقت")
    expect(allStrings).toContain("مثال: 05:30")
    expect(allStrings).toContain("أدخل المدة بصيغة MM:SS أو بالثواني")
    expect(allStrings).toContain("أدخل رقم هاتف صالحًا")

    for (const forbidden of [
      "Log a call",
      "Call direction",
      "Call outcome",
      "Call date & time",
      "Call duration",
      "Phone number",
      "Call title",
      "Call notes",
      "Select date & time",
      "e.g. 05:30",
      "Cancel",
      "Close",
      "Enter duration",
      "Enter a valid",
      "mm/dd/yyyy",
      ...ENGLISH_MONTHS,
    ]) {
      expect(allStrings, `unexpected English string: ${forbidden}`).not.toContain(forbidden)
    }
    expect(dialog.querySelector('[aria-label="Time"]')).toBeNull()
  })
})
