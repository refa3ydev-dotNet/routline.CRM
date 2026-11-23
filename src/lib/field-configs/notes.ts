import type { FieldConfig } from "./contacts"
import { applicationText } from "@/lib/application-i18n"

export function getNoteFieldConfig(language?: string): FieldConfig[] {
  const t = (key: string) => (language ? applicationText(language, key) : key)
  return [
    {
      key: "title",
      label: t("Title"),
      type: "text",
      editable: true,
      showInSidebar: true,
      showInFullPage: true,
    },
    {
      key: "content",
      label: t("Content"),
      type: "richtext",
      editable: true,
      showInSidebar: true,
      showInFullPage: true,
    },
    {
      key: "plain_text",
      label: t("Plain text preview"),
      type: "textarea",
      editable: false,
      showInSidebar: false,
      showInFullPage: false,
    },
    {
      key: "owner_id",
      label: t("Owner"),
      type: "owner",
      editable: true,
      showInSidebar: true,
      showInFullPage: false,
    },
    {
      key: "contact_id",
      label: t("Linked Contact"),
      type: "text",
      editable: true,
      showInSidebar: false,
      showInFullPage: false,
    },
    {
      key: "company_id",
      label: t("Linked Company"),
      type: "text",
      editable: true,
      showInSidebar: false,
      showInFullPage: false,
    },
    {
      key: "deal_id",
      label: t("Linked Deal"),
      type: "text",
      editable: true,
      showInSidebar: false,
      showInFullPage: false,
    },
    {
      key: "created_at",
      label: t("Created"),
      type: "text",
      editable: false,
      showInSidebar: true,
      showInFullPage: false,
    },
    {
      key: "updated_at",
      label: t("Last modified date"),
      type: "text",
      editable: false,
      showInSidebar: false,
      showInFullPage: false,
    },
  ]
}

export const NOTES_FIELD_CONFIG: FieldConfig[] = getNoteFieldConfig()
