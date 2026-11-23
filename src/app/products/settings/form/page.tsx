"use client"

import { FormLayoutSettingsEditor } from "@/components/crm/FormLayoutSettingsEditor"

export default function EditProductFormPage() {
  return (
    <FormLayoutSettingsEditor
      objectType="product"
      backHref="/products"
      title="Edit Product form"
      createHeading="Create product"
      entityLabel="product"
      docsNote="Product name"
      docsNoteSuffix="must be required."
      initialExpandedGroups={["product-info", "general"]}
      saveSuccessMessage="Product form layout saved"
    />
  )
}
