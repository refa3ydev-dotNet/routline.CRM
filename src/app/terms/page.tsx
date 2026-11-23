import type { Metadata } from 'next'
import { TermsPage } from '@/components/legal/TermsPage'

export const metadata: Metadata = {
	title: 'Terms of Service',
	description:
		'Read the terms governing your use of Rootline CRM: account responsibilities, acceptable use, subscriptions and billing, refunds, SLA, and liability.',
}

export default function Terms() {
	return <TermsPage />
}
