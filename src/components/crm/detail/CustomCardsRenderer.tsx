"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, Settings } from "lucide-react"
import { cn } from "@/lib/utils"

interface CustomCard {
  id: string
  label: string
  type?: string
  properties?: Array<Record<string, unknown>>
}

interface CustomCardsRendererProps {
  cards: CustomCard[]
  addedIds: string[]
  basePath: string
  ready: boolean
  side?: "left" | "right"
}

/** Collapsible shell shared by the custom property cards on both rails. */
function CustomCardShell({
  title,
  actions,
  children,
}: {
  title: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(true)

  return (
    <div className="bg-background border border-border rounded-md shadow-sm">
      <div className="p-4 border-b border-border flex items-center justify-between gap-2 group">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex items-center gap-3 min-w-0 flex-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
        >
          <ChevronDown
            className={cn(
              "w-4 h-4 shrink-0 text-foreground/80 transition-transform duration-200",
              !open && "-rotate-90"
            )}
            strokeWidth={2.5}
          />
          <h3 className="font-bold text-[16px] text-foreground truncate">{title}</h3>
        </button>
        {actions ? <div className="flex items-center gap-4 shrink-0">{actions}</div> : null}
      </div>
      {open ? <div className="p-5 space-y-5">{children}</div> : null}
    </div>
  )
}

export function CustomCardsRenderer({
  cards,
  addedIds,
  basePath,
  ready,
  side = "left",
}: CustomCardsRendererProps) {
  const router = useRouter()

  if (!ready || !Array.isArray(cards)) return null

  const filtered = side === "left" ? cards.filter((card) => addedIds.includes(card.id)) : cards

  return (
    <>
      {filtered.map((card) => (
        <CustomCardShell
          key={card.id}
          title={card.label}
          actions={
            <>
              {side === "left" && (
                <button className="text-[14px] font-bold text-foreground flex items-center gap-1 opacity-100">
                  Actions <ChevronDown className="h-3.5 w-3.5 ml-0.5" />
                </button>
              )}
              <button
                onClick={() => router.push(`${basePath}?edit=${card.id}`)}
                className="w-7 h-7 rounded border border-input flex items-center justify-center hover:bg-[color:var(--color-slate-50)] text-muted-foreground"
              >
                <Settings className="w-4 h-4" />
              </button>
            </>
          }
        >
          {card.properties && card.properties.length > 0 ? (
            card.properties.map((prop: any) => (
              <div key={prop.id} className="group relative">
                <label className="text-[13px] text-muted-foreground block mb-1">{prop.label}</label>
                <div className="text-[14px] text-foreground">{prop.value || "--"}</div>
              </div>
            ))
          ) : (
            <div className="text-muted-foreground text-[13px] text-center italic bg-muted py-4 rounded">
              No properties selected for {card.label}.
            </div>
          )}
        </CustomCardShell>
      ))}
    </>
  )
}
