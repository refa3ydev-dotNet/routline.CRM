"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import {
  buildCatalogSidebarGroups,
  toggleCatalogProperty,
  toggleCatalogRequired,
  useFormLayout,
} from "@/hooks/use-form-layout"
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors } from "@dnd-kit/core"
import type { DragEndEvent } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy, arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable"
import { TASK_DEFAULT_FIELDS } from "./edit-task-form-editor-constants"
import { DraggableFieldRow } from "./DraggableFieldRow"
import { EditorHeader } from "./EditorHeader"
import { FormLayoutLoadErrorCard, FormLayoutStatusBanner } from "./FormLayoutStatusBanner"
import { PropertySelectionSidebar } from "./PropertySelectionSidebar"
import { serviceErrorText } from "@/lib/service-error"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText, type TranslationParams } from "@/lib/application-i18n"

interface EditTaskFormEditorProps {
  onClose: () => void
}

export function EditTaskFormEditor({ onClose }: EditTaskFormEditorProps) {
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback((value: string, params?: TranslationParams) => displayText({ language }, value, params), [language])
  const {
    formFields,
    setFormFields,
    loading,
    saving,
    hasChanges,
    save,
    reset: resetLayout,
    retry,
    reload,
    loadError,
    saveError,
    conflict,
    staleFromRealtime,
    canManage,
    catalog,
  } = useFormLayout('task')
  const [searchQuery, setSearchQuery] = React.useState("")
  const [expandedGroups, setExpandedGroups] = React.useState<string[]>([
    "task-details",
    "assignment-queue",
    "scheduling",
    "additional-info",
    "associations",
    "general",
  ])
  const [showResetConfirm, setShowResetConfirm] = React.useState(false)

  const groups = React.useMemo(
    () => buildCatalogSidebarGroups(catalog, formFields),
    [catalog, formFields]
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleReorder = (newFields: typeof formFields) => {
    if (!canManage) return
    setFormFields(newFields)
  }

  React.useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasChanges) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [hasChanges])

  const handleSave = async (shouldClose = false) => {
    const success = await save()
    if (success) {
      toast.success(text("Task form layout saved"))
      if (shouldClose) onClose()
    } else {
      toast.error(serviceErrorText(language, saveError, text("Failed to save form layout")))
    }
  }

  const handleReset = () => {
    if (!canManage) return
    setShowResetConfirm(true)
  }

  const executeReset = async () => {
    const ok = await resetLayout()
    if (ok) {
      toast.info(text("Default layout loaded into draft. Save to apply."))
    }
    setShowResetConfirm(false)
  }

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev =>
      prev.includes(groupId)
        ? prev.filter(id => id !== groupId)
        : [...prev, groupId]
    )
  }

  const toggleProperty = (propertyId: string) => {
    setFormFields(prev =>
      toggleCatalogProperty(prev, catalog, propertyId, canManage, (msg) =>
        toast.error(text(msg))
      )
    )
  }

  const toggleRequired = (propertyId: string) => {
    setFormFields(prev =>
      toggleCatalogRequired(prev, catalog, propertyId, canManage, (label) =>
        toast.error(text("{field} must be required", { field: label }))
      )
    )
  }

  return (
    <div dir={dir} lang={language} className="fixed inset-0 z-[9999] bg-background flex flex-col font-sans text-start">
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <FormLayoutLoadErrorCard error={loadError} onRetry={retry} onBack={onClose} language={language} />
      ) : (
      <>
      <EditorHeader onClose={onClose} onSave={handleSave} onReset={handleReset} saving={saving} hasChanges={hasChanges} canManage={canManage} title={text("Edit Task form")} language={language} dir={dir} />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Property Selection */}
        <PropertySelectionSidebar
          groups={groups}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          expandedGroups={expandedGroups}
          onToggleGroup={toggleGroup}
          onToggleProperty={toggleProperty}
          docsNote="Title"
          docsNoteSuffix="must be required."
          entityLabel="task"
          disabled={!canManage}
          language={language}
          dir={dir}
        />

        {/* Right Canvas - Form Preview */}
        <div className="flex-1 flex flex-col bg-muted/30 overflow-y-auto crm-scrollbar relative">
          <div className="w-full max-w-[720px] mx-auto py-10 px-8">
            <FormLayoutStatusBanner
              canManage={canManage}
              saveError={saveError}
              conflict={conflict}
              staleFromRealtime={staleFromRealtime}
              onReload={reload}
              language={language}
            />
            <div className="bg-background border border-border rounded-lg shadow-sm flex flex-col">
              {/* Form Header */}
              <div className="px-8 py-7 border-b border-border">
                <h2 className="text-xl font-bold text-foreground tracking-tight">{text("Create task")}</h2>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  {text("Configure the fields your team will use to add a new task record. Changes are saved automatically.")}
                </p>
              </div>

              {/* Draggable Properties */}
              <div className="p-8 space-y-6">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event: DragEndEvent) => {
                  if (!canManage) return
                  const { active, over } = event
                  if (!over || active.id === over.id) return
                  const oldIndex = formFields.findIndex(f => f.id === active.id)
                  const newIndex = formFields.findIndex(f => f.id === over.id)
                  if (oldIndex === -1 || newIndex === -1) return
                  handleReorder(arrayMove(formFields, oldIndex, newIndex))
                }}>
                  <SortableContext items={formFields.map(f => f.id)} strategy={verticalListSortingStrategy}>
                    {formFields.map((prop, index) => (
                      <DraggableFieldRow
                        key={prop.id}
                        prop={prop}
                        index={index}
                        disabled={!canManage}
                        toggleRequired={toggleRequired}
                        toggleProperty={toggleProperty}
                        language={language}
                      />
                    ))}
                  </SortableContext>
                </DndContext>
              </div>
            </div>
          </div>
        </div>

      </div>

      <style jsx global>{`
        .crm-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .crm-scrollbar::-webkit-scrollbar-track {
          background: hsl(var(--muted) / 0.5);
        }
        .crm-scrollbar::-webkit-scrollbar-thumb {
          background: hsl(var(--border));
          border-radius: 20px;
          border: 2px solid hsl(var(--border));
        }
        .crm-scrollbar::-webkit-scrollbar-thumb:hover {
          background: hsl(var(--primary) / 0.1);
        }
      `}</style>

      <ConfirmDialog
        open={showResetConfirm}
        onOpenChange={(open) => setShowResetConfirm(open)}
        onConfirm={executeReset}
        dir={dir}
        title={text("Reset form configuration?")}
        description={text("Are you sure you want to reset the form to default properties? All custom selections and order will be lost.")}
        cancelText={text("Cancel")}
        confirmText={text("Reset form")}
      />
      </>
      )}
    </div>
  )
}
