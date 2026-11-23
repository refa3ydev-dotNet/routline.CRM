"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors } from "@dnd-kit/core"
import type { DragEndEvent } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy, arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { FormEditorSkeleton } from "@/components/shared/LoadingSkeleton"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import {
  buildCatalogSidebarGroups,
  toggleCatalogProperty,
  toggleCatalogRequired,
  useFormLayout,
} from "@/hooks/use-form-layout"
import type { FormLayoutObjectType } from "@/services/form-layouts"
import { serviceErrorText } from "@/lib/service-error"
import { displayText, type TranslationParams } from "@/lib/application-i18n"
import { DraggableFieldRow } from "./DraggableFieldRow"
import { EditorHeader } from "./EditorHeader"
import { FormLayoutLoadErrorCard, FormLayoutStatusBanner } from "./FormLayoutStatusBanner"
import { PropertySelectionSidebar } from "./PropertySelectionSidebar"

interface FormLayoutSettingsEditorProps {
  objectType: FormLayoutObjectType
  backHref: string
  title: string
  createHeading: string
  entityLabel: string
  docsNote: string
  docsNoteSuffix: string
  initialExpandedGroups?: string[]
  saveSuccessMessage?: string
}

const DEFAULT_EXPANDED_GROUPS = ["general", "deal-info", "company-info", "ticket-info", "order-info", "product-info"]

export function FormLayoutSettingsEditor({
  objectType,
  backHref,
  title,
  createHeading,
  entityLabel,
  docsNote,
  docsNoteSuffix,
  initialExpandedGroups,
  saveSuccessMessage,
}: FormLayoutSettingsEditorProps) {
  const router = useRouter()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback(
    (value: string, params?: TranslationParams) => displayText({ language }, value, params),
    [language]
  )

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
  } = useFormLayout(objectType)

  const [searchQuery, setSearchQuery] = React.useState("")
  const [expandedGroups, setExpandedGroups] = React.useState<string[]>(
    () => initialExpandedGroups ?? DEFAULT_EXPANDED_GROUPS
  )
  const [showResetConfirm, setShowResetConfirm] = React.useState(false)

  const groups = React.useMemo(
    () => buildCatalogSidebarGroups(catalog, formFields),
    [catalog, formFields]
  )

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  React.useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasChanges) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [hasChanges])

  const handleClose = () => router.push(backHref)

  const handleSave = async (shouldClose = false) => {
    const success = await save()
    if (success) {
      toast.success(text(saveSuccessMessage ?? "Form layout saved"))
      if (shouldClose) router.push(backHref)
    } else {
      toast.error(serviceErrorText(language, saveError, text("Could not save form layout.")))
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
    setExpandedGroups((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]
    )
  }

  const toggleProperty = (propertyId: string) => {
    setFormFields((prev) =>
      toggleCatalogProperty(prev, catalog, propertyId, canManage, (msg) =>
        toast.error(text(msg))
      )
    )
  }

  const toggleRequired = (propertyId: string) => {
    setFormFields((prev) =>
      toggleCatalogRequired(prev, catalog, propertyId, canManage, (label) =>
        toast.error(text("{field} must be required", { field: label }))
      )
    )
  }

  const handleReorder = (newFields: typeof formFields) => {
    if (!canManage) return
    setFormFields(newFields)
  }

  return (
    <div dir={dir} lang={language} className="flex flex-col h-screen w-full bg-background font-sans">
      {loading ? (
        <FormEditorSkeleton />
      ) : loadError ? (
        <FormLayoutLoadErrorCard
          error={loadError}
          onRetry={retry}
          onBack={handleClose}
          language={language}
        />
      ) : (
        <>
          <EditorHeader
            onClose={handleClose}
            onSave={handleSave}
            onReset={handleReset}
            saving={saving}
            hasChanges={hasChanges}
            canManage={canManage}
            title={title}
            language={language}
            dir={dir}
          />

          <div className="flex-1 flex overflow-hidden">
            <PropertySelectionSidebar
              groups={groups}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              expandedGroups={expandedGroups}
              onToggleGroup={toggleGroup}
              onToggleProperty={toggleProperty}
              docsNote={docsNote}
              docsNoteSuffix={docsNoteSuffix}
              entityLabel={entityLabel}
              disabled={!canManage}
              language={language}
              dir={dir}
            />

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
                  <div className="px-8 py-7 border-b border-border">
                    <h2 className="text-xl font-bold text-foreground tracking-tight">
                      {text(createHeading)}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                      {text("Configure the fields your team will see when adding a new {entity} record.", {
                        entity: text(entityLabel),
                      })}
                    </p>
                  </div>

                  <div className="p-8 space-y-6">
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={(event: DragEndEvent) => {
                        if (!canManage) return
                        const { active, over } = event
                        if (!over || active.id === over.id) return
                        const oldIndex = formFields.findIndex((f) => f.id === active.id)
                        const newIndex = formFields.findIndex((f) => f.id === over.id)
                        if (oldIndex === -1 || newIndex === -1) return
                        handleReorder(arrayMove(formFields, oldIndex, newIndex))
                      }}
                    >
                      <SortableContext
                        items={formFields.map((f) => f.id)}
                        strategy={verticalListSortingStrategy}
                      >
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

          <ConfirmDialog
            open={showResetConfirm}
            onOpenChange={setShowResetConfirm}
            onConfirm={executeReset}
            dir={dir}
            title={text("Reset form configuration?")}
            description={text(
              "Are you sure you want to reset the form to default properties? All custom selections and order will be lost."
            )}
            cancelText={text("Cancel")}
            confirmText={text("Reset form")}
          />
        </>
      )}
    </div>
  )
}
