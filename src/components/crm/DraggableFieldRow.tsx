"use client"

import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVertical, Trash2, Star } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { FormFieldInput } from "./FormFieldInput"
import { TypeBadge } from "./TypeBadge"
import { displayText, type CrmDisplayProps } from "@/lib/application-i18n"

interface DraggableFieldRowProps extends CrmDisplayProps {
  prop: {
    id: string
    label: string
    required?: boolean
    locked_required?: boolean
    supported?: boolean
    unsupported_reason?: string | null
    type?: string
  }
  index: number
  disabled?: boolean
  toggleRequired: (id: string) => void
  toggleProperty: (id: string) => void
}

export function DraggableFieldRow({ prop, toggleRequired, toggleProperty, disabled = false, language }: DraggableFieldRowProps) {
  const text = (value: string) => displayText({ language }, value)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: prop.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative transition-all duration-200",
        isDragging && "z-50 opacity-50"
      )}
    >
      <div className="space-y-2.5 transition-all duration-200">
        <div className="flex items-center gap-2">
          <div
            {...attributes}
            {...listeners}
            className="opacity-0 group-hover:opacity-100 transition-opacity absolute -start-8 top-10 p-1.5 hover:bg-muted rounded-sm cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4 text-muted-foreground/60" />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[13px] font-bold text-foreground uppercase tracking-wider">
              {text(prop.label)}
              {prop.required && <span className="text-primary ms-1">*</span>}
            </label>
            <TypeBadge type={prop.type} />
            {prop.supported === false && (
              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                ({text("Unsupported on create")})
              </span>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <FormFieldInput type={prop.type} />
        </div>
      </div>

      {/* Field Actions Overlay */}
      {!disabled && (
        <div className="absolute end-0 -top-5 opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center bg-background border border-border rounded-xs shadow-[var(--shadow-drag)] overflow-hidden z-20">
          <Button
            variant="ghost"
            size="icon"
            disabled={Boolean(prop.locked_required && prop.required)}
            onClick={() => toggleRequired(prop.id)}
            title={prop.required ? text("Required") : text("Mark as required")}
            className={prop.required ? "text-primary" : "text-muted-foreground/60 hover:text-foreground hover:bg-accent"}
          >
            {prop.required ? <Star className="h-3 w-3 fill-current" /> : <Star className="h-3 w-3" />}
          </Button>
          {!prop.required && !prop.locked_required && (
            <>
              <div className="w-[1px] h-4 bg-border" />
              <Button
                variant="ghost"
                size="icon"
                title={text("Remove from form")}
                onClick={() => toggleProperty(prop.id)}
                className="text-muted-foreground/60 hover:text-primary hover:bg-accent"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
