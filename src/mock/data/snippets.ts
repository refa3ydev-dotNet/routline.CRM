export const mockSnippets = [
  {
    id: 'snippet_1',
    name: 'ترحيب أولي',
    internal_name: 'welcome_first',
    content: 'مرحباً {{contact.first_name}}،\n\nشكراً لتواصلك معنا. نحن سعداء بخدمتك.\n\nمع أطيب التحيات،\n{{user.firstName}}',
    shortcut: '/welcome',
    owner_id: 'user_1',
    workspace_id: 'ws_1',
    created_at: '2024-01-15T10:00:00Z',
    updated_at: '2024-01-15T10:00:00Z'
  },
  {
    id: 'snippet_2',
    name: 'متابعة بعد العرض',
    internal_name: 'followup_offer',
    content: 'مرحباً {{contact.first_name}}،\n\nأردت المتابعة بخصوص العرض السعري الذي أرسلناه. هل لديك أي أسئلة أو استفسارات؟\n\nنحن جاهزون للإجابة على أي استفسار.\n\nمع أطيب التحيات،\n{{user.firstName}}',
    shortcut: '/followup',
    owner_id: 'user_2',
    workspace_id: 'ws_1',
    created_at: '2024-02-01T09:00:00Z',
    updated_at: '2024-02-01T09:00:00Z'
  },
  {
    id: 'snippet_3',
    name: 'شكر على الشراء',
    internal_name: 'thank_purchase',
    content: 'مرحباً {{contact.first_name}}،\n\nنشكرك على ثقتك في منتجاتنا. نحن ملتزمون بتقديم أفضل خدمة لك.\n\nإذا كان لديك أي سؤال، لا تتردد في التواصل معنا.\n\nمع أطيب التحيات،\n{{user.firstName}}',
    shortcut: '/thanks',
    owner_id: 'user_1',
    workspace_id: 'ws_1',
    created_at: '2024-02-15T11:00:00Z',
    updated_at: '2024-02-15T11:00:00Z'
  },
  {
    id: 'snippet_4',
    name: 'تذكير بالموعد',
    internal_name: 'appointment_reminder',
    content: 'مرحباً {{contact.first_name}}،\n\nنود تذكيرك بموعدنا المقرر في {{activity.due_date}}.\n\nفي انتظار لقائك.\n\nمع أطيب التحيات،\n{{user.firstName}}',
    shortcut: '/remind',
    owner_id: 'user_2',
    workspace_id: 'ws_1',
    created_at: '2024-03-01T08:00:00Z',
    updated_at: '2024-03-01T08:00:00Z'
  },
  {
    id: 'snippet_5',
    name: 'طلب تقييم',
    internal_name: 'feedback_request',
    content: 'مرحباً {{contact.first_name}}،\n\nنأمل أن تكون راضياً عن خدماتنا. نقدّر إذا كان بإمكانك تخصيص بعض الوقت لتقييم تجربتك.\n\nرأيك يهمنا جداً!\n\nمع أطيب التحيات،\n{{user.firstName}}',
    shortcut: '/feedback',
    owner_id: 'user_1',
    workspace_id: 'ws_1',
    created_at: '2024-03-10T14:00:00Z',
    updated_at: '2024-03-10T14:00:00Z'
  }
]
