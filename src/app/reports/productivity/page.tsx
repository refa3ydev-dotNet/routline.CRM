'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ReportsSectionSkeleton } from '@/components/shared/LoadingSkeleton'

const ProductivitySection = dynamic(
  () => import('../sections/productivity-section').then((m) => ({ default: m.ProductivitySection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function ProductivityReportPage() {
  return (
    <ReportsPageShell section="productivity">
      <ProductivitySection />
    </ReportsPageShell>
  )
}
