export type Locale = 'ar' | 'en'

export const demoContent = {
	ar: {
		hero: {
			label: 'عرض توضيحي',
			title: 'احجز عرضًا توضيحيًا مباشرًا مع فريقنا',
			subtitle:
				'شاهد Rootline CRM وهو يناسب طريقة عمل فريقك فعليًا — جلسة واحدة مركّزة تكفي لاتخاذ قرار واثق.',
		},
		form: {
			eyebrow: 'احجز الآن',
			title: 'اختر الوقت المناسب لك',
			subtitle: 'املأ النموذج وسيتواصل معك فريقنا خلال ساعة عمل واحدة لتأكيد الموعد.',
			fullName: 'الاسم الكامل',
			fullNamePlaceholder: 'مثال: سارة العتيبي',
			email: 'البريد الإلكتروني للعمل',
			emailPlaceholder: 'name@company.com',
			phone: 'رقم الهاتف',
			phonePlaceholder: '+966 5X XXX XXXX',
			company: 'اسم الشركة',
			companyPlaceholder: 'مثال: شركة أفق للتقنية',
			teamSize: 'حجم الفريق',
			teamSizePlaceholder: 'اختر عدد أفراد فريقك',
			teamSizeOptions: ['1 - 5 أفراد', '6 - 15 فردًا', '16 - 50 فردًا', 'أكثر من 50 فردًا'],
			date: 'التاريخ المفضل',
			datePlaceholder: 'اختر التاريخ',
			timeSlot: 'الفترة الزمنية المفضلة',
			timeSlotPlaceholder: 'اختر الفترة المناسبة',
			timeSlotOptions: ['صباحًا (9:00 - 12:00)', 'ظهيرة (12:00 - 3:00)', 'مساءً (3:00 - 6:00)'],
			message: 'رسالتك (اختياري)',
			messagePlaceholder: 'أخبرنا عن تحديات فريقك اليومية وما تودّ رؤيته تحديدًا في العرض.',
			submit: 'احجز العرض التوضيحي',
			submitNote: 'لن نشارك بياناتك مع أي جهة، ويمكنك تعديل الموعد لاحقًا برسالة بسيطة.',
			success: {
				title: 'تم استلام طلبك بنجاح',
				description:
					'شكرًا لك! أرسلنا تأكيدًا مبدئيًا إلى بريدك، وسيتواصل فريقنا خلال ساعة عمل واحدة لتأكيد الموعد نهائيًا.',
				reset: 'حجز موعد آخر',
				secondary: 'تصفّح المميزات',
			},
		},
		expect: {
			eyebrow: 'ماذا تتوقع',
			title: 'ماذا يحدث خلال العرض التوضيحي',
			subtitle: 'جلسة عملية مركّزة، بلا عروض تقديمية طويلة ولا ضغط بيعي.',
			items: [
				{
					number: '01',
					icon: 'clock',
					title: '30 دقيقة فقط',
					description: 'نحترم وقت فريقك: جلسة مركّزة تبدأ في الموعد تمامًا وتنتهي في نصف ساعة.',
				},
				{
					number: '02',
					icon: 'target',
					title: 'جولة مصمّمة لفريقك',
					description:
						'نعرض المنصة على سير عملكم الحقيقي: جهات الاتصال، الصفقات، التقارير، والتكاملات التي تستخدمها يوميًا.',
				},
				{
					number: '03',
					icon: 'message-circle',
					title: 'أسئلة التسعير بلا التزام',
					description:
						'نشرح الخطط والأسعار بشفافية كاملة، ونجيب عن كل الأسئلة المالية والفنية التي تطرحها فريقك.',
				},
				{
					number: '04',
					icon: 'rocket',
					title: 'خطواتك التالية',
					description:
						'نخرج بخطة واضحة: تجربة مجانية، استيراد بياناتك، وجدول زمني متفق عليه للإطلاق داخل فريقك.',
				},
			],
		},
		quotes: {
			eyebrow: 'آراء عملائنا',
			title: 'ما قاله من حضر الجلسة الأولى',
			subtitle: 'تجارب قصيرة من فرق اتخذت قرارها بعد عرض واحد.',
			items: [
				{
					quote: 'فهمنا أخيرًا أين تتعثّر صفقاتنا بعد جلسة واحدة فقط، والفريق لم يضِع وقتنا في كلام فارغ.',
					name: 'نورة الحربي',
					role: 'مديرة المبيعات — شركة أفق',
				},
				{
					quote: 'عرض واضح وسريع، وشعرنا أنه استشارة حقيقية لا مجرد بيع. سألنا كل ما أردنا وخرجنا بخطة.',
					name: 'خالد المنصور',
					role: 'شريك مؤسس — مكتب تبوك للاستشارات',
				},
				{
					quote: 'الأسعار شفافة والفريق صبور في الأسئلة، اعتمدنا القرار في اليوم نفسه وبدأنا الاستيراد في الأسبوع التالي.',
					name: 'ريم القحطاني',
					role: 'مديرة العمليات — متاجر رواسي',
				},
			],
		},
		cta: {
			title: 'جاهز ترى الفرق بنفسك؟',
			subtitle: 'احجز جولتك الآن أو ابدأ التجربة المجانية مباشرة، فالأمر لا يستغرق أكثر من دقيقة.',
			primary: { label: 'احجز عرضًا توضيحيًا', href: '#form' },
			secondary: { label: 'تصفّح المميزات', href: '/features' },
			badges: ['جلسة 30 دقيقة', 'بدون التزام', 'تأكيد خلال ساعة عمل'],
		},
	},
	en: {
		hero: {
			label: 'Demo',
			title: 'Book a live demo with our team',
			subtitle:
				'See Rootline CRM fit the way your team actually works — one focused session is enough to make a confident decision.',
		},
		form: {
			eyebrow: 'Book now',
			title: 'Pick the time that suits you',
			subtitle: 'Fill in the form and our team will reach out within one business hour to confirm your slot.',
			fullName: 'Full name',
			fullNamePlaceholder: 'e.g. Sarah Alotaibi',
			email: 'Work email',
			emailPlaceholder: 'name@company.com',
			phone: 'Phone number',
			phonePlaceholder: '+966 5X XXX XXXX',
			company: 'Company',
			companyPlaceholder: 'e.g. Ufuq Tech',
			teamSize: 'Team size',
			teamSizePlaceholder: 'Select your team size',
			teamSizeOptions: ['1 - 5 people', '6 - 15 people', '16 - 50 people', '50+ people'],
			date: 'Preferred date',
			datePlaceholder: 'Pick a date',
			timeSlot: 'Preferred time slot',
			timeSlotPlaceholder: 'Select a time slot',
			timeSlotOptions: ['Morning (9:00 - 12:00)', 'Midday (12:00 - 3:00)', 'Afternoon (3:00 - 6:00)'],
			message: 'Your message (optional)',
			messagePlaceholder: 'Tell us about your team’s daily challenges and what you want to see in the demo.',
			submit: 'Book my demo',
			submitNote: 'We never share your details, and you can reschedule later with a single message.',
			success: {
				title: 'Your request is confirmed',
				description:
					'Thank you! A preliminary confirmation is on its way to your inbox, and our team will reach out within one business hour to finalize the slot.',
				reset: 'Book another slot',
				secondary: 'Explore features',
			},
		},
		expect: {
			eyebrow: 'What to expect',
			title: 'What happens during the demo',
			subtitle: 'A focused, practical session — no long slide decks and no hard sell.',
			items: [
				{
					number: '01',
					icon: 'clock',
					title: 'Just 30 minutes',
					description: 'We respect your time: a focused session that starts on schedule and ends in half an hour.',
				},
				{
					number: '02',
					icon: 'target',
					title: 'A walkthrough built for you',
					description:
						'We demo the product on your real workflow: contacts, deals, reports, and the integrations you use daily.',
				},
				{
					number: '03',
					icon: 'message-circle',
					title: 'Straight pricing answers',
					description:
						'We walk through plans and pricing transparently and answer every commercial and technical question your team raises.',
				},
				{
					number: '04',
					icon: 'rocket',
					title: 'Clear next steps',
					description:
						'You leave with a concrete plan: a free trial, data import, and an agreed rollout timeline for your team.',
				},
			],
		},
		quotes: {
			eyebrow: 'Customer voices',
			title: 'What attendees say after session one',
			subtitle: 'Short stories from teams that decided after a single walkthrough.',
			items: [
				{
					quote:
						'We finally understood where our deals were stalling after one session, and the team never wasted our time with fluff.',
					name: 'Noura Alharbi',
					role: 'Sales Manager — Ufuq Company',
				},
				{
					quote:
						'Clear and fast, and it felt like real consulting rather than a sales pitch. We asked everything and left with a plan.',
					name: 'Khalid Almansour',
					role: 'Founding Partner — Tabuk Consulting',
				},
				{
					quote:
						'Pricing was transparent and the team was patient with our questions. We approved the decision the same day and imported data the next week.',
					name: 'Reem Alqahtani',
					role: 'Operations Manager — Rawasi Stores',
				},
			],
		},
		cta: {
			title: 'Ready to see the difference yourself?',
			subtitle: 'Book your walkthrough now or start the free trial right away — it takes less than a minute.',
			primary: { label: 'Book a demo', href: '#form' },
			secondary: { label: 'Explore features', href: '/features' },
			badges: ['30-minute session', 'No commitment', 'Confirmed within one business hour'],
		},
	},
} as const
