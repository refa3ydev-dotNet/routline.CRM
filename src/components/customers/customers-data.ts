export type Locale = 'ar' | 'en'

export interface StatItem {
	icon: string
	value: string
	label: string
}

export interface CaseStudy {
	company: string
	initials: string
	industry: string
	industryLabel: string
	challenge: string
	solution: string
	metrics: string[]
	quote: string
	quoteAuthor: string
	quoteRole: string
}

export interface StudyLabels {
	challenge: string
	solution: string
	quote: string
}

export interface IndustryChip {
	key: string
	label: string
}

export interface CustomersLocaleContent {
	hero: {
		label: string
		title: string
		subtitle: string
	}
	stats: {
		eyebrow: string
		title: string
		subtitle: string
		items: StatItem[]
	}
	studies: {
		eyebrow: string
		title: string
		subtitle: string
		labels: StudyLabels
		items: CaseStudy[]
	}
	filter: {
		eyebrow: string
		title: string
		subtitle: string
		all: string
		empty: string
		industries: IndustryChip[]
	}
	cta: {
		title: string
		subtitle: string
		primary: { label: string; href: string }
		secondary: { label: string; href: string }
		badges: string[]
	}
}

export const customersContent: Record<Locale, CustomersLocaleContent> = {
	ar: {
		hero: {
			label: 'عملاؤنا',
			title: 'قصص نجاح فرقٍ نمت مع Rootline CRM',
			subtitle:
				'من الشركات الناشئة إلى فرق المؤسسات — كيف حوّل عملاؤنا بياناتهم المتناثرة إلى صفقات مغلقة وعلاقات تدوم.',
		},
		stats: {
			eyebrow: 'الأثر',
			title: 'أرقام تتحدث عن نفسها',
			subtitle: 'متوسط النتائج التي حققتها فرق عملائنا خلال أول ستة أشهر من استخدام المنصة.',
			items: [
				{ icon: 'trending-up', value: '+40%', label: 'معدل التحويل' },
				{ icon: 'clock', value: '-30%', label: 'زمن الإغلاق' },
				{ icon: 'briefcase', value: '+2.1x', label: 'الصفقات المغلقة' },
				{ icon: 'users', value: '98%', label: 'رضا العملاء' },
			],
		},
		studies: {
			eyebrow: 'دراسات حالة',
			title: 'ست شركات، ست تحويلات حقيقية',
			subtitle: 'التحدي الذي واجهته كل شركة، الحل الذي طبّقته، والنتيجة التي تحققت بالأرقام.',
			labels: { challenge: 'التحدي', solution: 'الحل', quote: 'قالوا عنّا' },
			items: [
				{
					company: 'نُهى للتقنية',
					initials: 'NH',
					industry: 'tech',
					industryLabel: 'تقنية',
					challenge:
						'كان فريق المبيعات يوزّع بياناته بين الجداول والبريد الإلكتروني، فأضاع فرصًا يومية دون أن يلاحظ أحد.',
					solution:
						'وحّدنا جهات الاتصال والصفقات في خط أنابيب واحد مع متابعات تلقائية قبل كل موعد نهائي.',
					metrics: ['+65% إيرادات', '-40% زمن المتابعة', '+3x فرص مؤهلة'],
					quote: 'أصبحنا نعرف حالة كل صفقة من نظرة واحدة، وتوقفت الفرص عن الضياع بين الرسائل.',
					quoteAuthor: 'سارة العتيبي',
					quoteRole: 'مديرة المبيعات',
				},
				{
					company: 'متاجر لُمى',
					initials: 'LM',
					industry: 'retail',
					industryLabel: 'تجزئة',
					challenge:
						'كل فرع كان يسجّل طلباته بشكل منفصل، ما صعّب تتبّع العملاء المتكررين وفهم احتياجاتهم.',
					solution:
						'ربطنا الطلبات وخدمة العملاء وسجل الشراء في ملف واحد لكل عميل عبر جميع الفروع.',
					metrics: ['+38% مبيعات متكررة', '-25% زمن الرد', '+12 ألف عميل'],
					quote: 'صار من السهل معرفة من يحتاج متابعة اليوم قبل أن يتجه العميل إلى منافس.',
					quoteAuthor: 'خالد الحربي',
					quoteRole: 'مدير تجربة العملاء',
				},
				{
					company: 'أُفق العقارية',
					initials: 'AQ',
					industry: 'realestate',
					industryLabel: 'عقارات',
					challenge:
						'العملاء المحتملون كانوا يتصلون مرتين وثلاثًا دون أن يذكر أحد سبب الاتصال السابق أو مرحلة الاهتمام.',
					solution:
						'أضفنا سجلًا كاملًا لكل مكالمة وزيارة مرتبطًا بالعقار والعميل، مع تنبيه تلقائي لفريق المبيعات.',
					metrics: ['+52% زيارات ميدانية', '-30% زمن الإغلاق', '+2x حجوزات'],
					quote: 'كل موظف يعرف بالضبط ماذا قال العميل في آخر محادثة، وهذا غيّر مستوى ثقتنا بالبيانات.',
					quoteAuthor: 'منى الشمري',
					quoteRole: 'مسؤولة تطوير الأعمال',
				},
				{
					company: 'ميزان للاستشارات المالية',
					initials: 'MZ',
					industry: 'finance',
					industryLabel: 'خدمات مالية',
					challenge:
						'الاستشارات كانت تُدار عبر ملفات متفرقة، فتأخّرت العروض وضاعت تفاصيل المتطلبات بين المستشارين.',
					solution:
						'أنشأنا مسارًا واضحًا من أول تواصل حتى توقيع العقد، مع قوالب عروض جاهزة تُعبّأ ببيانات العميل.',
					metrics: ['-45% زمن إعداد العروض', '+30% صفقات موقّعة', '100% تتبّع'],
					quote: 'أصبح إعداد عرض احترافي يستغرق دقائق بدل أيام، والعملاء يشعرون بالفرق في الاحترافية.',
					quoteAuthor: 'عبدالله الزهراني',
					quoteRole: 'شريك إداري',
				},
				{
					company: 'سحابة وِداد',
					initials: 'WD',
					industry: 'tech',
					industryLabel: 'تقنية',
					challenge:
						'نمو عدد العملاء تجاوز قدرة الفريق على المتابعة اليدوية، فتأخّرت ردود الدعم وفاتت مواعيد التجديد.',
					solution:
						'قسّمنا العملاء حسب القيمة وفعّلنا تنبيهات تجديد تلقائية قبل انتهاء الاشتراك بثلاثين يومًا.',
					metrics: ['+92% تجديدات', '-50% عملاء مهجورون', '+25% صافي الإيراد'],
					quote: 'لم نعد نكتشف فقدان عميل إلا بعد شهر، بل نتحدث معه قبل أن يفكّر في الرحيل.',
					quoteAuthor: 'ريم الدوسري',
					quoteRole: 'مديرة نجاح العملاء',
				},
				{
					company: 'أسواق ندى',
					initials: 'ND',
					industry: 'retail',
					industryLabel: 'تجزئة',
					challenge:
						'عروض الأسواق تُرسل للجميع دون تمييز، فتتفاعل معها نسبة ضئيلة وتُهدر الميزانية التسويقية.',
					solution:
						'قسّمنا القوائم حسب سلوك الشراء وأرسلنا عروضًا مخصصة مرتبطة بملف كل عميل وتاريخ مشترياته.',
					metrics: ['+47% فتح العروض', '+29% قيمة السلة', '-20% إلغاء الاشتراك'],
					quote: 'أصبح كل عرض يصل في الوقت المناسب وبالنص المناسب، فارتفعت المبيعات دون زيادة الميزانية.',
					quoteAuthor: 'فهد القحطاني',
					quoteRole: 'مدير التسويق',
				},
			],
		},
		filter: {
			eyebrow: 'تصفية حسب القطاع',
			title: 'اختر قطاعك وشاهد النتائج المشابهة',
			subtitle: 'استعرض دراسات الحالة الخاصة بقطاعك لترى كيف طبّقت شركات تقدم خدماتك مماثلة لخدماتك نفس المنهج.',
			all: 'كل القطاعات',
			empty: 'لا توجد دراسات حالة في هذا القطاع حاليًا — اختر قطاعًا آخر أو تصفّح كل القطاعات.',
			industries: [
				{ key: 'tech', label: 'تقنية' },
				{ key: 'retail', label: 'تجزئة' },
				{ key: 'realestate', label: 'عقارات' },
				{ key: 'finance', label: 'خدمات مالية' },
			],
		},
		cta: {
			title: 'كن قصة النجاح القادمة',
			subtitle:
				'ابدأ اليوم مجانًا أو احجز عرضًا توضيحيًا مع فريقنا لنستعرض معًا كيف تبدو نتائجك بعد ستة أشهر.',
			primary: { label: 'ابدأ مجانًا', href: '/login' },
			secondary: { label: 'احجز عرضًا توضيحيًا', href: '/demo' },
			badges: ['بدون عقود ارتباط', 'إعداد في دقائق', 'دعم فني بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'Customers',
			title: 'Success stories from teams that grew with Rootline CRM',
			subtitle:
				'From startups to enterprise teams — see how our customers turned scattered data into closed deals and lasting relationships.',
		},
		stats: {
			eyebrow: 'Impact',
			title: 'Numbers that speak for themselves',
			subtitle: 'Average results our customer teams achieved within their first six months on the platform.',
			items: [
				{ icon: 'trending-up', value: '+40%', label: 'Conversion Rate' },
				{ icon: 'clock', value: '-30%', label: 'Sales Cycle' },
				{ icon: 'briefcase', value: '+2.1x', label: 'Closed Deals' },
				{ icon: 'users', value: '98%', label: 'Customer Satisfaction' },
			],
		},
		studies: {
			eyebrow: 'Case Studies',
			title: 'Six companies, six real transformations',
			subtitle: 'The challenge each company faced, the solution they rolled out, and the results measured in numbers.',
			labels: { challenge: 'Challenge', solution: 'Solution', quote: 'In their words' },
			items: [
				{
					company: 'Nuha Tech',
					initials: 'NH',
					industry: 'tech',
					industryLabel: 'Technology',
					challenge:
						'The sales team spread its data across spreadsheets and inboxes, losing opportunities every day without anyone noticing.',
					solution:
						'One unified pipeline for contacts and deals, with automatic follow-ups before every deadline.',
					metrics: ['+65% revenue', '-40% follow-up time', '3x qualified leads'],
					quote: 'We can see the status of every deal at a glance, and opportunities stopped getting lost in threads.',
					quoteAuthor: 'Sarah Al-Otaibi',
					quoteRole: 'Sales Director',
				},
				{
					company: 'Luma Stores',
					initials: 'LM',
					industry: 'retail',
					industryLabel: 'Retail',
					challenge:
						'Every branch logged orders separately, making it hard to follow repeat customers or understand what they needed.',
					solution:
						'Orders, support, and purchase history linked in a single profile for each customer across all branches.',
					metrics: ['+38% repeat sales', '-25% response time', '12k customers'],
					quote: 'We can now tell who needs a follow-up today before the customer even thinks about a competitor.',
					quoteAuthor: 'Khalid Al-Harbi',
					quoteRole: 'Head of Customer Experience',
				},
				{
					company: 'Ufuq Real Estate',
					initials: 'AQ',
					industry: 'realestate',
					industryLabel: 'Real Estate',
					challenge:
						'Leads called two or three times while nobody remembered the previous conversation or how interested they were.',
					solution:
						'A full log of every call and viewing linked to the property and the contact, with alerts for the sales team.',
					metrics: ['+52% site visits', '-30% closing time', '2x bookings'],
					quote: 'Everyone knows exactly what the client said last time, and that changed how much we trust our data.',
					quoteAuthor: 'Mona Al-Shammari',
					quoteRole: 'Business Development Lead',
				},
				{
					company: 'Mizan Advisory',
					initials: 'MZ',
					industry: 'finance',
					industryLabel: 'Financial Services',
					challenge:
						'Engagements lived in scattered files, so proposals slipped and requirement details fell between consultants.',
					solution:
						'A clear path from first contact to signature, with proposal templates that fill themselves from client data.',
					metrics: ['-45% proposal time', '+30% signed deals', '100% traceability'],
					quote: 'A professional proposal now takes minutes instead of days, and clients feel the difference.',
					quoteAuthor: 'Abdullah Al-Zahrani',
					quoteRole: 'Managing Partner',
				},
				{
					company: 'Widad Cloud',
					initials: 'WD',
					industry: 'tech',
					industryLabel: 'Technology',
					challenge:
						'Customer growth outpaced manual follow-up, so support replies slowed and renewal dates were missed.',
					solution:
						'Customers segmented by value with renewal alerts firing thirty days before every subscription ends.',
					metrics: ['+92% renewals', '-50% dormant accounts', '+25% net revenue'],
					quote: 'We no longer find out we lost an account a month late — we talk to them before they think of leaving.',
					quoteAuthor: 'Reem Al-Dosari',
					quoteRole: 'Customer Success Manager',
				},
				{
					company: 'Nada Markets',
					initials: 'ND',
					industry: 'retail',
					industryLabel: 'Retail',
					challenge:
						'Promotions went to everyone indiscriminately, so engagement stayed low and the marketing budget was wasted.',
					solution:
						'Audiences segmented by buying behavior, with personalized offers tied to each customer profile.',
					metrics: ['+47% open rate', '+29% basket value', '-20% churn'],
					quote: 'Every offer now arrives at the right moment in the right words, so sales grew without a bigger budget.',
					quoteAuthor: 'Fahad Al-Qahtani',
					quoteRole: 'Marketing Manager',
				},
			],
		},
		filter: {
			eyebrow: 'Filter by industry',
			title: 'Pick your industry, see comparable results',
			subtitle:
				'Browse case studies from your sector to see how companies offering services like yours applied the same playbook.',
			all: 'All industries',
			empty: 'No case studies in this industry yet — pick another one or browse all industries.',
			industries: [
				{ key: 'tech', label: 'Technology' },
				{ key: 'retail', label: 'Retail' },
				{ key: 'realestate', label: 'Real Estate' },
				{ key: 'finance', label: 'Financial Services' },
			],
		},
		cta: {
			title: 'Become the next success story',
			subtitle:
				'Start free today or book a live demo with our team to walk through what your results could look like in six months.',
			primary: { label: 'Start for free', href: '/login' },
			secondary: { label: 'Book a demo', href: '/demo' },
			badges: ['No lock-in contracts', 'Set up in minutes', 'Arabic support'],
		},
	},
}
