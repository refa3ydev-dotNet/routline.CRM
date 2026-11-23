"use client"

import { RecordPageLayoutEditor } from "@/components/crm/RecordPageLayoutEditor"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"

export default function OrdersRecordPageSettings() {
  const { language, dir } = useSettingsLanguage()
  return (
    <RecordPageLayoutEditor
      objectType="order"
      moduleName="Order"
      backHref="/orders"
      language={language}
      dir={dir}
    />
  )
}
