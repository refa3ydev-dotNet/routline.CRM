"use client"

import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { FormEditorSkeleton } from "@/components/shared/LoadingSkeleton"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

const EditContactFormEditor = dynamic(
  () => import("@/components/crm/EditContactFormEditor").then(m => ({ default: m.EditContactFormEditor })),
  { ssr: false, loading: () => <FormEditorSkeleton /> }
)

export default function FormEditorPage() {
  const router = useRouter()
  const { language, dir } = useSettingsLanguage()

  return (
    <EditContactFormEditor onClose={() => router.push('/contacts')} language={language} dir={dir} />
  )
}
