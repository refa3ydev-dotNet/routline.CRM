import type { Metadata } from 'next'
import { HelpPage } from '@/components/help/HelpPage'

export const metadata: Metadata = {
	title: 'Help Center',
	description:
		'Browse the Rootline CRM help center: searchable guides, popular articles, and direct contact options for phone, email, and the knowledge base.',
}

export default function Help() {
	return <HelpPage />
}
