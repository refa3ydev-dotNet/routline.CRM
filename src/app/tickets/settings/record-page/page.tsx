"use client"

import { RecordPageLayoutEditor } from "@/components/crm/RecordPageLayoutEditor"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function TicketsRecordPageSettings() {
  const { language, dir } = useSettingsLanguage()
  return (
    <RecordPageLayoutEditor
      objectType="ticket"
      moduleName="Ticket"
      backHref="/tickets"
      language={language}
      dir={dir}
    />
  )
}
