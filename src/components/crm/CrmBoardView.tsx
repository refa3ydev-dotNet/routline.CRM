"use client"

import * as React from "react"
import { MoreHorizontal, Pencil, ChevronDown, Eye, PanelRightOpen, PencilLine, Trash2 } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import {
  DndContext,
  pointerWithin,
  rectIntersection,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core"
import type { DragStartEvent, DragEndEvent } from "@dnd-kit/core"
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable"
import { useDroppable } from "@dnd-kit/core"
import { CSS } from "@dnd-kit/utilities"
import { displayDir, displayText, formatCount, type CrmDisplayProps } from "@/lib/application-i18n"

export interface BoardColumn {
  id: string
  label: string
  color: string
  weight?: number
  /**
   * Server figures for this column when the backend groups the board: `count` is every row of the
   * column regardless of how many cards loaded, `totalsByCurrency` their money, and `nextPage`
   * the list page still unloaded. Client-grouped boards omit them and fall back to the loaded
   * items, which is what every column always did.
   */
  count?: number
  totalsByCurrency?: { currency: string; amount: number }[]
  nextPage?: number | null
}

export type CardAction = 'full-preview' | 'sidebar-preview' | 'edit' | 'delete'

interface CrmBoardViewProps<T> extends CrmDisplayProps {
  data: T[]
  columns: BoardColumn[]
  groupField: keyof T
  onItemClick?: (item: T) => void
  onCardAction?: (item: T, action: CardAction) => void
  onDragEnd?: (result: { active: string; over: string | null; overColumn?: string }) => void
  renderCard: (item: T) => React.ReactNode
  renderFooter?: (items: T[], column: BoardColumn) => React.ReactNode
  className?: string
}

function SortableCardInner<T extends { id: string }>({
  item,
  onItemClick,
  onCardAction,
  renderCard,
  overlay = false,
  columnColor,
  language,
  dir,
}: {
  item: T
  onItemClick?: (item: T) => void
  onCardAction?: (item: T, action: CardAction) => void
  renderCard: (item: T) => React.ReactNode
  overlay?: boolean
  columnColor?: string
} & CrmDisplayProps) {
  const text = (value: string) => displayText({ language }, value)
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id })

  const style = overlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition: isDragging ? undefined : transition,
      }

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      style={style}
      {...(overlay ? {} : { ...attributes, ...listeners })}
      onClick={() => onItemClick?.(item)}
      className={cn(
        "board-card bg-card rounded-lg cursor-pointer group/card relative",
        "border border-border/60 hover:border-border",
        "transition-all duration-200",
        isDragging && !overlay && "sortable-dragging"
      )}
    >
      {columnColor && (
        <div
          className="absolute start-0 top-3 bottom-3 w-[3px] rounded-full opacity-60 group-hover/card:opacity-100 transition-opacity"
          style={{ backgroundColor: columnColor }}
        />
      )}

      <div className="p-4 ps-5">
        {renderCard(item)}
      </div>

      <div className="absolute bottom-2.5 end-2.5 flex items-center gap-1 opacity-0 group-hover/card:opacity-100 transition-opacity duration-150">
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <button
              aria-label={text('Card options')}
              onClick={(e) => e.stopPropagation()}
              className="p-1.5 hover:bg-muted/80 rounded-md transition-colors"
            >
              <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" sideOffset={4}>
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onCardAction?.(item, 'full-preview') }}>
              <Eye className="h-3.5 w-3.5" />
              {text('Full preview')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onCardAction?.(item, 'delete') }} variant="destructive">
              <Trash2 className="h-3.5 w-3.5" />
              {text('Delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

const SortableCard = React.memo(SortableCardInner) as typeof SortableCardInner

function ColumnInner<T extends { id: string }>({
  column,
  columnItems,
  onItemClick,
  onCardAction,
  renderCard,
  renderFooter,
  language,
  dir,
}: {
  column: BoardColumn
  columnItems: T[]
  onItemClick?: (item: T) => void
  onCardAction?: (item: T, action: CardAction) => void
  renderCard: (item: T) => React.ReactNode
  renderFooter?: (items: T[], column: BoardColumn) => React.ReactNode
} & CrmDisplayProps) {
  const text = (value: string) => displayText({ language }, value)
  const { setNodeRef: setDroppableRef, isOver } = useDroppable({
    id: column.id,
  })

  return (
    <div className="flex-1 min-w-[290px] max-w-[340px] flex flex-col group/column">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 px-1 pt-1">
        <div className="flex items-center gap-2.5">
          <span
            className="text-[11px] font-semibold text-white px-2.5 py-1 rounded-md tracking-wide uppercase"
            style={{ backgroundColor: column.color }}
          >
            {column.label}
          </span>
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
            {formatCount(language ?? 'en', column.count ?? columnItems.length)}
          </span>
        </div>
        <button
          aria-label={text('Column options')}
          className="p-1 hover:bg-muted/60 rounded-md transition-colors opacity-0 group-hover/column:opacity-100"
        >
          <ChevronDown className="h-4 w-4 text-muted-foreground rotate-[270deg]" aria-hidden="true" />
        </button>
      </div>

      {/* Card List */}
      <div
        ref={setDroppableRef}
        className={cn(
          "flex-1 space-y-2.5 min-h-[120px] overflow-y-auto no-scrollbar pb-4 rounded-xl transition-colors duration-200",
          isOver && "bg-primary/5 ring-2 ring-primary/20 ring-inset"
        )}
      >
        <SortableContext
          items={columnItems.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          {columnItems.map((item) => (
            <SortableCard
              key={item.id}
              item={item}
              onItemClick={onItemClick}
              onCardAction={onCardAction}
              renderCard={renderCard}
              columnColor={column.color}
              language={language}
              dir={dir}
            />
          ))}
        </SortableContext>

        {columnItems.length === 0 && (
          <div className="flex items-center justify-center h-24 text-[12px] text-muted-foreground/50 border-2 border-dashed border-border/40 rounded-xl mx-1">
            {text('Drop items here')}
          </div>
        )}
      </div>

      {/* Footer */}
      {renderFooter && columnItems.length > 0 && (
        <div className="mt-auto pt-2.5 border-t border-border/60 px-2 pb-1">
          {renderFooter(columnItems, column)}
        </div>
      )}
    </div>
  )
}

const Column = React.memo(ColumnInner) as typeof ColumnInner

export function CrmBoardView<T extends { id: string }>({
  data,
  columns,
  groupField,
  onItemClick,
  onCardAction,
  onDragEnd,
  renderCard,
  renderFooter,
  className,
  language = 'en',
  dir = displayDir({ language }),
}: CrmBoardViewProps<T>) {
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = React.useState(false)
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [activeItem, setActiveItem] = React.useState<T | undefined>(undefined)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor)
  )

  const groupedData = React.useMemo(() => {
    const map = new Map<string, T[]>()
    for (const col of columns) {
      map.set(col.id, data.filter(item => String(item[groupField]) === col.id))
    }
    return map
  }, [data, columns, groupField])

  React.useEffect(() => {
    const animation = requestAnimationFrame(() => setEnabled(true))
    return () => {
      cancelAnimationFrame(animation)
      setEnabled(false)
    }
  }, [])

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    setActiveId(active.id as string)
    const found = data.find(item => item.id === active.id)
    setActiveItem(found)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (!over) {
      setActiveId(null)
      setActiveItem(undefined)
      return
    }

    const activeIdStr = active.id as string
    const overIdStr = over.id as string

    // Find source column
    let sourceColumnId: string | null = null
    for (const [colId, items] of groupedData.entries()) {
      if (items.some(item => item.id === activeIdStr)) {
        sourceColumnId = colId
        break
      }
    }

    // Find target column
    let targetColumnId: string | null = null
    // Check if over matches a column ID (empty column drop)
    if (columns.some(col => col.id === overIdStr)) {
      targetColumnId = overIdStr
    } else {
      // Find which column the over item belongs to
      for (const [colId, items] of groupedData.entries()) {
        if (items.some(item => item.id === overIdStr)) {
          targetColumnId = colId
          break
        }
      }
    }

    if (sourceColumnId && targetColumnId) {
      const newGrouped = new Map(groupedData)

      if (sourceColumnId === targetColumnId) {
        // Same column reorder
        const columnItems = groupedData.get(sourceColumnId) || []
        const oldIndex = columnItems.findIndex(item => item.id === activeIdStr)
        const newIndex = columnItems.findIndex(item => item.id === overIdStr)

        if (oldIndex !== newIndex) {
          newGrouped.set(sourceColumnId, arrayMove(columnItems, oldIndex, newIndex))
        }
      } else {
        // Cross-column move
        const sourceItems = [...(groupedData.get(sourceColumnId) || [])]
        const targetItems = [...(groupedData.get(targetColumnId) || [])]
        const activeIndex = sourceItems.findIndex(item => item.id === activeIdStr)
        const overIndex = targetItems.findIndex(item => item.id === overIdStr)

        if (activeIndex !== -1) {
          const [movedItem] = sourceItems.splice(activeIndex, 1)
          const insertIndex = overIndex !== -1 ? overIndex : targetItems.length
          targetItems.splice(insertIndex, 0, movedItem)
          newGrouped.set(sourceColumnId, sourceItems)
          newGrouped.set(targetColumnId, targetItems)
        }
      }
    }

    onDragEnd?.({ active: activeIdStr, over: overIdStr, overColumn: targetColumnId || undefined })

    setActiveId(null)
    setActiveItem(undefined)
  }

  const handleDragCancel = () => {
    setActiveId(null)
    setActiveItem(undefined)
  }

  if (!enabled) {
    return null
  }

  return (
    <div dir={dir} className={cn("flex-1 flex flex-col min-h-0 bg-background", className)}>
      <DndContext
        sensors={sensors}
        collisionDetection={(args) => {
          const pointerCollisions = pointerWithin(args)
          if (pointerCollisions.length > 0) return pointerCollisions
          return rectIntersection(args)
        }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-x-auto crm-scrollbar"
        >
          <div className="flex flex-1 min-h-0 p-4 gap-5 pb-8">
            {columns.map((column) => (
              <Column
                key={column.id}
                column={column}
                columnItems={groupedData.get(column.id) || []}
                onItemClick={onItemClick}
                onCardAction={onCardAction}
                renderCard={renderCard}
                renderFooter={renderFooter}
                language={language}
                dir={dir}
              />
            ))}
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {activeItem && (
            <div dir={dir} className="board-card-overlay bg-card rounded-lg shadow-2xl border border-border/80 opacity-95 rotate-[1.5deg] scale-[1.03]">
              <div className="p-4 ps-5">
                {renderCard(activeItem)}
              </div>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
