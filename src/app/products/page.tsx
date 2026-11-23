"use client"

import * as React from "react"
import { getProductColumns } from "./columns"
import { productsService, type ProductFilters } from "@/services/products"
import { ShoppingBag, Plus, Package } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { useAuth } from "@/hooks/use-auth"
import type { SortingState } from "@tanstack/react-table"

// Generic CRM Components
import { CrmPageLayout, CrmPageHeader, CrmPageContent } from "@/components/crm/CrmPageLayout"
import { CrmTabs } from "@/components/crm/CrmTabs"
import { CrmDataTable, type CrmServerPagination } from "@/components/crm/CrmDataTable"
import dynamic from "next/dynamic"

const RecordPreviewPanel = dynamic(
  () => import("@/components/crm/RecordPreviewPanel").then((mod) => ({ default: mod.RecordPreviewPanel })),
  { ssr: false }
)
const PropertyHistoryPanel = dynamic(
  () => import("@/components/crm/PropertyHistoryPanel").then((mod) => ({ default: mod.PropertyHistoryPanel })),
  { ssr: false }
)
const CreateProductSheet = dynamic(
  () => import("./create-product-sheet").then((mod) => ({ default: mod.CreateProductSheet })),
  { ssr: false }
)
const BulkEditSheet = dynamic(
  () => import("@/components/crm/BulkEditSheet").then((mod) => ({ default: mod.BulkEditSheet })),
  { ssr: false }
)

import { CrmFilterBar, type GenericActiveFilter } from "@/components/crm/CrmFilterBar"
import { CrmFilterSidebar, type SidebarFilterConfig } from "@/components/crm/CrmFilterSidebar"
import { useCrmFilters } from "@/hooks/use-crm-filters"
import { SummaryStatsBar, type SummaryStat } from "@/components/crm/SummaryStatsBar"
import { useBulkSelection } from "@/hooks/use-bulk-selection"
import { BulkActionToolbar } from "@/components/crm/BulkActionToolbar"
import type { BulkEditField } from "@/components/crm/BulkEditSheet"
import { ExportSlideOver, type ExportColumn, type ExportFormat, type ExportScope } from "@/components/crm/ExportSlideOver"
import { EmptyState } from "@/components/shared/EmptyState"
import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"
import { usePanelCards } from "@/hooks/use-panel-cards"
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider"
import { displayText } from "@/lib/application-i18n"
import { serviceErrorText } from "@/lib/service-error"
import { useRealtimeRecords } from "@/hooks/use-realtime-records"
import type { Product, ProductListMeta } from "@/lib/types/crm"
import {
  PRODUCT_TYPE_OPTIONS,
  BILLING_FREQUENCY_OPTIONS,
  STANDARD_FOLDER_OPTIONS,
  PRODUCT_STATUS_OPTIONS,
} from "@/lib/field-configs/products"

const DEFAULT_PAGE_SIZE = 25

export default function ProductsPage() {
  const { workspaceId } = useAuth()
  const { language, dir } = useSettingsLanguage()
  const text = React.useCallback((value: string) => displayText({ language }, value), [language])

  const [activeTab, setActiveTab] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const [products, setProducts] = React.useState<Product[]>([])
  const [listMeta, setListMeta] = React.useState<ProductListMeta | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [summaryFilter, setSummaryFilter] = React.useState<string | null>(null)
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "created_at", desc: true }])
  const [refreshKey, setRefreshKey] = React.useState(0)

  // Sheets & Panels
  const [isCreateSheetOpen, setIsCreateSheetOpen] = React.useState(false)
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false)
  const [exportOpen, setExportOpen] = React.useState(false)
  const [selectedProduct, setSelectedProduct] = React.useState<Product | null>(null)
  const [historyProduct, setHistoryProduct] = React.useState<Product | null>(null)
  const [historyPanelOpen, setHistoryPanelOpen] = React.useState(false)

  const { tableSettings, saveTableSettings } = usePanelCards("products")
  const pageSize = typeof tableSettings?.pagination === "number" ? tableSettings.pagination : DEFAULT_PAGE_SIZE

  const {
    filters,
    activeFilterCount,
    sidebarOpen,
    setSidebarOpen,
    updateSearch,
    toggleProperty,
    updateNumber,
    clearAll,
    removeAdvancedFilter,
    addAdvancedFilter,
  } = useCrmFilters()

  // Real-time synchronization
  useRealtimeRecords({
    workspaceId,
    resources: ["products", "saved_views"],
    onChange: () => {
      setRefreshKey((k) => k + 1)
    },
  })

  // Sorting columns
  const sortBy = sorting[0]?.id || "created_at"
  const sortDir = sorting[0]?.desc ? "desc" : "asc"

  const languageRef = React.useRef(language)
  const textRef = React.useRef(text)
  React.useLayoutEffect(() => {
    languageRef.current = language
    textRef.current = text
  }, [language, text])

  // Load products from server
  React.useEffect(() => {
    if (!workspaceId) return
    const controller = new AbortController()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync loading state on query changes
    setLoading(true)

    const fetchProducts = async () => {
      try {
        const baseView = activeTab === "active" || activeTab === "archived" ? activeTab : "all"
        const reqSummary = summaryFilter === "no_sku" || summaryFilter === "duplicates" ? summaryFilter : undefined

        const res = await productsService.getAll(
          {
            search: filters.search || undefined,
            baseView,
            statuses: filters.properties.status?.length ? filters.properties.status : undefined,
            productFolders: (filters.properties.product_folder || filters.properties.productFolder)?.length
              ? filters.properties.product_folder || filters.properties.productFolder
              : undefined,
            productTypes: filters.properties.product_type?.length ? filters.properties.product_type : undefined,
            billingFrequencies: filters.properties.billing_frequency?.length
              ? filters.properties.billing_frequency
              : undefined,
            ownerIds: filters.properties.owner?.length ? filters.properties.owner : undefined,
            priceMin: filters.numbers.unit_price?.min ? Number(filters.numbers.unit_price.min) : undefined,
            priceMax: filters.numbers.unit_price?.max ? Number(filters.numbers.unit_price.max) : undefined,
            dateRanges: filters.dateRanges,
            summary: reqSummary,
          },
          {
            page,
            limit: pageSize,
            sortBy,
            sortDir,
            signal: controller.signal,
          }
        )

        if (controller.signal.aborted) return

        if (res.error) {
          toast.error(serviceErrorText(languageRef.current, res.error, textRef.current("Failed to load products")))
          return
        }

        setProducts(res.data || [])
        setListMeta(res.meta || null)
      } catch {
        if (!controller.signal.aborted) {
          toast.error(textRef.current("Failed to load products"))
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void fetchProducts()
    return () => {
      controller.abort()
    }
  }, [
    workspaceId,
    page,
    pageSize,
    activeTab,
    summaryFilter,
    filters,
    sortBy,
    sortDir,
    refreshKey,
  ])

  // Summary statistics bar
  const productStats: SummaryStat<Product>[] = React.useMemo(() => {
    return [
      {
        key: "all",
        label: text("All products"),
        filterFn: () => true,
        count: listMeta?.counts?.all ?? listMeta?.total ?? 0,
      },
      {
        key: "active",
        label: text("Active"),
        color: "text-emerald-600 dark:text-emerald-400",
        filterFn: (p: Product) => p.status === "active" || p.status === "Active",
        count: listMeta?.counts?.active ?? 0,
      },
      {
        key: "archived",
        label: text("Archived"),
        color: "text-muted-foreground",
        filterFn: (p: Product) => p.status === "archived" || p.status === "Archived",
        count: listMeta?.counts?.archived ?? 0,
      },
      {
        key: "no_sku",
        label: text("No SKU"),
        color: "text-amber-600 dark:text-amber-400",
        filterFn: (p: Product) => !p.sku,
        count: listMeta?.counts?.no_sku ?? 0,
      },
      {
        key: "duplicates",
        label: text("Duplicates"),
        color: "text-destructive",
        filterFn: () => true,
        count: listMeta?.counts?.duplicates ?? 0,
      },
    ]
  }, [text, listMeta])

  // Row selection
  const { selectedIds, selectedItems, toggleOne, clearSelection, count } = useBulkSelection(products)

  // Columns definition
  const productColumns = React.useMemo(
    () =>
      getProductColumns({
        language,
        onRowClick: (product) => setSelectedProduct(product),
      }),
    [language]
  )

  // Server pagination adapter
  const handlePageSizeChange = React.useCallback(
    (size: number) => {
      void saveTableSettings({ ...tableSettings, pagination: size })
      setPage(1)
    },
    [saveTableSettings, tableSettings]
  )

  const serverPagination = React.useMemo<CrmServerPagination>(
    () => ({
      page,
      pageSize,
      total: listMeta?.total ?? products.length,
      onPageChange: (newPage) => setPage(newPage),
      onPageSizeChange: handlePageSizeChange,
    }),
    [page, pageSize, listMeta?.total, products.length, handlePageSizeChange]
  )

  // In-cell quick update
  const handleUpdateCell = async (product: Product, columnId: string, value: unknown) => {
    try {
      const updates: Record<string, unknown> = { [columnId]: value }
      if (columnId === "unit_price" || columnId === "unit_cost") {
        const num = typeof value === "number" ? value : parseFloat(String(value).replace(/[^0-9.-]+/g, ""))
        if (isNaN(num)) throw new Error(text("Invalid price format"))
        updates[columnId] = num
      }

      const res = await productsService.update(product.id, updates, product.version)
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to update product")))
        return
      }

      toast.success(text("Product updated successfully"))
      setRefreshKey((k) => k + 1)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : text("Failed to update product"))
    }
  }

  // Bulk deletion
  const handleBulkDelete = async () => {
    try {
      const ids = Array.from(selectedIds)
      const versions: Record<string, string> = {}
      for (const item of selectedItems) {
        if (item.version) versions[item.id] = item.version
      }
      const res = await productsService.bulk("delete", ids, { versions })
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to delete products")))
        return
      }
      const succeeded = res.data?.succeeded ?? ids.length
      const failed = res.data?.failed ?? 0
      if (succeeded > 0) {
        toast.success(
          language === "ar" ? `تم حذف ${succeeded} منتج بنجاح` : `Deleted ${succeeded} product(s)`
        )
      }
      if (failed > 0) {
        toast.error(
          language === "ar" ? `فشل حذف ${failed} منتج` : `Failed to delete ${failed} product(s)`
        )
      }
      clearSelection()
      setRefreshKey((k) => k + 1)
    } catch {
      toast.error(text("Failed to delete products"))
    }
  }

  // Bulk edit
  const bulkEditFields: BulkEditField[] = React.useMemo(
    () => [
      {
        id: "status",
        label: text("Status"),
        type: "select",
        options: [
          { value: "active", label: text("Active") },
          { value: "archived", label: text("Archived") },
        ],
      },
      {
        id: "product_type",
        label: text("Product type"),
        type: "select",
        options: PRODUCT_TYPE_OPTIONS.map((t) => ({
          value: t.value,
          label: language === "ar" ? t.labelAr : t.label,
        })),
      },
      {
        id: "product_folder",
        label: text("Product folder"),
        type: "select",
        options: STANDARD_FOLDER_OPTIONS.map((f) => ({
          value: f.value,
          label: language === "ar" ? f.labelAr : f.label,
        })),
      },
      {
        id: "billing_frequency",
        label: text("Billing frequency"),
        type: "select",
        options: BILLING_FREQUENCY_OPTIONS.map((b) => ({
          value: b.value,
          label: language === "ar" ? b.labelAr : b.label,
        })),
      },
      {
        id: "unit_price",
        label: text("Unit price"),
        type: "number",
        placeholder: "0.00",
      },
    ],
    [text, language]
  )

  const handleBulkEditUpdate = async (updates: Record<string, unknown>) => {
    try {
      const patch: Record<string, unknown> = {}
      if (updates.status) patch.status = updates.status
      if (updates.product_type) patch.product_type = updates.product_type
      if (updates.product_folder) patch.product_folder = updates.product_folder
      if (updates.billing_frequency) patch.billing_frequency = updates.billing_frequency
      if (updates.unit_price != null && updates.unit_price !== "") {
        patch.unit_price = Number(updates.unit_price)
      }

      const ids = Array.from(selectedIds)
      const versions: Record<string, string> = {}
      for (const item of selectedItems) {
        if (item.version) versions[item.id] = item.version
      }
      const res = await productsService.bulk("update", ids, { versions, fields: patch })
      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Failed to update products")))
        return { success: 0, failed: ids.length }
      }

      const succeeded = res.data?.succeeded ?? ids.length
      const failed = res.data?.failed ?? 0
      if (succeeded > 0) {
        toast.success(
          language === "ar" ? `تم تحديث ${succeeded} منتج بنجاح` : `Updated ${succeeded} product(s)`
        )
      }
      if (failed > 0) {
        toast.error(
          language === "ar" ? `فشل تحديث ${failed} منتج` : `Failed to update ${failed} product(s)`
        )
      }
      clearSelection()
      setRefreshKey((k) => k + 1)
      return { success: succeeded, failed }
    } catch {
      toast.error(text("Failed to update products"))
      return { success: 0, failed: selectedIds.size }
    }
  }

  // Export SlideOver
  const exportColumns = React.useMemo<ExportColumn[]>(
    () => [
      { id: "name", label: text("Product name"), visible: true },
      { id: "sku", label: text("SKU"), visible: true },
      { id: "status", label: text("Status"), visible: true },
      { id: "unit_price", label: text("Unit price"), visible: true },
      { id: "unit_cost", label: text("Unit cost"), visible: true },
      { id: "margin", label: text("Margin"), visible: true },
      { id: "currency", label: text("Currency"), visible: true },
      { id: "product_folder", label: text("Product folder"), visible: true },
      { id: "product_type", label: text("Product type"), visible: true },
      { id: "billing_frequency", label: text("Billing frequency"), visible: true },
      { id: "created_at", label: text("Create Date"), visible: true },
    ],
    [text]
  )

  const handleExportSlideOver = async (_format: ExportFormat, columnIds: string[], scope: ExportScope) => {
    try {
      const exportFilters: ProductFilters = {
        search: filters.search || undefined,
        baseView: activeTab === "active" || activeTab === "archived" ? activeTab : "all",
        statuses: filters.properties.status?.length ? filters.properties.status : undefined,
        productFolders: (filters.properties.product_folder || filters.properties.productFolder)?.length
          ? filters.properties.product_folder || filters.properties.productFolder
          : undefined,
        productTypes: filters.properties.product_type?.length ? filters.properties.product_type : undefined,
        billingFrequencies: filters.properties.billing_frequency?.length
          ? filters.properties.billing_frequency
          : undefined,
        ownerIds: filters.properties.owner?.length ? filters.properties.owner : undefined,
        priceMin: filters.numbers.unit_price?.min ? Number(filters.numbers.unit_price.min) : undefined,
        priceMax: filters.numbers.unit_price?.max ? Number(filters.numbers.unit_price.max) : undefined,
        dateRanges: filters.dateRanges,
        summary: summaryFilter === "no_sku" || summaryFilter === "duplicates" ? summaryFilter : undefined,
      }

      const res = await productsService.export(exportFilters, {
        scope,
        columns: columnIds,
        ids: scope === "selected" ? Array.from(selectedIds) : undefined,
        sortBy,
        sortDir,
      })

      if (res.error) {
        toast.error(serviceErrorText(language, res.error, text("Export failed")))
        return false
      }

      if (res.data?.csv) {
        const blob = new Blob([res.data.csv], { type: "text/csv;charset=utf-8;" })
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = res.data.file_name || `products-${Date.now()}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        toast.success(
          language === "ar"
            ? `تم تصدير ${res.data.count} منتج بنجاح`
            : `Exported ${res.data.count} product(s)`
        )
        return true
      }
      return false
    } catch {
      toast.error(text("Export failed"))
      return false
    }
  }

  // Tabs configuration
  const tabItems = [
    { id: "all", label: text("All products"), count: listMeta?.counts?.all ?? listMeta?.total },
    { id: "active", label: text("Active"), count: listMeta?.counts?.active },
    { id: "archived", label: text("Archived"), count: listMeta?.counts?.archived },
  ]

  // Filter Bar configuration
  const activeFilters: GenericActiveFilter[] = [
    {
      id: "status",
      label: text("Status"),
      type: "searchable-property",
      options: PRODUCT_STATUS_OPTIONS.map((o) => o.value),
      value: filters.properties["status"] || [],
      onChange: (val) => toggleProperty("status", val),
    },
    {
      id: "product_folder",
      label: text("Product folder"),
      type: "searchable-property",
      options: STANDARD_FOLDER_OPTIONS.map((o) => o.value),
      value: filters.properties["product_folder"] || filters.properties["productFolder"] || [],
      onChange: (val) => toggleProperty("product_folder", val),
    },
    {
      id: "product_type",
      label: text("Product type"),
      type: "searchable-property",
      options: PRODUCT_TYPE_OPTIONS.map((o) => o.value),
      value: filters.properties["product_type"] || [],
      onChange: (val) => toggleProperty("product_type", val),
    },
  ]

  const sidebarConfig: SidebarFilterConfig[] = [
    { id: "name", label: text("Product name"), type: "text" },
    { id: "sku", label: text("SKU"), type: "text" },
    { id: "status", label: text("Status"), type: "property", options: PRODUCT_STATUS_OPTIONS.map((o) => o.value) },
    { id: "product_folder", label: text("Product folder"), type: "property", options: STANDARD_FOLDER_OPTIONS.map((o) => o.value) },
    { id: "product_type", label: text("Product type"), type: "property", options: PRODUCT_TYPE_OPTIONS.map((o) => o.value) },
    { id: "createDate", label: text("Create Date"), type: "date" },
  ]

  return (
    <CrmPageLayout lang={language} dir={dir}>
      <CrmPageHeader
        title={text("Products")}
        icon={<ShoppingBag className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setIsCreateSheetOpen(true)}
              className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-4 gap-2 border-0 shadow-sm transition-all active:scale-95"
            >
              <Plus className="h-4 w-4" />
              {text("Create product")}
            </Button>
          </div>
        }
      >
        <CrmTabs
          items={tabItems}
          activeTab={activeTab}
          onTabChange={(id) => {
            setActiveTab(id)
            setPage(1)
          }}
          language={language}
          dir={dir}
          className="ms-0"
        />
      </CrmPageHeader>

      <div className="flex flex-col flex-1 min-h-0 border border-border rounded-xl overflow-hidden mx-2 mt-2">
        <CrmFilterBar
          placeholder={text("Search products...")}
          searchValue={filters.search}
          onSearchChange={(val) => {
            updateSearch(val)
            setPage(1)
          }}
          activeFilters={activeFilters}
          onClearAll={() => {
            clearAll()
            setSummaryFilter(null)
            setPage(1)
          }}
          activeFilterCount={activeFilterCount}
          onAdvancedFilterClick={() => setSidebarOpen(true)}
          onExportClick={() => setExportOpen(true)}
          tableSettings={tableSettings}
          onTableSettingsChange={saveTableSettings}
        />

        <CrmPageContent
          inlinePanel={
            <>
              {selectedProduct && (
                <RecordPreviewPanel
                  recordType="product"
                  recordId={selectedProduct?.id || null}
                  open={!!selectedProduct}
                  onOpenChange={(open) => !open && setSelectedProduct(null)}
                  onSuccess={() => setRefreshKey((k) => k + 1)}
                  refreshSignal={refreshKey}
                  language={language}
                  dir={dir}
                />
              )}
            </>
          }
        >
          <div className="p-2 flex-1 min-h-0 flex flex-col">
            <div className="bg-background rounded-xl border border-border/60 overflow-hidden flex-1 flex flex-col min-h-0">
              {!loading && (
                <SummaryStatsBar
                  data={products}
                  stats={productStats}
                  activeFilter={summaryFilter}
                  onFilterChange={(key) => {
                    setSummaryFilter(summaryFilter === key ? null : key)
                    setPage(1)
                  }}
                />
              )}

              {loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <CrmTableSkeleton columnCount={10} rowCount={6} />
                </div>
              ) : products.length === 0 ? (
                <div className="flex-1 flex items-center justify-center">
                  {filters.search || activeFilterCount > 0 || summaryFilter ? (
                    <EmptyState
                      variant="fancy"
                      title={text("No products found")}
                      description={text(
                        "We couldn't find any products matching your criteria. Try adjusting your filters or search query."
                      )}
                      icon={Package}
                      actionLabel={text("Clear all")}
                      onAction={() => {
                        clearAll()
                        setSummaryFilter(null)
                        setPage(1)
                      }}
                    />
                  ) : (
                    <EmptyState
                      variant="fancy"
                      title={language === "ar" ? "لا توجد منتجات بعد" : "No products in catalog yet"}
                      description={
                        language === "ar"
                          ? "أضف منتجك الأول لبدء بناء دليلك التجاري."
                          : "Add your first product to start building your catalog."
                      }
                      icon={Package}
                      actionLabel={text("Create product")}
                      onAction={() => setIsCreateSheetOpen(true)}
                    />
                  )}
                </div>
              ) : (
                <CrmDataTable
                  columns={productColumns}
                  data={products}
                  onUpdateCell={handleUpdateCell}
                  selectedIds={selectedIds}
                  onToggleOne={toggleOne}
                  entityName="product"
                  onRowClick={(product) => setSelectedProduct(product)}
                  tableSettings={tableSettings}
                  onHistoryClick={(product) => {
                    setHistoryProduct(product)
                    setHistoryPanelOpen(true)
                  }}
                  serverPagination={serverPagination}
                  sorting={sorting}
                  onSortingChange={(updater) => {
                    setSorting(updater)
                    setPage(1)
                  }}
                  hideFullPreview
                />
              )}
            </div>
          </div>
        </CrmPageContent>
      </div>

      <CrmFilterSidebar
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        filters={filters}
        config={sidebarConfig}
        onToggleProperty={toggleProperty}
        onUpdateNumber={updateNumber}
        onClearAll={clearAll}
        onAddAdvancedFilter={addAdvancedFilter}
        onRemoveAdvancedFilter={removeAdvancedFilter}
        activeFilterCount={activeFilterCount}
      />

      {isCreateSheetOpen && (
        <CreateProductSheet
          open={isCreateSheetOpen}
          onOpenChange={setIsCreateSheetOpen}
          onSuccess={() => setRefreshKey((k) => k + 1)}
        />
      )}

      {count > 0 && (
        <div className="fixed bottom-6 start-1/2 -translate-x-1/2 z-50">
          <BulkActionToolbar
            count={count}
            entityName="product"
            onDelete={handleBulkDelete}
            onExport={() => setExportOpen(true)}
            onEdit={() => setBulkEditOpen(true)}
            onClear={clearSelection}
            language={language}
            dir={dir}
          />
        </div>
      )}

      {bulkEditOpen && (
        <BulkEditSheet
          open={bulkEditOpen}
          onClose={() => setBulkEditOpen(false)}
          onSaved={() => {
            clearSelection()
            setRefreshKey((k) => k + 1)
          }}
          entityName="product"
          count={count}
          fields={bulkEditFields}
          onBulkUpdate={handleBulkEditUpdate}
          language={language}
          dir={dir}
        />
      )}

      <ExportSlideOver
        open={exportOpen}
        onOpenChange={setExportOpen}
        entityLabel="Products"
        columns={exportColumns}
        totalCount={listMeta?.total ?? products.length}
        filteredCount={listMeta?.total ?? products.length}
        selectedCount={count}
        hasActiveFilter={activeFilterCount > 0 || !!filters.search || !!summaryFilter}
        onExport={handleExportSlideOver}
        formats={["csv"]}
        language={language}
        dir={dir}
      />

      {historyPanelOpen && (
        <PropertyHistoryPanel
          entityType="product"
          entityId={historyProduct?.id || null}
          entityTitle={historyProduct?.name}
          open={historyPanelOpen}
          onOpenChange={setHistoryPanelOpen}
          language={language}
          dir={dir}
        />
      )}
    </CrmPageLayout>
  )
}
