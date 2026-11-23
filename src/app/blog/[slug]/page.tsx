import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BlogPostPage } from '@/components/blog/BlogPostPage'
import { getPostBySlug, posts } from '@/components/blog/blog-data'

interface BlogPostRouteProps {
	params: Promise<{ slug: string }>
}

export function generateStaticParams() {
	return posts.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({ params }: BlogPostRouteProps): Promise<Metadata> {
	const { slug } = await params
	const post = getPostBySlug(slug)
	if (!post) {
		return { title: 'Blog', description: 'Articles from the Rootline CRM team.' }
	}
	return { title: post.title, description: post.excerpt }
}

export default async function BlogPostRoute({ params }: BlogPostRouteProps) {
	const { slug } = await params
	const post = getPostBySlug(slug)
	if (!post) {
		notFound()
	}
	return <BlogPostPage post={post} />
}
