import * as React from "react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { DatePicker } from "@/components/shared/date-picker"

const INPUT_CLASS = "h-[42px] w-full rounded-xs border border-border bg-background px-4 transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 group-hover:border-border"

export function FormFieldInput({ type }: { type?: string }) {
  if (type === "textarea" || type === "richtext") {
    return <Textarea className="min-h-[42px] w-full resize-none rounded-xs border border-border bg-background px-4 py-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 group-hover:border-border" />
  }

  if (type === "select" || type === "enumeration" || type === "lifecycle") {
    return (
      <Select>
        <SelectTrigger className="h-[42px] w-full rounded-xs border border-border bg-background px-4 transition-all group-hover:border-border">
          <SelectValue placeholder="Select option" />
        </SelectTrigger>
        <SelectContent position="popper" sideOffset={4} align="start" className="min-w-[200px]">
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
        </SelectContent>
      </Select>
    )
  }

  if (type === "checkbox") {
    return (
      <div className="h-[42px] flex items-center">
        <Checkbox className="h-4 w-4" />
      </div>
    )
  }

  if (type === "toggle") {
    return (
      <div className="h-[42px] flex items-center">
        <Switch />
      </div>
    )
  }

  if (type === "date") {
    return <DatePicker className={INPUT_CLASS} />
  }

  if (type === "number") {
    return <Input type="number" className={INPUT_CLASS} />
  }

  if (type === "email") {
    return <Input type="email" className={INPUT_CLASS} />
  }

  if (type === "tel") {
    return <Input type="tel" className={INPUT_CLASS} />
  }

  if (type === "url") {
    return <Input type="url" className={INPUT_CLASS} />
  }

  return <Input className={INPUT_CLASS} />
}
