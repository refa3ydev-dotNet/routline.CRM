'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ReportsSectionSkeleton } from '@/components/shared/LoadingSkeleton'

const CustomersSection = dynamic(
  () => import('../sections/customers-section').then((m) => ({ default: m.CustomersSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function CustomersReportPage() {
  return (
    <ReportsPageShell section="customers">
      <CustomersSection />
    </ReportsPageShell>
  )
}
