import type { Metadata } from 'next'
import { FaqPage } from '@/components/faq/FaqPage'

export const metadata: Metadata = {
	title: 'FAQ',
	description:
		'Answers to frequently asked questions about Rootline CRM: plans and billing, features, security and privacy, data migration, and support.',
}

export default function Faq() {
	return <FaqPage />
}
