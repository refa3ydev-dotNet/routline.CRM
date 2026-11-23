import * as React from "react"
import { CHART_COLOR_MAP, CHART_COLORS, type ChartColor } from "./theme-switcher-constants"
import { SettingCard, DropdownMenu, DropdownMenuButton, DropdownMenuPanel, DropdownItem } from "./theme-switcher-ui"

export function ChartColorSetting({
  label,
  value,
  onSelect,
}: {
  label: string
  value: ChartColor
  onSelect: (c: ChartColor) => void
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuButton asChild>
        <div>
          <SettingCard
            label={label}
            value={value}
            icon={
              <span
                className="h-6 w-6 rounded-full"
                style={{ backgroundColor: CHART_COLOR_MAP[value] }}
              />
            }
            onClick={() => setOpen(v => !v)}
          />
        </div>
      </DropdownMenuButton>
      <DropdownMenuPanel>
        {CHART_COLORS.map((c) => (
          <DropdownItem
            key={c}
            active={value === c}
            onClick={() => { onSelect(c); setOpen(false) }}
          >
            <span
              className="h-4 w-4 rounded-full shrink-0"
              style={{ backgroundColor: CHART_COLOR_MAP[c] }}
            />
            <span className="capitalize">{c}</span>
          </DropdownItem>
        ))}
      </DropdownMenuPanel>
    </DropdownMenu>
  )
}
