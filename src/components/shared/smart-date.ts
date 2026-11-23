/**
 * Quick due-date presets shared by every task form.
 *
 * The Create Task sheet, the task detail page, the activity task editor and
 * the inline feed composer all offer the same five shortcuts, so the labels
 * and the date maths live here once instead of four times.
 */

export interface SmartDateOption {
  value: string
  label: string
}

export const SMART_DATE_OPTIONS: SmartDateOption[] = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "next_week", label: "Next week" },
  { value: "in_3_days", label: "In 3 business days" },
  { value: "next_month", label: "Next month" },
]

/** Resolve a preset into a `yyyy-MM-dd` date string. */
export function resolveSmartDate(value: string): string {
  const now = new Date()
  switch (value) {
    case "today":
      return now.toISOString().split("T")[0]
    case "tomorrow": {
      const d = new Date(now)
      d.setDate(d.getDate() + 1)
      return d.toISOString().split("T")[0]
    }
    case "next_week": {
      const d = new Date(now)
      d.setDate(d.getDate() + 7)
      return d.toISOString().split("T")[0]
    }
    case "in_3_days": {
      const d = new Date(now)
      let count = 0
      while (count < 3) {
        d.setDate(d.getDate() + 1)
        if (d.getDay() !== 0 && d.getDay() !== 6) count++
      }
      return d.toISOString().split("T")[0]
    }
    case "next_month": {
      const d = new Date(now)
      d.setMonth(d.getMonth() + 1)
      return d.toISOString().split("T")[0]
    }
    default:
      return value
  }
}
