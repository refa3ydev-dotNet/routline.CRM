'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ReportsSectionSkeleton } from '@/components/shared/LoadingSkeleton'

const SalesSection = dynamic(
  () => import('../sections/sales-section').then((m) => ({ default: m.SalesSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function SalesReportPage() {
  return (
    <ReportsPageShell section="sales">
      <SalesSection />
    </ReportsPageShell>
  )
}
