import type { FieldConfig } from "./contacts"
import {
  DollarSign,
  Folder,
  Layers,
  Link,
  Package,
  Percent,
  Receipt,
  RotateCcw,
  Tag,
  User,
} from "lucide-react"

export const PRODUCT_TYPE_OPTIONS = [
  { value: "Physical Good", label: "Physical Good", labelAr: "سلعة مادية" },
  { value: "Digital Product", label: "Digital Product", labelAr: "منتج رقمي" },
  { value: "Service", label: "Service", labelAr: "خدمة" },
  { value: "Subscription", label: "Subscription", labelAr: "اشتراك" },
  { value: "Bundle", label: "Bundle", labelAr: "حزمة" },
]

export const BILLING_FREQUENCY_OPTIONS = [
  { value: "One-time", label: "One-time", labelAr: "لمرة واحدة" },
  { value: "Monthly", label: "Monthly", labelAr: "شهري" },
  { value: "Quarterly", label: "Quarterly", labelAr: "ربع سنوي" },
  { value: "Annually", label: "Annually", labelAr: "سنوي" },
]

export const STANDARD_FOLDER_OPTIONS = [
  { value: "Software", label: "Software", labelAr: "برمجيات" },
  { value: "Hardware", label: "Hardware", labelAr: "أجهزة وعتاد" },
  { value: "Services", label: "Services", labelAr: "خدمات" },
]

export const PRODUCT_STATUS_OPTIONS = [
  { value: "active", label: "Active", labelAr: "نشط", color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  { value: "archived", label: "Archived", labelAr: "مؤرشف", color: "bg-muted text-muted-foreground" },
]

export const PRODUCT_FIELD_CONFIG: FieldConfig[] = [
  {
    key: "name",
    label: "Name",
    type: "text",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "summary",
    icon: Package,
  },
  {
    key: "sku",
    label: "SKU",
    type: "text",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "summary",
    icon: Tag,
  },
  {
    key: "unit_price",
    label: "Price",
    type: "number",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "summary",
    icon: DollarSign,
  },
  {
    key: "unit_cost",
    label: "Unit Cost",
    type: "number",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "summary",
    icon: Receipt,
  },
  {
    key: "margin",
    label: "Margin",
    type: "number",
    editable: false,
    showInSidebar: true,
    showInFullPage: true,
    section: "summary",
    icon: Percent,
  },
  {
    key: "currency",
    label: "Currency",
    type: "text",
    editable: false,
    showInSidebar: true,
    showInFullPage: false,
  },
  {
    key: "status",
    label: "Status",
    type: "select",
    editable: true,
    options: PRODUCT_STATUS_OPTIONS.map((o) => ({ label: o.label, value: o.value, color: o.color })),
    showInSidebar: true,
    showInFullPage: true,
    section: "summary",
    icon: Layers,
  },
  {
    key: "product_type",
    label: "Type",
    type: "select",
    editable: true,
    options: PRODUCT_TYPE_OPTIONS.map((o) => ({ label: o.label, value: o.value })),
    showInSidebar: true,
    showInFullPage: true,
    section: "details",
    group: "Classification",
  },
  {
    key: "product_folder",
    label: "Folder",
    type: "text",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "details",
    group: "Classification",
    icon: Folder,
  },
  {
    key: "billing_frequency",
    label: "Billing Frequency",
    type: "select",
    editable: true,
    options: BILLING_FREQUENCY_OPTIONS.map((o) => ({ label: o.label, value: o.value })),
    showInSidebar: true,
    showInFullPage: true,
    section: "details",
    group: "Pricing",
    icon: RotateCcw,
  },
  {
    key: "owner_id",
    label: "Owner",
    type: "owner",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "summary",
    icon: User,
  },
  {
    key: "url",
    label: "URL",
    type: "text",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "details",
    group: "Details",
    icon: Link,
  },
  {
    key: "product_description",
    label: "Description",
    type: "textarea",
    editable: true,
    showInSidebar: true,
    showInFullPage: true,
    section: "details",
    group: "Details",
  },
  {
    key: "created_at",
    label: "Created",
    type: "text",
    editable: false,
    showInSidebar: false,
    showInFullPage: false,
  },
  {
    key: "updated_at",
    label: "Updated",
    type: "text",
    editable: false,
    showInSidebar: false,
    showInFullPage: false,
  },
]

export function getProductFieldConfig(language: "en" | "ar" = "en"): FieldConfig[] {
  const isAr = language === "ar"
  const arLabels: Record<string, string> = {
    name: "الاسم",
    sku: "رمز المنتج (SKU)",
    unit_price: "السعر",
    unit_cost: "سعر التكلفة",
    margin: "هامش الربح",
    currency: "العملة",
    status: "الحالة",
    product_type: "النوع",
    product_folder: "المجلد",
    billing_frequency: "تكرار الفوترة",
    owner_id: "المسؤول",
    url: "الرابط",
    product_description: "الوصف",
    created_at: "تاريخ الإنشاء",
    updated_at: "تاريخ التحديث",
  }

  return PRODUCT_FIELD_CONFIG.map((config) => {
    let options = config.options
    if (isAr && config.key === "status") {
      options = PRODUCT_STATUS_OPTIONS.map((o) => ({ label: o.labelAr, value: o.value, color: o.color }))
    } else if (isAr && config.key === "product_type") {
      options = PRODUCT_TYPE_OPTIONS.map((o) => ({ label: o.labelAr, value: o.value }))
    } else if (isAr && config.key === "billing_frequency") {
      options = BILLING_FREQUENCY_OPTIONS.map((o) => ({ label: o.labelAr, value: o.value }))
    }
    return {
      ...config,
      label: (isAr && arLabels[config.key]) || config.label,
      options,
    }
  })
}
