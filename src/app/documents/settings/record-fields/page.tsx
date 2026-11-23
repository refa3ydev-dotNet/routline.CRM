"use client"

import { RecordFieldsSettings } from "@/components/settings/RecordFieldsSettings"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function DocumentRecordFieldsSettingsPage() {
  const { language, dir } = useSettingsLanguage()
  return <RecordFieldsSettings objectType="document" noun="document" language={language} dir={dir} />
}
