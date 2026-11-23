"use client"

import * as React from "react"
import { format, formatDistanceToNow, isAfter, subDays } from "date-fns"
import { cn } from "@/lib/utils"
import { displayText } from "@/lib/application-i18n"

interface CrmDateCellProps {
  date: string | Date | null | undefined
  className?: string
  showTime?: boolean
  useRelative?: boolean
  /** Arabic renders through `Intl` with Latin digits; absent keeps the date-fns English output. */
  language?: string
}

// `ar-EG` gives the Arabic month and weekday names; `nu-latn` keeps the digits the rest of the
// screens use. `gregory` pins the calendar, which the server dates are stored in.
const arabicDate = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric", month: "short", year: "numeric", calendar: "gregory",
})
const arabicDateTime = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  calendar: "gregory",
})
const arabicFull = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
  hour: "numeric", minute: "2-digit", second: "2-digit", calendar: "gregory",
})
const arabicRelative = new Intl.RelativeTimeFormat("ar-EG-u-nu-latn", { numeric: "auto" })

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

function arabicDistance(dateObj: Date, now: Date): string {
  const diff = dateObj.getTime() - now.getTime()
  const size = Math.abs(diff)
  if (size < HOUR) return arabicRelative.format(Math.round(diff / MINUTE), "minute")
  if (size < DAY) return arabicRelative.format(Math.round(diff / HOUR), "hour")
  if (size < 30 * DAY) return arabicRelative.format(Math.round(diff / DAY), "day")
  if (size < 365 * DAY) return arabicRelative.format(Math.round(diff / (30 * DAY)), "month")
  return arabicRelative.format(Math.round(diff / (365 * DAY)), "year")
}

/**
 * A premium date cell for the CRM that displays dates dynamically.
 * Shows relative time (e.g., "2 hours ago") for recent dates and 
 * absolute dates for older ones, with a full timestamp on hover.
 */
export function CrmDateCell({ 
  date, 
  className, 
  showTime = false,
  useRelative = true,
  language,
}: CrmDateCellProps) {
  const arabic = language === "ar"
  if (!date) return <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{displayText({ language }, "No date")}</span>

  const dateObj = typeof date === 'string' ? new Date(date) : date
  
  // Check if date is valid
  if (isNaN(dateObj.getTime())) return <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{displayText({ language }, "Invalid date")}</span>

  const now = new Date()
  const isRecent = isAfter(dateObj, subDays(now, 7))
  
  let displayValue = ""
  
  if (useRelative && isRecent) {
    displayValue = arabic ? arabicDistance(dateObj, now) : formatDistanceToNow(dateObj, { addSuffix: true })
  } else {
    displayValue = arabic
      ? (showTime ? arabicDateTime : arabicDate).format(dateObj)
      : format(dateObj, showTime ? "MMM d, yyyy h:mm a" : "MMM d, yyyy")
  }

  return (
    <div 
      className={cn("group relative flex flex-col items-start", className)}
      title={arabic ? arabicFull.format(dateObj) : format(dateObj, "EEEE, MMMM d, yyyy 'at' h:mm:ss a")}
    >
      <span className="text-[13px] text-foreground font-medium transition-colors group-hover:text-[var(--color-hs-blue)]">
        {displayValue}
      </span>
      {useRelative && isRecent && (
        <span className="text-[10px] text-muted-foreground font-normal leading-none opacity-0 group-hover:opacity-100 transition-opacity absolute -bottom-3 bg-background px-1 z-10 border border-border rounded shadow-sm whitespace-nowrap">
          {arabic ? arabicDate.format(dateObj) : format(dateObj, "MMM d, yyyy")}
        </span>
      )}
    </div>
  )
}
