export type Locale = 'ar' | 'en'

export const securityContent = {
	ar: {
		hero: {
			label: 'الأمان والخصوصية',
			title: 'نبني المنصة لحماية بياناتك منذ اليوم الأول',
			subtitle:
				'أمان عملك ليس ميزة إضافية، بل أساس في كل سطر نكتبه: تشفير، وصلاحيات دقيقة، ونسخ احتياطية، وفريق مراقبة على مدار الساعة.',
		},
		features: {
			eyebrow: 'ضوابط الأمن',
			title: 'ثمانية طبقات تحمي بياناتك',
			subtitle: 'كل طبقة مستقلة عن الأخرى، حتى يبقى عملك محميًا حتى لو تعطّل أحدها.',
			items: [
				{
					icon: 'lock',
					title: 'تشفير أثناء النقل وعلى القرص',
					description: 'كل بياناتك مشفّرة أثناء انتقالها عبر الإنترنت وعند تخزينها على القرص.',
					points: ['TLS 1.3 أثناء النقل', 'AES-256 على القرص', 'شهادات SSL محدّثة تلقائيًا'],
				},
				{
					icon: 'key-round',
					title: 'التحكم في الوصول والأدوار',
					description: 'صلاحيات دقيقة تحدد ما يستطيع كل عضو رؤيته وتعديله فقط.',
					points: ['أدوار وصلاحيات مخصصة', 'أقل صلاحية افتراضيًا', 'تسجيل دخول ثنائي'],
				},
				{
					icon: 'refresh-cw',
					title: 'النسخ الاحتياطي والاستعادة',
					description: 'نسخ احتياطية دورية مشفّرة مع اختبارات استعادة منتظمة تضمن جاهزيتها.',
					points: ['نسخ كل 6 ساعات', 'احتفاظ 30 يومًا', 'اختبار استعادة شهري'],
				},
				{
					icon: 'eye',
					title: 'المراقبة والسجلات',
					description: 'رصد مستمر للأحداث الأمنية مع إنذارات فورية وسجل تدقيق غير قابل للتعديل.',
					points: ['تنبيهات لحظية', 'سجل تدقيق كامل', 'مراقبة 24/7'],
				},
				{
					icon: 'server',
					title: 'عزل بيانات المستأجرين',
					description: 'بيانات كل منشأة معزولة منطقيًا داخل البنية التحتية نفسها.',
					points: ['فصل منطقي لكل مساحة', 'مفاتيح تشفير منفصلة', 'بيئات إنتاج معزولة'],
				},
				{
					icon: 'bug',
					title: 'ممارسات تطوير آمنة',
					description: 'مراجعة أمنية في كل تحديث، واختبارات آلية قبل وصوله للإنتاج.',
					points: ['مراجعة رمز قبل الإصدار', 'فحص الثغرات الدوري', 'اختبارات اختراق دورية'],
				},
				{
					icon: 'shield-check',
					title: 'جاهزية GDPR والخصوصية',
					description: 'سياسات وضوابط متوافقة مع اللوائح العالمية لحماية البيانات.',
					points: ['عقود معالجة بيانات', 'حقوق المستخدم مفعّلة', 'سجل معالجة محدّث'],
				},
				{
					icon: 'graduation-cap',
					title: 'تدريب الموظفين',
					description: 'كل عضو في فريقنا يُدرَّب على أمن المعلومات وسِرّ البيانات باستمرار.',
					points: ['تدريب إلزامي دوري', 'سياسات سرية موقّعة', 'وصول محدود بوظائف'],
				},
			],
		},
		compliance: {
			eyebrow: 'الامتثال والمؤشرات',
			title: 'معايير معلنة نلتزم بها ونتعاقب على تحقيقها',
			subtitle: 'نعمل على مواءمة خدماتنا مع أبرز أطر الحماية العالمية، ونشارك مؤشرات الأداء بشفافية.',
			badges: ['ISO 27001', 'SOC 2 Type II', 'GDPR', 'CCPA', 'TLS 1.3', 'AES-256'],
			stats: [
				{ value: '99.9%', label: 'جاهزية الخدمة' },
				{ value: '6 ساعات', label: 'تكرار النسخ الاحتياطي' },
				{ value: '< 1 ساعة', label: 'زمن الاستجابة للحوادث' },
				{ value: '24/7', label: 'مراقبة أمنية' },
			],
		},
		response: {
			eyebrow: 'الاستجابة للحوادث',
			title: 'كيف نتعامل مع أي حادث أمني',
			subtitle: 'إجراء موثّق بأربع خطوات يضمن احتواء سريع وإخطارًا شفافًا عند الحاجة.',
			steps: [
				{
					number: '01',
					title: 'الاكتشاف',
					description: 'أنظمة المراقبة ترصد السلوك غير الطبيعي وتُطلق تنبيهًا فوريًا لفريق الأمن المناوب.',
				},
				{
					number: '02',
					title: 'الاحتواء',
					description: 'نعزل الأنظمة المتأثرة ونُبطل الوصول المشبوه خلال دقائق لتمنع تفاقم الحادثة.',
				},
				{
					number: '03',
					title: 'الإصلاح',
					description: 'نستأصل السبب الجذري، ونعيد بناء المتأثر من أقرب نسخة احتياطية سليمة موثّقة.',
				},
				{
					number: '04',
					title: 'الإخطار والتقرير',
					description: 'نُشعر العملاء المتأثرين خلال 72 ساعة مع تقرير واضح بالسبب والتصحيحات المتخذة.',
				},
			],
		},
		faq: {
			eyebrow: 'أسئلة أمنية',
			title: 'أسئلة يطرحها فريقك قبل الثقة',
			subtitle: 'إجابات مباشرة عن أهم ما يهمّ إدارتك وفريق التقنية لديك.',
			items: [
				{
					question: 'أين تُخزَّن بياناتنا؟',
					answer:
						'تُخزَّن بياناتك في مراكز بيانات سحابية معتمدة ضمن مناطق جغرافية تختارها، مع نسخ احتياطية مشفّرة في منطقة منفصلة. لا نشارك مفاتيح التشفير مع أي طرف ثالث.',
				},
				{
					question: 'هل يمكن لموظفَيكم الاطلاع على بيانات عملائنا؟',
					answer:
						'لا يتوفر الوصول إلا لعدد محدود من مهندسي الدعم عند طلبك صراحةً، ووفق مبدأ أقل صلاحية، مع تسجيل كل عملية وصول في سجل تدقيق يطّلع عليه فريقك.',
				},
				{
					question: 'ماذا يحدث لبياناتنا بعد إلغاء الاشتراك؟',
					answer:
						'تبقى بياناتك متاحة للتصدير حتى نهاية الدورة المدفوعة، ثم تُحذف من بيئات الإنتاج خلال 30 يومًا، وتُزال النسخ الاحتياطية تدريجيًا خلال 30 يومًا إضافية.',
				},
				{
					question: 'هل تدعمون تسجيل الدخول الموحد SSO؟',
					answer:
						'نعم، يدعم دخولًا موحّدًا عبر بروتوكولات قياسية للخطط المتقدمة، مع إمكانية فرض المصادقة الثنائية على مستوى مساحة العمل بالكامل.',
				},
				{
					question: 'كيف نبلغ عن ثغرة أمنية؟',
					answer:
						'نرحب بالإبلاغ المسؤول عبر security@rootline.io، ونلتزم بالرد خلال 24 ساعة، وعدم اتخاذ إجراء قانوني ضد الباحثين الملتزمين بسياسة الإفصاح المسؤول.',
				},
			],
		},
		cta: {
			title: 'اطلب ملف الأمان الكامل',
			subtitle: 'شاركنا متطلبات فريق التقنية لديك وسنزوّدك بملف الضوابط والأجوبة التفصيلية.',
			primary: { label: 'تواصل معنا', href: '/contact' },
			secondary: { label: 'احجز عرضًا توضيحيًا', href: '/demo' },
			badges: ['استجابة خلال 24 ساعة', 'ملف ضوابط كامل', 'دعم بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'Security & Privacy',
			title: 'Built to protect your data from day one',
			subtitle:
				'Security is not an add-on for us — it is the foundation of every line we write: encryption, precise permissions, reliable backups, and a team monitoring around the clock.',
		},
		features: {
			eyebrow: 'Security controls',
			title: 'Eight layers protecting your data',
			subtitle: 'Each layer stands on its own, so your business stays protected even if one of them fails.',
			items: [
				{
					icon: 'lock',
					title: 'Encryption in transit and at rest',
					description: 'All of your data is encrypted while it moves across the internet and while it sits on disk.',
					points: ['TLS 1.3 in transit', 'AES-256 at rest', 'Automatically renewed certificates'],
				},
				{
					icon: 'key-round',
					title: 'Access control and roles',
					description: 'Granular permissions define exactly what each team member can see and change.',
					points: ['Custom roles & permissions', 'Least-privilege by default', 'Two-factor authentication'],
				},
				{
					icon: 'refresh-cw',
					title: 'Backups and recovery',
					description: 'Encrypted backups on a fixed schedule, with routine restore tests to prove readiness.',
					points: ['Every 6 hours', '30-day retention', 'Monthly restore drills'],
				},
				{
					icon: 'eye',
					title: 'Monitoring and logging',
					description: 'Continuous monitoring for security events with instant alerts and an immutable audit trail.',
					points: ['Real-time alerts', 'Complete audit log', '24/7 monitoring'],
				},
				{
					icon: 'server',
					title: 'Tenant data isolation',
					description: 'Each organization’s data is logically separated inside the same infrastructure.',
					points: ['Logical separation per workspace', 'Isolated encryption keys', 'Segmented environments'],
				},
				{
					icon: 'bug',
					title: 'Secure development practices',
					description: 'Every release passes a security review and automated checks before reaching production.',
					points: ['Code review before release', 'Recurring vulnerability scans', 'Periodic penetration tests'],
				},
				{
					icon: 'shield-check',
					title: 'GDPR-ready privacy',
					description: 'Policies and controls aligned with the world’s leading data protection frameworks.',
					points: ['Data processing agreements', 'User rights enabled', 'Up-to-date processing record'],
				},
				{
					icon: 'graduation-cap',
					title: 'Employee training',
					description: 'Every member of our team is continuously trained on security and data confidentiality.',
					points: ['Mandatory recurring training', 'Signed confidentiality policies', 'Role-scoped access'],
				},
			],
		},
		compliance: {
			eyebrow: 'Compliance & metrics',
			title: 'Published standards we commit to and are measured against',
			subtitle: 'We align our service with the leading protection frameworks and share our performance transparently.',
			badges: ['ISO 27001', 'SOC 2 Type II', 'GDPR', 'CCPA', 'TLS 1.3', 'AES-256'],
			stats: [
				{ value: '99.9%', label: 'Service uptime' },
				{ value: 'Every 6h', label: 'Backup frequency' },
				{ value: '< 1 hour', label: 'Incident response time' },
				{ value: '24/7', label: 'Security monitoring' },
			],
		},
		response: {
			eyebrow: 'Incident response',
			title: 'How we handle a security incident',
			subtitle: 'A documented four-step procedure that guarantees fast containment and transparent notification.',
			steps: [
				{
					number: '01',
					title: 'Detect',
					description: 'Monitoring systems spot anomalous behavior and raise an instant alert to the on-call security team.',
				},
				{
					number: '02',
					title: 'Contain',
					description: 'We isolate affected systems and revoke suspicious access within minutes to stop the incident from spreading.',
				},
				{
					number: '03',
					title: 'Remediate',
					description: 'We remove the root cause and restore affected data from the nearest verified clean backup.',
				},
				{
					number: '04',
					title: 'Notify & report',
					description: 'Affected customers are notified within 72 hours with a clear report on cause and corrective actions.',
				},
			],
		},
		faq: {
			eyebrow: 'Security questions',
			title: 'What your team asks before trusting us',
			subtitle: 'Straight answers to what matters most to your leadership and IT team.',
			items: [
				{
					question: 'Where is our data stored?',
					answer:
						'Your data is stored in certified cloud data centers in the regions you choose, with encrypted backups in a separate region. Encryption keys are never shared with third parties.',
				},
				{
					question: 'Can your staff read our customer data?',
					answer:
						'Access is available only to a small number of support engineers when you explicitly request help, under least-privilege rules — and every access event is recorded in an audit log you can review.',
				},
				{
					question: 'What happens to our data after we cancel?',
					answer:
						'Your data stays exportable until the end of the paid cycle, is removed from production within 30 days, and backup copies are phased out over the following 30 days.',
				},
				{
					question: 'Do you support single sign-on (SSO)?',
					answer:
						'Yes, single sign-on through standard protocols is supported on advanced plans, and workspace-wide two-factor authentication can be enforced for all members.',
				},
				{
					question: 'How do we report a vulnerability?',
					answer:
						'Please report it responsibly to security@rootline.io. We commit to responding within 24 hours and to taking no legal action against researchers who follow responsible disclosure.',
				},
			],
		},
		cta: {
			title: 'Request the full security pack',
			subtitle: 'Share your IT team’s requirements and we will send detailed controls, answers, and documentation.',
			primary: { label: 'Contact us', href: '/contact' },
			secondary: { label: 'Book a demo', href: '/demo' },
			badges: ['Response within 24 hours', 'Complete controls pack', 'Arabic support'],
		},
	},
} as const
