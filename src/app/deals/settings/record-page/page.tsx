"use client"

import { RecordPageLayoutEditor } from "@/components/crm/RecordPageLayoutEditor"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function DealsRecordPageSettings() {
  const { language, dir } = useSettingsLanguage()
  return (
    <RecordPageLayoutEditor
      objectType="deal"
      moduleName="Deal"
      backHref="/deals"
      language={language}
      dir={dir}
    />
  )
}
