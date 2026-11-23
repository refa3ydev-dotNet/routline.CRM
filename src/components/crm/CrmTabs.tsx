import * as React from "react"
import { Plus, ChevronDown, Pencil, Palette, Trash2, GripVertical } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  horizontalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { displayDir, displayLanguage, displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"
import {
  hsvToRgb,
  rgbToHsv,
  hsvToHex,
  hexToHsv,
  type HSV,
} from "@/lib/tiptap/color-utils"

interface CrmTabsProps extends CrmDisplayProps {
  items: { 
    id: string; 
    label: string; 
    icon?: React.ReactNode; 
    count?: number;
    closable?: boolean;
    color?: string;
    canRename?: boolean;
    canReorder?: boolean;
    showCount?: boolean;
  }[];
  activeTab: string;
  onTabChange: (id: string) => void;
  onTabClose?: (id: string) => void;
  onAddTab?: () => void;
  onReorder?: (newItems: CrmTabsProps["items"]) => void;
  onRenameTab?: (id: string, newName: string) => void;
  onColorChangeTab?: (id: string, color: string) => void;
  className?: string;
  maxItems?: number;
  addDisabled?: boolean;
}

/**
 * The tab strip, its menus, its dialogs and the color picker all render the same few words.
 * Threading `language`/`dir` through six private components would bury the label logic, so the
 * module keeps a small display context instead. The default is English/LTR, which is exactly
 * what a page that does not opt in renders today.
 */
const TabsDisplayContext = React.createContext<{ language: string; dir: 'ltr' | 'rtl' }>({
  language: 'en',
  dir: 'ltr',
})

function useTabsDisplay() {
  const { language, dir } = React.useContext(TabsDisplayContext)
  return {
    dir,
    number: (value: number) => formatCount(language, value),
    text: (value: string, params?: Record<string, string | number>) => displayText({ language }, value, params),
  }
}

const SIMPLE_PALETTE: string[][] = [
  ["#ffffff", "#e8e8e8", "#c8c8c8", "#a0a0a0", "#808080", "#606060", "#383838", "#000000"],
]

const HUE_COLORS: { name: string; hue: number }[] = [
  { name: "Red", hue: 0 },
  { name: "Orange", hue: 30 },
  { name: "Yellow", hue: 55 },
  { name: "Green", hue: 120 },
  { name: "Cyan", hue: 180 },
  { name: "Blue", hue: 220 },
  { name: "Purple", hue: 270 },
  { name: "Magenta", hue: 320 },
]

const SATURATION_STEPS = [90, 80, 70, 60, 50, 40, 30, 15]
const VALUE_STEPS = [95, 85, 75, 65, 55, 45, 35, 25]

function generateColorRows(): string[][] {
  const rows: string[][] = []
  for (const sat of SATURATION_STEPS) {
    const row: string[] = []
    for (const hueColor of HUE_COLORS) {
      const v = VALUE_STEPS[SATURATION_STEPS.indexOf(sat)]
      row.push(hsvToHex({ h: hueColor.hue, s: sat, v }))
    }
    rows.push(row)
  }
  return rows
}

const COLOR_ROWS = generateColorRows()

function isValidHex(hex: string): boolean {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)
}

/** Same color at a given alpha, for translucent surfaces (badges, rings).
 *  Uses color-mix so it also works with non-hex values like hsl(var(--x)). */
function colorWithAlpha(color: string, alpha: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`
}

function ColorSwatch({
  color,
  onClick,
  size = 28,
}: {
  color: string
  onClick: () => void
  size?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[4px] border border-black/10 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
      }}
      title={color}
    />
  )
}

function SimpleColorGrid({ onSelect }: { onSelect: (hex: string) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-8 gap-1">
        {SIMPLE_PALETTE[0].map((color) => (
          <ColorSwatch key={color} color={color} onClick={() => onSelect(color)} />
        ))}
      </div>
      {COLOR_ROWS.map((row, rowIdx) => (
        <div key={rowIdx} className="grid grid-cols-8 gap-1">
          {row.map((color) => (
            <ColorSwatch key={color} color={color} onClick={() => onSelect(color)} />
          ))}
        </div>
      ))}
    </div>
  )
}

function AdvancedColorPicker({
  initialColor,
  onSelect,
  onReset,
  onLiveChange,
}: {
  initialColor: string
  onSelect: (hex: string) => void
  onReset: () => void
  /** Fired on every intermediate change (drag / typing) so the consumer can
   *  preview the color live, before it is confirmed with "Apply". */
  onLiveChange?: (hex: string) => void
}) {
  const { text } = useTabsDisplay()
  const initialHsv = React.useMemo(() => {
    return hexToHsv(initialColor) || { h: 0, s: 100, v: 100 }
  }, [initialColor])

  const [hsv, setHsv] = React.useState<HSV>(initialHsv)
  const [hexInput, setHexInput] = React.useState(initialColor)
  const [isDraggingSV, setIsDraggingSV] = React.useState(false)
  const [isDraggingHue, setIsDraggingHue] = React.useState(false)
  const isTypingRef = React.useRef(false)

  const svRef = React.useRef<HTMLDivElement>(null)
  const hueRef = React.useRef<HTMLDivElement>(null)

  const rgb = React.useMemo(() => hsvToRgb(hsv), [hsv])
  const hex = React.useMemo(() => hsvToHex(hsv), [hsv])

  React.useEffect(() => {
    if (!isTypingRef.current) {
      setHexInput(hex)
    }
  }, [hex])

  const updateFromHsv = React.useCallback((newHsv: HSV) => {
    setHsv(newHsv)
    onLiveChange?.(hsvToHex(newHsv))
  }, [onLiveChange])

  const handleSVInteraction = React.useCallback(
    (clientX: number, clientY: number) => {
      if (!svRef.current) return
      const rect = svRef.current.getBoundingClientRect()
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
      updateFromHsv({ ...hsv, s: Math.round(x * 100), v: Math.round((1 - y) * 100) })
    },
    [hsv, updateFromHsv]
  )

  const handleHueInteraction = React.useCallback(
    (clientX: number) => {
      if (!hueRef.current) return
      const rect = hueRef.current.getBoundingClientRect()
      const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      updateFromHsv({ ...hsv, h: Math.round(x * 360) })
    },
    [hsv, updateFromHsv]
  )

  React.useEffect(() => {
    if (!isDraggingSV && !isDraggingHue) return

    const handleMouseMove = (e: MouseEvent) => {
      if (isDraggingSV) handleSVInteraction(e.clientX, e.clientY)
      if (isDraggingHue) handleHueInteraction(e.clientX)
    }
    const handleMouseUp = () => {
      setIsDraggingSV(false)
      setIsDraggingHue(false)
    }

    window.addEventListener("mousemove", handleMouseMove)
    window.addEventListener("mouseup", handleMouseUp)
    return () => {
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("mouseup", handleMouseUp)
    }
  }, [isDraggingSV, isDraggingHue, handleSVInteraction, handleHueInteraction])

  const handleTouchStartSV = (e: React.TouchEvent) => {
    setIsDraggingSV(true)
    const touch = e.touches[0]
    handleSVInteraction(touch.clientX, touch.clientY)
  }

  const handleTouchStartHue = (e: React.TouchEvent) => {
    setIsDraggingHue(true)
    const touch = e.touches[0]
    handleHueInteraction(touch.clientX)
  }

  const handleHexInputChange = (value: string) => {
    isTypingRef.current = true
    const prefixed = value.startsWith("#") ? value : `#${value}`
    setHexInput(prefixed)
    if (isValidHex(prefixed)) {
      const newHsv = hexToHsv(prefixed)
      if (newHsv) updateFromHsv(newHsv)
    }
    setTimeout(() => {
      isTypingRef.current = false
    }, 500)
  }

  const handleRgbChange = (channel: "r" | "g" | "b", value: string) => {
    const num = parseInt(value, 10)
    if (isNaN(num) || num < 0 || num > 255) return
    const newRgb = { ...rgb, [channel]: num }
    updateFromHsv(rgbToHsv(newRgb))
  }

  const svBackground = React.useMemo(() => {
    return hsvToHex({ h: hsv.h, s: 100, v: 100 })
  }, [hsv.h])

  const svX = hsv.s / 100
  const svY = 1 - hsv.v / 100
  const hueX = hsv.h / 360

  return (
    <div className="space-y-3">
      <div
        ref={svRef}
        className="relative w-full h-[180px] rounded-md cursor-crosshair overflow-hidden select-none"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${svBackground})`,
        }}
        onMouseDown={(e) => {
          setIsDraggingSV(true)
          handleSVInteraction(e.clientX, e.clientY)
        }}
        onTouchStart={handleTouchStartSV}
      >
        <div
          className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${svX * 100}%`,
            top: `${svY * 100}%`,
          }}
        />
      </div>

      <div
        ref={hueRef}
        className="relative w-full h-3 rounded-full cursor-pointer select-none"
        style={{
          background:
            "linear-gradient(to right, hsl(0,100%,50%), hsl(60,100%,50%), hsl(120,100%,50%), hsl(180,100%,50%), hsl(240,100%,50%), hsl(300,100%,50%), hsl(360,100%,50%))",
        }}
        onMouseDown={(e) => {
          setIsDraggingHue(true)
          handleHueInteraction(e.clientX)
        }}
        onTouchStart={handleTouchStartHue}
      >
        <div
          className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${hueX * 100}%`,
            top: "50%",
            backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
          }}
        />
      </div>

      <div className="flex items-center gap-2">
        <div
          className="w-8 h-8 rounded border border-black/10 shrink-0"
          style={{ backgroundColor: hex }}
        />
        <div className="relative flex-1">
          <span className="absolute start-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            #
          </span>
          <Input
            value={hexInput.replace("#", "")}
            onChange={(e) => handleHexInputChange(e.target.value)}
            className="h-8 ps-5 text-xs font-mono"
            maxLength={6}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(["r", "g", "b"] as const).map((channel) => (
          <div key={channel} className="flex flex-col gap-1">
            <label className="text-[10px] text-muted-foreground uppercase font-medium">
              {channel}
            </label>
            <Input
              type="number"
              min={0}
              max={255}
              value={rgb[channel]}
              onChange={(e) => handleRgbChange(channel, e.target.value)}
              className="h-8 text-xs font-mono px-2"
            />
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSelect(hex)}
          className="flex-1 text-xs font-medium text-primary-foreground bg-primary hover:bg-primary/90 transition-colors py-1.5 rounded-md"
        >
          {text('Apply')}
        </button>
        <button
          type="button"
          onClick={onReset}
          className="flex-1 text-xs text-muted-foreground hover:text-foreground transition-colors py-1.5"
        >
          {text('Reset to default')}
        </button>
      </div>
    </div>
  )
}

function ColorPickerContent({
  currentColor,
  onSelect,
  onReset,
  onPreview,
}: {
  currentColor: string
  onSelect: (hex: string) => void
  onReset: () => void
  /** Live preview while the advanced picker is being dragged. */
  onPreview?: (hex: string) => void
}) {
  const { text, dir } = useTabsDisplay()
  return (
    <Tabs dir={dir} defaultValue="simple" className="w-full">
      <TabsList className="w-full rounded-none border-b">
        <TabsTrigger value="simple" className="flex-1 rounded-none">
          {text('Simple')}
        </TabsTrigger>
        <TabsTrigger value="advanced" className="flex-1 rounded-none">
          {text('Advanced')}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="simple" className="p-3 space-y-3">
        <SimpleColorGrid
          onSelect={(hex) => {
            onSelect(hex)
          }}
        />
        <button
          type="button"
          onClick={onReset}
          className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          {text('Reset to default')}
        </button>
      </TabsContent>

      <TabsContent value="advanced" className="p-3 space-y-3">
        <AdvancedColorPicker
          initialColor={currentColor}
          onSelect={onSelect}
          onReset={onReset}
          onLiveChange={onPreview}
        />
      </TabsContent>
    </Tabs>
  )
}

function SortableTab({
  item,
  isActive,
  onTabChange,
  onTabClose,
  onRenameTab,
  onColorChangeTab,
}: {
  item: CrmTabsProps["items"][number]
  isActive: boolean
  onTabChange: (id: string) => void
  onTabClose?: (id: string) => void
  onRenameTab?: (id: string, newName: string) => void
  onColorChangeTab?: (id: string, color: string) => void
}) {
  const isDraggable = item.canReorder ?? item.closable !== false

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: item.id,
    disabled: !isDraggable
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center group/sortable",
        isDragging && "z-50 opacity-50"
      )}
    >
      {isDraggable && (
        <div
          {...attributes}
          {...listeners}
          className="opacity-0 group-hover/sortable:opacity-100 transition-opacity cursor-grab active:cursor-grabbing flex items-center justify-center -ms-1 me-0.5"
        >
          <GripVertical className="h-3 w-3 text-muted-foreground" />
        </div>
      )}
      <Tab
        item={item}
        isActive={isActive}
        onTabChange={onTabChange}
        onTabClose={onTabClose}
        onRenameTab={onRenameTab}
        onColorChangeTab={onColorChangeTab}
      />
    </div>
  )
}

function Tab({
  item,
  isActive,
  onTabChange,
  onTabClose,
  onRenameTab,
  onColorChangeTab,
}: {
  item: CrmTabsProps["items"][number]
  isActive: boolean
  onTabChange: (id: string) => void
  onTabClose?: (id: string) => void
  onRenameTab?: (id: string, newName: string) => void
  onColorChangeTab?: (id: string, color: string) => void
}) {
  const [isRenaming, setIsRenaming] = React.useState(false)
  const [renameValue, setRenameValue] = React.useState(item.label)
  const [isColorPickerOpen, setIsColorPickerOpen] = React.useState(false)
  const { text, dir, number } = useTabsDisplay()
  // In-progress color while the picker dialog is open, so the pill previews the
  // change live instead of only committing it on "Apply".
  const [previewColor, setPreviewColor] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const canRename = !!onRenameTab && item.canRename !== false
  const hasMenu = canRename || onColorChangeTab || (item.closable && onTabClose)

  React.useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isRenaming])

  const handleRenameSubmit = () => {
    if (renameValue.trim() && renameValue !== item.label) {
      onRenameTab?.(item.id, renameValue.trim())
    }
    setIsRenaming(false)
  }

  const handleColorSelect = (color: string) => {
    setPreviewColor(null)
    onColorChangeTab?.(item.id, color)
    setIsColorPickerOpen(false)
  }

  // Color chosen for this view (previewed while the picker is open). Falls back
  // to the brand blue (matching the reference design) for the active tab.
  const viewColor = previewColor ?? item.color ?? ""
  const hasViewColor = Boolean(viewColor)
  const accentColor = viewColor || "hsl(var(--stage-blue))"
  const tabContent = (
    <div className="flex items-center gap-2">
      {item.icon && <span className="opacity-70">{item.icon}</span>}
      {isRenaming ? (
        <input
          ref={inputRef}
          type="text"
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          onBlur={handleRenameSubmit}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleRenameSubmit()
            if (e.key === "Escape") {
              setRenameValue(item.label)
              setIsRenaming(false)
            }
          }}
          className="text-sm bg-transparent border-b border-current outline-none w-24 min-w-0"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <>
          {item.showCount !== false && <span
            className="inline-flex items-center justify-center min-w-[26px] h-[26px] px-2 rounded-full text-[12px] font-bold tabular-nums leading-none"
            style={
              isActive
                ? // Count follows the view color along with the label.
                  { backgroundColor: colorWithAlpha(accentColor, 0.16), color: accentColor }
                : hasViewColor
                  ? { backgroundColor: "hsl(var(--foreground) / 0.10)", color: accentColor }
                  : {
                      backgroundColor: "hsl(var(--foreground) / 0.10)",
                      color: "hsl(var(--foreground) / 0.70)"
                    }
            }
          >
            {number(item.count ?? 0)}
          </span>}
          <span className="text-sm font-medium whitespace-nowrap select-none">
            {item.label}
          </span>
        </>
      )}
    </div>
  )

  return (
    <div
      onClick={() => onTabChange(item.id)}
      role="tab"
      aria-selected={isActive}
      tabIndex={0}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onTabChange(item.id) }
      }}
      className={cn(
        "group relative flex items-center h-10 px-4 cursor-pointer transition-all duration-200 outline-none rounded-[10px] border text-sm",
        isActive
          ? // Font-only coloring: the view color paints the text, the pill itself
            // keeps the neutral card surface (default blue included).
            "font-semibold border-border bg-card shadow-sm hover:bg-muted/50"
          : "font-medium border-border bg-card text-foreground hover:bg-muted/50"
      )}
      // A view keeps its own color on the label (and its count) whether or not it
      // is the active tab; an uncolored tab only picks up the brand blue while
      // active, and otherwise stays the default foreground.
      style={hasViewColor || isActive ? { color: accentColor } : undefined}
    >
      {hasMenu ? (
        <div className="flex items-center gap-1">
          <div className="flex items-center gap-2">
            {tabContent}
          </div>
          <DropdownMenu dir={dir}>
            <DropdownMenuTrigger asChild>
              <button
                onClick={(e) => e.stopPropagation()}
                aria-label={`${text('Manage saved view')}: ${item.label}`}
                className="flex items-center justify-center p-0.5 rounded hover:bg-foreground/10 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronDown className="h-3 w-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              {canRename && (
                <DropdownMenuItem onClick={(e) => { 
                  e.stopPropagation(); 
                  setRenameValue(item.label)
                  setIsRenaming(true) 
                }}>
                  <Pencil className="h-4 w-4 me-2" />
                  {text('Rename')}
                </DropdownMenuItem>
              )}
              {onColorChangeTab && (
                <DropdownMenuItem onClick={(e) => { 
                  e.stopPropagation()
                  setTimeout(() => setIsColorPickerOpen(true), 100)
                }}>
                  <Palette className="h-4 w-4 me-2" />
                  {text('Change color')}
                </DropdownMenuItem>
              )}
              {item.closable && onTabClose && (
                <>
                  <div className="h-px bg-border my-1" />
                  <DropdownMenuItem 
                    onClick={(e) => { 
                      e.stopPropagation()
                      onTabClose(item.id)
                    }}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 me-2" />
                    {text('Delete')}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : (
        tabContent
      )}
      {/* Rename Dialog */}
      <Dialog open={isRenaming} onOpenChange={(open) => {
        if (!open) {
          setRenameValue(item.label)
          setIsRenaming(false)
        }
      }}>
        <DialogContent dir={dir} className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{text('Rename view')}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              ref={inputRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRenameSubmit()
              }}
              placeholder={text('Enter view name')}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => {
              setRenameValue(item.label)
              setIsRenaming(false)
            }}>
              {text('Cancel')}
            </Button>
            <Button onClick={handleRenameSubmit} disabled={!renameValue.trim()}>
              {text('Save')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Color Picker Dialog */}
      <Dialog open={isColorPickerOpen} onOpenChange={(open) => {
        if (!open) setPreviewColor(null)
        setIsColorPickerOpen(open)
      }}>
        <DialogContent dir={dir} className="sm:max-w-[380px] p-0">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>{text('Change color')}</DialogTitle>
          </DialogHeader>
          <ColorPickerContent
            currentColor={previewColor ?? item.color ?? "#3b82f6"}
            onSelect={handleColorSelect}
            onReset={() => handleColorSelect("")}
            onPreview={setPreviewColor}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function CrmTabs({ 
  items, 
  activeTab, 
  onTabChange,
  onTabClose,
  onAddTab,
  onReorder,
  onRenameTab,
  onColorChangeTab,
  className,
  maxItems = 10,
  addDisabled = false,
  language,
  dir,
}: CrmTabsProps) {
  const display = React.useMemo(
    () => ({ language: displayLanguage({ language }), dir: displayDir({ language, dir }) }),
    [language, dir]
  )
  const isAtLimit = items.length >= maxItems
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = items.findIndex(item => item.id === active.id)
    const newIndex = items.findIndex(item => item.id === over.id)

    if (oldIndex !== -1 && newIndex !== -1) {
      if (items.slice(Math.min(oldIndex, newIndex), Math.max(oldIndex, newIndex) + 1)
        .some(item => item.canReorder === false)) return
      const newItems = arrayMove(items, oldIndex, newIndex)
      onReorder?.(newItems)
    }
  }

  return (
    <TabsDisplayContext.Provider value={display}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <div className={cn("flex shrink min-w-0 items-center h-full overflow-x-auto no-scrollbar", className)}>
          <SortableContext items={items.map(i => i.id)} strategy={horizontalListSortingStrategy}>
            <div className="flex items-center h-full gap-2 shrink-0">
              {items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <React.Fragment key={item.id}>
                    <SortableTab
                      item={item}
                      isActive={isActive}
                      onTabChange={onTabChange}
                      onTabClose={onTabClose}
                      onRenameTab={onRenameTab}
                      onColorChangeTab={onColorChangeTab}
                    />
                  </React.Fragment>
                );
              })}

              <button
                onClick={onAddTab}
                disabled={isAtLimit || addDisabled}
                title={isAtLimit
                  ? displayText(display, 'Maximum {count} tabs allowed', { count: maxItems })
                  : displayText(display, 'Add new tab')}
                className={cn(
                  "flex items-center gap-1.5 h-10 px-4 rounded-[10px] border transition-all shrink-0 text-sm font-medium",
                  isAtLimit
                    ? "text-muted-foreground/30 cursor-not-allowed border-border/50 bg-muted/30"
                    : "text-foreground/70 border-border bg-card hover:text-primary hover:border-primary/40 hover:bg-primary/5"
                )}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{displayText(display, 'New View')}</span>
              </button>
            </div>
          </SortableContext>
        </div>
      </DndContext>
    </TabsDisplayContext.Provider>
  )
}
