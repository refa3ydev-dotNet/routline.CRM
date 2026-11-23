import { StatusBadge } from "@/components/shared/StatusBadge"

const TYPE_LABEL_MAP: Record<string, string> = {
  text: "Text",
  number: "Number",
  email: "Email",
  tel: "Phone",
  url: "URL",
  textarea: "Textarea",
  richtext: "Rich Text",
  select: "Dropdown",
  enumeration: "Dropdown",
  lifecycle: "Dropdown",
  date: "Date",
  toggle: "Toggle",
  checkbox: "Checkbox",
}

export function TypeBadge({ type }: { type?: string }) {
  if (!type) return null
  return (
    <StatusBadge variant="secondary" className="text-[10px] px-2 py-0.5" label={TYPE_LABEL_MAP[type] ?? "Text"} />
  )
}
