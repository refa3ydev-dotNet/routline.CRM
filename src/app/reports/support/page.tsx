'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ReportsSectionSkeleton } from '@/components/shared/LoadingSkeleton'

const SupportSection = dynamic(
  () => import('../sections/support-section').then((m) => ({ default: m.SupportSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function SupportReportPage() {
  return (
    <ReportsPageShell section="support">
      <SupportSection />
    </ReportsPageShell>
  )
}
