import { CrmTableSkeleton } from "@/components/shared/LoadingSkeleton"

export default function CompaniesLoading() {
  return (
    <div className="flex flex-col h-full w-full bg-background">
      <div className="flex-1 p-0">
        <CrmTableSkeleton />
      </div>
    </div>
  )
}
