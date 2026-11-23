import type { Metadata } from 'next'
import { BlogPage } from '@/components/blog/BlogPage'

export const metadata: Metadata = {
	title: 'Blog',
	description:
		'Practical articles from the Rootline CRM team on sales pipelines, follow-ups, reporting, data quality, and automation.',
}

export default function Blog() {
	return <BlogPage />
}
