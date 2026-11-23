'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ReportsSectionSkeleton } from '@/components/shared/LoadingSkeleton'

const ExecutiveSummarySection = dynamic(
  () => import('./sections/executive-summary-section').then((m) => ({ default: m.ExecutiveSummarySection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function ReportsPage() {
  return (
    <ReportsPageShell section="executive">
      <ExecutiveSummarySection />
    </ReportsPageShell>
  )
}
