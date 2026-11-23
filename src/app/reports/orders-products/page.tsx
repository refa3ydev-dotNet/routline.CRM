'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import { ReportsPageShell } from '@/components/reports/ReportsPageShell'
import { ReportsSectionSkeleton } from '@/components/shared/LoadingSkeleton'

const OrdersSection = dynamic(
  () => import('../sections/orders-section').then((m) => ({ default: m.OrdersSection })),
  { loading: () => <ReportsSectionSkeleton />, ssr: false }
)

export default function OrdersProductsReportPage() {
  return (
    <ReportsPageShell section="orders-products">
      <OrdersSection />
    </ReportsPageShell>
  )
}
