import type { Metadata } from 'next'
import { CareersPage } from '@/components/careers/CareersPage'

export const metadata: Metadata = {
	title: 'Careers',
	description:
		'Join Rootline CRM: explore open roles, our culture, benefits, and the four-step hiring process for engineers, designers, and go-to-market roles.',
}

export default function Careers() {
	return <CareersPage />
}
