"use client"

import type { DisplayStyle } from "@/hooks/use-object-config"
import { useLifecycleStages } from "@/hooks/use-lifecycle-stages"
import { ObjectType } from "@/lib/default-object-configs"
import { cn } from "@/lib/utils"
import { StatusBadge } from "@/components/shared/StatusBadge"
import { displayText } from "@/lib/application-i18n"
import {
  User, ArrowRight, Megaphone, Target, TrendingUp,
  Crown, Heart, HelpCircle, CheckCircle2, Star
} from "lucide-react"

const LIFECYCLE_ICONS: Record<string, React.ComponentType<any>> = {
  subscriber: User,
  lead: ArrowRight,
  marketing_qualified_lead: Megaphone,
  sales_qualified_lead: Target,
  opportunity: TrendingUp,
  customer: Crown,
  evangelist: Heart,
  other: HelpCircle,
}

const LIFECYCLE_DESCRIPTIONS: Record<string, string> = {
  subscriber: "Subscribed to newsletters and updates.",
  lead: "New potential customer identified.",
  marketing_qualified_lead: "Meets marketing criteria for outreach.",
  sales_qualified_lead: "Ready for sales engagement.",
  opportunity: "Active sales opportunity in pipeline.",
  customer: "Paying customer with active account.",
  evangelist: "Brand advocate promoting your product.",
  other: "Uncategorized lifecycle stage.",
}

interface LifecycleBadgeProps {
  stageId: string | null | undefined
  objectType: ObjectType
  displayStyle?: DisplayStyle
  className?: string
  /** Language for the badge's own words ("Unset"); the stage name belongs to the workspace. */
  language?: string
}

export function LifecycleBadge({ stageId, objectType, displayStyle: displayStyleProp, className, language }: LifecycleBadgeProps) {
  const text = (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params)
  // Read through the CRM lookup so a member who may read the record does not need the
  // Objects settings grant just to see a coloured stage badge.
  const hook = useLifecycleStages(objectType)
  const displayStyle = displayStyleProp ?? hook.displayStyle
  const stages = hook.stages

  if (!stageId) {
    if (displayStyle === 'alert') {
      return (
        <StatusBadge
          displayStyle="alert"
          label={text("Unset")}
          description={text("No lifecycle stage assigned.")}
          icon={<HelpCircle className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />}
          className={className}
        />
      )
    }
    return <StatusBadge displayStyle="no_color" label={text("Unset")} className={cn("text-[11px] font-medium text-muted-foreground bg-muted px-2.5 py-[3px] rounded-full border border-border", className)} />
  }

  const stage = stages.find(
    s => s.id === stageId || s.name.toLowerCase() === stageId.toLowerCase()
  )

  if (!stage) {
    return <StatusBadge displayStyle="no_color" label={stageId.replace(/_/g, ' ')} className={cn("text-sm", className)} />
  }

  if (displayStyle === 'no_color') {
    return <StatusBadge displayStyle="no_color" label={stage.name} className={cn("text-sm", className)} />
  }

  if (displayStyle === 'colored_dot') {
    return (
      <StatusBadge
        displayStyle="colored_dot"
        color={stage.color}
        label={stage.name}
        className={cn("text-sm", className)}
      />
    )
  }

  if (displayStyle === 'alert') {
    const Icon = LIFECYCLE_ICONS[stage.id] || Star
    // The sentence is chrome, so it follows the UI language; only a workspace's own stage name is
    // left exactly as the workspace wrote it, inside the translated frame.
    const builtIn = LIFECYCLE_DESCRIPTIONS[stage.id]
    const description = builtIn ? text(builtIn) : text('{name} stage.', { name: stage.name })

    return (
      <StatusBadge
        displayStyle="alert"
        color={stage.color}
        label={stage.name}
        description={description}
        icon={<Icon className="h-5 w-5 mt-0.5 shrink-0" />}
        className={className}
      />
    )
  }

  // colored_badge (default)
  return (
    <StatusBadge
      color={stage.color}
      label={stage.name}
      className={className}
    />
  )
}
