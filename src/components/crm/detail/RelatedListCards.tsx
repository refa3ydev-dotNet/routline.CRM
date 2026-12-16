"use client"

import * as React from "react"
import { CheckSquare, Package, Phone, Plus, ShoppingCart, FileText } from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import { displayLanguage, displayText, type CrmDisplayProps } from "@/lib/application-i18n"
import { RelatedCard, RelatedListItem, RelatedMetaChip } from "@/components/crm/detail/RelatedCard"
import type {
  RelatedDocument,
  RelatedOrder,
  RelatedProduct,
  RelatedLineItem,
} from "@/components/crm/detail/record-relations"

/**
 * The association cards every record page shares – Tasks, Calls, Orders,
 * Documents and Products.
 *
 * Extracted from the contact page so the other detail pages can show the same
 * cards (and the same empty states) without copying the markup five times.
 */

function formatDate(value: string | null | undefined, language: string) {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
}

function EmptyIcon({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center mb-3">
      {children}
    </div>
  )
}

type TaskLike = {
  id: string
  title?: string | null
  type?: string | null
  due_date?: string | null
  completed?: boolean | null
  completed_at?: string | null
}

export function TaskListCard({ tasks, language, dir }: { tasks: TaskLike[] } & CrmDisplayProps) {
  const display: CrmDisplayProps = { language, dir }
  return (
    <RelatedCard
      title={displayText(display, "Tasks")}
      count={tasks.length}
      icon={<CheckSquare className="w-4 h-4" />}
      tone="warning"
      empty={displayText(display, "No tasks yet.")}
      emptyIcon={<EmptyIcon><CheckSquare className="w-6 h-6 text-border" /></EmptyIcon>}
    >
      {tasks.map((task) => {
        const done = !!(task.completed || task.completed_at)
        return (
          <RelatedListItem
            key={task.id}
            icon={<CheckSquare className="w-4 h-4" />}
            tone="warning"
            title={task.title || displayText(display, "Untitled task")}
            subtitle={task.type ? task.type.replace(/_/g, " ") : undefined}
            meta={
              <>
                <RelatedMetaChip tone={done ? "success" : "warning"}>
                  {done ? displayText(display, "Done") : displayText(display, "Open")}
                </RelatedMetaChip>
                {task.due_date ? (
                  <span className="text-[11px] text-muted-foreground">
                    {displayText(display, "Due {date}", { date: formatDate(task.due_date, displayLanguage(display)) })}
                  </span>
                ) : null}
              </>
            }
          />
        )
      })}
    </RelatedCard>
  )
}

type CallLike = {
  id: string
  title?: string | null
  status?: string | null
  call_direction?: string | null
  call_outcome?: string | null
  call_duration?: string | null
  call_at?: string | null
  created_at?: string | null
  due_date?: string | null
}

export function CallListCard({ calls, onOpen, onLogCall, language, dir }: {
  calls: CallLike[]
  onOpen?: (id: string) => void
  /** When given, the card offers to log a new call; without it the card stays read-only. */
  onLogCall?: () => void
} & CrmDisplayProps) {
  const display: CrmDisplayProps = { language, dir }
  return (
    <RelatedCard
      title={displayText(display, "Calls")}
      count={calls.length}
      icon={<Phone className="w-4 h-4" />}
      tone="success"
      empty={displayText(display, "No calls logged.")}
      emptyIcon={<EmptyIcon><Phone className="w-6 h-6 text-border" /></EmptyIcon>}
      emptyAction={onLogCall ? (
        <button type="button" onClick={onLogCall} className="text-[13px] font-bold text-primary hover:underline">
          {displayText(display, "+ Log call")}
        </button>
      ) : undefined}
      actions={onLogCall ? (
        <button
          type="button"
          onClick={onLogCall}
          aria-label={displayText(display, "Log a call")}
          className="text-[14px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
        >
          <Plus className="w-3 h-3" /> {displayText(display, "Add")}
        </button>
      ) : undefined}
    >
      {calls.map((call) => {
        const directionKey = call.call_direction?.trim().toLowerCase()
        const normalizedDirection =
          directionKey === "inbound" || directionKey === "incoming" || directionKey === "in"
            ? "inbound"
            : directionKey
              ? "outbound"
              : null
        const outcomeKey = call.call_outcome?.trim().toLowerCase().replace(/[\s-]+/g, "_") || null
        const dateValue = call.call_at || call.due_date || call.created_at
        const done = outcomeKey
          ? outcomeKey === "connected" || outcomeKey === "resolved"
          : (call.status || "completed") === "completed"
        return (
          <RelatedListItem
            key={call.id}
            icon={<Phone className="w-4 h-4" />}
            tone="success"
            title={call.title || displayText(display, "Call")}
            onClick={onOpen ? () => onOpen(call.id) : undefined}
            link={Boolean(onOpen)}
            meta={
              <>
                <RelatedMetaChip tone={done ? "success" : "warning"}>
                  {outcomeKey ? displayText(display, outcomeKey) : (call.status || "completed").replace(/_/g, " ")}
                </RelatedMetaChip>
                {normalizedDirection ? (
                  <RelatedMetaChip tone={normalizedDirection === "inbound" ? "success" : "primary"}>
                    {displayText(display, normalizedDirection)}
                  </RelatedMetaChip>
                ) : null}
                {call.call_duration ? (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    <bdi dir="ltr">{call.call_duration}</bdi>
                  </span>
                ) : null}
                {dateValue ? (
                  <span className="text-[11px] text-muted-foreground">
                    {formatDate(dateValue, displayLanguage(display))}
                  </span>
                ) : null}
              </>
            }
          />
        )
      })}
    </RelatedCard>
  )
}

export function OrderListCard({
  orders,
  onOpen,
  count,
  footer,
  language,
  dir,
}: {
  orders: RelatedOrder[]
  onOpen?: (id: string) => void
  /** The whole count when the list is paged; defaults to the rows given. */
  count?: number
  /** Shown after the rows, e.g. a button that loads the next page. */
  footer?: React.ReactNode
} & CrmDisplayProps) {
  const display: CrmDisplayProps = { language, dir }
  return (
    <RelatedCard
      title={displayText(display, "Orders")}
      count={count ?? orders.length}
      icon={<ShoppingCart className="w-4 h-4" />}
      tone="info"
      empty={displayText(display, "No orders yet.")}
      emptyIcon={<EmptyIcon><ShoppingCart className="w-6 h-6 text-border" /></EmptyIcon>}
    >
      {orders.map((order) => (
        <RelatedListItem
          key={order.id}
          icon={<ShoppingCart className="w-4 h-4" />}
          tone="info"
          link={!!onOpen}
          onClick={onOpen ? () => onOpen(order.id) : undefined}
          title={order.order_number || order.title || order.id}
          right={formatCurrency(order.amount || 0)}
          meta={
            <RelatedMetaChip tone={(order.status || "pending") === "paid" ? "success" : "warning"}>
              {(order.status || "pending").replace(/_/g, " ")}
            </RelatedMetaChip>
          }
        />
      ))}
      {footer}
    </RelatedCard>
  )
}

export function DocumentListCard({
  documents,
  onOpen,
  error,
  onRetry,
  language,
  dir,
}: {
  documents: RelatedDocument[]
  onOpen?: (id: string) => void
  error?: string | null
  onRetry?: () => void
} & CrmDisplayProps) {
  const display: CrmDisplayProps = { language, dir }
  if (error) {
    return (
      <RelatedCard
        title={displayText(display, "Documents")}
        count={0}
        icon={<FileText className="w-4 h-4" />}
        tone="danger"
        empty={error}
        emptyAction={
          onRetry ? (
            <button
              onClick={onRetry}
              className="text-xs font-semibold text-primary hover:underline mt-2 inline-flex items-center gap-1"
            >
              {displayText(display, "Retry")}
            </button>
          ) : undefined
        }
      />
    )
  }
  return (
    <RelatedCard
      title={displayText(display, "Documents")}
      count={documents.length}
      icon={<FileText className="w-4 h-4" />}
      tone="purple"
      empty={displayText(display, "No documents associated.")}
      emptyIcon={<EmptyIcon><FileText className="w-6 h-6 text-border" /></EmptyIcon>}
    >
      {documents.map((doc) => (
        <RelatedListItem
          key={doc.id}
          icon={<FileText className="w-4 h-4" />}
          tone="purple"
          link={!!onOpen}
          onClick={onOpen ? () => onOpen(doc.id) : undefined}
          title={doc.name}
          meta={
            <>
              <RelatedMetaChip>{(doc.type || "file").replace(/_/g, " ")}</RelatedMetaChip>
              {doc.created_at ? (
                <span className="text-[11px] text-muted-foreground">
                  {formatDate(doc.created_at, displayLanguage(display))}
                </span>
              ) : null}
            </>
          }
        />
      ))}
    </RelatedCard>
  )
}

export function ProductListCard({
  products,
  language,
  dir,
}: {
  products: Array<{ product: RelatedProduct; item: RelatedLineItem }>
} & CrmDisplayProps) {
  const display: CrmDisplayProps = { language, dir }
  return (
    <RelatedCard
      title={displayText(display, "Products")}
      count={products.length}
      icon={<Package className="w-4 h-4" />}
      tone="orange"
      empty={displayText(display, "No products associated.")}
      emptyIcon={<EmptyIcon><Package className="w-6 h-6 text-border" /></EmptyIcon>}
    >
      {products.map(({ product, item }) => (
        <RelatedListItem
          key={product.id}
          icon={<Package className="w-4 h-4" />}
          tone="orange"
          title={product.name}
          right={formatCurrency(
            item.total_price ?? (item.unit_price || 0) * (item.quantity || 1)
          )}
          meta={
            <>
              <span className="text-[11px] text-muted-foreground">
                {item.quantity || 1} × {formatCurrency(item.unit_price || 0)}
              </span>
              {product.sku ? <RelatedMetaChip>{product.sku}</RelatedMetaChip> : null}
            </>
          }
        />
      ))}
    </RelatedCard>
  )
}
