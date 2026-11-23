'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ReportsSectionSkeleton } from '@/components/shared/LoadingSkeleton'

const CallsLogSection = dynamic(
  () => import('../sections/calls-log-section').then((m) => ({ default: m.CallsLogSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function CallsLogReportPage() {
  return (
    <ReportsPageShell section="calls-log">
      <CallsLogSection />
    </ReportsPageShell>
  )
}
