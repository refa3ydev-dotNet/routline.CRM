export const mockDealStageCodes: Record<string, string> = {
  stage_1: 'new', stage_discovery: 'discovery', stage_2: 'qualified', stage_3: 'proposal',
  stage_4: 'negotiation', stage_5: 'closed_won', stage_6: 'closed_lost',
}

export const mockPipelineStages = [
  // Pipeline 1 - المبيعات الرئيسية
  {
    id: 'stage_1',
    pipeline_id: 'pipeline_1',
    name: 'جديد',
    stage_order: 1,
    probability: 10,
    deal_currency: 'SAR',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'stage_discovery',
    pipeline_id: 'pipeline_1',
    name: 'Discovery',
    stage_order: 1.5,
    probability: 15,
    deal_currency: 'SAR',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'stage_2',
    pipeline_id: 'pipeline_1',
    name: 'تم التأهيل',
    stage_order: 2,
    probability: 25,
    deal_currency: 'SAR',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'stage_3',
    pipeline_id: 'pipeline_1',
    name: 'تم تقديم العرض',
    stage_order: 3,
    probability: 50,
    deal_currency: 'SAR',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'stage_4',
    pipeline_id: 'pipeline_1',
    name: 'قيد التفاوض',
    stage_order: 4,
    probability: 75,
    deal_currency: 'SAR',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'stage_5',
    pipeline_id: 'pipeline_1',
    name: 'تم الإغلاق - ربح',
    stage_order: 5,
    probability: 100,
    deal_currency: 'SAR',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'stage_6',
    pipeline_id: 'pipeline_1',
    name: 'تم الإغلاق - خسارة',
    stage_order: 6,
    probability: 0,
    deal_currency: 'SAR',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  // Pipeline 2 - الخدمات الاستشارية
  {
    id: 'stage_7',
    pipeline_id: 'pipeline_2',
    name: 'استفسار جديد',
    stage_order: 1,
    probability: 15,
    deal_currency: 'SAR',
    created_at: '2024-02-01T00:00:00Z',
    updated_at: '2024-02-01T00:00:00Z'
  },
  {
    id: 'stage_8',
    pipeline_id: 'pipeline_2',
    name: 'تحديد الاحتياجات',
    stage_order: 2,
    probability: 35,
    deal_currency: 'SAR',
    created_at: '2024-02-01T00:00:00Z',
    updated_at: '2024-02-01T00:00:00Z'
  },
  {
    id: 'stage_9',
    pipeline_id: 'pipeline_2',
    name: 'تقديم العرض',
    stage_order: 3,
    probability: 60,
    deal_currency: 'SAR',
    created_at: '2024-02-01T00:00:00Z',
    updated_at: '2024-02-01T00:00:00Z'
  },
  {
    id: 'stage_10',
    pipeline_id: 'pipeline_2',
    name: 'تم التعاقد',
    stage_order: 4,
    probability: 100,
    deal_currency: 'SAR',
    created_at: '2024-02-01T00:00:00Z',
    updated_at: '2024-02-01T00:00:00Z'
  },
  // Pipeline 3 - تجديد الاشتراكات
  {
    id: 'stage_11',
    pipeline_id: 'pipeline_3',
    name: 'اشتراك نشط',
    stage_order: 1,
    probability: 80,
    deal_currency: 'SAR',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2024-03-01T00:00:00Z'
  },
  {
    id: 'stage_12',
    pipeline_id: 'pipeline_3',
    name: 'تم التواصل للتجديد',
    stage_order: 2,
    probability: 70,
    deal_currency: 'SAR',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2024-03-01T00:00:00Z'
  },
  {
    id: 'stage_13',
    pipeline_id: 'pipeline_3',
    name: 'في انتظار الموافقة',
    stage_order: 3,
    probability: 50,
    deal_currency: 'SAR',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2024-03-01T00:00:00Z'
  },
  {
    id: 'stage_14',
    pipeline_id: 'pipeline_3',
    name: 'تم التجديد',
    stage_order: 4,
    probability: 100,
    deal_currency: 'SAR',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2024-03-01T00:00:00Z'
  },
  {
    id: 'stage_15',
    pipeline_id: 'pipeline_3',
    name: 'ملغي',
    stage_order: 5,
    probability: 0,
    deal_currency: 'SAR',
    created_at: '2024-03-01T00:00:00Z',
    updated_at: '2024-03-01T00:00:00Z'
  }
]
