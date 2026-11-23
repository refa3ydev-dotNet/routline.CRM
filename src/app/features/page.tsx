import type { Metadata } from 'next'
import { FeaturesPage } from '@/components/features/FeaturesPage'

export const metadata: Metadata = {
	title: 'Features',
	description:
		'Explore Rootline CRM features: contact management, deals and pipelines, tasks, reports, documents, automation, and more.',
}

export default function Features() {
	return <FeaturesPage />
}
