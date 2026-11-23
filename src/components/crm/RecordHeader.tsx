import * as React from "react"

interface RecordHeaderProps {
  /** Big record name — the only identity data shown in the band. */
  title: React.ReactNode
  /** Identity block: avatar + optional badge overlay. */
  avatar?: React.ReactNode
  /** Primary + overflow actions rendered on the right. */
  actions?: React.ReactNode
}

/**
 * Full-width record header band.
 *
 * Deliberately minimal: only the record name (plus avatar) sits above the
 * columns, in a tall band. Every other property lives in the rail, so the
 * timeline below keeps the full width.
 */
export function RecordHeader({ title, avatar, actions }: RecordHeaderProps) {
  return (
    <div className="flex items-center gap-4 min-h-[68px]">
      {/* Identity */}
      <div className="flex items-center gap-4 min-w-0 flex-1">
        {avatar ? <div className="shrink-0">{avatar}</div> : null}

        <h1 className="text-[30px] font-extrabold text-foreground leading-none truncate min-w-0">
          {title}
        </h1>
      </div>

      {/* Actions */}
      {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  )
}
