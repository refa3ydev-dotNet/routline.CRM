export type Locale = 'ar' | 'en'

export const faqContent = {
	ar: {
		hero: {
			label: 'الأسئلة الشائعة',
			title: 'كل ما تحتاج معرفته عن Rootline CRM',
			subtitle:
				'إجابات واضحة وصريحة عن أكثر الأسئلة التي تطرحها فرق المبيعات قبل اختيار نظام إدارة علاقات العملاء.',
		},
		faq: {
			eyebrow: 'FAQ',
			title: 'تصفح الأسئلة حسب الموضوع',
			subtitle: 'اختر التصنيف الأقرب لاستفسارك، وستظهر الإجابة مباشرة أسفله.',
			allLabel: 'الكل',
			categories: [
				{ key: 'general', label: 'عام' },
				{ key: 'billing', label: 'الفوترة' },
				{ key: 'features', label: 'المميزات' },
				{ key: 'security', label: 'الأمان والخصوصية' },
				{ key: 'migration', label: 'الانتقال والدعم' },
			],
			items: [
				{
					category: 'general',
					question: 'ما هو Rootline CRM؟',
					answer:
						'Rootline CRM منصة سحابية لإدارة علاقات العملاء تجمع عملاءك وصفقاتك ومهامك ومستنداتك في شاشة واحدة. صُممت لفرق المبيعات التي تريد تبسيط متابعتها اليومية ورفع نسبة إغلاق الصفقات دون تعقيد أو تدريب طويل.',
				},
				{
					category: 'general',
					question: 'كم يستغرق إعداد المنصة؟',
					answer:
						'الإعداد الأساسي لا يتجاوز دقيقتين: تنشئ حسابك، تستورد عملائك من ملف Excel أو CSV، ثم تضبط مراحل خط أنابيبك. أما الفرق الكبيرة فنرافقها في جلسة إعداد حية ننفذها معك خطوة بخطوة.',
				},
				{
					category: 'general',
					question: 'هل أحتاج إلى خبرة تقنية لاستخدامها؟',
					answer:
						'لا إطلاقًا. الواجهة مصممة لفرق المبيعات لا للمهندسين، وكل إجراء يُنجز بعدد قليل من النقرات، وتظهر إرشادات قصيرة داخل كل شاشة عند الحاجة فقط دون أن تشتت تركيزك.',
				},
				{
					category: 'general',
					question: 'هل تدعم المنصة اللغة العربية؟',
					answer:
						'نعم، الواجهة ثنائية اللغة بالكامل (عربي / إنجليزي) مع دعم كامل لاتجاه الكتابة من اليمين لليسار، ويمكنك التبديل بين اللغتين في أي لحظة دون فقدان أي بيانات أو إعدادات.',
				},
				{
					category: 'general',
					question: 'هل تعمل المنصة على الجوال؟',
					answer:
						'نعم، تعمل بكفاءة على الجوال والتابلت والحاسوب مباشرة من المتصفح دون الحاجة إلى تحميل تطبيق إضافي، مع نفس الصلاحيات ونفس التنبيهات الفورية لجميع أعضاء الفريق.',
				},
				{
					category: 'billing',
					question: 'هل توجد خطة مجانية؟',
					answer:
						'نعم، يمكنك البدء مجانًا دون إدخال بيانات بطاقة البنك، وتستخدم المميزات الأساسية كاملة بمجرد إنشاء حسابك. الترقية تأتي عندما يحتاج فريقك إلى سعات وصلاحيات أكبر.',
				},
				{
					category: 'billing',
					question: 'كيف أغيّر خطتي أو ألغيها؟',
					answer:
						'من صفحة الفوترة داخل الإعدادات يمكنك الترقية أو التخفيض أو الإلغاء في أي وقت. يُطبَّق التغيير فورًا ويُحتسب الفرق تناسبيًا على دوريتك الحالية، دون رسوم مفاجئة أو فترات انتظار.',
				},
				{
					category: 'billing',
					question: 'ما وسائل الدفع المتاحة؟',
					answer:
						'نقبل البطاقات البنكية للدفع الشهري أو السنوي، إضافة إلى التحويل البنكي لحسابات الشركات مع إصدار فاتورة رسمية. تظهر تفاصيل كل عملية وسطر الفواتير داخل حسابك في أي وقت.',
				},
				{
					category: 'billing',
					question: 'هل يمكنني استرداد المبلغ؟',
					answer:
						'نعم. إذا لم تناسبك المنصة فلديك 14 يومًا من تاريخ أول دفعة لطلب استرداد كامل؛ كل ما عليك هو مراسلتنا على البريد أدناه، ولا نطلب منك أي مبرر.',
				},
				{
					category: 'features',
					question: 'هل يمكن تخصيص مراحل خط الأنابيب؟',
					answer:
						'بالتأكيد. يمكنك إضافة المراحل وحذفها وإعادة تسميتها وضبط قواعد الانتقال بينها، ثم اختيار العرض الأنسب لفريقك: كانبان، أو جدول، أو مسار مختصر يوضّح مكان كل صفقة فورًا.',
				},
				{
					category: 'features',
					question: 'هل توجد تقارير قابلة للتصدير؟',
					answer:
						'نعم. لوحات تحكم لحظية للصفقات والنشاطات وأداء كل عضو في الفريق، مع تصدير أي تقرير إلى Excel أو PDF ومشاركته مع الإدارة بنقرة واحدة.',
				},
				{
					category: 'features',
					question: 'هل تدعم المنصة الأتمتة والتنبيهات؟',
					answer:
						'نعم. أنشئ قواعد مثل «إذا توقفت صفقة سبعة أيام بلا نشاط فذكّر مسؤولها»، وسيتولى النظام التذكير وتحديث الحالة وإرسال تنبيه فوري لمن يهمه الأمر.',
				},
				{
					category: 'features',
					question: 'هل يمكن ربطها بالبريد الإلكتروني وواتساب؟',
					answer:
						'نعم. تتكامل المنصة مع البريد وواتساب لتسجيل الرسائل داخل ملف العميل تلقائيًا، مع أدوات استيراد وتصدير البيانات وواجهات برمجية جاهزة للمطورين عند الحاجة.',
				},
				{
					category: 'features',
					question: 'هل يُسجَّل سجل نشاط لكل عميل؟',
					answer:
						'نعم. المكالمات والرسائل والمهام والمستندات تُضاف إلى ملف العميل تلقائيًا بترتيب زمني، ليطّلع أي زميل على تاريخ العلاقة كاملًا من حيث توقف دون أسئلة إضافية.',
				},
				{
					category: 'security',
					question: 'أين تُخزَّن بياناتنا وهل هي مشفّرة؟',
					answer:
						'تُشفَّر البيانات أثناء النقل والتخزين، مع نسخ احتياطي يومي ومركز بيانات مؤمّن وجلسات دخول محمية. ولا يستطيع أحد من فريقنا الوصول إلى بيانات عملائك دون إذن موثّق ومسجَّل.',
				},
				{
					category: 'security',
					question: 'هل تدعم المنصة المصادقة الثنائية؟',
					answer:
						'نعم، يمكنك تفعيل التحقق بخطوتين لحسابات فريقك، ومراجعة الجلسات النشطة وتسجيل الخروج من أي جهاز، مع سجل أمان يوثّق كل عملية دخول ناجحة أو فاشلة.',
				},
				{
					category: 'security',
					question: 'من يستطيع رؤية بيانات عملائنا؟',
					answer:
						'أنت وحدك تحدد ذلك عبر الأدوار والصلاحيات: يمكنك منح كل عضو رؤية فريقه فقط، ومنعه من تعديل الحقول الحساسة، وتبقى مساحات العمل منفصلة تمامًا عن بعضها.',
				},
				{
					category: 'security',
					question: 'هل يمكننا تصدير بياناتنا أو حذفها نهائيًا؟',
					answer:
						'نعم. تستطيع تصدير نسخة كاملة من بياناتك في أي وقت بصيغة Excel أو CSV، وطلب حذف دائم بعد التحقق من هويتك، مع تأكيد كتابي بإتمام العملية.',
				},
				{
					category: 'migration',
					question: 'كيف ننقل بياناتنا من نظام آخر؟',
					answer:
						'ارفع ملف Excel أو CSV وسنطابق أعمدته مع حقول المنصة قبل الاستيراد. وإن كان حجم بياناتك كبيرًا، ينقل فريقنا عملاءك وصفقاتك وسجلات المكالمات نيابةً عنك دون إيقاف عمل فريقك.',
				},
				{
					category: 'migration',
					question: 'هل تقدّمون جلسة تدريب للفريق؟',
					answer:
						'نعم. نبدأ بجلسة حية نشرح فيها الإعداد وأفضل ممارسات استخدام المنصة، ثم نوفر مكتبة فيديوهات قصيرة ومواد جاهزة تساعدك على تدريب أي عضو جديد في أي وقت.',
				},
				{
					category: 'migration',
					question: 'ما أوقات وقنوات الدعم؟',
					answer:
						'الدعم متاح على مدار الساعة عبر البريد الإلكتروني، مع هاتف مباشر في أوقات العمل، ومركز معرفة عربي يضم أدلة مكتوبة لكل شاشة وأكثر الأسئلة تكرارًا.',
				},
				{
					category: 'migration',
					question: 'هل يمكن استعادة بيانات سُجِّلت بالخطأ؟',
					answer:
						'كل تفاعل يبقى موثّقًا في سجل النشاط ولا يُحذف تلقائيًا، وتُحفظ نسخ احتياطية يومية. لذا يساعدك فريق الدعم في استعادة السجلات المحذوفة بعد مراجعة طلبك والتحقق منه.',
				},
			],
		},
		contact: {
			eyebrow: 'تواصل معنا',
			title: 'هل ما زالت لديك أسئلة؟',
			subtitle: 'فريقنا حقيقي ومتاح — راسلنا أو اتصل بنا وسنعيد إليك إجابة مفصّلة خلال ساعات العمل.',
			phoneLabel: 'اتصل بنا',
			phoneNote: 'من السبت إلى الخميس، 9 صباحًا حتى 6 مساءً',
			emailLabel: 'راسلنا',
			emailNote: 'نرد عادة خلال ساعتين في أيام العمل',
			primary: { label: 'تواصل مع فريقنا', href: '/contact' },
			secondary: { label: 'احجز عرضًا توضيحيًا', href: '/demo' },
		},
		cta: {
			title: 'ابدأ ببناء علاقات أقوى مع عملائك',
			subtitle: 'جرّب Rootline CRM اليوم — إعداد في دقائق، بدون عقود ارتباط، ودعم فني بالعربية.',
			primary: { label: 'ابدأ مجانًا', href: '/login' },
			secondary: { label: 'تصفّح المميزات', href: '/features' },
			badges: ['بدون عقود ارتباط', 'إعداد في دقائق', 'دعم فني بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'FAQ',
			title: 'Everything you need to know about Rootline CRM',
			subtitle:
				'Straightforward answers to the questions sales teams ask most before choosing a customer relationship platform.',
		},
		faq: {
			eyebrow: 'FAQ',
			title: 'Browse questions by topic',
			subtitle: 'Pick the category closest to your question and the answer appears right below.',
			allLabel: 'All',
			categories: [
				{ key: 'general', label: 'General' },
				{ key: 'billing', label: 'Billing' },
				{ key: 'features', label: 'Features' },
				{ key: 'security', label: 'Security & Privacy' },
				{ key: 'migration', label: 'Migration & Support' },
			],
			items: [
				{
					category: 'general',
					question: 'What is Rootline CRM?',
					answer:
						'Rootline CRM is a cloud-based customer relationship platform that brings your contacts, deals, tasks, and documents into a single screen. It is built for sales teams that want simpler daily follow-ups and a higher close rate — without complexity or weeks of training.',
				},
				{
					category: 'general',
					question: 'How long does setup take?',
					answer:
						'Basic setup takes about two minutes: create your account, import your contacts from an Excel or CSV file, and adjust your pipeline stages. Larger teams get a live onboarding session where we configure everything with you, step by step.',
				},
				{
					category: 'general',
					question: 'Do I need technical skills to use it?',
					answer:
						'Not at all. The interface is designed for sales teams, not engineers — every action takes a few clicks, and short in-app guides appear on each screen only when you need them, without breaking your focus.',
				},
				{
					category: 'general',
					question: 'Does the platform support Arabic?',
					answer:
						'Yes, the interface is fully bilingual (Arabic / English) with complete right-to-left support, and you can switch languages at any time without losing any data or settings.',
				},
				{
					category: 'general',
					question: 'Does it work on mobile?',
					answer:
						'Yes, it runs smoothly on phones, tablets, and desktops straight from the browser — no extra app required — with the same permissions and the same instant alerts for everyone on the team.',
				},
				{
					category: 'billing',
					question: 'Is there a free plan?',
					answer:
						'Yes. You can start for free without entering any card details and use the full set of core features as soon as your account is created. Upgrade only when your team needs higher limits and advanced permissions.',
				},
				{
					category: 'billing',
					question: 'How do I change or cancel my plan?',
					answer:
						'From the Billing page in settings you can upgrade, downgrade, or cancel at any time. Changes take effect immediately, the difference is prorated on your current cycle, and there are no surprise fees or waiting periods.',
				},
				{
					category: 'billing',
					question: 'Which payment methods do you accept?',
					answer:
						'We accept bank cards for monthly or yearly billing, plus bank transfer for company accounts with an official invoice. Every charge and invoice line stays visible inside your account.',
				},
				{
					category: 'billing',
					question: 'Can I get a refund?',
					answer:
						'Yes. If the platform is not right for you, you have 14 days from your first payment to request a full refund — just email us at the address below. We never ask for a reason.',
				},
				{
					category: 'features',
					question: 'Can I customize pipeline stages?',
					answer:
						'Absolutely. You can add, remove, and rename stages, define the transition rules between them, and pick the view that fits your team: kanban, table, or a compact flow that shows where every deal stands.',
				},
				{
					category: 'features',
					question: 'Are there exportable reports?',
					answer:
						'Yes. Live dashboards cover deals, activity, and per-member performance, and any report can be exported to Excel or PDF and shared with management in one click.',
				},
				{
					category: 'features',
					question: 'Does it support automation and alerts?',
					answer:
						'Yes. Create rules like “if a deal has been idle for seven days, remind its owner,” and the system handles the follow-up, the status updates, and instant alerts for everyone involved.',
				},
				{
					category: 'features',
					question: 'Can I connect email and WhatsApp?',
					answer:
						'Yes. The platform integrates with email and WhatsApp so conversations are logged on the customer record automatically, with import/export tools and ready-made APIs for developers when you need them.',
				},
				{
					category: 'features',
					question: 'Is there an activity history for each customer?',
					answer:
						'Yes. Calls, messages, tasks, and documents are appended to the customer record automatically in chronological order, so any teammate can pick up exactly where things left off.',
				},
				{
					category: 'security',
					question: 'Where is our data stored and is it encrypted?',
					answer:
						'Data is encrypted in transit and at rest, with daily backups, a secured data center, and protected sessions. No one on our team can access your customer data without an explicit, logged authorization.',
				},
				{
					category: 'security',
					question: 'Does it support two-factor authentication?',
					answer:
						'Yes. You can enable two-factor authentication for your team, review active sessions, sign out from any device, and consult a security log of every successful or failed sign-in.',
				},
				{
					category: 'security',
					question: 'Who can see our customer data?',
					answer:
						'Only you decide that with roles and permissions: each member can be limited to their own team, sensitive fields can be made read-only, and workspaces stay fully separate from one another.',
				},
				{
					category: 'security',
					question: 'Can we export or permanently delete our data?',
					answer:
						'Yes. You can export a complete copy of your data at any time as Excel or CSV, request permanent deletion after identity verification, and receive written confirmation once it is done.',
				},
				{
					category: 'migration',
					question: 'How do we migrate from another system?',
					answer:
						'Upload an Excel or CSV file and we map its columns to platform fields before importing. For larger datasets, our team migrates your contacts, deals, and call histories for you without interrupting your team.',
				},
				{
					category: 'migration',
					question: 'Do you offer team training?',
					answer:
						'Yes. We start with a live session covering setup and best practices, then you keep a library of short videos and ready-made material to onboard any new member at any time.',
				},
				{
					category: 'migration',
					question: 'What are your support hours and channels?',
					answer:
						'Support is available around the clock by email, with a direct phone line during business hours, plus a knowledge base with written guides for every screen and the most common questions.',
				},
				{
					category: 'migration',
					question: 'Can we recover data deleted by mistake?',
					answer:
						'Every interaction stays recorded in the activity log and is never removed automatically, and daily backups are kept. Our support team can restore deleted records after reviewing and verifying your request.',
				},
			],
		},
		contact: {
			eyebrow: 'Contact us',
			title: 'Still have questions?',
			subtitle: 'Our team is real and available — email or call us and you will get a detailed answer within business hours.',
			phoneLabel: 'Call us',
			phoneNote: 'Saturday to Thursday, 9 AM to 6 PM',
			emailLabel: 'Email us',
			emailNote: 'We usually reply within two hours on business days',
			primary: { label: 'Talk to our team', href: '/contact' },
			secondary: { label: 'Book a demo', href: '/demo' },
		},
		cta: {
			title: 'Start building stronger customer relationships',
			subtitle: 'Try Rootline CRM today — set up in minutes, no lock-in contracts, and support in your language.',
			primary: { label: 'Start for free', href: '/login' },
			secondary: { label: 'Explore features', href: '/features' },
			badges: ['No lock-in contracts', 'Set up in minutes', 'Arabic support'],
		},
	},
} as const
