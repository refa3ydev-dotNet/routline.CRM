import type { Metadata } from 'next'
import { CustomersPage } from '@/components/customers/CustomersPage'

export const metadata: Metadata = {
	title: 'Customers',
	description:
		'Read Rootline CRM customer case studies: how sales teams increased conversions, shortened sales cycles, and closed more deals.',
}

export default function Customers() {
	return <CustomersPage />
}
