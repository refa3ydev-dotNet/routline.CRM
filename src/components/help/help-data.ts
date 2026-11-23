export type Locale = 'ar' | 'en'

export const helpContent = {
	ar: {
		hero: {
			label: 'مركز المساعدة',
			title: 'كيف نساعدك اليوم؟',
			subtitle:
				'أدلة قصيرة وواضحة تأخذك خطوة بخطوة، وفريق دعم حقيقي يجيبك بالعربية والإنجليزية عندما تحتاجه.',
		},
		explore: {
			eyebrow: 'Help Center',
			title: 'ابحث في أدلة المساعدة',
			subtitle: 'اكتب كلمة مثل «استيراد» أو «الفوترة» وسنُظهر لك الأقسام والمقالات المناسبة.',
			placeholder: 'ابحث عن دليل أو مقال...',
			emptyTitle: 'لا توجد نتائج مطابقة',
			emptyDescription: 'جرّب كلمة مختلفة، أو تصفح الأقسام والمقالات الشائعة بالأسفل.',
		},
		categories: {
			eyebrow: 'الأقسام',
			title: 'تصفّح حسب الموضوع',
			subtitle: 'كل ما يحتاجه فريقك مجمّع في أقسام واضحة مع عدد المقالات في كل قسم.',
			countLabel: 'مقالات',
			items: [
				{
					icon: 'rocket',
					title: 'البداية والإعداد',
					description: 'أنشئ حسابك، استورد بياناتك، وجهّز فريقك خلال أيام لا أسابيع.',
					count: 9,
					href: '#article-import',
				},
				{
					icon: 'users',
					title: 'جهات الاتصال والعملاء',
					description: 'نظّم قاعدة عملائك وابنِ ملفًا متكاملًا لكل تفاعل ومتابعة قادمة.',
					count: 7,
					href: '/faq',
				},
				{
					icon: 'git-branch',
					title: 'الصفقات وخطوط الأنابيب',
					description: 'اضبط المراحل والقواعد وتابع كل فرصة حتى لحظة الإغلاق.',
					count: 8,
					href: '#article-pipeline',
				},
				{
					icon: 'bar-chart-3',
					title: 'التقارير والأتمتة',
					description: 'ابنِ تقاريرك الخاصة ودع النظام يتولى المتابعات والتنبيهات.',
					count: 6,
					href: '#article-reports',
				},
				{
					icon: 'credit-card',
					title: 'الفوترة والاشتراكات',
					description: 'الخطط والدفع والترقية والفواتير الرسمية في مكان واحد.',
					count: 5,
					href: '#article-billing',
				},
				{
					icon: 'shield',
					title: 'الأمان والصلاحيات',
					description: 'أدوار الفريق والتحقق بخطوتين وحماية بيانات عملائك.',
					count: 6,
					href: '#article-security',
				},
			],
		},
		popular: {
			eyebrow: 'الأكثر قراءة',
			title: 'المقالات الأكثر شيوعًا',
			subtitle: 'اختصرنا عليك الوقت: هذه الأدلة التي يرجع إليها فريقك أسبوعيًا.',
			readLabel: 'اقرأ الدليل',
			items: [
				{
					id: 'import',
					title: 'كيف تستورد عملاءك من Excel',
					description: 'ارفع ملف Excel أو CSV، طابق الأعمدة بحقول المنصة، ثم راجع البيانات قبل التأكيد.',
				},
				{
					id: 'pipeline',
					title: 'تخصيص مراحل خط الأنابيب',
					description: 'أضف المراحل وسمّها واضبط قواعد الانتقال لتعكس دورة بيعك الحقيقية.',
				},
				{
					id: 'permissions',
					title: 'إدارة أدوار وصلاحيات الفريق',
					description: 'حدّد ما يستطيع كل عضو رؤيته وتعديله داخل مساحة العمل.',
				},
				{
					id: 'billing',
					title: 'الترقية أو تغيير خطتك',
					description: 'قارن الخطط وحوّل اشتراكك فورًا مع احتساب الفرق تناسبيًا على دورتك.',
				},
				{
					id: 'reports',
					title: 'إنشاء تقرير مبيعات مخصص',
					description: 'اختر المؤشرات والفترة الزمنية ثم صدّر التقرير بصيغة Excel أو PDF.',
				},
				{
					id: 'security',
					title: 'تفعيل التحقق بخطوتين',
					description: 'احمِ حسابات فريقك بخطوة إضافية أثناء تسجيل الدخول إلى المنصة.',
				},
			],
		},
		support: {
			eyebrow: 'تواصل معنا',
			title: 'لم تجد إجابتك؟',
			subtitle: 'اكتب لنا أو اتصل بنا مباشرة — فريق الدعم بالعربية والإنجليزية جاهز لمساعدتك.',
			items: [
				{
					icon: 'mail',
					title: 'البريد الإلكتروني',
					description: 'اكتب لنا تفاصيل استفسارك ونعود إليك برد مفصّل خلال ساعات العمل.',
					action: 'info@rootline-crm.example.com',
					href: 'mailto:info@rootline-crm.example.com',
				},
				{
					icon: 'phone',
					title: 'اتصل بنا',
					description: 'تحدث مباشرة مع أحد مختصي الدعم لحل أسرع عندما تكون المشكلة عاجلة.',
					action: '+201272728222',
					href: 'tel:+201272728222',
				},
				{
					icon: 'book-open',
					title: 'قاعدة المعرفة',
					description: 'أدلة مكتوبة وخطوات مصوّرة تصفحها في أي وقت ودون انتظار رد.',
					action: 'تصفح الأسئلة الشائعة',
					href: '/faq',
				},
			],
		},
		cta: {
			title: 'جاهز لتجربة Rootline CRM بنفسك؟',
			subtitle: 'أنشئ حسابك خلال دقيقتين، أو احجز عرضًا توضيحيًا مع فريقنا لنُجيب عن كل أسئلتك.',
			primary: { label: 'ابدأ مجانًا', href: '/login' },
			secondary: { label: 'احجز عرضًا توضيحيًا', href: '/demo' },
			badges: ['بدون عقود ارتباط', 'إعداد في دقائق', 'دعم فني بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'Help Center',
			title: 'How can we help you today?',
			subtitle:
				'Short, clear guides that walk you through every step — plus a real support team that answers in Arabic and English when you need it.',
		},
		explore: {
			eyebrow: 'Help Center',
			title: 'Search the help docs',
			subtitle: 'Type a word like “import” or “billing” and we will surface the right categories and articles.',
			placeholder: 'Search for a guide or article...',
			emptyTitle: 'No matching results',
			emptyDescription: 'Try a different word, or browse the categories and popular articles below.',
		},
		categories: {
			eyebrow: 'Categories',
			title: 'Browse by topic',
			subtitle: 'Everything your team needs, grouped into clear categories with the article count for each one.',
			countLabel: 'articles',
			items: [
				{
					icon: 'rocket',
					title: 'Getting Started & Setup',
					description: 'Create your account, import your data, and onboard your team in days, not weeks.',
					count: 9,
					href: '#article-import',
				},
				{
					icon: 'users',
					title: 'Contacts & Customers',
					description: 'Organize your customer base and build a complete record of every interaction.',
					count: 7,
					href: '/faq',
				},
				{
					icon: 'git-branch',
					title: 'Deals & Pipelines',
					description: 'Configure stages and rules, then follow every opportunity to close.',
					count: 8,
					href: '#article-pipeline',
				},
				{
					icon: 'bar-chart-3',
					title: 'Reports & Automation',
					description: 'Build your own reports while the system handles follow-ups and alerts.',
					count: 6,
					href: '#article-reports',
				},
				{
					icon: 'credit-card',
					title: 'Billing & Subscriptions',
					description: 'Plans, payments, upgrades, and official invoices in one place.',
					count: 5,
					href: '#article-billing',
				},
				{
					icon: 'shield',
					title: 'Security & Permissions',
					description: 'Team roles, two-factor authentication, and keeping customer data protected.',
					count: 6,
					href: '#article-security',
				},
			],
		},
		popular: {
			eyebrow: 'Most read',
			title: 'Popular articles',
			subtitle: 'We saved you the scrolling: these are the guides your team comes back to every week.',
			readLabel: 'Read the guide',
			items: [
				{
					id: 'import',
					title: 'How to import your contacts from Excel',
					description: 'Upload an Excel or CSV file, map the columns to platform fields, then review before confirming.',
				},
				{
					id: 'pipeline',
					title: 'Customizing your pipeline stages',
					description: 'Add and rename stages and define transition rules that mirror your real sales cycle.',
				},
				{
					id: 'permissions',
					title: 'Managing team roles and permissions',
					description: 'Decide exactly what each member can view and edit inside the workspace.',
				},
				{
					id: 'billing',
					title: 'Upgrading or changing your plan',
					description: 'Compare plans and switch instantly with the difference prorated on your current cycle.',
				},
				{
					id: 'reports',
					title: 'Building a custom sales report',
					description: 'Pick your metrics and date range, then export the report as Excel or PDF.',
				},
				{
					id: 'security',
					title: 'Enabling two-factor authentication',
					description: 'Add one extra step at sign-in to keep every team account protected.',
				},
			],
		},
		support: {
			eyebrow: 'Contact us',
			title: 'Still cannot find an answer?',
			subtitle: 'Email or call us directly — our Arabic and English support team is ready to help.',
			items: [
				{
					icon: 'mail',
					title: 'Email support',
					description: 'Tell us what you need and we will come back with a detailed answer within business hours.',
					action: 'info@rootline-crm.example.com',
					href: 'mailto:info@rootline-crm.example.com',
				},
				{
					icon: 'phone',
					title: 'Call us',
					description: 'Speak directly with a support specialist for a faster answer when it is urgent.',
					action: '+201272728222',
					href: 'tel:+201272728222',
				},
				{
					icon: 'book-open',
					title: 'Knowledge base',
					description: 'Written guides and step-by-step walkthroughs you can browse at any time, no waiting.',
					action: 'Browse the FAQ',
					href: '/faq',
				},
			],
		},
		cta: {
			title: 'Ready to try Rootline CRM yourself?',
			subtitle: 'Create your account in two minutes, or book a live demo with our team and we will answer every question.',
			primary: { label: 'Start for free', href: '/login' },
			secondary: { label: 'Book a demo', href: '/demo' },
			badges: ['No lock-in contracts', 'Set up in minutes', 'Arabic support'],
		},
	},
} as const
