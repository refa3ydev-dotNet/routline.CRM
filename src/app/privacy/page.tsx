import type { Metadata } from 'next'
import { PrivacyPage } from '@/components/legal/PrivacyPage'

export const metadata: Metadata = {
	title: 'Privacy Policy',
	description:
		'Learn how Rootline CRM collects, uses, protects, and retains your data — plus your rights, legal bases, cookies, and how to contact our privacy team.',
}

export default function Privacy() {
	return <PrivacyPage />
}
