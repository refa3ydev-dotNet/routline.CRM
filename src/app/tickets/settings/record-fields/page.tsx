"use client"

import { RecordFieldsSettings } from "@/components/settings/RecordFieldsSettings"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function TicketRecordFieldsSettingsPage() {
  const { language, dir } = useSettingsLanguage()
  return <RecordFieldsSettings objectType="ticket" noun="ticket" language={language} dir={dir} />
}
