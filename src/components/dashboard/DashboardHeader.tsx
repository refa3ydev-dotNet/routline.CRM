"use client"

import * as React from "react"
import { PageHeader } from "@/components/shared/PageHeader"
import { useAuth } from "@/hooks/use-auth"

export function DashboardHeader() {
  const { user } = useAuth()
  const currentDate = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

  const firstName = user?.firstName?.trim()

  return (
    <PageHeader
      title={firstName ? `Hi, ${firstName}` : "Hi there"}
      subtitle={currentDate}
    />
  )
}
