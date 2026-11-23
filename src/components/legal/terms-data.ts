export type Locale = 'ar' | 'en'

export const termsContent = {
	ar: {
		hero: {
			label: 'شروط الاستخدام',
			title: 'شروط عادلة وواضحة لاستخدام المنصة',
			subtitle:
				'هذه الشروط تنظّم علاقتك بخدمة Rootline CRM: مسؤولياتك، والتزاماتنا، وقواعد الاشتراك والفوترة — بلغة مفهومة وبلا بنود خفية.',
			lastUpdated: 'آخر تحديث: 1 أكتوبر 2026',
		},
		toc: {
			eyebrow: 'محتويات الشروط',
			title: 'كل ما ينظّم استخدامك للمنصة',
			subtitle: 'اختر القسم الذي تودّ الاطلاع عليه من القائمة الجانبية، أو اقرأ الشروط كاملة.',
			listLabel: 'أقسام الشروط',
		},
		sections: [
			{
				id: 'acceptance',
				title: 'القبول بالشروط',
				paragraphs: [
					'باستخدامك لمنصة Rootline CRM أو بإنشائك حسابًا فيها، فإنك تُقرّ بقراءة هذه الشروط وقبولها كاملة، وأنك تمتلك صلاحية التصرف نيابةً عن المنشأة التي تمثلها.',
					'إذا كنت لا توافق على أي بند من هذه الشروط، يُرجى عدم استخدام الخدمة. واستمرارك في استخدام الخدمة بعد نشر أي تعديل يعني قبولك للنسخة المحدّثة.',
				],
				bullets: [],
			},
			{
				id: 'account',
				title: 'الحساب ومسؤولياتك',
				paragraphs: [
					'أنت مسؤول عن تقديم بيانات تسجيل دقيقة ومحدّثة، وعن الحفاظ على سرية بيانات دخولك وعن جميع الأنشطة التي تتم عبر حسابك.',
					'يجب عليك إخطارنا فورًا عند أي استخدام غير مصرح به لحسابك، ونتكفّل بتعليق الحساب المصاب مؤقتًا والتحقيق في الحادثة بأسرع وقت.',
				],
				bullets: [
					'عدم مشاركة كلمة المرور أو مفاتيح الوصول مع أي طرف خارجي',
					'إضافة أعضاء الفريق بحساباتهم الخاصة وبصلاحيات مناسبة لأدوارهم',
					'إبلاغنا فورًا عن أي اختراق أو استخدام مشبوه لحسابك',
					'المساءلة عن أفعال الموظفين والوكلاء الذين تمنحهم الوصول للمنصة',
				],
			},
			{
				id: 'acceptable-use',
				title: 'الاستخدام المقبول للخدمة',
				paragraphs: [
					'تلتزم باستخدام المنصة بما يتوافق مع القوانين المعمول بها، وبما يخدم الغرض المهني الذي صُمّمت من أجله إدارة علاقات العملاء والمبيعات.',
					'نحتفظ بحق تعليق أو إنهاء الحسابات التي تنتهك هذه القواعد، بعد إخطار صاحب الحساب متى كان ذلك ممكنًا، وفق ما تسمح به طبيعة المخالفة.',
				],
				bullets: [
					'لا تستخدم المنصة لجمع بيانات شخصية لأطراف أخرى بصورة غير مشروعة',
					'لا ترسل رسائل مزعجة أو محتوى احتيالي أو برمجات خبيثة عبر النظام',
					'لا تحاول اختراق الخدمة أو تعطيلها أو تجاوز قيود الوصول',
					'لا تعيد بيع الخدمة أو تُتيحها لأطراف ثالثة دون ترخيص كتابي مسبق',
					'لا تستخدم البيانات المستوردة بأي طريقة تنتهك حقوق أصحابها',
				],
			},
			{
				id: 'subscriptions',
				title: 'الاشتراكات والفوترة',
				paragraphs: [
					'تُدفع الاشتراكات مقدمةً وفق الخطة والدورة التي تختارها، ويُجدَّد الاشتراك تلقائيًا في نهاية الدورة ما لم يتم إلغاؤها قبل موعد التجديد بيوم عمل واحد على الأقل.',
					'تتم جميع الأسعار دون شاملة ضريبة القيمة المضافة أو أي رسوم نظامية أخرى تنطبق على بلدك، ونصدر الفواتير إلكترونيًا على بريد الفوترة المسجل لديك.',
					'في حال تأخر السداد، قد نجمّد الوصول إلى الخدمة مؤقتًا بعد إرسال تنبيهين متتاليين، مع بقاء بياناتك محفوظة طوال فترة التعليق.',
				],
				bullets: [
					'تجديد تلقائي بنفس الخطة ما لم يتم الإلغاء قبل التجديد',
					'أسعار شاملة الضريبة حسب بلد الفوترة',
					'إصدار فواتير إلكترونية شهرية أو سنوية حسب الدورة المختارة',
					'تغيير الأسعار بإشعار مسبق 30 يومًا للدورات القادمة',
				],
			},
			{
				id: 'refunds',
				title: 'الاسترداد وإلغاء الاشتراك',
				paragraphs: [
					'يمكنك إلغاء اشتراكك في أي وقت من إعدادات الفوترة، ويستمر الوصولك للخدمة حتى نهاية الدورة المدفوعة دون إرجاع قيمة الأيام غير المستهلكة.',
					'وفي حال وجود خلل جوهري في الخدمة لم يتم إصلاحه خلال فترة معقولة من إخطارنا به، يحق لك طلب استرداد قيمة الدورة المتأثرة كتعويض عن الخلل.',
				],
				bullets: [
					'إلغاء فوري من إعدادات الحساب دون رسوم إلغاء',
					'وصول مستمر حتى نهاية الدورة المدفوعة',
					'استرداد قيمة الدورة عند خلل جوهري لم يُعالج',
					'لا استرداد للاستخدام الفعلي قبل تاريخ الإلغاء',
				],
			},
			{
				id: 'intellectual-property',
				title: 'الملكية الفكرية',
				paragraphs: [
					'تبقى المنصة وجميع مكوّناتها — البرمجيات، والواجهات، والشعارات، والتوثيق — ملكية حصرية لشركة Rootline ومزوّديها، بموجب حقوق الملكية الفكرية والعلامات التجارية.',
					'منحك استخدام الخدمة لا ينقل لك أي ملكية فيها، بل ترخيصًا محدودًا وغير قابل للتحويل لاستخدامها خلال مدة اشتراكك للأغراض الداخلية لمنشأتك.',
					'ومع ذلك، تبقى جميع المحتويات التي تُدخلها إلى المنصة ملكك أنت، وتمنحنا الترخيص التقني اللازم فقط لتقديم الخدمة عليها.',
				],
				bullets: [],
			},
			{
				id: 'customer-data',
				title: 'بيانات العميل',
				paragraphs: [
					'أنت مالك بيانات مساحة عملك بالكامل، ونحن نعالجها وفق تعليماتك ولهذا الغرض فقط: تشغيل الخدمة وتقديم الدعم والامتثال النظامي.',
					'يمكنك تصدير بياناتك في أي وقت بصيغة قابلة للقراءة، وعند انتهاء التعاقد نحتفظ بنسخة لفترة محدودة ثم نحذفها نهائيًا وفق جدول الاحتفاظ الموضّح في سياسة الخصوصية.',
				],
				bullets: [
					'تصدير جهات الاتصال والصفقات والتقارير بصيغ CSV و Excel',
					'طلب نسخة كاملة من بياناتك قبل الإغلاق النهائي',
					'حذف نهائي من بيئات الإنتاج خلال 30 يومًا من طلب الإغلاق',
					'لا استخدام لبياناتك لأي غرض خارج تقديم الخدمة',
				],
			},
			{
				id: 'availability-sla',
				title: 'إتاحة الخدمة واتفاقية مستوى الخدمة',
				paragraphs: [
					'نبذل جهدًا معقولًا لضمان إتاحة المنصة بنسبة 99.9% شهريًا، ويُقاس هذا المؤشر باستثناء فترات الصيانة المجدولة المعلنة مسبقًا بإشعار 48 ساعة.',
					'في حال هبوط الإتاحة عن هذا الحد لأسباب تعود لنا، يحق للعملاء في الخطط المدفوعة طلب تعويض وفق سياسة الخدمة المتاحة عند فريق الدعم.',
					'قد يتعطل الخدمة مؤقتًا لأسباب خارجة عن إرادتنا مثل أعطال مزودي البنية التحتية أو كوارث طبيعية، ونلتزم بالإخطار عبر صفحة الحالة وإرسال بلاغ بعد استعادة الخدمة.',
				],
				bullets: [
					'هدف الإتاحة الشهري: 99.9%',
					'إشعار مسبق بالصيانة الجدولة: 48 ساعة',
					'صفحة حالة عامة وسجل للحوادث السابقة',
					'تعويضات متاحة للخطط المدفوعة عند تجاوز حد الإتاحة',
				],
			},
			{
				id: 'termination',
				title: 'الإنهاء والتعليق',
				paragraphs: [
					'يحق لنا تعليق أو إنهاء وصولك عند الإخلال بشروط الاستخدام أو عند عدم سداد الرسوم المستحقة، بعد إخطارك وتمكينك من تصحيح المخالفة متى كان ذلك ممكنًا.',
					'يمكنك إغلاق حسابك في أي وقت من الإعدادات، وتُعامل البيانات وفق ما هو موضح في قسم بيانات العميل وسياسة الخصوصية.',
					'تنتهي التزامات الطرفين فورًا عند إغلاق الحساب، وتبقى البنود المتعلقة بالملكية الفكرية والمسؤولية والقانون الحاكم سارية بعد الإنهاء.',
				],
				bullets: [],
			},
			{
				id: 'disclaimers',
				title: 'إخلاء المسؤولية',
				paragraphs: [
					'تُقدَّم الخدمة على أساس "كما هي" و"كما هي متاحة"، دون ضمانات صريحة أو ضمنية بخصوص قدرتها على تلبية احتياجات محددة أو خلوّها من الأخطاء أو انقطاعها.',
					'لا تُعدّ المنصة بديلًا عن النصيحة القانونية أو المالية أو المحاسبية المهنية، والقرارات التي تتخذها بناءً على تقاريرها وبياناتها مسؤوليتك وحدها.',
				],
				bullets: [],
			},
			{
				id: 'liability',
				title: 'تحديد نطاق المسؤولية',
				paragraphs: [
					'في أقصى حد يسمح به القانون، لا تتحمّل Rootline أي مسؤولية عن الأضرار غير المباشرة أو التابعة أو الفائتة، أو فقدان الأرباح أو البيانات الناتج عن استخدام الخدمة.',
					'وتقف مجموع مسؤوليتنا تجاهك عند إجمالي ما دفعته لنا خلال الاثني عشر شهرًا السابقة للحدث المنشئ للمسؤولية، ولا يقل هذا الحد عن قيمة شهر واحد من الاشتراك.',
				],
				bullets: [],
			},
			{
				id: 'governing-law',
				title: 'القانون الحاكم والتعديلات والتواصل',
				paragraphs: [
					'تخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتُحل أي نزاعات وديًا أولًا عبر فريق الدعم، وعند تعذر الصلح تختص المحاكم التجارية المختصة بالرياض.',
					'قد نحدّث هذه الشروط من وقت لآخر، ونُشعرك بأي تعديل جوهري قبل سريانه بفترة معقولة عبر البريد أو إشعار داخل الخدمة، ويُعدّ استمرارك في الاستخدام قبولًا للنسخة المحدّثة.',
					'لأي سؤال حول هذه الشروط، تواصل معنا عبر legal@rootline.io أو من صفحة التواصل الرسمية وسنرد خلال مدة معقولة.',
				],
				bullets: [],
				links: [
					{ label: 'تواصل معنا', href: '/contact' },
					{ label: 'سياسة الخصوصية', href: '/privacy' },
					{ label: 'صفحة الأمان', href: '/security' },
				],
			},
		],
		summary: {
			eyebrow: 'خلاصة الشروط',
			title: 'أربع ركائز تحكم علاقتنا بك',
			subtitle: 'ملخص سريع لأهم ما نلتزم به نحن ونتوقعه منك داخل المنصة.',
			items: [
				{
					icon: 'database',
					title: 'بياناتك ملكك',
					description: 'محتوى مساحتك يعود ملكيته لك بالكامل، وتصدره أو تحذفه متى شئت.',
				},
				{
					icon: 'banknote',
					title: 'تسعير شفاف',
					description: 'أسعار معلنة بلا رسوم مخفية، وفواتير إلكترونية واضحة لكل دورة.',
				},
				{
					icon: 'unlink',
					title: 'إلغاء مرن',
					description: 'تُلغي اشتراكك من الإعدادات في أي وقت دون رسوم أو عقود ارتباط.',
				},
				{
					icon: 'shield-check',
					title: 'التزام مستمر',
					description: 'التزام بمعايير الأمان والخصوصية العلانية في كل ما نبنيه.',
				},
			],
		},
		cta: {
			title: 'جاهز لبدء العمل معنا؟',
			subtitle: 'أنشئ حسابك اليوم أو تواصل مع فريقنا لمناقشة احتياجات منشأتك قبل الاشتراك.',
			primary: { label: 'ابدأ الآن', href: '/login' },
			secondary: { label: 'تواصل معنا', href: '/contact' },
			badges: ['بدون عقود ارتباط', 'إلغاء في أي وقت', 'دعم فني بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'Terms of Service',
			title: 'Fair, plain-language terms for using the platform',
			subtitle:
				'These terms govern your relationship with Rootline CRM: your responsibilities, ours, and the rules of subscription and billing — stated clearly, with no hidden clauses.',
			lastUpdated: 'Last updated: October 1, 2026',
		},
		toc: {
			eyebrow: 'Terms contents',
			title: 'Everything that governs your use of the platform',
			subtitle: 'Pick a section from the sidebar, or read the full terms from top to bottom.',
			listLabel: 'Terms sections',
		},
		sections: [
			{
				id: 'acceptance',
				title: 'Acceptance of the terms',
				paragraphs: [
					'By using Rootline CRM or creating an account, you acknowledge that you have read and agree to these terms in full, and that you have authority to act on behalf of the organization you represent.',
					'If you do not agree with any part of these terms, please do not use the service. Continued use after we publish any amendment constitutes your acceptance of the updated version.',
				],
				bullets: [],
			},
			{
				id: 'account',
				title: 'Your account and responsibilities',
				paragraphs: [
					'You are responsible for providing accurate and current registration details, for keeping your credentials confidential, and for all activity that occurs under your account.',
					'Notify us immediately of any unauthorized use of your account. We will temporarily suspend the affected account and investigate the incident as quickly as possible.',
				],
				bullets: [
					'Share passwords or access keys with no external party',
					'Invite teammates with their own accounts and role-appropriate permissions',
					'Notify us right away about any suspected compromise of your account',
					'Stay accountable for staff and agents you grant access to the platform',
				],
			},
			{
				id: 'acceptable-use',
				title: 'Acceptable use',
				paragraphs: [
					'You agree to use the platform in compliance with applicable laws and for the professional purpose it was built for: managing customer relationships and sales.',
					'We may suspend or terminate accounts that breach these rules, with notice to the account owner whenever the nature of the violation allows it.',
				],
				bullets: [
					'Do not unlawfully collect personal data about other individuals',
					'Do not send spam, fraudulent content, or malware through the system',
					'Do not attempt to breach, disrupt, or bypass access controls of the service',
					'Do not resell or sublicense the service without prior written permission',
					'Do not use imported data in ways that violate its owners’ rights',
				],
			},
			{
				id: 'subscriptions',
				title: 'Subscriptions and billing',
				paragraphs: [
					'Subscriptions are paid in advance for the plan and cycle you select, and renew automatically at the end of the cycle unless canceled at least one business day before the renewal date.',
					'All prices are exclusive of VAT and any other statutory fees applicable in your country, and invoices are issued electronically to your registered billing email.',
					'If payment is overdue, we may temporarily freeze access to the service after two consecutive reminders, while your data remains stored throughout the suspension.',
				],
				bullets: [
					'Automatic renewal on the same plan unless canceled before renewal',
					'Prices exclude tax based on your billing country',
					'Monthly or annual electronic invoices based on your chosen cycle',
					'Price changes announced 30 days ahead of future cycles',
				],
			},
			{
				id: 'refunds',
				title: 'Refunds and cancellation',
				paragraphs: [
					'You may cancel your subscription at any time from billing settings, and your access continues until the end of the paid cycle without a refund for unused days.',
					'If the service has a material defect that we fail to fix within a reasonable period after being notified, you may request a refund for the affected cycle as compensation.',
				],
				bullets: [
					'Immediate cancellation from account settings, no fees',
					'Access continues until the end of the paid cycle',
					'Refund for a cycle affected by an unresolved material defect',
					'No refund for usage before the cancellation date',
				],
			},
			{
				id: 'intellectual-property',
				title: 'Intellectual property',
				paragraphs: [
					'The platform and all of its components — software, interfaces, logos, and documentation — remain the exclusive property of Rootline and its suppliers, protected by intellectual property rights and trademarks.',
					'Your license to use the service transfers no ownership: it is a limited, non-transferable right to use it during your subscription for your organization’s internal purposes.',
					'However, all content you enter into the platform remains yours, and you grant us only the technical license required to operate the service on it.',
				],
				bullets: [],
			},
			{
				id: 'customer-data',
				title: 'Customer data',
				paragraphs: [
					'You own your workspace data entirely. We process it solely on your instructions and for the purpose of providing the service, support, and legal compliance.',
					'You can export your data at any time in a readable format. When the contract ends, we retain a copy for a limited period and then delete it permanently as set out in our privacy policy.',
				],
				bullets: [
					'Export contacts, deals, and reports as CSV or Excel',
					'Request a full copy of your data before final closure',
					'Permanent removal from production within 30 days of a closure request',
					'No use of your data for any purpose beyond delivering the service',
				],
			},
			{
				id: 'availability-sla',
				title: 'Availability and SLA summary',
				paragraphs: [
					'We use commercially reasonable efforts to keep the platform available 99.9% of each month, excluding scheduled maintenance announced at least 48 hours in advance.',
					'If availability falls below that threshold for reasons attributable to us, customers on paid plans may request service credits through our support team under the service policy in effect.',
					'Interrupted service caused by events beyond our control — such as infrastructure provider failures or natural disasters — will be communicated on our status page with a post-incident report.',
				],
				bullets: [
					'Monthly availability target: 99.9%',
					'Advance notice for scheduled maintenance: 48 hours',
					'Public status page with a history of incidents',
					'Service credits available on paid plans when the target is missed',
				],
			},
			{
				id: 'termination',
				title: 'Suspension and termination',
				paragraphs: [
					'We may suspend or terminate your access for breach of these terms or non-payment of due fees, after notifying you and giving you a chance to cure the breach where possible.',
					'You may close your account at any time from settings, and your data will be handled as described in the customer data section and the privacy policy.',
					'Both parties’ obligations end upon account closure, while clauses on intellectual property, liability, and governing law survive termination.',
				],
				bullets: [],
			},
			{
				id: 'disclaimers',
				title: 'Disclaimers',
				paragraphs: [
					'The service is provided on an "as is" and "as available" basis, without express or implied warranties that it will meet your specific requirements, be error-free, or uninterrupted.',
					'The platform is not a substitute for professional legal, financial, or accounting advice, and decisions you make based on its reports and data are solely your responsibility.',
				],
				bullets: [],
			},
			{
				id: 'liability',
				title: 'Limitation of liability',
				paragraphs: [
					'To the maximum extent permitted by law, Rootline is not liable for indirect, incidental, or consequential damages, or for loss of profits or data arising from use of the service.',
					'Our aggregate liability to you is limited to the total amount you paid us in the twelve months preceding the event giving rise to the claim, and never less than one month’s subscription fee.',
				],
				bullets: [],
			},
			{
				id: 'governing-law',
				title: 'Governing law, changes, and contact',
				paragraphs: [
					'These terms are governed by the laws of the Kingdom of Saudi Arabia. Disputes are first resolved amicably through our support team; if mediation fails, the competent commercial courts in Riyadh have exclusive jurisdiction.',
					'We may update these terms from time to time. We notify you of any material change a reasonable period before it takes effect via email or an in-app notice, and continued use constitutes acceptance of the updated version.',
					'For any question about these terms, contact legal@rootline.io or use our official contact page — we reply within a reasonable period.',
				],
				bullets: [],
				links: [
					{ label: 'Contact us', href: '/contact' },
					{ label: 'Privacy policy', href: '/privacy' },
					{ label: 'Security page', href: '/security' },
				],
			},
		],
		summary: {
			eyebrow: 'Terms at a glance',
			title: 'Four pillars that shape our relationship',
			subtitle: 'A quick summary of what we commit to — and what we expect from you inside the platform.',
			items: [
				{
					icon: 'database',
					title: 'Your data is yours',
					description: 'Your workspace content stays yours; export or delete it whenever you want.',
				},
				{
					icon: 'banknote',
					title: 'Transparent pricing',
					description: 'Published prices with no hidden fees and a clear invoice every cycle.',
				},
				{
					icon: 'unlink',
					title: 'Flexible cancellation',
					description: 'Cancel from settings at any time — no fees, no lock-in contracts.',
				},
				{
					icon: 'shield-check',
					title: 'Standing commitments',
					description: 'We hold ourselves to the security and privacy standards we publish.',
				},
			],
		},
		cta: {
			title: 'Ready to get started?',
			subtitle: 'Create your account today, or talk to our team about your organization’s needs before you subscribe.',
			primary: { label: 'Get started', href: '/login' },
			secondary: { label: 'Contact us', href: '/contact' },
			badges: ['No lock-in contracts', 'Cancel anytime', 'Arabic support'],
		},
	},
} as const
