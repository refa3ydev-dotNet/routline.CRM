export type Locale = 'ar' | 'en'

export const careersContent = {
	ar: {
		hero: {
			label: 'الوظائف',
			title: 'ابنِ معنا مستقبل إدارة علاقات العملاء',
			subtitle:
				'نبحث عن أشخاص مهووسين بالمنتج والعملاء، يحبّون بناء أدوات يعتمد عليها آلاف الفرق العربية كل يوم.',
		},
		benefits: {
			eyebrow: 'لماذا نحن',
			title: 'لماذا تعمل معنا؟',
			subtitle: 'بيئة تُتيح لك التأثير من الأسبوع الأول، بلا طبقات إدارية تُبطئ الخطوات.',
			items: [
				{
					icon: 'trending-up',
					title: 'نمو مهني حقيقي',
					description:
						'مسارات واضحة للمطورين والمصممين وفريق المبيعات، مع ميزانية سنوية للدورات والشهادات والمؤتمرات.',
				},
				{
					icon: 'laptop',
					title: 'مرونة كاملة في العمل',
					description: 'عمل عن بُعد أو من مكاتبنا في الرياض، وأوقات عمل مرنة تناسب دفعتك وأولوياتك.',
				},
				{
					icon: 'shield',
					title: 'تأمين صحي شامل',
					description: 'تغطية طبية لك ولأسرتك، إجازة سنوية ممتدة، واستراحات يومية منظّمة.',
				},
				{
					icon: 'users',
					title: 'فريق صغير وأثر مباشر',
					description: 'مساحة عمل مباشرة مع المؤسسين، وقرارات تُتخذ بسرعة دون بيروقراطية أو اجتماعات فارغة.',
				},
				{
					icon: 'graduation-cap',
					title: 'تعلم بلا حدود',
					description: 'مهام تدفعك للتطور باستمرار، ومرشد تقني خبير يرافقك في أشهرك الأولى داخل الفريق.',
				},
				{
					icon: 'coffee',
					title: 'توازن حقيقي',
					description: 'نقيس النتائج لا ساعات الحضور، ونحتفل بالنجاحات معًا ونحترم وقتك خارج العمل.',
				},
			],
		},
		culture: {
			eyebrow: 'ثقافتنا',
			title: 'كيف نعمل معًا',
			paragraphs: [
				'نؤمن أن المنتج الجيد يُبنى من فريق صغير مهووس لا من مؤسسة ضخمة. لذلك نبقى مدمجين، ويجلس المؤسسان مع الجميع في نفس المساحة، وتُقال الأفكار بجرأة دون أن تمرّ عبر طبقات إدارية.',
				'نعمل بنتائج واضحة: نحدد الهدف ومقياس النجاح في البداية، ثم نترك لك حرية الطريق والوقت. الاجتماعات قصيرة ومركّزة، والتوثيق بالكتابة هو افتراضنا عند اتخاذ القرارات.',
				'نحتفل بالنجاحات الصغيرة بقدر اهتمامنا بحلّ المشاكل الصعبة، ونتقاسم مسؤولية التعلّم عندما يخطئ أحدنا — لأن الثقة تُبنى في اللحظات الصعبة لا في المناسبات.',
			],
			stats: [
				{ value: '32', label: 'عضو في الفريق' },
				{ value: '5', label: 'مدن ودول' },
				{ value: '92%', label: 'معدل بقاء الفريق' },
				{ value: '4.6/5', label: 'رضا أعضاء الفريق' },
			],
		},
		positions: {
			eyebrow: 'فرص مفتوحة',
			title: 'الوظائف الشاغرة',
			subtitle: 'نُحدّث القائمة أسبوعيًا. لا تجد منصبًا يناسبك؟ راسلنا في كل الأحوال.',
			apply: 'تقدّم الآن',
			items: [
				{
					title: 'مهندس واجهات أمامية (React)',
					department: 'الهندسة',
					location: 'الرياض / عن بُعد',
					type: 'دوام كامل · هجين',
				},
				{
					title: 'مهندس خلفية (Node.js)',
					department: 'الهندسة',
					location: 'عن بُعد',
					type: 'دوام كامل · عن بُعد',
				},
				{
					title: 'مصمم تجربة مستخدم (UX/UI)',
					department: 'التصميم',
					location: 'الرياض',
					type: 'دوام كامل · مقر العمل',
				},
				{
					title: 'مسؤول نجاح العملاء',
					department: 'النجاح التجاري',
					location: 'جدة',
					type: 'دوام كامل · مقر العمل',
				},
				{
					title: 'مهندس ضمان الجودة (QA)',
					department: 'الهندسة',
					location: 'الرياض / عن بُعد',
					type: 'دوام كامل · هجين',
				},
				{
					title: 'أخصائي تسويق محتوى',
					department: 'التسويق',
					location: 'عن بُعد',
					type: 'دوام جزئي · عن بُعد',
				},
			],
		},
		process: {
			eyebrow: 'رحلة التوظيف',
			title: 'أربع خطوات تنضم إلينا',
			subtitle: 'عملية شفافة وسريعة، بلا اختبارات مطوّلة ولا أسئلة مصيدة.',
			items: [
				{
					number: '01',
					title: 'التقديم السريع',
					description: 'أرسل سيرتك الذاتية خلال دقيقتين، ونعود إليك خلال خمسة أيام عمل مهما كانت النتيجة.',
				},
				{
					number: '02',
					title: 'جلسة تعريفية',
					description: 'محادثة 30 دقيقة مع فريق الموارد البشرية نفهم فيها خلفيتك وطموحاتك وما تبحث عنه فعلًا.',
				},
				{
					number: '03',
					title: 'جلسة عملية',
					description: 'جلسة مع الفريق تناقش فيها مشاريعك السابقة وطريقة تفكيرك في حلّ المشكلات الحقيقية.',
				},
				{
					number: '04',
					title: 'العرض النهائي',
					description: 'لقاء قصير مع المؤسسين على الرؤية والقيم، ثم نرسل العرض خلال 48 ساعة من الجلسة.',
				},
			],
		},
		cta: {
			title: 'لم تجد منصبك بعد؟',
			subtitle: 'راسلنا في كل الأحوال — قد نفتح لك المسار المناسب قبل نشر الوظيفة نفسها.',
			primary: { label: 'تواصل معنا', href: '/contact' },
			secondary: { label: 'تعرّف علينا', href: '/about' },
			badges: ['رد خلال 5 أيام عمل', 'تقييم واضح وشفاف', 'مرونة في مكان العمل'],
		},
	},
	en: {
		hero: {
			label: 'Careers',
			title: 'Build the future of customer relationships with us',
			subtitle:
				'We hire people who are obsessed with the product and the customer, and who love building tools thousands of teams rely on daily.',
		},
		benefits: {
			eyebrow: 'Why us',
			title: 'Why work with us',
			subtitle: 'A place where you make an impact from week one — without layers of management slowing you down.',
			items: [
				{
					icon: 'trending-up',
					title: 'Real career growth',
					description:
						'Clear paths for engineers, designers, and go-to-market roles, plus an annual budget for courses, certifications, and conferences.',
				},
				{
					icon: 'laptop',
					title: 'Complete flexibility',
					description: 'Work remotely or from our offices in Riyadh, with flexible hours that fit your pace and priorities.',
				},
				{
					icon: 'shield',
					title: 'Full health coverage',
					description: 'Medical insurance for you and your family, extended annual leave, and properly protected time off.',
				},
				{
					icon: 'users',
					title: 'Small team, direct impact',
					description: 'A direct line to the founders, and decisions made quickly without bureaucracy or empty meetings.',
				},
				{
					icon: 'graduation-cap',
					title: 'Learning without limits',
					description: 'Work that keeps you stretching, and a senior technical mentor through your first months on the team.',
				},
				{
					icon: 'coffee',
					title: 'A real balance',
					description: 'We measure outcomes, not hours at a desk, celebrate wins together, and respect your time off.',
				},
			],
		},
		culture: {
			eyebrow: 'Our culture',
			title: 'How we work together',
			paragraphs: [
				'We believe great products are built by a small, obsessed team rather than a large organization. So we stay compact, the founders sit with everyone, and ideas are spoken about openly without passing through management layers.',
				'We work with clear outcomes: we define the goal and how success is measured up front, then leave the path and the timing to you. Meetings are short and focused, and writing things down is how we make decisions.',
				'We celebrate small wins as seriously as we tackle hard problems, and we share the responsibility when someone gets it wrong — because trust is built in difficult moments, not at parties.',
			],
			stats: [
				{ value: '32', label: 'Team members' },
				{ value: '5', label: 'Cities & countries' },
				{ value: '92%', label: 'Retention rate' },
				{ value: '4.6/5', label: 'Team satisfaction' },
			],
		},
		positions: {
			eyebrow: 'Open roles',
			title: 'Open positions',
			subtitle: 'We refresh this list every week. Do not see your role? Reach out anyway.',
			apply: 'Apply now',
			items: [
				{
					title: 'Frontend Engineer (React)',
					department: 'Engineering',
					location: 'Riyadh / Remote',
					type: 'Full-time · Hybrid',
				},
				{
					title: 'Backend Engineer (Node.js)',
					department: 'Engineering',
					location: 'Remote',
					type: 'Full-time · Remote',
				},
				{
					title: 'Product Designer (UX/UI)',
					department: 'Design',
					location: 'Riyadh',
					type: 'Full-time · On-site',
				},
				{
					title: 'Customer Success Manager',
					department: 'Customer Success',
					location: 'Jeddah',
					type: 'Full-time · On-site',
				},
				{
					title: 'QA Automation Engineer',
					department: 'Engineering',
					location: 'Riyadh / Remote',
					type: 'Full-time · Hybrid',
				},
				{
					title: 'Content Marketing Specialist',
					department: 'Marketing',
					location: 'Remote',
					type: 'Part-time · Remote',
				},
			],
		},
		process: {
			eyebrow: 'Hiring process',
			title: 'Four steps to joining us',
			subtitle: 'A transparent, fast process — no long take-home tests and no trick questions.',
			items: [
				{
					number: '01',
					title: 'Quick application',
					description: 'Send your CV in two minutes — we reply within five business days either way.',
				},
				{
					number: '02',
					title: 'Intro conversation',
					description: 'A 30-minute chat with our People team about your background, goals, and what you really want next.',
				},
				{
					number: '03',
					title: 'Practical session',
					description: 'A working session with the team where you walk through past projects and how you approach real problems.',
				},
				{
					number: '04',
					title: 'Final offer',
					description: 'A short conversation with the founders about vision and values, then an offer within 48 hours of the session.',
				},
			],
		},
		cta: {
			title: 'Still do not see your role?',
			subtitle: 'Reach out anyway — we may open the right track for you before the job is even posted.',
			primary: { label: 'Contact us', href: '/contact' },
			secondary: { label: 'Meet the team', href: '/about' },
			badges: ['Reply within 5 business days', 'Clear, transparent evaluation', 'Flexible workplace'],
		},
	},
} as const
