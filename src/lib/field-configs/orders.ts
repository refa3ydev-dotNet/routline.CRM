import type { FieldConfig } from "./contacts"
import { applicationText, formFieldLabel } from "@/lib/application-i18n"
import { Calendar, CreditCard, DollarSign, Flag, GitBranch, Hash, MapPin, Store, Truck, User, Wallet } from "lucide-react"

export const ORDER_STATUS_OPTIONS = [
  { value: "draft", label: "Draft", labelAr: "مسودة" },
  { value: "confirmed", label: "Confirmed", labelAr: "مؤكد" },
  { value: "fulfilled", label: "Fulfilled", labelAr: "مكتمل التنفيذ" },
  { value: "cancelled", label: "Cancelled", labelAr: "ملغى" },
] as const

export const ORDER_STAGE_OPTIONS = [
  { value: "new", label: "New", labelAr: "جديد" },
  { value: "processing", label: "Processing", labelAr: "قيد التجهيز" },
  { value: "shipped", label: "Shipped", labelAr: "تم الشحن" },
  { value: "delivered", label: "Delivered", labelAr: "تم التسليم" },
  { value: "cancelled", label: "Cancelled", labelAr: "ملغى" },
] as const

function localizeOptions(
  options: readonly { value: string; label: string; labelAr: string }[],
  language?: string
) {
  return options.map((opt) => ({
    value: opt.value,
    label: language === "ar" ? opt.labelAr : opt.label,
  }))
}

export function getOrderFieldConfig(language?: string): FieldConfig[] {
  const lang = language ?? "en"
  const lbl = (en: string) => formFieldLabel(lang, en, en)
  const text = (key: string) => applicationText(lang, key)

  return [
    /* ── Summary ─────────────────────────────────────────────── */
    {
      key: "status",
      label: lbl("Status"),
      type: "select",
      editable: true,
      options: localizeOptions(ORDER_STATUS_OPTIONS, lang),
      section: "summary",
      group: "Lifecycle",
      icon: Flag,
    },
    {
      key: "stage",
      label: lbl("Stage"),
      type: "select",
      editable: true,
      options: localizeOptions(ORDER_STAGE_OPTIONS, lang),
      section: "summary",
      group: "Lifecycle",
      icon: GitBranch,
    },
    {
      key: "total",
      label: lbl("Total"),
      type: "number",
      editable: false,
      showInSidebar: false,
      section: "summary",
      group: "Order information",
      icon: Wallet,
    },
    {
      key: "amount",
      label: lbl("Amount"),
      type: "number",
      editable: false,
      showInFullPage: false,
      section: "summary",
      group: "Order information",
      icon: DollarSign,
    },
    {
      key: "owner_id",
      label: text("Owner"),
      type: "owner",
      editable: true,
      section: "summary",
      group: "Lifecycle",
      icon: User,
    },

    /* ── Details · Order information ─────────────────────────── */
    {
      key: "order_number",
      label: lbl("Order Number"),
      type: "text",
      editable: false,
      group: "Order information",
      icon: Hash,
    },
    {
      key: "order_date",
      label: lbl("Order date"),
      type: "date",
      editable: true,
      group: "Order information",
      icon: Calendar,
    },
    {
      key: "due_date",
      label: lbl("Due date"),
      type: "date",
      editable: true,
      group: "Order information",
      icon: Calendar,
    },
    {
      key: "payment_terms",
      label: lbl("Payment terms"),
      type: "text",
      editable: true,
      group: "Order information",
      icon: CreditCard,
    },
    {
      key: "source",
      label: lbl("Source"),
      type: "text",
      editable: true,
      group: "Order information",
      icon: Store,
    },
    {
      key: "shipping",
      label: lbl("Shipping"),
      type: "number",
      editable: true,
      group: "Order information",
      icon: Truck,
    },
    {
      key: "discount",
      label: lbl("Discount"),
      type: "number",
      editable: true,
      group: "Order information",
      icon: DollarSign,
    },
    {
      key: "billing_address",
      label: lbl("Billing address"),
      type: "text",
      editable: true,
      group: "Order information",
      icon: MapPin,
    },
    {
      key: "shipping_address",
      label: lbl("Shipping address"),
      type: "text",
      editable: true,
      group: "Order information",
      icon: MapPin,
    },
    {
      key: "closed_at",
      label: lbl("Closed At"),
      type: "date",
      editable: false,
      showInSidebar: false,
      group: "Order information",
      icon: Calendar,
    },

    /* ── Details · Record ────────────────────────────────────── */
    {
      key: "created_at",
      label: text("Created"),
      type: "text",
      editable: false,
      group: "Record",
      icon: Calendar,
    },
    {
      key: "updated_at",
      label: text("Last updated"),
      type: "text",
      editable: false,
      group: "Record",
      icon: Calendar,
    },
  ]
}

export const ORDER_FIELD_CONFIG: FieldConfig[] = getOrderFieldConfig("en")

export const ORDER_DETAIL_GROUP_ORDER = [
  "Order information",
  "Lifecycle",
  "Record",
]
