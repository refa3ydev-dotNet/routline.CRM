"use client"

import { RecordPageLayoutEditor } from "@/components/crm/RecordPageLayoutEditor"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function CompaniesRecordPageSettings() {
  const { language, dir } = useSettingsLanguage()
  return (
    <RecordPageLayoutEditor
      objectType="company"
      moduleName="Company"
      backHref="/companies"
      language={language}
      dir={dir}
    />
  )
}
