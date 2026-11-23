export type Locale = 'ar' | 'en'

export interface Testimonial {
	quote: string
	name: string
	role: string
	company: string
	initials: string
}

export interface RatingBreakdown {
	stars: string
	label: string
	percent: number
}

export interface RatingHighlight {
	icon: string
	value: string
	label: string
}

export interface VideoTestimonial {
	title: string
	person: string
	company: string
	duration: string
}

export interface TestimonialsLocaleContent {
	hero: {
		label: string
		title: string
		subtitle: string
	}
	rating: {
		eyebrow: string
		title: string
		subtitle: string
		score: string
		outOf: string
		totalValue: string
		totalLabel: string
		breakdown: RatingBreakdown[]
		highlights: RatingHighlight[]
	}
	testimonials: {
		eyebrow: string
		title: string
		subtitle: string
		items: Testimonial[]
	}
	trusted: {
		eyebrow: string
		title: string
		subtitle: string
		logos: string[]
		videos: {
			title: string
			subtitle: string
			playLabel: string
			items: VideoTestimonial[]
		}
	}
	cta: {
		title: string
		subtitle: string
		primary: { label: string; href: string }
		secondary: { label: string; href: string }
		badges: string[]
	}
}

export const testimonialsContent: Record<Locale, TestimonialsLocaleContent> = {
	ar: {
		hero: {
			label: 'آراء العملاء',
			title: 'ما يقوله من جرّب Rootline CRM',
			subtitle:
				'آراء موثّقة من مديري مبيعات وفرق تشغيل استخدمت المنصة يوميًا — بلا تحرير ولا اختيارات منتقاة.',
		},
		rating: {
			eyebrow: 'التقييم العام',
			title: '4.9 من 5 بناءً على آلاف التقييمات',
			subtitle: 'متوسط تقييمات عملائنا على متاجر التطبيقات وجلسات ندوب الاستطلاع خلال الاثني عشر شهرًا الماضية.',
			score: '4.9',
			outOf: '/ 5',
			totalValue: '1,240',
			totalLabel: 'تقييمًا من عملاء موثّقين',
			breakdown: [
				{ stars: '5', label: 'ممتاز', percent: 89 },
				{ stars: '4', label: 'جيد جدًا', percent: 8 },
				{ stars: '3', label: 'جيد', percent: 3 },
			],
			highlights: [
				{ icon: 'sparkles', value: '96%', label: 'ينصحون بنا' },
				{ icon: 'star', value: '4.9', label: 'سهولة الاستخدام' },
				{ icon: 'award', value: '4.8', label: 'جودة الدعم' },
			],
		},
		testimonials: {
			eyebrow: 'شهادات العملاء',
			title: 'أصوات من يستخدم المنصة كل يوم',
			subtitle: 'تسعة فرق تتحدث عن الأثر الذي أحدثه التنظيم الواحد في طريقتهم في البيع والمتابعة.',
			items: [
				{
					quote: 'أفضل ما فيها أنها فُهمت من أول يوم دون تدريب طويل. خلال أسبوعين كانت كل صفقات الفريق في مكان واحد.',
					name: 'نورة السبيعي',
					role: 'مديرة تطوير الأعمال',
					company: 'أُفق العقارية',
					initials: 'نس',
				},
				{
					quote: 'التقارير وفّرت علينا ساعات كل أسبوع. صرنا نبدأ الاجتماع بلوحة محدّثة بدل أسئلة كم بلغت المبيعات.',
					name: 'ماجد العنزي',
					role: 'مدير المبيعات',
					company: 'سحابة وِداد',
					initials: 'مع',
				},
				{
					quote: 'الدعم يتحدث العربية ويرد خلال دقائق، وهذا لا نجده في معظم الأنظمة التي جرّبناها قبلها.',
					name: 'هدى الغامدي',
					role: 'مديرة العمليات',
					company: 'متاجر لُمى',
					initials: 'هـغ',
				},
				{
					quote: 'أتمتة المتابعة وحدها ضاعفت عدد الاجتماعات المحجوزة في ربع واحد. لا فرصة تهمل بعد اليوم.',
					name: 'طارق بن سعيد',
					role: 'رئيس فريق المبيعات',
					company: 'نُهى للتقنية',
					initials: 'طس',
				},
				{
					quote: 'استيراد بياناتنا من ملفات Excel استغرق دقائق، وانتقلنا من نظام قديم دون أي توقف في العمل.',
					name: 'لمياء بن عمر',
					role: 'مسؤولة الأنظمة',
					company: 'ميزان للاستشارات',
					initials: 'لع',
				},
				{
					quote: 'واجهة بسيطة وسريعة، فريقنا من أربعة عشر موظفًا اعتمدها بدل الجداول خلال شهر واحد.',
					name: 'عبدالرحمن الفهد',
					role: 'شريك مؤسس',
					company: 'مسار للاستشارات',
					initials: 'عف',
				},
				{
					quote: 'نعرف الآن أي عميل يحتاج متابعة، وأي صفقة توقفت، وأين بالضبط يحتاج قرارًا منا.',
					name: 'أمل الزهراني',
					role: 'مديرة تجربة العملاء',
					company: 'أسواق ندى',
					initials: 'أز',
				},
				{
					quote: 'الربط مع واتساب والبريد جعل التواصل مع العملاء أسهل بكثير، والبيانات متزامنة دائمًا بلا مجهود.',
					name: 'يوسف المطيري',
					role: 'مسؤول النمو',
					company: 'حلول رِواق',
					initials: 'يم',
				},
				{
					quote: 'اشتركنا مرة واحدة، والمتابعة التي كانت تحتاج موظفًا إضافيًا صارت تعمل من تلقائها.',
					name: 'دانة الحمد',
					role: 'المديرة الإدارية',
					company: 'شركة إتقان',
					initials: 'دح',
				},
			],
		},
		trusted: {
			eyebrow: 'يثق بنا',
			title: 'شركات تستخدم Rootline CRM يوميًا',
			subtitle: 'من فرق الصغيرة إلى شبكات متعددة الفروع — هذه بعض الأسماء التي تدير علاقاتها عبر المنصة.',
			logos: [
				'Nuha Tech',
				'Luma Stores',
				'Ufuq Realty',
				'Mizan Advisory',
				'Widad Cloud',
				'Nada Markets',
				'Rivaq Solutions',
				'Cedar Group',
			],
			videos: {
				title: 'شاهد فرقًا تتحدث عن تجربتها',
				subtitle: 'مقاطع قصيرة من عملائنا يشرحون كيف غيّرت المنصة طريقتهم في العمل.',
				playLabel: 'تشغيل الفيديو',
				items: [
					{
						title: 'كيف ضاعفنا الصفقات في ربع واحد',
						person: 'طارق بن سعيد',
						company: 'نُهى للتقنية',
						duration: '2:14',
					},
					{
						title: 'الانتقال من Excel إلى CRM خلال يومين',
						person: 'لمياء بن عمر',
						company: 'ميزان للاستشارات',
						duration: '1:48',
					},
					{
						title: 'لماذا اعتمد فريقنا المنصة في أسبوع',
						person: 'نورة السبيعي',
						company: 'أُفق العقارية',
						duration: '2:36',
					},
				],
			},
		},
		cta: {
			title: 'انضم إلى آلاف الفرق الراضية',
			subtitle:
				'ابدأ اليوم مجانًا أو احجز عرضًا توضيحيًا لنسمع فيها تجربتك ونريك المنصة وهي تعمل على بياناتك.',
			primary: { label: 'ابدأ مجانًا', href: '/login' },
			secondary: { label: 'احجز عرضًا توضيحيًا', href: '/demo' },
			badges: ['بدون عقود ارتباط', 'إعداد في دقائق', 'دعم فني بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'Testimonials',
			title: 'What people say about Rootline CRM',
			subtitle:
				'Verified words from sales managers and operations teams who use the platform every day — no edits, no cherry-picking.',
		},
		rating: {
			eyebrow: 'Overall rating',
			title: '4.9 out of 5 across thousands of reviews',
			subtitle: 'Average customer rating across app stores and review sessions over the past twelve months.',
			score: '4.9',
			outOf: '/ 5',
			totalValue: '1,240',
			totalLabel: 'reviews from verified customers',
			breakdown: [
				{ stars: '5', label: 'Excellent', percent: 89 },
				{ stars: '4', label: 'Very good', percent: 8 },
				{ stars: '3', label: 'Good', percent: 3 },
			],
			highlights: [
				{ icon: 'sparkles', value: '96%', label: 'Would recommend' },
				{ icon: 'star', value: '4.9', label: 'Ease of use' },
				{ icon: 'award', value: '4.8', label: 'Support quality' },
			],
		},
		testimonials: {
			eyebrow: 'Customer stories',
			title: 'Voices from the people who use it daily',
			subtitle: 'Nine teams on what a single source of truth changed about the way they sell and follow up.',
			items: [
				{
					quote: 'The best part is that it made sense on day one without a long training. Within two weeks every deal lived in one place.',
					name: 'Noura Al-Subaie',
					role: 'Business Development Manager',
					company: 'Ufuq Real Estate',
					initials: 'NS',
				},
				{
					quote: 'Reporting saves us hours every week. We open meetings with a live board instead of asking what the numbers are.',
					name: 'Majed Al-Anazi',
					role: 'Sales Director',
					company: 'Widad Cloud',
					initials: 'MA',
				},
				{
					quote: 'Support replies in minutes and in Arabic when we need it — something we never found with the systems we tried before.',
					name: 'Huda Al-Ghamdi',
					role: 'Operations Manager',
					company: 'Luma Stores',
					initials: 'HG',
				},
				{
					quote: 'Automated follow-ups alone doubled our booked meetings in a single quarter. No opportunity gets forgotten now.',
					name: 'Tariq bin Saeed',
					role: 'Head of Sales',
					company: 'Nuha Tech',
					initials: 'TS',
				},
				{
					quote: 'Importing our contacts from spreadsheets took minutes, and we moved off a legacy system without any downtime.',
					name: 'Lamia bin Umar',
					role: 'Systems Administrator',
					company: 'Mizan Advisory',
					initials: 'LU',
				},
				{
					quote: 'Simple and fast. Our team of fourteen adopted it instead of spreadsheets within a single month.',
					name: 'Abdulrahman Al-Fahad',
					role: 'Co-founder',
					company: 'Masar Consulting',
					initials: 'AF',
				},
				{
					quote: 'We know exactly which customer needs attention, which deal stalled, and where a decision from us is blocking the way.',
					name: 'Amal Al-Zahrani',
					role: 'Customer Experience Manager',
					company: 'Nada Markets',
					initials: 'AZ',
				},
				{
					quote: 'WhatsApp and email integration made talking to customers far easier, and the data stays in sync without any effort.',
					name: 'Yousef Al-Mutairi',
					role: 'Growth Lead',
					company: 'Rivaq Solutions',
					initials: 'YM',
				},
				{
					quote: 'One subscription paid for itself: the follow-up work that used to need another hire now runs on its own.',
					name: 'Dana Al-Hamad',
					role: 'Administration Manager',
					company: 'Itqan Group',
					initials: 'DH',
				},
			],
		},
		trusted: {
			eyebrow: 'Trusted by',
			title: 'Companies running on Rootline CRM daily',
			subtitle: 'From small teams to multi-branch networks — a few of the names managing relationships on the platform.',
			logos: [
				'Nuha Tech',
				'Luma Stores',
				'Ufuq Realty',
				'Mizan Advisory',
				'Widad Cloud',
				'Nada Markets',
				'Rivaq Solutions',
				'Cedar Group',
			],
			videos: {
				title: 'Watch teams tell it themselves',
				subtitle: 'Short clips from customers explaining how the platform changed their day-to-day work.',
				playLabel: 'Play video',
				items: [
					{
						title: 'How we doubled deals in one quarter',
						person: 'Tariq bin Saeed',
						company: 'Nuha Tech',
						duration: '2:14',
					},
					{
						title: 'Moving from spreadsheets to a CRM in two days',
						person: 'Lamia bin Umar',
						company: 'Mizan Advisory',
						duration: '1:48',
					},
					{
						title: 'Why the team adopted it within a week',
						person: 'Noura Al-Subaie',
						company: 'Ufuq Real Estate',
						duration: '2:36',
					},
				],
			},
		},
		cta: {
			title: 'Join thousands of happy teams',
			subtitle: 'Start free today or book a live demo — tell us about your workflow and see the platform on your own data.',
			primary: { label: 'Start for free', href: '/login' },
			secondary: { label: 'Book a demo', href: '/demo' },
			badges: ['No lock-in contracts', 'Set up in minutes', 'Arabic support'],
		},
	},
}
