export const mockInvoices = [
  {
    id: 'inv_1',
    workspace_id: 'ws_1',
    deal_id: 'deal_4',
    contact_id: 'contact_4',
    company_id: 'company_1',
    number: 'INV-2024-001',
    status: 'paid',
    total: 50000,
    tax: 7500,
    discount: 0,
    due_date: '2024-03-15',
    paid_date: '2024-03-10',
    notes: 'فاتورة الاستشارة الاستراتيجية',
    items: [
      {
        id: 'item_1',
        description: 'استشارة استراتيجية رقمية',
        quantity: 1,
        unit_price: 50000,
        total: 50000
      }
    ],
    created_at: '2024-02-28T16:00:00Z',
    updated_at: '2024-03-10T16:00:00Z'
  },
  {
    id: 'inv_2',
    workspace_id: 'ws_1',
    deal_id: 'deal_2',
    contact_id: 'contact_3',
    company_id: 'company_3',
    number: 'INV-2024-002',
    status: 'sent',
    total: 300000,
    tax: 45000,
    discount: 15000,
    due_date: '2024-05-15',
    paid_date: null,
    notes: 'فاتورة تطبيق التجارة الإلكترونية - دفعة أولى',
    items: [
      {
        id: 'item_2',
        description: 'دفعة أولى - تصميم واجهة المستخدم',
        quantity: 1,
        unit_price: 80000,
        total: 80000
      },
      {
        id: 'item_3',
        description: 'دفعة أولى - تطوير الواجهة الأمامية',
        quantity: 1,
        unit_price: 100000,
        total: 100000
      }
    ],
    created_at: '2024-03-01T10:00:00Z',
    updated_at: '2024-03-01T10:00:00Z'
  },
  {
    id: 'inv_3',
    workspace_id: 'ws_1',
    deal_id: 'deal_9',
    contact_id: 'contact_9',
    company_id: 'company_2',
    number: 'INV-2024-003',
    status: 'paid',
    total: 95000,
    tax: 14250,
    discount: 0,
    due_date: '2024-04-10',
    paid_date: '2024-04-05',
    notes: 'فاتورة نظام أتمتة التسويق',
    items: [
      {
        id: 'item_4',
        description: 'نظام أتمتة التسويق - تطوير',
        quantity: 1,
        unit_price: 70000,
        total: 70000
      },
      {
        id: 'item_5',
        description: 'إعداد الحملات التسويقية',
        quantity: 1,
        unit_price: 25000,
        total: 25000
      }
    ],
    created_at: '2024-03-25T16:00:00Z',
    updated_at: '2024-04-05T12:00:00Z'
  },
  {
    id: 'inv_4',
    workspace_id: 'ws_1',
    deal_id: 'deal_5',
    contact_id: 'contact_5',
    company_id: 'company_3',
    number: 'INV-2024-004',
    status: 'overdue',
    total: 80000,
    tax: 12000,
    discount: 0,
    due_date: '2024-03-01',
    paid_date: null,
    notes: 'فاتورة تطوير الموقع الإلكتروني - متأخرة',
    items: [
      {
        id: 'item_6',
        description: 'تصميم الموقع الإلكتروني',
        quantity: 1,
        unit_price: 30000,
        total: 30000
      },
      {
        id: 'item_7',
        description: 'تطوير الموقع',
        quantity: 1,
        unit_price: 40000,
        total: 40000
      },
      {
        id: 'item_8',
        description: 'إعداد الاستضافة',
        quantity: 1,
        unit_price: 10000,
        total: 10000
      }
    ],
    created_at: '2024-02-15T09:00:00Z',
    updated_at: '2024-03-01T00:00:00Z'
  },
  {
    id: 'inv_5',
    workspace_id: 'ws_1',
    deal_id: null,
    contact_id: 'contact_1',
    company_id: 'company_1',
    number: 'INV-2024-005',
    status: 'draft',
    total: 36000,
    tax: 5400,
    discount: 0,
    due_date: '2024-06-30',
    paid_date: null,
    notes: 'اشتراك سنوي - خطة أساسية',
    items: [
      {
        id: 'item_9',
        description: 'اشتراك سنوي - خطة أساسية',
        quantity: 1,
        unit_price: 12000,
        total: 12000
      },
      {
        id: 'item_10',
        description: 'دعم فني متخصص',
        quantity: 1,
        unit_price: 24000,
        total: 24000
      }
    ],
    created_at: '2024-03-20T11:00:00Z',
    updated_at: '2024-03-20T11:00:00Z'
  },
  {
    id: 'inv_6',
    workspace_id: 'ws_1',
    deal_id: 'deal_6',
    contact_id: 'contact_6',
    company_id: 'company_6',
    number: 'INV-2024-006',
    status: 'paid',
    total: 120000,
    tax: 18000,
    discount: 5000,
    due_date: '2024-05-30',
    paid_date: '2024-05-25',
    notes: 'فاتورة نظام إدارة المخزون',
    items: [
      {
        id: 'item_11',
        description: 'نظام تتبع المخزون',
        quantity: 1,
        unit_price: 70000,
        total: 70000
      },
      {
        id: 'item_12',
        description: 'تقارير المخزون',
        quantity: 1,
        unit_price: 30000,
        total: 30000
      },
      {
        id: 'item_13',
        description: 'تكامل مع نقاط البيع',
        quantity: 1,
        unit_price: 25000,
        total: 25000
      }
    ],
    created_at: '2024-04-10T10:00:00Z',
    updated_at: '2024-05-25T14:00:00Z'
  }
]
