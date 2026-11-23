"use client"

import { RecordPageLayoutEditor } from "@/components/crm/RecordPageLayoutEditor"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function ContactsRecordPageSettings() {
  const { language, dir } = useSettingsLanguage()
  return (
    <RecordPageLayoutEditor
      objectType="contact"
      moduleName="Contact"
      backHref="/contacts"
      language={language}
      dir={dir}
    />
  )
}
