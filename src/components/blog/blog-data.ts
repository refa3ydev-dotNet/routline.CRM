export type Locale = 'ar' | 'en'

export interface BlogPost {
	slug: string
	locale: Locale
	category: string
	title: string
	excerpt: string
	date: string
	readTime: string
	author: string
	authorRole: string
	tags: string[]
	body: string[]
}

export interface BlogLocaleContent {
	hero: {
		label: string
		title: string
		subtitle: string
	}
	listing: {
		eyebrow: string
		title: string
		subtitle: string
		featuredBadge: string
		readMore: string
		all: string
		empty: string
	}
	article: {
		backToBlog: string
		relatedTitle: string
		tagsLabel: string
	}
	cta: {
		title: string
		subtitle: string
		primary: { label: string; href: string }
		secondary: { label: string; href: string }
		badges: string[]
	}
}

export const posts: BlogPost[] = [
	{
		slug: 'what-is-crm',
		locale: 'ar',
		category: 'المبيعات',
		title: 'ما هو نظام إدارة العملاء ولماذا يحتاجه فريقك فعلًا؟',
		excerpt:
			'شرح عملي لمفهوم CRM: ماذا يحلّ فعلًا، ماذا لا يحلّ، وكيف تعرف أن فريقك مستعد للانتقال إلى نظام واحد.',
		date: '2 مارس 2026',
		readTime: '7 دقائق',
		author: 'سارة العتيبي',
		authorRole: 'مديرة المبيعات في Rootline',
		tags: ['أساسيات CRM', 'إدارة المبيعات', 'تنظيم البيانات'],
		body: [
			'نظام إدارة العملاء (CRM) هو قاعدة بيانات حيّة تجمع كل تفاعل لديك مع العميل المحتمل أو القائم: المكالمات، الرسائل، العروض، المواعيد، والصفقات قيد التقدّم. الفكرة بسيطة إلى درجة أن كثيرًا من الفرق تتجاوزها: بدل توزيع المعلومة بين الجداول والبريد ودفاتر الموظفين، يصبح لكل شيء مصدر واحد يعرفه الجميع ويحدّثه الجميع.',
			'الفرق الحقيقي ليس في التخزين، بل في أن كل محادثة تبقى مربوطة بالشخص والشركة والصفقة. عندما يتصل موظف جديد بعميل، يقرأ في دقيقة واحدة ماذا قيل في المحادثات السابقة، ومن المسؤول عن الخطوة القادمة، وما الذي أخّر الصفقة حتى الآن. هذا وحده يرفع مستوى المحادثة، ويمنع تكرار الأسئلة التي تُحرج العميل وتُضعف الثقة.',
			'لكن النظام وحده لا يصنع فريقًا أفضل. أكثر مشاريع CRM تفشل لا بسبب نقص المميزات، بل لأن الفريق لم يتفق على معنى كل مرحلة ولا على من يحدّث الحالة ومتى. ابدأ بخط أنابيب من ثلاث إلى خمس مراحل واضحة، وقاعدة واحدة: لا تنتقل الصفقة إلى مرحلة تالية إلا بشرط مكتوب. بعدها فقط أدخل التقارير، لأن التقارير لا تصلح بيانات فاسدة.',
			'السؤال الأهم قبل الشراء أين توجد بياناتك اليوم. إن كانت متناثرة بين ثلاثة أماكن، فقيمة أي نظام تبدأ من الاستيراد والتنظيف لا من المميزات المتقدمة. خصّص ساعة أسبوعيًا لتوحيد السجلات وإزالة التكرار، وستجد أن أغلب الشكاوى من أن «النظام لا تعمل» كانت في الحقيقة شكاوى من بيانات غير مكتملة.',
		],
	},
	{
		slug: 'sales-pipeline-stages',
		locale: 'ar',
		category: 'المبيعات',
		title: 'خمس مراحل يمر بها كل صفقة ناجحة',
		excerpt:
			'خط أنابيب واقعي من أول تواصل حتى التوقيع: ما الذي يحدد انتقال كل مرحلة، وكيف تعرف أن صفقة توقفت فعليًا.',
		date: '24 فبراير 2026',
		readTime: '6 دقائق',
		author: 'طارق بن سعيد',
		authorRole: 'رئيس فريق المبيعات في Rootline',
		tags: ['خط أنابيب المبيعات', 'الصفقات', 'إدارة المبيعات'],
		body: [
			'المراحل الخمس التي نراها ناجحة في أغلب الفرق هي: التواصل الأول، التأهيل، العرض، التفاوض، الإغلاق. القيمة ليست في الأسماء بل في شرط الانتقال. اكتب لكل مرحلة شرطًا واحدًا قابلًا للإثبات: «تواصل أول مكالمة جرت وتم تحديد احتياج واضح»، أو «عرض مُرسل واعتُمد من صانع القرار». الشرط الواضح يمنع الصفقات من التجمّع في مرحلة واحدة بلا سبب.',
			'مرحلة التأهيل هي الأكثر إهمالًا، وهي التي تختصر الدورة أكثر من غيرها. اسأل خمسة أسئلة فقط: ما الاحتياج الحقيقي، ما الميزانية التقريبية، من يوقّع، ما التوقيت المتوقع، وما البديل الذي يفكر فيه العميل الآن. إن لم تجد إجابة عن اثنين منها، فالصفقة تستحق أن تنتظر ولا تستحق متابعة أسبوعية مكثفة.',
			'في مرحلتي العرض والتفاوض، انتقل من عرض عام إلى عرض مبني على كلام العميل نفسه: اذكر مشكلته بكلماته، واربط كل بند بنتيجة يهمّه. التفاوض بعدها يدور حول ثلاث نقاط فقط: السعر، النطاق، والتوقيت. عالج اعتراضًا واحدًا في كل محادثة بدل رمي كل الاعتراضات دفعة واحدة، وسترى الصفقات تتحرك أسرع.',
			'الإغلاق ليس نهاية المسار بل بداية العلاقة: حدّد خطوة التسليم، عيّن مسؤول النجاح، وحدد موعد أول مراجعة خلال ثلاثين يومًا. وأخيرًا، راجع الصفقات المتوقفة أسبوعيًا بسؤال واحد: هل تحرّكت منذ أسبوعين؟ إن كان الجواب لا، فلها إما مانع معلن يجب فتحه، أو أن تُغلق لتبقى تقاريرك صادقة.',
		],
	},
	{
		slug: 'follow-up-automation',
		locale: 'ar',
		category: 'الإنتاجية',
		title: 'أتمتة المتابعة: كيف لا تهمل أي فرصة بعد اليوم',
		excerpt:
			'قواعد متابعة بسيطة تعمل من تلقائها: متى ترسل، كم مرة، ومتى تتوقف قبل أن تزعج العميل.',
		date: '12 فبراير 2026',
		readTime: '5 دقائق',
		author: 'ريم الدوسري',
		authorRole: 'مديرة نجاح العملاء في Rootline',
		tags: ['أتمتة', 'المتابعة', 'إنتاجية'],
		body: [
			'أكثر الفرص تضيع لا بسبب الرفض بل بسبب الصمت: مكالمة جيدة ثم أسبوع بلا رد، ثم تنقلب الصفقة لصالح من تذكّر العميل أولًا. قاعدة المتابعة الأسهل هي ثلاث نقاط تواصل متباعدة: رسالة خلال أربع وعشرين ساعة من أول تواصل، متابعة بعد ثلاثة أيام بقيمة جديدة لا بتكرار، وتذكير أخير بعد أسبوع يترك الباب مفتوحًا دون ضغط.',
			'الأتمتة الفعّالة تحاكي التوقيت البشري ولا تلغيه. اجعل النظام يتولى التذكيرات ورسائل الحالة والمهام المتكررة، واترك للموظف المكالمة والعرض والاعتراض. أفضل فرقنا تستخدم قاعدة: «النظام يذكر، الإنسان يتكلم». النتيجة هي متابعة منتظمة دون أن تشعر العميل بأنه يتعامل مع رسالة جماعية.',
			'انتبه لخط واحد: أتمتة بلا حدود تتحول إلى إزعاج. أوقف أي سلسلة تلقائيًا بمجرد ردّ العميل، وامنع الإرسال بعد ثلاث رسائل بلا تفاعل، وحدّد ساعات الإرسال ضمن دوام العمل. ضع أيضًا وسمًا لكل رسالة تُرسل من النظام حتى تعرف في التقارير أي قناة تُحدث ردًا فعليًا.',
			'ابدأ بأصغر قاعدة ممكنة هذا الأسبوع: تذكير تلقائي قبل انتهاء كل موعد نهائي بست ساعات، ورسالة متابعة تلقائية بعد كل مكالمة بلا خطة. قِس بعد شهر عدد الصفقات التي تحركت دون تدخّل يدوي، وستعرف إن كانت الأتمتة تخدمك أم تصرف وقتك في رسائل لا يقرأها أحد.',
		],
	},
	{
		slug: 'sales-reporting',
		locale: 'ar',
		category: 'التحليلات',
		title: 'تقارير المبيعات الخمسة التي يحتاجها مديرك أسبوعيًا',
		excerpt: 'لوحة واحدة تكفي: معدل التحويل، دورة الإغلاق، قيمة خط الأنابيب، أداء الممثلين، ومصادر الفرص.',
		date: '3 فبراير 2026',
		readTime: '6 دقائق',
		author: 'ماجد العنزي',
		authorRole: 'مدير قيادة المبيعات في Rootline',
		tags: ['تقارير', 'تحليلات', 'مؤشرات الأداء'],
		body: [
			'التقرير الجيد لا يصف الماضي بل يشرح سببه. ابدأ بمعدل التحويل بين المراحل: أين تتسرب الصفقات بالضبط؟ إن كان الانتقال من التأهيل إلى العرض ضعيفًا، فالمشكلة في جودة التأهيل لا في متابعة العرض. هذا التقرير وحده يوجّه تدريب الفريق إلى نقطة واحدة كل أسبوع بدل نصائح عامة.',
			'الثاني دورة الإغلاق: متوسط الأيام من أول تواصل حتى التوقيع، مقسومًا حسب حجم الصفقة والقطاع. حين ترتفع الدورة بلا سبب ظاهر، فكّر في تسارع الاعتراضات المبكرة أو في تأخر القرارات بعد العرض. الثالث قيمة خط الأنابيب موزّعة على المراحل مقارنة بالهدف: إن لم تتجاوز القيمة المتوقعة الهدف مرتين على الأقل، ففريقك لا يملك ما يكفي للوصول.',
			'الرابع تقرير أداء الممثلين، لكن قِس فيه أكثر من رقم: عدد المحادثات، الفرص المُتأهلة، الصفقات المغلقة، وقيمة كل ممثل. الممثل الذي يغلق قليلًا لكنه يتأهل جيدًا يبني مستقبلًا، بينما من يبني خط أنابيب واسعًا بلا تأهل يخلق وهمًا. والخامس مصادر الفرص: أي قناة تُنتج صفقات تُغلق فعلًا، لا مجرد تواصل.',
			'اجعل لهذه التقارير موعدًا ثابتًا يوم الاثنين صباحًا، وقاعدة واحدة: كل رقم في اللوحة له صاحب وقرار. إن لم يكن التقرير سيقود إلى تغيير في الأسبوع القادم، فاحذفه. الفرق التي تنجح لا تقيس كل شيء، بل تقيس القليل وتتصرّف عليه بسرعة.',
		],
	},
	{
		slug: 'contact-data-quality',
		locale: 'ar',
		category: 'النمو',
		title: 'جودة بيانات العملاء: دليل تنظيف في ساعة واحدة',
		excerpt: 'كيف تزيل التكرار وتوحّد الأسماء وتمنع إدخال البيانات الخاطئة قبل حدوثها لا بعده.',
		date: '21 يناير 2026',
		readTime: '5 دقائق',
		author: 'لمياء بن عمر',
		authorRole: 'مسؤولة أنظمة المعلومات في Rootline',
		tags: ['جودة البيانات', 'تنظيم', 'كفاءة'],
		body: [
			'قاعدة أولى: البيانات القديمة لا تُصلح بالإنجازة بل بالقرار. اجمع فريقًا لساعة واحدة، واحذف بدل أن تُجمّع. ابدأ بالتكرارات المتطابقة في رقم الجوال أو البريد، ثم الشركات المسجّلة مرتين بأسماء مختلفة، ثم السجلات التي لم تتحرك منذ أكثر من عام بلا أي تفاعل. ثلاث فئات هذه، وستزيل عادةً الثلث.',
			'قاعدة ثانية: وحّد الشكل قبل المحتوى. اسما شركة واحدة تُكتب بثلاث صيغ تصبح ثلاث شركات في التقارير. حدّد صيغة موحدة للاسم، رمز دولة ثابت لأرقام الهاتف، وبريدًا رسميًا واحدًا لكل منظومة. أضف حقولًا إلزامية قليلة عند الإدخال: الجوال، القطاع، ومالك العميل، لأنها الحقول التي تُستخدم في التصفية والتصدير دائمًا.',
			'قاعدة ثالثة: امنع الخلل عند المصدر. اجعل الحقول المهمة إلزامية في نماذج الإضافة، وفعّل التحذير التلقائي عند إدخال بريد بلا نطاق، وأدِر قواعد تمنع حفظ سجل جديد إذا تطابق بريده مع سجل قائم. عشر ثوانٍ من التحقق تประหยّع ساعات تنظيف لاحقًا.',
			'وأخيرًا، اجعل للجودة موعدًا أسبوعيًا ثابتًا لا أكثر من ثلاثين دقيقة: تقرير السجلات الناقصة، ثم توزيعها على أصحابها لإكمالها. البيانات النظيفة ليست مشروعًا واحدًا بل عادة صغيرة متكررة، وعليها تُبنى كل تقاريرك وكل أتمتتك الموثوقة.',
		],
	},
	{
		slug: 'whatsapp-sales-playbook',
		locale: 'ar',
		category: 'المبيعات',
		title: 'واتساب والمبيعات: قواعد التواصل التي تُغلق الصفقات',
		excerpt: 'من الرسالة الأولى إلى التذكير النهائي: قوالب وتوقيتات تجعل واتساب قناة بيع منظمة لا فوضى.',
		date: '9 يناير 2026',
		readTime: '7 دقائق',
		author: 'خالد الحربي',
		authorRole: 'مدير تجربة العملاء في Rootline',
		tags: ['واتساب', 'تواصل المبيعات', 'خدمة العملاء'],
		body: [
			'واتساب قناة تواصل عالية الأثر وعالية الإزعاج في الوقت نفسه، والفرق بينهما هو التوقيت والهدف. ابدأ كل محادثة برسالة قصيرة تذكر من أنت ومن أي شركة، ولماذا تكتب الآن: «مرحبًا [الاسم]، تواصلنا حول [الحاجة] في [التاريخ]، وأرفقت لك ملخص العرض». الرسالة التي تفتح بسياق تُقرأ، والتي تفتح بـ«صباح الخير تذكرنا؟» تُتجاهل.',
			'قسّل القوالب على ثلاث حالات فقط: بعد أول مكالمة، بعد إرسال عرض، وقبل موعد نهائي. كل قالب يجب أن ينتهي بخطوة واحدة واضحة وسهلة الرد: موافقة على مكالمة، تأكيد استلام العرض، أو اختيار وقت. اطلب من العميل فعلًا واحدًا في كل رسالة، وستنخفض المحادثات المعلّقة إلى النصف.',
			'حدّد ساعات الإرسال ضمن دوام عمل العميل، ولا ترسل أبدًا متابعة بعد رفض صريح أو طلب للتوقف. سجّل كل رد فوري في ملف العميل مع رابط المحادثة، حتى لا يعيد الموظف نفس السؤال في المكالمة التالية. الأهم: لا تُدار الصفقة داخل محادثات شخصية فقط، واتساب أداة تواصل وأنت تحتاج سجلًا يبقى بعد رحيل أي موظف.',
			'قِس النتيجة بأرقام بسيطة: نسبة الرد على كل قالب، ومتوسط الوقت حتى الرد، وعدد المحادثات التي انتقلت إلى مكالمة. عندما تعرف أي قالب يحرّك الصفقات، احذف ما لا يحرّكها. القناة النظيفة قليلة الرسائل كثيرة النتائج، وهذه هي المعيار الذي ننصح به كل فريق يبدأ.',
		],
	},
	{
		slug: 'crm-adoption',
		locale: 'en',
		category: 'Sales',
		title: 'Why CRM adoption fails — and how to fix it in 30 days',
		excerpt:
			'The tool is rarely the problem. A practical 30-day plan to get a resistant team to actually live in the CRM.',
		date: 'March 2, 2026',
		readTime: '7 min read',
		author: 'Sarah Al-Otaibi',
		authorRole: 'Sales Director at Rootline',
		tags: ['Adoption', 'Sales Management', 'Change'],
		body: [
			'CRM adoption fails for a boring reason: the CRM becomes a reporting chore instead of a working tool. Reps enter data because a manager asks, see no immediate benefit, and drift back to spreadsheets within weeks. The fix starts with what the rep gets, not what the manager reports: a queue of next actions, the full history of every conversation, and alerts before anything goes cold.',
			'Day one through seven: agree on language. Pick three to five pipeline stages, write a single entry condition for each, and decide who updates what. Teams that argue about definitions while importing data lose the month. Teams that write one page of rules on a Monday and stick to it are usually live by Friday.',
			'Day eight through twenty-one: move one real workflow, not everything. Take the follow-up sequence your best rep already runs manually and rebuild it as tasks and reminders. Import contacts, connect the inbox, and retire one spreadsheet publicly. Nothing signals commitment like removing the old way rather than running both in parallel.',
			'Day twenty-two through thirty: make the data earn its keep. Publish one dashboard the team already asks for, review it together each Monday, and delete every field nobody uses. Adoption is a habit built on usefulness — when the morning meeting starts inside the CRM, the migration is effectively over.',
		],
	},
	{
		slug: 'speed-to-lead',
		locale: 'en',
		category: 'Sales',
		title: 'Speed to lead: the five-minute rule that doubles conversions',
		excerpt: 'Respond within five minutes and your odds jump dramatically. How to route and answer every lead fast.',
		date: 'February 24, 2026',
		readTime: '6 min read',
		author: 'Tariq bin Saeed',
		authorRole: 'Head of Sales at Rootline',
		tags: ['Lead Response', 'Conversion', 'Sales'],
		body: [
			'Contact a lead within five minutes of interest and you are talking to someone still comparing options. Wait an hour and they have already shortlisted two vendors, often without you. The drop-off between the first and fifth minute is the steepest in the entire funnel, which makes routing speed worth more than another round of copywriting.',
			'Start by removing every handoff that adds delay. Round-robin assignment in seconds, an automatic call task the moment a form is submitted, and a first message that asks one qualifying question instead of proposing a meeting. Speed does not mean rushing the conversation — it means removing the silence around it.',
			'Protect the rule with alerts that are impossible to ignore: a notification on assignment, a reminder at two minutes, and an escalation to a second rep at five. What gets measured here matters less than what gets escalated. Teams that escalate missed leads within minutes treat response time as a service level, not a metric on a slide.',
			'Finally, keep the promise realistic across time zones and channels. If you cannot answer every lead in five minutes, publish an honest window and beat it consistently, then automate the acknowledgement so no one waits in the dark. Faster does not have to be louder — it has to be dependable.',
		],
	},
	{
		slug: 'pipeline-forecasting',
		locale: 'en',
		category: 'Analytics',
		title: 'Forecasting from your pipeline without fooling yourself',
		excerpt: 'Weighted averages lie when stages are vague. A simple method for forecasts your board can trust.',
		date: 'February 12, 2026',
		readTime: '6 min read',
		author: 'Majed Al-Anazi',
		authorRole: 'Sales Analytics Lead at Rootline',
		tags: ['Forecasting', 'Analytics', 'Pipeline'],
		body: [
			'The classic weighted forecast — value times stage probability — quietly assumes your stages mean the same thing to everyone. If one rep marks a deal as proposal sent after emailing a price, and another waits for a procurement acknowledgment, your percentages are fiction. Forecasting begins with stage definitions that produce evidence, not opinions.',
			'Once stages are honest, use two views side by side. The commit view counts only deals with a stated next step inside the period and a contact who has confirmed timing. The best-case view adds everything else. The gap between them is the number worth managing: it tells you how much of the quarter still depends on hope.',
			'Calibrate rather than guess. Look back at the last two quarters and measure the real close rate per stage, then replace round numbers like fifty percent with what actually happened. Refresh the calculation weekly instead of monthly, because a forecast that moves only at month end trains the team to trust gut feel over pipeline.',
			'Finally, track slippage explicitly: deals that move out of the period, with the reason attached. Slippage has patterns — procurement cycles, budget freezes, missing decision makers — and those patterns are fixable. A forecast that is occasionally wrong but transparently explained earns more credibility than one that is smoothly, silently wrong.',
		],
	},
	{
		slug: 'contact-hygiene',
		locale: 'en',
		category: 'Productivity',
		title: 'Contact hygiene: a one-hour routine for clean data',
		excerpt: 'Duplicates, missing owners, dead emails — a weekly routine that keeps your database trustworthy.',
		date: 'February 3, 2026',
		readTime: '5 min read',
		author: 'Lamia bin Umar',
		authorRole: 'Systems Administrator at Rootline',
		tags: ['Data Quality', 'Productivity', 'CRM'],
		body: [
			'Dirty data hides inside confident reports. The same company appears as three records, half the contacts have no owner, and every export carries rows that nobody recognizes. You do not need a data project to fix this — you need a repeating hour with a fixed order: duplicates first, then missing essentials, then stale records.',
			'Work in that order because each pass makes the next one cheaper. Merge duplicates by email or phone, not by name, since names vary while addresses do not. Then fill the three fields every filter depends on: owner, industry, and last activity date. Only after that should you archive anything with no activity in twelve months.',
			'Prevent the mess at the source. Make owner and phone required on creation, warn on emails without a domain, and block saving when an email already exists. Ten seconds of validation at entry beats an hour of cleanup later, and it removes the weekly argument about who is responsible for fixing rows.',
			'Finish by giving hygiene a calendar slot: thirty minutes every week, same time, shared by two people instead of one. Report the count of incomplete records, assign them, and close the loop. Clean data is not a one-time cleanse; it is a small habit repeated until the reports become boringly accurate.',
		],
	},
	{
		slug: 'sales-automation-playbook',
		locale: 'en',
		category: 'Productivity',
		title: 'The sales automation playbook: what to automate, what to keep human',
		excerpt: 'Automate reminders and handoffs, keep discovery and negotiation personal. A clear split with examples.',
		date: 'January 21, 2026',
		readTime: '6 min read',
		author: 'Reem Al-Dosari',
		authorRole: 'Customer Success Manager at Rootline',
		tags: ['Automation', 'Productivity', 'Sales'],
		body: [
			'The safest automation rule is simple: automate anything a person would forget, and never automate anything a person should be trusted to judge. Reminders, handoffs, status updates, and record creation belong to the system. Discovery questions, pricing conversations, and objections belong to humans, because they are where trust is built or lost.',
			'Automate the gaps between conversations. A task created the moment a stage changes, an alert when a deal has had no activity for ten days, an owner notified before a renewal window opens. These are the moments where deals quietly die, and no rep can watch every record at once — but the system can watch all of them constantly.',
			'Keep the human touch where context changes everything. A template may open a message, but the follow-up should quote what the client actually said. A score can prioritize the queue, but the call should not read like a score. If your customers can tell which messages came from a rule engine, the rule engine is doing too much.',
			'Finally, measure automation like headcount. Every rule should save a specific number of touches per week, and the ones that do not should be switched off. The goal is not the largest number of active workflows — it is a team whose attention is spent entirely on conversations that move revenue.',
		],
	},
	{
		slug: 'lead-nurture',
		locale: 'en',
		category: 'Growth',
		title: 'Nurture sequences that turn quiet leads into warm meetings',
		excerpt: 'Not every lead is ready today. A four-touch sequence that stays useful instead of annoying.',
		date: 'January 9, 2026',
		readTime: '5 min read',
		author: 'Yousef Al-Mutairi',
		authorRole: 'Growth Lead at Rootline',
		tags: ['Nurturing', 'Growth', 'Follow-up'],
		body: [
			'Most leads are not rejecting you — they are early. Budget arrives next quarter, a champion changes roles, a project gets postponed. Nurture exists for that gap, and it works when each touch gives the reader something worth keeping rather than another reminder that you exist. Helpful beats frequent, every time.',
			'A four-touch structure covers the gap without exhausting anyone. Touch one delivers the thing you promised at first contact. Touch two shares a short proof point relevant to their industry. Touch three invites a low-effort reply with a single question. Touch four closes the loop honestly, saying you will stop writing unless timing changes.',
			'Sequence the timing loosely: a few days apart for the first two, then weeks for the rest. Pause instantly on any reply, on an unsubscribe, or on a buying signal such as a pricing page visit. Signals should hand the lead back to a human immediately — nurture is the waiting room, not the treatment.',
			'Judge the sequence by meetings, not opens. If a touch produces no replies across a full cycle, rewrite it rather than sending it more often. Quiet leads convert when the message finally matches their moment, and that timing is exactly what your CRM history tells you better than any guess.',
		],
	},
]

export const blogContent: Record<Locale, BlogLocaleContent> = {
	ar: {
		hero: {
			label: 'المدونة',
			title: 'مقالات عملية عن المبيعات والنمو وإدارة العملاء',
			subtitle:
				'دروس مكتوبة من فريق Rootline ومن عملائنا: ما نجح فعلًا في الفرق التي تبيع يوميًا، وما لم ينجح رغم كل المحاولات.',
		},
		listing: {
			eyebrow: 'أحدث المقالات',
			title: 'اقرأ، طبّق، ثم أعد القراءة',
			subtitle: 'محتوى عربي وأصلي عن إدارة العملاء، خطوط الأنابيب، التقارير، والأتمتة.',
			featuredBadge: 'مقال مميز',
			readMore: 'اقرأ المقال',
			all: 'الكل',
			empty: 'لا توجد مقالات في هذا القسم حاليًا.',
		},
		article: {
			backToBlog: 'العودة إلى المدونة',
			relatedTitle: 'مقالات ذات صلة',
			tagsLabel: 'الوسوم',
		},
		cta: {
			title: 'جاهز لتطبيق ما قرأته؟',
			subtitle: 'ابدأ مجانًا اليوم أو احجز عرضًا توضيحيًا لنضع معًا خطة تنفيذ تناسب فريقك.',
			primary: { label: 'ابدأ مجانًا', href: '/login' },
			secondary: { label: 'احجز عرضًا توضيحيًا', href: '/demo' },
			badges: ['بدون عقود ارتباط', 'إعداد في دقائق', 'دعم فني بالعربية'],
		},
	},
	en: {
		hero: {
			label: 'Blog',
			title: 'Practical writing on sales, growth, and customer management',
			subtitle:
				'Original pieces from the Rootline team and our customers: what actually worked for teams that sell every day — and what did not.',
		},
		listing: {
			eyebrow: 'Latest articles',
			title: 'Read it, apply it, come back for more',
			subtitle: 'Hands-on writing on customer management, pipelines, reporting, and automation.',
			featuredBadge: 'Featured',
			readMore: 'Read article',
			all: 'All',
			empty: 'No articles in this category yet.',
		},
		article: {
			backToBlog: 'Back to blog',
			relatedTitle: 'Related articles',
			tagsLabel: 'Tags',
		},
		cta: {
			title: 'Ready to put this into practice?',
			subtitle: 'Start free today or book a live demo and we will map a rollout plan for your team together.',
			primary: { label: 'Start for free', href: '/login' },
			secondary: { label: 'Book a demo', href: '/demo' },
			badges: ['No lock-in contracts', 'Set up in minutes', 'Arabic support'],
		},
	},
}

export function getPosts(locale: Locale): BlogPost[] {
	return posts.filter((post) => post.locale === locale)
}

export function getPostBySlug(slug: string): BlogPost | undefined {
	return posts.find((post) => post.slug === slug)
}
