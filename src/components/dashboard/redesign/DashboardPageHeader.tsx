"use client"

import * as React from "react"
import { UserPlus, Handshake, CheckSquare } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/hooks/use-auth"
import { useEffectivePermissions } from "@/hooks/use-effective-permissions"
import { applicationText } from "@/lib/application-i18n"
import { cn } from "@/lib/utils"

import dynamic from "next/dynamic"

const CreateContactSheet = dynamic(
  () => import("@/app/contacts/create-contact-sheet").then((mod) => ({ default: mod.CreateContactSheet })),
  { ssr: false }
)
const CreateDealSheet = dynamic(
  () => import("@/app/deals/create-deal-sheet").then((mod) => ({ default: mod.CreateDealSheet })),
  { ssr: false }
)
const TaskEditorSheet = dynamic(
  () => import("@/components/activities/TaskEditorSheet").then((mod) => ({ default: mod.TaskEditorSheet })),
  { ssr: false }
)

import { PeriodSelector } from "./PeriodSelector"
import type { DashboardPeriod } from "./useDashboardData"

const GREETING_SUBTITLE = "Here's what's happening with your business today."

export function DashboardPageHeader({
  period,
  onPeriodChange,
  onCreated,
  language = "en",
  dir = "ltr",
}: {
  period: DashboardPeriod
  onPeriodChange: (value: DashboardPeriod) => void
  onCreated: () => void
  language?: string
  dir?: "ltr" | "rtl"
}) {
  const { user, workspaceId } = useAuth()
  const { loaded: permsLoaded, scopeOf } = useEffectivePermissions()

  const [contactOpen, setContactOpen] = React.useState(false)
  const [dealOpen, setDealOpen] = React.useState(false)
  const [taskOpen, setTaskOpen] = React.useState(false)

  const canCreateContact = permsLoaded && scopeOf("contacts", "create") !== "none"
  const canCreateDeal = permsLoaded && scopeOf("deals", "create") !== "none"
  const canCreateTask = permsLoaded && scopeOf("tasks", "create") !== "none"

  const firstName = user?.firstName?.trim()
  const currentDate = new Date().toLocaleDateString(
    language === "ar" ? "ar-EG-u-nu-latn" : "en-US",
    {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  )

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground">{currentDate}</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-foreground">
            {firstName
              ? applicationText(language, "Hi, {name}", { name: firstName })
              : applicationText(language, "Hi there")}
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {applicationText(language, GREETING_SUBTITLE)}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <PeriodSelector
            value={period}
            onChange={onPeriodChange}
            language={language}
            dir={dir}
          />

          {canCreateContact && (
            <Button
              onClick={() => setContactOpen(true)}
              className={cn(
                "h-9 gap-1.5 px-3 text-[13px] font-semibold",
                "bg-stage-blue text-white hover:bg-stage-blue/90"
              )}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {applicationText(language, "Add Contact")}
            </Button>
          )}

          {canCreateDeal && (
            <Button
              onClick={() => setDealOpen(true)}
              className={cn(
                "h-9 gap-1.5 px-3 text-[13px] font-semibold",
                "bg-stage-emerald text-white hover:bg-stage-emerald/90"
              )}
            >
              <Handshake className="h-4 w-4" aria-hidden="true" />
              {applicationText(language, "New Deal")}
            </Button>
          )}

          {canCreateTask && (
            <Button
              variant="outline"
              onClick={() => setTaskOpen(true)}
              className="h-9 gap-1.5 px-3 text-[13px] font-semibold"
            >
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              {applicationText(language, "New Task")}
            </Button>
          )}
        </div>
      </div>

      {contactOpen && (
        <CreateContactSheet
          open={contactOpen}
          onOpenChange={setContactOpen}
          onSuccess={() => {
            setContactOpen(false)
            onCreated()
          }}
        />
      )}

      {dealOpen && (
        <CreateDealSheet
          open={dealOpen}
          onOpenChange={setDealOpen}
          language={language}
          dir={dir}
          onDealCreated={() => {
            setDealOpen(false)
            onCreated()
          }}
        />
      )}

      {taskOpen && (
        <TaskEditorSheet
          open={taskOpen}
          onClose={() => setTaskOpen(false)}
          onSaved={() => {
            setTaskOpen(false)
            onCreated()
          }}
          entityType="company"
          entityId=""
          workspaceId={workspaceId}
        />
      )}
    </>
  )
}

export function DashboardPageHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="space-y-2">
        <div className="h-3.5 w-48 animate-pulse rounded bg-muted" />
        <div className="h-7 w-40 animate-pulse rounded bg-muted" />
        <div className="h-3.5 w-64 animate-pulse rounded bg-muted" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="h-9 w-52 animate-pulse rounded-md bg-muted" />
        <div className="h-9 w-32 animate-pulse rounded-md bg-muted" />
        <div className="h-9 w-28 animate-pulse rounded-md bg-muted" />
        <div className="h-9 w-28 animate-pulse rounded-md bg-muted" />
      </div>
    </div>
  )
}
