"use client"

import { SuperAdminLayout } from "@/components/super-admin/SuperAdminLayout"

export default function SuperAdminLayoutWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  return <SuperAdminLayout>{children}</SuperAdminLayout>
}
