"use client"

import { FormLayoutSettingsEditor } from "@/components/crm/FormLayoutSettingsEditor"

export default function EditTicketFormPage() {
  return (
    <FormLayoutSettingsEditor
      objectType="ticket"
      backHref="/tickets"
      title="Edit Ticket form"
      createHeading="Create ticket"
      entityLabel="ticket"
      docsNote="Ticket name"
      docsNoteSuffix="must be required."
      initialExpandedGroups={["ticket-info", "ticket-activity", "general"]}
      saveSuccessMessage="Ticket form layout saved"
    />
  )
}
