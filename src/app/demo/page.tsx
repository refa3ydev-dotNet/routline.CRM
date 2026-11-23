import type { Metadata } from 'next'
import { DemoPage } from '@/components/demo/DemoPage'

export const metadata: Metadata = {
	title: 'Book a Demo',
	description:
		'Book a live 30-minute demo of Rootline CRM: a tailored walkthrough, transparent pricing answers, and clear next steps for your team.',
}

export default function Demo() {
	return <DemoPage />
}
