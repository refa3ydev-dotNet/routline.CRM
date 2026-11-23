"use client"

import * as React from "react"
import { CrmBoardView, BoardColumn, type CardAction } from "@/components/crm/CrmBoardView"
import { CrmDateCell } from "@/components/crm/CrmDateCell"
import { Deal } from "@/lib/types/crm"
import { DollarSign, CalendarDays, User2 } from "lucide-react"
import Link from "next/link"
import { displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"

interface DealsBoardViewProps extends CrmDisplayProps {
  filteredData: Deal[]
  boardColumns: BoardColumn[]
  setSelectedDeal: (deal: Deal | null) => void
  onCardAction?: (deal: Deal, action: CardAction) => void
  onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => void
  /** Loads the next page of one column (`stageId`) while the server reports rows still unloaded. */
  onLoadMore?: (stageId: string) => void
}

function OwnerAvatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[9px] font-semibold text-muted-foreground shrink-0">
      {initials || "?"}
    </div>
  )
}

function DealBoardCard({ deal, display }: { deal: Deal; display: CrmDisplayProps }) {
  const text = (v: string) => displayText(display, v)
  const language = display.language || "en"
  const ownerName = deal.owner
    ? `${deal.owner.first_name || ""} ${deal.owner.last_name || ""}`.trim()
    : ""

  const currency = deal.currency || "USD"
  let formattedAmount = ""
  try {
    formattedAmount = new Intl.NumberFormat(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(deal.amount || 0)
  } catch {
    formattedAmount = `${currency} ${formatCount(language, deal.amount || 0)}`
  }

  return (
    <>
      <Link
        href={`/deals/${deal.id}`}
        onClick={(e) => e.stopPropagation()}
        className="text-[13px] font-semibold text-foreground hover:text-primary leading-snug line-clamp-2 block mb-2.5 transition-colors"
      >
        {deal.title}
      </Link>

      <div className="flex items-center gap-1.5 mb-2">
        <DollarSign className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
        <span className="text-[14px] font-bold text-foreground tabular-nums">
          {formattedAmount}
        </span>
      </div>

      <div className="flex flex-col gap-1.5 text-[11.5px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <CalendarDays className="h-3 w-3 shrink-0 opacity-60" />
          <CrmDateCell date={deal.close_date} useRelative={false} language={display.language} className="inline-block" />
        </div>

        <div className="flex items-center gap-1.5">
          <User2 className="h-3 w-3 shrink-0 opacity-60" />
          {ownerName ? (
            <>
              <OwnerAvatar name={ownerName} />
              <span className="truncate">{ownerName}</span>
            </>
          ) : (
            <span className="italic opacity-60">{text("Unassigned")}</span>
          )}
        </div>
      </div>
    </>
  )
}

export function DealsBoardView({
  filteredData,
  boardColumns,
  setSelectedDeal,
  onCardAction,
  onDragEnd,
  onLoadMore,
  language,
  dir,
}: DealsBoardViewProps) {
  const text = (v: string, params?: Parameters<typeof displayText>[2]) => displayText({ language }, v, params)

  return (
    <CrmBoardView
      data={filteredData}
      columns={boardColumns}
      groupField="stage_id"
      onItemClick={setSelectedDeal}
      onCardAction={onCardAction}
      onDragEnd={onDragEnd}
      language={language}
      dir={dir}
      renderCard={(deal) => <DealBoardCard deal={deal} display={{ language, dir }} />}
      renderFooter={(items, column) => {
        // Server totals describe the whole column; a client-grouped board falls back to summing
        // the cards that happen to be loaded.
        const currencyEntries: Array<readonly [string, number]> = column.totalsByCurrency
          ? column.totalsByCurrency.map(entry => [entry.currency, entry.amount] as const)
          : Object.entries(items.reduce((acc, item) => {
              const cur = item.currency || "USD"
              acc[cur] = (acc[cur] || 0) + (item.amount || 0)
              return acc
            }, {} as Record<string, number>))
        const formattedTotals = currencyEntries.length > 0
          ? currencyEntries.map(([cur, total]) => {
              try {
                return new Intl.NumberFormat(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
                  style: "currency",
                  currency: cur,
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                }).format(total)
              } catch {
                return `${cur} ${formatCount(language ?? 'en', total)}`
              }
            }).join(" / ")
          : new Intl.NumberFormat(language === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
              style: "currency",
              currency: "USD",
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            }).format(0)

        const remaining = (column.count ?? items.length) - items.length

        return (
          <>
            <div className="flex items-center justify-between text-[12px] px-1 py-1">
              <span className="text-muted-foreground font-medium">{text("Total")}</span>
              <span className="font-bold text-foreground tabular-nums truncate max-w-[140px]">{formattedTotals}</span>
            </div>
            {column.nextPage != null && remaining > 0 && onLoadMore && (
              <button
                type="button"
                onClick={() => onLoadMore(column.id)}
                className="w-full mt-1 py-1 rounded-md border border-border/60 text-[12px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              >
                {text("Show {count} more", { count: formatCount(language ?? 'en', remaining) })}
              </button>
            )}
          </>
        )
      }}
    />
  )
}
