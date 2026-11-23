'use client';
import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MenuToggleIcon } from '@/components/ui/menu-toggle-icon';
import { ChevronDownIcon } from 'lucide-react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import Image from 'next/image';
import {
	NavigationMenu,
	NavigationMenuLink,
	NavigationMenuList,
} from '@/components/ui/navigation-menu';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type HeaderProps = {
	locale?: 'ar' | 'en';
	onToggleLocale?: () => void;
};

const navItems = [
	{ href: '/', key: 'home' },
	{ href: '/features', key: 'features' },
	{ href: '/about', key: 'about' },
	{ href: '/blog', key: 'blog' },
	{ href: '/contact', key: 'contact' },
] as const;

const moreNavItems = [
	{ href: '/customers', key: 'customers' },
	{ href: '/testimonials', key: 'testimonials' },
	{ href: '/faq', key: 'faq' },
	{ href: '/help', key: 'help' },
	{ href: '/careers', key: 'careers' },
	{ href: '/security', key: 'security' },
	{ href: '/privacy', key: 'privacy' },
	{ href: '/terms', key: 'terms' },
] as const;

const mobileNavItems = [
	{ href: '/', key: 'home' },
	{ href: '/features', key: 'features' },
	{ href: '/about', key: 'about' },
	{ href: '/customers', key: 'customers' },
	{ href: '/testimonials', key: 'testimonials' },
	{ href: '/blog', key: 'blog' },
	{ href: '/faq', key: 'faq' },
	{ href: '/help', key: 'help' },
	{ href: '/careers', key: 'careers' },
	{ href: '/security', key: 'security' },
	{ href: '/privacy', key: 'privacy' },
	{ href: '/terms', key: 'terms' },
	{ href: '/contact', key: 'contact' },
] as const;

const navLabels = {
	ar: {
		home: 'الرئيسية',
		features: 'المميزات',
		about: 'عن المنصة',
		blog: 'المدونة',
		demo: 'احجز عرضًا',
		contact: 'تواصل معنا',
		customers: 'عملاؤنا',
		testimonials: 'آراء العملاء',
		faq: 'الأسئلة الشائعة',
		help: 'مركز المساعدة',
		careers: 'وظائف',
		security: 'الأمان',
		privacy: 'الخصوصية',
		terms: 'الشروط',
		more: 'المزيد',
		signIn: 'تسجيل الدخول',
	},
	en: {
		home: 'Home',
		features: 'Features',
		about: 'About',
		blog: 'Blog',
		demo: 'Book a Demo',
		contact: 'Contact',
		customers: 'Customers',
		testimonials: 'Testimonials',
		faq: 'FAQ',
		help: 'Help Center',
		careers: 'Careers',
		security: 'Security',
		privacy: 'Privacy',
		terms: 'Terms',
		more: 'More',
		signIn: 'Sign In',
	},
} as const;

export function Header({ locale = 'ar', onToggleLocale }: HeaderProps) {
	const [open, setOpen] = React.useState(false);
	const scrolled = useScroll(10);
	const labels = navLabels[locale];

	React.useEffect(() => {
		if (open) {
			document.body.style.overflow = 'hidden';
		} else {
			document.body.style.overflow = '';
		}
		return () => {
			document.body.style.overflow = '';
		};
	}, [open]);

	return (
		<header
			className={cn(
				'header-light fixed inset-x-0 top-0 z-50 w-full border-b border-transparent bg-white text-slate-950',
				{
					'border-slate-200 shadow-sm': scrolled,
				},
			)}
		>
			<nav className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
				<div className="flex items-center gap-5">
					<Link href="/" className="-ml-2 flex shrink-0 items-center gap-2" aria-label="Home">
						<Image
							src="/logo-vector-white-2.png"
							alt="Rootline CRM"
							width={96}
							height={96}
							className="h-12 w-auto brightness-0"
						/>
						<span
							className="hidden text-lg font-bold text-slate-950 xl:block"
							style={{ fontFamily: 'var(--font-lexend), var(--font-sans)' }}
						>
							Rootline CRM
						</span>
					</Link>
					<NavigationMenu className="ml-2 hidden lg:flex">
						<NavigationMenuList>
							{navItems.map((item) => (
								<NavigationMenuLink key={item.href} className="px-3" asChild>
									<Link
										href={item.href}
										className="whitespace-nowrap rounded-md p-2 text-base font-medium hover:bg-accent"
									>
										{labels[item.key]}
									</Link>
								</NavigationMenuLink>
							))}
						</NavigationMenuList>
					</NavigationMenu>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant="ghost"
								className="ml-1 hidden whitespace-nowrap px-4 text-base font-medium text-slate-950 hover:bg-accent hover:text-slate-950 lg:inline-flex"
							>
								{labels.more}
								<ChevronDownIcon className="size-4" aria-hidden="true" />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="start" className="w-52 p-1">
							{moreNavItems.map((item) => (
								<DropdownMenuItem
									key={item.href}
									asChild
									className="cursor-pointer text-base font-medium"
								>
									<Link href={item.href}>{labels[item.key]}</Link>
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
				<div className="hidden items-center gap-2 lg:flex">
					{onToggleLocale && (
						<Button
							variant="ghost"
							size="sm"
							onClick={onToggleLocale}
							aria-label="Toggle language"
							className="text-slate-700 hover:bg-slate-100 hover:text-slate-950"
						>
							{locale === 'ar' ? 'EN' : 'عربي'}
						</Button>
					)}
					<Button
						asChild
						variant="outline"
						className="border-slate-200 bg-white text-slate-950 hover:bg-slate-100 hover:text-slate-950"
					>
						<Link href="/login">{labels.signIn}</Link>
					</Button>
					<Button
						asChild
						className="border-transparent bg-[#f5a623] text-black hover:bg-[#e0931a] hover:text-black"
					>
						<Link href="/demo" className="whitespace-nowrap">{labels.demo}</Link>
					</Button>
				</div>
				<Button
					size="icon"
					variant="outline"
					onClick={() => setOpen(!open)}
					className="lg:hidden"
					aria-expanded={open}
					aria-controls="mobile-menu"
					aria-label="Toggle menu"
				>
					<MenuToggleIcon open={open} className="size-5" duration={300} />
				</Button>
			</nav>
			<MobileMenu
				open={open}
				dir={locale === 'ar' ? 'rtl' : 'ltr'}
				className="flex flex-col justify-between gap-2 overflow-y-auto"
			>
				<NavigationMenu className="max-w-full">
					<div className="flex w-full flex-col gap-y-2">
						{mobileNavItems.map((item) => (
							<NavigationMenuLink
								key={item.href}
								asChild
								className="block rounded-sm p-2 text-base font-medium hover:bg-accent"
							>
								<Link href={item.href} onClick={() => setOpen(false)}>
									{labels[item.key]}
								</Link>
							</NavigationMenuLink>
						))}
					</div>
				</NavigationMenu>
				<div className="flex flex-col gap-2">
					{onToggleLocale && (
						<Button
							variant="ghost"
							className="w-full"
							onClick={onToggleLocale}
							aria-label="Toggle language"
						>
							{locale === 'ar' ? 'EN' : 'عربي'}
						</Button>
					)}
					<Button
						className="w-full border-slate-200 bg-white text-slate-950 hover:bg-slate-100 hover:text-slate-950"
						variant="outline"
						asChild
					>
						<Link href="/login" onClick={() => setOpen(false)}>{labels.signIn}</Link>
					</Button>
					<Button
						className="w-full border-transparent bg-[#f5a623] text-black hover:bg-[#e0931a] hover:text-black"
						asChild
					>
						<Link href="/demo" onClick={() => setOpen(false)}>{labels.demo}</Link>
					</Button>
				</div>
			</MobileMenu>
		</header>
	);
}

type MobileMenuProps = React.ComponentProps<'div'> & {
	open: boolean;
};

function MobileMenu({ open, children, className, ...props }: MobileMenuProps) {
	if (!open || typeof window === 'undefined') return null;

	return createPortal(
		<div
			id="mobile-menu"
			className={cn(
				'header-light bg-white text-slate-950',
				'fixed top-16 right-0 bottom-0 left-0 z-40 flex flex-col overflow-hidden border-y border-slate-200 lg:hidden',
			)}
		>
			<div
				data-slot={open ? 'open' : 'closed'}
				className={cn(
					'data-[slot=open]:animate-in data-[slot=open]:zoom-in-97 ease-out',
					'size-full p-4',
					className,
				)}
				{...props}
			>
				{children}
			</div>
		</div>,
		document.body,
	);
}

function useScroll(threshold: number) {
	return React.useSyncExternalStore(
		(callback) => {
			const onScroll = () => callback();
			window.addEventListener('scroll', onScroll, { passive: true });
			return () => window.removeEventListener('scroll', onScroll);
		},
		() => window.scrollY > threshold,
		() => false,
	);
}
