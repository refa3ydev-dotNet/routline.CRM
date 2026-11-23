"use client"

import { RecordFieldsSettings } from "@/components/settings/RecordFieldsSettings"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function ContactRecordFieldsSettingsPage() {
  const { language, dir } = useSettingsLanguage()
  return <RecordFieldsSettings objectType="contact" noun="contact" language={language} dir={dir} />
}
