"use client"

import { RecordFieldsSettings } from "@/components/settings/RecordFieldsSettings"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function CompanyRecordFieldsSettingsPage() {
  const { language, dir } = useSettingsLanguage()
  return <RecordFieldsSettings objectType="company" noun="company" language={language} dir={dir} />
}
