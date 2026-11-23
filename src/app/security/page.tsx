import type { Metadata } from 'next'
import { SecurityPage } from '@/components/security/SecurityPage'

export const metadata: Metadata = {
	title: 'Security',
	description:
		'How Rootline CRM protects your data: encryption in transit and at rest, role-based access, backups, monitoring, data isolation, and incident response.',
}

export default function Security() {
	return <SecurityPage />
}
