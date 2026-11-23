"use client"

import { FormLayoutSettingsEditor } from "@/components/crm/FormLayoutSettingsEditor"

export default function EditOrderFormPage() {
  return (
    <FormLayoutSettingsEditor
      objectType="order"
      backHref="/orders"
      title="Edit Order form"
      createHeading="Create order"
      entityLabel="order"
      docsNote="Order name"
      docsNoteSuffix="must be required."
      initialExpandedGroups={["order-info", "order-associations", "general"]}
      saveSuccessMessage="Order form layout saved"
    />
  )
}
