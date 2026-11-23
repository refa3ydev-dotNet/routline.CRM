"use client"

import { useParams, useRouter } from "next/navigation"
import { PermissionSetEditor } from "@/components/settings/users-teams/permission-sets/PermissionSetEditor"

export default function EditPermissionSetPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()

  return (
    <PermissionSetEditor
      key={id}
      setId={id}
      onBack={() => router.push("/settings/users-teams")}
    />
  )
}
