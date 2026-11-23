"use client"

import { FormLayoutSettingsEditor } from "@/components/crm/FormLayoutSettingsEditor"

export default function EditCompanyFormPage() {
  return (
    <FormLayoutSettingsEditor
      objectType="company"
      backHref="/companies"
      title="Edit Company form"
      createHeading="Create company"
      entityLabel="company"
      docsNote="Company name"
      docsNoteSuffix="must be required."
      initialExpandedGroups={["company-info", "sales", "social", "general"]}
      saveSuccessMessage="Company form layout saved"
    />
  )
}
