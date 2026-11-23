import type { Metadata } from 'next'
import { TestimonialsPage } from '@/components/testimonials/TestimonialsPage'

export const metadata: Metadata = {
	title: 'Testimonials',
	description:
		'Read verified customer reviews and testimonials for Rootline CRM: 4.9/5 average rating from sales and operations teams.',
}

export default function Testimonials() {
	return <TestimonialsPage />
}
