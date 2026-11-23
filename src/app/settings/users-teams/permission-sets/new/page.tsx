"use client"

import { useRouter } from "next/navigation"
import { PermissionSetEditor } from "@/components/settings/users-teams/permission-sets/PermissionSetEditor"

export default function NewPermissionSetPage() {
  const router = useRouter()

  return (
    <PermissionSetEditor
      onBack={() => router.push("/settings/users-teams")}
      onCreated={id => router.replace(`/settings/users-teams/permission-sets/${id}`)}
    />
  )
}
