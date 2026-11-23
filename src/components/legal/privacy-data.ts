export type Locale = 'ar' | 'en'

export const privacyContent = {
	ar: {
		hero: {
			label: 'سياسة الخصوصية',
			title: 'خصوصيتك أمانة نحميها بوضوح',
			subtitle:
				'توضح هذه السياسة كيف تجمع منصة Rootline CRM معلوماتك، وكيف نستخدمها ونحميها وما نحتفظ بها، وما هي حقوقك تجاهها — بلغة مباشرة وبلا تعقيد.',
			lastUpdated: 'آخر تحديث: 1 أكتوبر 2026',
		},
		toc: {
			eyebrow: 'محتويات السياسة',
			title: 'كل ما تحتاج معرفته عن معالجة بياناتك',
			subtitle: 'اختر القسم الذي يهمك من القائمة الجانبية، أو اقرأ السياسة كاملة من الأعلى إلى الأسفل.',
			listLabel: 'أقسام السياسة',
		},
		sections: [
			{
				id: 'information-we-collect',
				title: 'المعلومات التي نجمعها',
				paragraphs: [
					'نجمع المعلومات التي تقدّمها مباشرة عند إنشاء حساب في Rootline CRM، مثل اسمك وبريدك الإلكتروني ورقم هاتفك واسم منشأتك وعنوانها، بالإضافة إلى بيانات الاشتراك والفوترة عند اختيار خطة مدفوعة.',
					'وداخل مساحة العمل نعالج البيانات التي يضيفها فريقك بنفسه: جهات الاتصال والعملاء المحتملون، الصفقات وخطوط الأنابيب، المهام والمواعيد، الملاحظات والمستندات، وسجلات المكالمات والرسائل. هذه البيانات مملوكة لعميلك، ونعالجها نيابةً عنه لتقديم الخدمة فقط.',
					'كما نجمع بيانات تقنية تُولَّد تلقائيًا أثناء استخدامك للمنصة، مثل عنوان بروتوكول الإنترنت (IP)، ونوع المتصفح والجهاز، وتوقيتات الدخول، وسجلات النشاط، وملفات تعريف الارتباط الضرورية لتشغيل الخدمة وأمانها.',
				],
				bullets: [
					'بيانات الحساب والملف الشخصي (الاسم، البريد، الجوال، اسم المنشأة)',
					'محتوى مساحة العمل: جهات اتصال، صفقات، مهام، ملاحظات ومستندات',
					'بيانات الاستخدام: سجلات النشاط، الأجهزة، وعنوان IP',
					'بيانات الفوترة والضرائب عند الاشتراك في خطة مدفوعة',
				],
			},
			{
				id: 'how-we-use',
				title: 'كيف نستخدم معلوماتك',
				paragraphs: [
					'نستخدم المعلومات لتشغيل المنصة وتقديم الخدمة التي طلبتها: إنشاء حسابك، ومزامنة بيانات فريقك، وإرسال الإشعارات الخدمية والتنبيهات المتعلقة بمهماتك ومواعيدك وصفقاتك.',
					'ونستخدمها أيضًا لمعالجة الاشتراكات والفوترة، وتقديم الدعم الفني عند طلبك، واكتشاف الاستخدام المخالف، وحماية الحسابات من الوصول غير المصرح به والاحتيال.',
					'كما نعالج البيانات بصورة مجمّعة وغير معرِّفة لفهم أنماط استخدام المنصة وتحسين أدائها ومميزاتها، ونستخدم بيانات التواصل لإرسال تحديثات المنتج والعروض، ويمكنك إيقاف الرسائل التسوقية في أي وقت دون التأثير على الرسائل الخدمية الضرورية.',
				],
				bullets: [
					'تشغيل الخدمة وإدارة الحسابات ومساحات العمل',
					'إرسال إشعارات خدمية وتنبيهات مرتبطة بالمهام والصفقات',
					'معالجة المدفوعات وإصدار الفواتير والالتزام بالمتطلبات الضريبية',
					'تقديم الدعم الفني ومتابعة تذاكر الخدمة',
					'اكتشاف الاحتوال وتعزيز أمان المنصة ومنع سوء الاستخدام',
				],
			},
			{
				id: 'legal-bases',
				title: 'الأسس القانونية لمعالجة معلوماتك',
				paragraphs: [
					'إذا كنت مقيمًا في منطقة اقتصادية أوروبية أو المملكة المتحدة، فنعتمد على الأسس القانونية التالية عند معالجة بياناتك الشخصية بموجب اللائحة العامة لحماية البيانات (GDPR):',
					'وعندما يكون الأساس هو موافقتك، يمكنك سحبها في أي وقت دون التأثر على مشروعية المعالجة السابقة، ودون التأثير على إمكانية استخدامك للخدمات الأساسية.',
				],
				bullets: [
					'تنفيذ العقد: معالجة البيانات اللازمة لتوفير المنصة وإدارة اشتراكك والدعم الفني.',
					'الموافقة: عند الاشتراك في الرسائل التسوقية أو تفعيل ميزات اختيارية معينة.',
					'الالتزام القانوني: الاحتفاظ بسجلات الفوترة والالتزام بأوامر الجهات المختصة.',
					'المصالح المشروعة: حماية المنصة، وتحسين الخدمة، ومنع الاحتيال — مع موازنة مصالحك دائمًا.',
				],
			},
			{
				id: 'sharing',
				title: 'المشاركة مع أطراف ثالثة ومعالجو البيانات',
				paragraphs: [
					'لا نبيع بياناتك الشخصية ولا نؤجّرها لأي طرف، ولا نشاركها لأغراض تسوقية تخضع لأطراف أخرى.',
					'نتشارك الحد الأدنى من البيانات مع مزودي خدمات موثوقين يقدّمون خدماتنا، مثل مزود الاستضافة السحابية، وبوابة الدفع، وخدمة إرسال البريد والإشعارات، وأدوات مراقبة الأداء والأمان. ويربط هؤلاء المعالجون بعقود معالجة بيانات تلزمهم بحماية معلوماتك واستخدامها وفق تعليماتنا فقط.',
					'قد نكشف البيانات عند الالتزام بمتطلبات نظامية أو بأمر من جهة قضائية مختصة، أو عند حدث مؤسسي كاندماج أو استحواذ — مع إخطارك مسبقًا متى كان ذلك ممكنًا نظاميًا، وتقديم الخيارات المتاحة لك.',
				],
				bullets: [
					'مزودو الاستضافة والبنية التحتية السحابية',
					'بوابات الدفع ومعالجو الفواتير',
					'خدمات البريد والإشعارات ومراقبة الأمان',
					'الجهات النظامية عندما يُطلب ذلك قانونيًا',
				],
			},
			{
				id: 'international-transfers',
				title: 'النقل الدولي للبيانات',
				paragraphs: [
					'قد تُخزَّن وتُعالَج بياناتك في مراكز بيانات تقع خارج بلد إقامتك، بما في ذلك خوادم النسخ الاحتياطي والمزودين السحابيين. وعند حدوث نقل كهذا، نلتزم بالضمانات النظامية المناسبة.',
					'ونعتمد عند النقل من المملكة الأوروبية أو المملكة المتحدة إلى دول لا تتمتع بقرار احتمالية كافية، البنود التعاقدية القياسية الصادرة عن المفوضية الأوروبية، إضافة إلى إجراءات تقنية وتنظيمية تكميلية مثل تشفير البيانات أثناء النقل وإخفاء البيانات الحساسة.',
					'يمكنك طلب نسخة من الضمانات المطبقة على نقل بياناتك عبر التواصل مع فريق الخصوصية لدينا.',
				],
				bullets: [],
			},
			{
				id: 'retention',
				title: 'مدة الاحتفاظ بالبيانات',
				paragraphs: [
					'نحتفظ ببياناتك طوال مدة استخدامك للمنصة، وبعدها نحذفها أو نُنعّمها وفق الجدول التالي، إلا إذا طلب القانون الاحتفاظ بمدة أطول.',
					'بعد إغلاق الحساب، تُزال بياناتك من بيئات الإنتاج خلال 30 يومًا، وتبقى نسخ احتياطية مشفّرة لمدة محدودة تُستخدم فقط لاستعادة البيانات في حال طلب ذلك خلال هذه المدة.',
				],
				bullets: [
					'حساب نشط: طوال مدة الاشتراك، ثم تُحذف البيانات خلال 30 يومًا من الإغلاق',
					'النسخ الاحتياطية المشفرة: حتى 30 يومًا قبل استبدالها بالنسخ الأحدث',
					'سجلات الأمان والنشاط: حتى 12 شهرًا لأغراض التحقيق والحماية',
					'بيانات الفوترة والضرائب: حتى 5 سنوات متتالية وفق المتطلبات النظامية',
				],
			},
			{
				id: 'security',
				title: 'أمان معلوماتك',
				paragraphs: [
					'نطبّق معايير أمنية متعددة الطبقات لحماية بياناتك من الفقد أو الوصول غير المصرح به أو التعديل، ونراجع هذه الإجراءات دوريًا لمواكبة التهديدات الجديدة.',
					'ولا تقتصر جهودنا على الجوانب التقنية فحسب، بل تمتد إلى سياسات داخلية صارمة وتدريب مستمر لفريقنا، مع مراجعة مستقلة لضمان فعالية الضوابط المطبقة.',
				],
				bullets: [
					'تشفير البيانات أثناء النقل عبر TLS 1.3 وتخزينها مشفّرة بـ AES-256',
					'صلاحيات وصول مبنية على الأدوار مع مبدأ أقل صلاحية ممكنة',
					'تسجيل دخول ثنائي وحماية لحسابات الإدارة',
					'نسخ احتياطية دورية واختبارات استعادة منتظمة',
					'تسجيل وتتبّع الأحداث الأمنية مع إنذارات فورية',
				],
			},
			{
				id: 'your-rights',
				title: 'حقوقك',
				paragraphs: [
					'يحق لك الوصول إلى بياناتك وتصحيحها وحذفها وتقييد معالجتها، فضلاً عن حق الاعتراض وسحب الموافقة والحصول على نسخة من بياناتك بصيغة قابلة للقراءة آليًا.',
					'يمكنك ممارسة معظم هذه الحقوق مباشرة من إعدادات حسابك، أو عبر إرسال طلب موثّق إلى فريق الخصوصية لدينا. ونستجيب خلال 30 يومًا كحد أقصى، وقد نطلب تحققًا من هويةك لحماية بياناتك.',
				],
				bullets: [
					'حق الوصول ومعرفة البيانات المحفوظة عنك',
					'حق التصحيح وطلب تحديث البيانات غير الدقيقة',
					'حق الحذف وسحب الموافقة حيثما أمكن',
					'حق التقييد والاعتراض ونقل البيانات إلى مزوّد آخر',
				],
			},
			{
				id: 'cookies',
				title: 'ملفات تعريف الارتباط',
				paragraphs: [
					'نستخدم ملفات تعريف الارتباط وتقنيات مشابهة لتشغيل المنصة وحمايتها وتذكّر تفضيلاتك، مثل اللغة وحالة تسجيل الدخول.',
					'ملفات التعريف الضرورية لا يمكن تعطيلها لأنها أساس عمل الخدمة، بينما الملفات التحليلية الاختيارية لا نفعّلها إلا بعد موافقتك، ويمكنك إدارة تفضيلاتك من إعدادات المتصفح في أي وقت.',
				],
				bullets: [
					'ضرورية: الجلسة، الأمان، وتذكّر اللغة المختارة',
					'تفضيلات: إعدادات الواجهة والعرض المحفوظة لديك',
					'تحليلية اختيارية: قياس الأداء بشكل مجمّع ومحرَّر الهوية',
				],
			},
			{
				id: 'children',
				title: 'خصوصية الأطفال',
				paragraphs: [
					'خدمة Rootline CRM موجّهة للمنشآت والفرق المهنية، وليست مخصصة للأطفال دون سن 16 عامًا، ولا نجمع عن قصد أي بيانات تخصّهم.',
					'إذا علمنا أننا استلمنا بيانات من طفل دون هذه السن دون موافقة ولي الأمر، نحذفها فورًا. ويُرجى إبلاغنا إن ظننت ذلك لأي سبب.',
				],
				bullets: [],
			},
			{
				id: 'changes',
				title: 'التعديلات على هذه السياسة',
				paragraphs: [
					'قد نحدّث هذه السياسة من وقت لآخر لتعكس تغييرات خدماتنا أو المتطلبات النظامية. وعند إجراء تعديل جوهري، نُشعرك عبر البريد الإلكتروني أو عبر إشعار بارز داخل المنصة قبل سريانه بفترة معقولة.',
					'ونحتفظ بنسخة من الإصدارات السابقة متاحة للاطلاع عند الطلب، ويسري الإصدار المحدّث من تاريخ نشره ما لم ينص تاريخ آخر على خلاف ذلك.',
				],
				bullets: [],
			},
			{
				id: 'contact',
				title: 'التواصل معنا',
				paragraphs: [
					'إذا كان لديك أي سؤال حول هذه السياسة أو حول كيفية تعاملنا مع بياناتك، أو إذا أردت ممارسة أحد حقوقك، فريق الخصوصية لدينا جاهز للمساعدة.',
					'يمكنك إرسال طلبات الخصوصية على البريد privacy@rootline.io، أو استخدام صفحة التواصل الرسمية، وسنستجيب خلال 30 يومًا من استلام الطلب.',
				],
				bullets: [],
				links: [
					{ label: 'تواصل معنا', href: '/contact' },
					{ label: 'صفحة الأمان', href: '/security' },
					{ label: 'شروط الاستخدام', href: '/terms' },
				],
			},
		],
		rights: {
			eyebrow: 'حقوقك',
			title: 'ملخص حقوقك في بياناتك الشخصية',
			subtitle: 'يمكنك ممارسة أي من هذه الحقوق في أي وقت — نستجيب خلال 30 يومًا كحد أقصى ودون أي رسوم.',
			items: [
				{
					icon: 'eye',
					title: 'الاطلاع',
					description: 'اطلب نسخة من بياناتك الشخصية وملخص كيفية استخدامها.',
				},
				{
					icon: 'pencil',
					title: 'التصحيح',
					description: 'صحّح أي بيانات غير دقيقة أو أكمل البيانات الناقصة في حسابك.',
				},
				{
					icon: 'trash-2',
					title: 'الحذف',
					description: 'اطلب حذف بياناتك عندما لا تكون هناك حاجة قانونية للاحتفاظ بها.',
				},
				{
					icon: 'ban',
					title: 'التقييد والاعتراض',
					description: 'قيّد معالجة بياناتك أو اعترض عليها في ظل مصالح مشروعة.',
				},
				{
					icon: 'download',
					title: 'قابلية النقل',
					description: 'احصل على بياناتك بصيغة منظمة وقابلة للقراءة آليًا لنقلها لمزوّد آخر.',
				},
				{
					icon: 'scale',
					title: 'التظلّم',
					description: 'حق التظلّم لدى هيئة الرقابة على حماية البيانات في بلدك.',
				},
			],
		},
		cta: {
			title: 'هل لديك سؤال عن خصوصية بياناتك؟',
			subtitle: 'فريقنا جاهز للإجابة عن أسئلتك حول كيفية جمع بياناتك واستخدامها وحمايتها.',
			primary: { label: 'تواصل معنا', href: '/contact' },
			secondary: { label: 'استعرض الأمان', href: '/security' },
			badges: ['استجابة خلال 30 يومًا', 'بلا رسوم على الطلبات', 'تشفير من طرف إلى طرف'],
		},
	},
	en: {
		hero: {
			label: 'Privacy Policy',
			title: 'Your privacy, protected with clarity',
			subtitle:
				'This policy explains how Rootline CRM collects, uses, protects, and retains your information, and what rights you have over it — in plain language, without the fine-print fog.',
			lastUpdated: 'Last updated: October 1, 2026',
		},
		toc: {
			eyebrow: 'Policy contents',
			title: 'Everything about how we handle your data',
			subtitle: 'Pick a section from the sidebar, or read the full policy from top to bottom.',
			listLabel: 'Policy sections',
		},
		sections: [
			{
				id: 'information-we-collect',
				title: 'Information we collect',
				paragraphs: [
					'We collect information you provide directly when you create a Rootline CRM account, such as your name, email address, phone number, company name, and address, along with subscription and billing details when you choose a paid plan.',
					'Inside your workspace, we process data your team adds yourself: contacts and leads, deals and pipelines, tasks and appointments, notes and documents, and call and message logs. This data belongs to your organization, and we process it solely on your behalf to deliver the service.',
					'We also collect technical data generated automatically when you use the platform, such as your IP address, browser and device type, login timestamps, activity logs, and cookies that are essential to operating and securing the service.',
				],
				bullets: [
					'Account and profile data (name, email, phone, company)',
					'Workspace content: contacts, deals, tasks, notes, and documents',
					'Usage data: activity logs, devices, and IP address',
					'Billing and tax details when you subscribe to a paid plan',
				],
			},
			{
				id: 'how-we-use',
				title: 'How we use information',
				paragraphs: [
					'We use information to operate the platform and deliver the service you requested: creating your account, syncing your team’s data, and sending service notifications and alerts related to your tasks, schedule, and deals.',
					'We also use it to process subscriptions and billing, provide technical support when you ask for it, detect abusive use, and protect accounts from unauthorized access and fraud.',
					'Additionally, we process aggregated, de-identified data to understand how the platform is used and to improve its performance and features, and we use contact details to send product updates and offers — which you can opt out of at any time without affecting essential service messages.',
				],
				bullets: [
					'Running the service, accounts, and workspaces',
					'Sending service notifications and task/deal alerts',
					'Processing payments, issuing invoices, and meeting tax obligations',
					'Providing support and resolving service tickets',
					'Detecting abuse, preventing fraud, and strengthening platform security',
				],
			},
			{
				id: 'legal-bases',
				title: 'Legal bases for processing',
				paragraphs: [
					'If you are located in the European Economic Area or the United Kingdom, we rely on the following legal bases when processing your personal data under the General Data Protection Regulation (GDPR):',
					'Where the basis is your consent, you may withdraw it at any time. Withdrawal does not affect the lawfulness of processing carried out before it, nor does it affect your ability to use core services.',
				],
				bullets: [
					'Contract performance: data needed to provide the platform, manage your subscription, and support you.',
					'Consent: for marketing emails and optional features you choose to enable.',
					'Legal obligation: retaining invoices and complying with lawful requests.',
					'Legitimate interests: protecting the service, improving it, and preventing fraud — always balanced against your rights.',
				],
			},
			{
				id: 'sharing',
				title: 'Sharing and processors',
				paragraphs: [
					'We do not sell your personal data, rent it to third parties, or share it for other parties’ marketing purposes.',
					'We share the minimum necessary data with trusted service providers who help us deliver our service, such as our cloud hosting provider, payment gateway, email and notification delivery, and performance and security monitoring tools. These processors are bound by data processing agreements that require them to protect your information and use it only on our instructions.',
					'We may disclose data when required by law or a competent authority, or in connection with a corporate event such as a merger or acquisition — with prior notice to you whenever legally permitted, and information about the options available to you.',
				],
				bullets: [
					'Cloud hosting and infrastructure providers',
					'Payment gateways and invoicing providers',
					'Email, notification, and security monitoring services',
					'Authorities, only when legally required',
				],
			},
			{
				id: 'international-transfers',
				title: 'International transfers',
				paragraphs: [
					'Your data may be stored and processed in data centers located outside your country of residence, including backup servers and cloud providers. When such a transfer occurs, we apply appropriate legal safeguards.',
					'Transfers from the European Economic Area or the United Kingdom to countries without an adequacy decision are covered by the European Commission’s Standard Contractual Clauses, supplemented by technical and organizational measures such as encryption in transit and masking of sensitive fields.',
					'You may request a copy of the safeguards applied to your data transfers by contacting our privacy team.',
				],
				bullets: [],
			},
			{
				id: 'retention',
				title: 'Data retention',
				paragraphs: [
					'We keep your data for as long as you use the platform, then delete or anonymize it according to the schedule below, unless the law requires a longer retention period.',
					'After an account is closed, production data is removed within 30 days. A limited set of encrypted backups remains for a short window and is used solely to restore data if a restore is requested within that period.',
				],
				bullets: [
					'Active account: for the length of the subscription, then deleted within 30 days of closure',
					'Encrypted backups: up to 30 days before being replaced by newer snapshots',
					'Security and activity logs: up to 12 months for investigation and protection',
					'Billing and tax records: up to 5 consecutive years as required by law',
				],
			},
			{
				id: 'security',
				title: 'How we secure your information',
				paragraphs: [
					'We apply multi-layered security controls to protect your data from loss, unauthorized access, or alteration, and we review these measures regularly to keep pace with emerging threats.',
					'Our effort is not limited to technology: strict internal policies and continuous staff training are part of the same program, backed by independent reviews that verify our controls are effective.',
				],
				bullets: [
					'TLS 1.3 encryption in transit and AES-256 encryption at rest',
					'Role-based access control with least-privilege defaults',
					'Two-factor authentication and protection for admin accounts',
					'Regular backups with routine restore testing',
					'Security event logging with real-time alerting',
				],
			},
			{
				id: 'your-rights',
				title: 'Your rights',
				paragraphs: [
					'You have the right to access, correct, delete, and restrict the processing of your data, as well as to object, withdraw consent, and receive a portable copy of your data in a machine-readable format.',
					'Most of these rights can be exercised directly from your account settings, or by sending a documented request to our privacy team. We respond within 30 days and may ask you to verify your identity to protect your data.',
				],
				bullets: [
					'Right of access and to know what data we hold about you',
					'Right to rectification of inaccurate or incomplete data',
					'Right to erasure and withdrawal of consent where applicable',
					'Right to restriction, objection, and data portability',
				],
			},
			{
				id: 'cookies',
				title: 'Cookies',
				paragraphs: [
					'We use cookies and similar technologies to run the platform, secure it, and remember your preferences, such as language and sign-in state.',
					'Strictly necessary cookies cannot be disabled because the service depends on them, while optional analytics cookies are only enabled with your consent — and you can manage your preferences from your browser settings at any time.',
				],
				bullets: [
					'Essential: session, security, and selected language',
					'Preferences: saved interface and display settings',
					'Optional analytics: aggregated, de-identified performance measurement',
				],
			},
			{
				id: 'children',
				title: "Children's privacy",
				paragraphs: [
					'Rootline CRM is built for businesses and professional teams and is not directed at children under 16, and we do not knowingly collect their personal data.',
					'If we learn that we received information from a child below this age without parental consent, we delete it promptly. Please contact us if you believe this has happened for any reason.',
				],
				bullets: [],
			},
			{
				id: 'changes',
				title: 'Changes to this policy',
				paragraphs: [
					'We may update this policy from time to time to reflect changes to our services or legal requirements. When we make a material change, we notify you by email or with a prominent in-platform notice a reasonable period before it takes effect.',
					'Previous versions remain available on request, and the updated version applies from its publication date unless a later effective date is stated.',
				],
				bullets: [],
			},
			{
				id: 'contact',
				title: 'Contact us',
				paragraphs: [
					'If you have any question about this policy or about how we handle your data, or if you wish to exercise any of your rights, our privacy team is ready to help.',
					'Send privacy requests to privacy@rootline.io or use our official contact page — we respond within 30 days of receiving your request.',
				],
				bullets: [],
				links: [
					{ label: 'Contact us', href: '/contact' },
					{ label: 'Security page', href: '/security' },
					{ label: 'Terms of service', href: '/terms' },
				],
			},
		],
		rights: {
			eyebrow: 'Your rights',
			title: 'A summary of your data rights',
			subtitle: 'You can exercise any of these rights at any time — we respond within 30 days, free of charge.',
			items: [
				{
					icon: 'eye',
					title: 'Access',
					description: 'Request a copy of your personal data and a summary of how it is used.',
				},
				{
					icon: 'pencil',
					title: 'Rectification',
					description: 'Correct inaccurate data or complete missing information in your account.',
				},
				{
					icon: 'trash-2',
					title: 'Erasure',
					description: 'Request deletion of your data when there is no legal need to keep it.',
				},
				{
					icon: 'ban',
					title: 'Restriction & objection',
					description: 'Limit the processing of your data or object on legitimate grounds.',
				},
				{
					icon: 'download',
					title: 'Portability',
					description: 'Get your data in a structured, machine-readable format to move it elsewhere.',
				},
				{
					icon: 'scale',
					title: 'Complaint',
					description: 'Lodge a complaint with your national data protection authority.',
				},
			],
		},
		cta: {
			title: 'Questions about your data privacy?',
			subtitle: 'Our team is ready to answer anything about how your information is collected, used, and protected.',
			primary: { label: 'Contact us', href: '/contact' },
			secondary: { label: 'Explore security', href: '/security' },
			badges: ['Responses within 30 days', 'No fees for requests', 'End-to-end encryption'],
		},
	},
} as const
