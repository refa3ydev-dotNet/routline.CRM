export type Locale = 'ar' | 'en'

export const featuresContent = {
	ar: {
		hero: {
			label: 'المميزات',
			title: 'كل ما يحتاجه فريق المبيعات في مكان واحد',
			subtitle:
				'من إدارة جهات الاتصال إلى التقارير التحليلية — كل أدوات فريقك متكاملة في منصة واحدة بسيطة وسريعة.',
			stats: [
				{ value: '10+', label: 'أداة متكاملة' },
				{ value: '500+', label: 'فريق مبيعات' },
				{ value: '98%', label: 'نسبة الرضا' },
				{ value: '24/7', label: 'دعم فني' },
			],
		},
		grid: {
			eyebrow: 'المميزات',
			title: 'أداة واحدة بدل عشرات الأدوات',
			subtitle: 'كل ما تحتاجه لإدارة العلاقة مع عملائك وتحويل الفرص إلى صفقات مغلقة.',
			items: [
				{
					icon: 'users',
					title: 'إدارة جهات الاتصال',
					description: 'قاعدة موحّدة لجميع عملائك وعملائك المحتملين مع سجل كامل لكل تفاعل.',
					points: ['ملفات عملاء متكاملة', 'تاريخ المكالمات والرسائل', 'بحث وتصنيف متقدم'],
				},
				{
					icon: 'git-branch',
					title: 'الصفقات وخطوط الأنابيب',
					description: 'تابع كل صفقة عبر مراحل واضحة واعرف بدقة أين يتوقف كل عقد.',
					points: ['عرض كانبان مرن', 'تحديث المراحل بالسحب', 'قيمة متوقعة لكل مرحلة'],
				},
				{
					icon: 'check-square',
					title: 'المهام والنشاطات',
					description: 'نظّم متابعة فريقك اليومية مع مهام ومواعيد ومسؤوليات واضحة.',
					points: ['متابعات تلقائية', 'تقويم ومواعيد', 'تنبيهات قبل الموعد'],
				},
				{
					icon: 'bar-chart-3',
					title: 'التقارير والتحليلات',
					description: 'لوحات تحكم فورية تكشف أداء فريقك وقنوات البيع الأعلى عائدًا.',
					points: ['تقارير مخصصة', 'مؤشرات لحظية', 'تصدير Excel و PDF'],
				},
				{
					icon: 'zap',
					title: 'الأتمتة والتنبيهات',
					description: 'دع النظام يذكّرك بالمتابعات ويحدّث الحالات ويوفّر وقتك.',
					points: ['قواعد أتمتة مرنة', 'تنبيهات فورية', 'تذكيرات تلقائية'],
				},
				{
					icon: 'file-text',
					title: 'إدارة المستندات',
					description: 'ارفع العروض والعقود والمرفقات واربطها مباشرة بالعملاء والصفقات.',
					points: ['ملف لكل صفقة', 'قوالب جاهزة', 'مشاركة آمنة'],
				},
				{
					icon: 'shopping-cart',
					title: 'إدارة الطلبات',
					description: 'أنشئ الطلبات وتابع حالتها من الطلب حتى التسليم والتحصيل.',
					points: ['حالات مرنة', 'ربط بالمنتجات', 'تقارير مبيعات'],
				},
				{
					icon: 'life-buoy',
					title: 'تذاكر الدعم',
					description: 'استقبل طلبات العملاء وتابع حلّها دون فقدها بين البريد والواتساب.',
					points: ['أولوية لكل تذكرة', 'سجل المحادثة', 'تصنيف تلقائي'],
				},
				{
					icon: 'shield',
					title: 'الفريق والصلاحيات',
					description: 'أضف فريقك وحدد ما يستطيع كل عضو رؤيته وتعديله بدقة.',
					points: ['أدوار وصلاحيات', 'تتبع الأنشطة', 'مساحات عمل متعددة'],
				},
				{
					icon: 'plug',
					title: 'التكاملات',
					description: 'اربط CRM بالبريد وواتساب وأدواتك المفضلة لتبقي البيانات متزامنة.',
					points: ['واتساب وبريد', 'استيراد وتصدير', 'واجهات برمجية جاهزة'],
				},
			],
		},
		steps: {
			eyebrow: 'كيف تبدأ',
			title: 'من التسجيل إلى أول صفقة في دقائق',
			subtitle: 'لا حاجة لخبرة تقنية أو تدديد طويل — نحن نرافقك في كل خطوة.',
			items: [
				{ number: '01', title: 'أنشئ حسابك', description: 'سجّل بياناتك وأنشئ مساحة عمل لفريقك خلال دقيقتين.' },
				{ number: '02', title: 'استورد بياناتك', description: 'ارفع عملاءك من Excel أو أضفهم يدويًا بسرعة.' },
				{ number: '03', title: 'خصّص خطوط الأنابيب', description: 'اضبط مراحل البيع لتناسب طريقة عمل فريقك تمامًا.' },
				{ number: '04', title: 'ابدأ الإغلاق', description: 'تابع الفرص اليومية وحوّلها إلى صفقات مغلقة.' },
			],
			cta: 'ابدأ مجانًا',
		},
		faq: {
			sectionTitle: 'FAQ',
			title: 'أسئلة شائعة عن المميزات',
			subtitle: 'كل ما تحتاج معرفته قبل البدء.',
			items: [
				{
					question: 'هل يمكنني استيراد بيانات عملائي من نظام آخر؟',
					answer:
						'نعم، يمكنك استيراد جهات الاتصال والصفقات من ملفات Excel أو CSV مباشرة، كما نوفر دعمًا خلال عملية الانتقال إذا كان حجم بياناتك كبيرًا.',
				},
				{
					question: 'هل تعمل المنصة على الجوال؟',
					answer:
						'نعم، الواجهة مصممة لتعمل بكفاءة على الجوال والتابلت والحاسوب دون الحاجة لتحميل تطبيق إضافي.',
				},
				{
					question: 'هل يمكن تخصيص مراحل خط الأنابيب؟',
					answer:
						'بالتأكيد. يمكنك إضافة أو حذف أو إعادة تسمية المراحل وضبط قواعد الانتقال بينها بما يعكس دورة بيعك الحقيقية.',
				},
				{
					question: 'هل المميزات متاحة في كل الخطط؟',
					answer:
						'المميزات الأساسية متاحة في جميع الخطط، بينما تزداد حدود الاستخدام والمميزات المتقدمة مع ترقية باقتك. تواصل معنا لتحديد الخطة المناسبة لفريقك.',
				},
				{
					question: 'هل تدعم المنصة اللغة العربية؟',
					answer:
						'نعم، الواجهة ثنائية اللغة بالكامل (عربي / إنجليزي) مع دعم الاتجاه من اليمين لليسار.',
				},
			],
		},
		cta: {
			title: 'جرب كل المميزات بنفسك',
			subtitle: 'ابدأ اليوم أو احجز عرضًا توضيحيًا مع فريقنا لتكتشف كيف تسرّع Rootline CRM نمو أعمالك.',
			primary: { label: 'ابدأ الآن', href: '/login' },
			secondary: { label: 'احجز عرضًا توضيحيًا', href: '/demo' },
			badges: ['بدون عقود ارتباط', 'إعداد في دقائق', 'دعم فني بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'Features',
			title: 'Everything your sales team needs in one place',
			subtitle:
				'From contact management to predictive reports — all your team’s tools unified in one simple, fast platform.',
			stats: [
				{ value: '10+', label: 'Integrated Tools' },
				{ value: '500+', label: 'Sales Teams' },
				{ value: '98%', label: 'Satisfaction Rate' },
				{ value: '24/7', label: 'Support' },
			],
		},
		grid: {
			eyebrow: 'Features',
			title: 'One tool instead of dozens',
			subtitle: 'Everything you need to manage customer relationships and turn opportunities into closed deals.',
			items: [
				{
					icon: 'users',
					title: 'Contact Management',
					description: 'A unified database for all your customers and leads with a complete history of every interaction.',
					points: ['Complete customer profiles', 'Call & message history', 'Advanced search & filters'],
				},
				{
					icon: 'git-branch',
					title: 'Deals & Pipelines',
					description: 'Track every deal through clear stages and know exactly where each deal is stuck.',
					points: ['Flexible kanban views', 'Drag-and-drop stages', 'Value forecast per stage'],
				},
				{
					icon: 'check-square',
					title: 'Tasks & Activities',
					description: 'Organize your team’s daily follow-ups with clear tasks, schedules, and ownership.',
					points: ['Automatic follow-ups', 'Calendar & scheduling', 'Reminders before due dates'],
				},
				{
					icon: 'bar-chart-3',
					title: 'Reports & Analytics',
					description: 'Live dashboards that reveal team performance and your highest-return sales channels.',
					points: ['Custom reports', 'Real-time KPIs', 'Excel & PDF export'],
				},
				{
					icon: 'zap',
					title: 'Automation & Alerts',
					description: 'Let the system handle follow-up reminders and status updates so your team saves hours.',
					points: ['Flexible automation rules', 'Instant alerts', 'Automatic reminders'],
				},
				{
					icon: 'file-text',
					title: 'Document Management',
					description: 'Upload proposals, contracts, and attachments and link them directly to contacts and deals.',
					points: ['Files per deal', 'Ready-made templates', 'Secure sharing'],
				},
				{
					icon: 'shopping-cart',
					title: 'Order Management',
					description: 'Create orders and track their status from placement to delivery and collection.',
					points: ['Flexible statuses', 'Product catalog link', 'Sales reporting'],
				},
				{
					icon: 'life-buoy',
					title: 'Support Tickets',
					description: 'Capture customer requests and track their resolution without losing them across channels.',
					points: ['Priority per ticket', 'Conversation history', 'Auto-categorization'],
				},
				{
					icon: 'shield',
					title: 'Team & Permissions',
					description: 'Add your team and define exactly what each member can view and edit.',
					points: ['Roles & permissions', 'Activity tracking', 'Multiple workspaces'],
				},
				{
					icon: 'plug',
					title: 'Integrations',
					description: 'Connect your CRM with email, WhatsApp, and your favorite tools to keep data in sync.',
					points: ['WhatsApp & email', 'Import & export', 'Ready-made APIs'],
				},
			],
		},
		steps: {
			eyebrow: 'How to start',
			title: 'From sign-up to your first deal in minutes',
			subtitle: 'No technical experience or long setup required — we guide you every step of the way.',
			items: [
				{ number: '01', title: 'Create your account', description: 'Enter your details and create a workspace for your team in two minutes.' },
				{ number: '02', title: 'Import your data', description: 'Upload your contacts from Excel or add them manually in seconds.' },
				{ number: '03', title: 'Customize your pipeline', description: 'Configure sales stages to match exactly how your team sells.' },
				{ number: '04', title: 'Start closing', description: 'Track daily opportunities and convert them into closed deals.' },
			],
			cta: 'Start for free',
		},
		faq: {
			sectionTitle: 'FAQ',
			title: 'Frequently asked questions about features',
			subtitle: 'Everything you need to know before getting started.',
			items: [
				{
					question: 'Can I import my customer data from another system?',
					answer:
						'Yes, you can import contacts and deals directly from Excel or CSV files, and we provide hands-on support during migration for larger datasets.',
				},
				{
					question: 'Does the platform work on mobile?',
					answer:
						'Yes, the interface is designed to work efficiently on phones, tablets, and desktops without needing an extra app.',
				},
				{
					question: 'Can I customize pipeline stages?',
					answer:
						'Absolutely. You can add, remove, or rename stages and configure transition rules to mirror your real sales cycle.',
				},
				{
					question: 'Are features available in every plan?',
					answer:
						'Core features are available in all plans, while usage limits and advanced capabilities grow with your plan. Contact us to pick the right one for your team.',
				},
				{
					question: 'Does the platform support Arabic?',
					answer: 'Yes, the interface is fully bilingual (Arabic / English) with full right-to-left support.',
				},
			],
		},
		cta: {
			title: 'Try every feature yourself',
			subtitle: 'Start today or book a live demo with our team to see how Rootline CRM accelerates your growth.',
			primary: { label: 'Get Started', href: '/login' },
			secondary: { label: 'Book a Demo', href: '/demo' },
			badges: ['No lock-in contracts', 'Set up in minutes', 'Arabic support'],
		},
	},
} as const
