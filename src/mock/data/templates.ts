export const mockTemplates = [
  {
    id: 'template_1',
    name: 'قالب عرض سعري',
    subject: 'عرض سعري - {{deal.title}}',
    content: '<h1>عرض سعري</h1><p>مرحباً {{contact.first_name}}،</p><p>يسعدنا تقديم هذا العرض السعري لمشروع {{deal.title}}.</p><p>المبلغ الإجمالي: {{deal.amount}} {{deal.currency}}</p><p>مع أطيب التحيات،</p><p>{{user.firstName}}</p>',
    folder_id: null,
    is_folder: false,
    owner_id: 'user_1',
    workspace_id: 'ws_1',
    created_at: '2024-01-20T10:00:00Z',
    updated_at: '2024-01-20T10:00:00Z'
  },
  {
    id: 'template_2',
    name: 'قالب فاتورة',
    subject: 'فاتورة رقم {{invoice.number}}',
    content: '<h1>فاتورة</h1><p>رقم الفاتورة: {{invoice.number}}</p><p>التاريخ: {{invoice.created_at}}</p><p>المبلغ الإجمالي: {{invoice.total}} {{invoice.currency}}</p><p>تاريخ الاستحقاق: {{invoice.due_date}}</p><p>مع أطيب التحيات،</p>',
    folder_id: null,
    is_folder: false,
    owner_id: 'user_1',
    workspace_id: 'ws_1',
    created_at: '2024-02-01T09:00:00Z',
    updated_at: '2024-02-01T09:00:00Z'
  },
  {
    id: 'template_3',
    name: 'قالب تذكير بالدفع',
    subject: 'تذكير - فاتورة متأخرة',
    content: '<h1>تذكير بالدفع</h1><p>مرحباً {{contact.first_name}}،</p><p>نود تذكيرك بأن فاتورة رقم {{invoice.number}} مستحقة الدفع.</p><p>المبلغ: {{invoice.total}} {{invoice.currency}}</p><p>يرجى المراجعة والسداد في أقرب وقت.</p><p>مع أطيب التحيات،</p>',
    folder_id: null,
    is_folder: false,
    owner_id: 'user_2',
    workspace_id: 'ws_1',
    created_at: '2024-02-15T11:00:00Z',
    updated_at: '2024-02-15T11:00:00Z'
  },
  {
    id: 'template_4',
    name: 'مجلد قوالب التسويق',
    subject: '',
    content: '',
    folder_id: null,
    is_folder: true,
    owner_id: 'user_1',
    workspace_id: 'ws_1',
    created_at: '2024-03-01T08:00:00Z',
    updated_at: '2024-03-01T08:00:00Z'
  },
  {
    id: 'template_5',
    name: 'قالب حملة تسويقية',
    subject: 'عرض خاص - {{contact.first_name}}',
    content: '<h1>عرض خاص لك!</h1><p>مرحباً {{contact.first_name}}،</p><p>لدينا عرض خاص خصيصاً لك. استمتع بخصم 20% على جميع خدماتنا لمدة محدودة.</p><p>لا تفوت هذه الفرصة!</p><p>مع أطيب التحيات،</p><p>فريق {{workspace.name}}</p>',
    folder_id: 'template_4',
    is_folder: false,
    owner_id: 'user_2',
    workspace_id: 'ws_1',
    created_at: '2024-03-05T10:00:00Z',
    updated_at: '2024-03-05T10:00:00Z'
  },
  {
    id: 'template_6',
    name: 'قالب نشرة إخبارية',
    subject: 'النشرة الإخبارية - {{current_month}}',
    content: '<h1>النشرة الإخبارية</h1><p>مرحباً {{contact.first_name}}،</p><p>إليك آخر أخبارنا وتحديثاتنا لهذا الشهر.</p><ul><li>تحديث 1</li><li>تحديث 2</li><li>تحديث 3</li></ul><p>مع أطيب التحيات،</p><p>فريق {{workspace.name}}</p>',
    folder_id: 'template_4',
    is_folder: false,
    owner_id: 'user_1',
    workspace_id: 'ws_1',
    created_at: '2024-03-10T09:00:00Z',
    updated_at: '2024-03-10T09:00:00Z'
  }
]
