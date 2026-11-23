"use client"

import { FormLayoutSettingsEditor } from "@/components/crm/FormLayoutSettingsEditor"

export default function EditDealFormPage() {
  return (
    <FormLayoutSettingsEditor
      objectType="deal"
      backHref="/deals"
      title="Edit Deal form"
      createHeading="Create deal"
      entityLabel="deal"
      docsNote="Deal name"
      docsNoteSuffix="must be required."
      initialExpandedGroups={["deal-info", "deal-activity", "deal-revenue", "general"]}
      saveSuccessMessage="Deal form layout saved"
    />
  )
}
