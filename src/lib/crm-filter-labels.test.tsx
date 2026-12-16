import { describe, expect, it } from 'vitest'
import {
  datePresetLabel,
  dateRangeLabel,
  filterFieldLabel,
  filterGroupLabel,
  filterOperatorLabel,
  filterUnavailableReason,
  humanizeFilterCode,
} from './crm-filter-labels'
import { applicationText } from './application-i18n'

/**
 * The operator vocabulary of `ContactQueryEngine`/`CompanyQueryEngine` with the label each code must
 * render. Comparing against the expected text is the point: an English fallback would also differ
 * from the code and contain no underscore, so "different from the code" proves nothing.
 */
const SERVER_OPERATOR_LABELS: Record<string, string> = {
  equals: 'يساوي',
  not_equals: 'لا يساوي',
  contains: 'يحتوي',
  not_contains: 'لا يحتوي',
  starts_with: 'يبدأ بـ',
  ends_with: 'ينتهي بـ',
  in: 'ضمن القيم',
  not_in: 'ليس ضمن القيم',
  is_empty: 'فارغ',
  is_not_empty: 'غير فارغ',
  greater_than: 'أكبر من',
  greater_or_equal: 'أكبر من أو يساوي',
  less_than: 'أصغر من',
  less_or_equal: 'أصغر من أو يساوي',
  between: 'بين',
  before: 'قبل',
  after: 'بعد',
  relative: 'ضمن فترة',
  is_true: 'نعم',
  is_false: 'لا',
  is_unknown: 'غير معروف',
  contains_any: 'يحتوي أيًا من',
  contains_all: 'يحتوي كلًا من',
  contains_none: 'لا يحتوي أيًا من',
}

describe('filterOperatorLabel', () => {
  it('renders the expected Arabic label for all 24 server operators', () => {
    expect(Object.keys(SERVER_OPERATOR_LABELS)).toHaveLength(24)
    for (const [operator, expected] of Object.entries(SERVER_OPERATOR_LABELS)) {
      expect(filterOperatorLabel('ar', operator), `operator ${operator}`).toBe(expected)
      expect(filterOperatorLabel('ar', operator), `operator ${operator} fell back to English`)
        .not.toBe(humanizeFilterCode(operator))
    }
  })

  it('keeps the humanized code in English', () => {
    expect(filterOperatorLabel('en', 'greater_or_equal')).toBe('greater or equal')
    expect(filterOperatorLabel('en', 'in')).toBe('in')
  })

  it('humanizes an operator the dictionary does not know yet', () => {
    expect(filterOperatorLabel('ar', 'some_new_op')).toBe('some new op')
    expect(filterOperatorLabel('en', 'some_new_op')).toBe('some new op')
  })

  it('is code-driven: an Arabic label passed back in is not re-translated', () => {
    expect(filterOperatorLabel('ar', 'ضمن القيم')).toBe('ضمن القيم')
  })
})

describe('dateRangeLabel', () => {
  it('translates the quick date ranges the lists send', () => {
    expect(dateRangeLabel('ar', 'all')).toBe('الكل')
    expect(dateRangeLabel('ar', 'this_week')).toBe('هذا الأسبوع')
    expect(dateRangeLabel('ar', 'last_30')).toBe('آخر 30 يومًا')
    expect(dateRangeLabel('ar', 'custom')).toBe('نطاق مخصص')
  })

  it('falls back to the humanized code for an unmapped range', () => {
    expect(dateRangeLabel('ar', 'last_7')).toBe('last 7')
    expect(dateRangeLabel('en', 'last_30')).toBe('last 30')
  })
})

describe('datePresetLabel', () => {
  it('translates relative presets sent as the `relative` value', () => {
    expect(datePresetLabel('ar', 'last_30_days')).toBe('آخر 30 يومًا')
    expect(datePresetLabel('ar', 'today')).toBe('اليوم')
  })

  it('keeps the preset and range namespaces separate', () => {
    expect(dateRangeLabel('ar', 'last_30_days')).toBe('last 30 days')
    expect(datePresetLabel('ar', 'last_30_days')).toBe('آخر 30 يومًا')
    expect(datePresetLabel('ar', 'last_30')).toBe('last 30')
  })
})

describe('filterGroupLabel', () => {
  it('translates a known catalog group and keeps an unknown one as sent', () => {
    expect(filterGroupLabel('ar', 'Contact information')).toBe('معلومات جهة الاتصال')
    expect(filterGroupLabel('ar', 'Custom group')).toBe('Custom group')
    expect(filterGroupLabel('en', 'Contact information')).toBe('Contact information')
  })
})

describe('filterFieldLabel', () => {
  it('translates known system fields by id', () => {
    expect(filterFieldLabel('ar', 'company-name', 'Company name')).toBe('اسم الشركة')
    expect(filterFieldLabel('ar', 'lifecycle_stage', 'Lifecycle stage')).toBe('مرحلة دورة الحياة')
    expect(filterFieldLabel('ar', 'createDate', 'Create date')).toBe('تاريخ الإنشاء')
  })

  it('resolves an alias id to its system field instead of translating by name', () => {
    expect(filterFieldLabel('ar', 'create-date', 'Create Date')).toBe('تاريخ الإنشاء')
    expect(filterFieldLabel('ar', 'last-modified-date', 'Last modified date')).toBe('آخر تعديل')
    expect(filterFieldLabel('ar', 'lifecycle-stage', 'Lifecycle stage')).toBe('مرحلة دورة الحياة')
    expect(filterFieldLabel('ar', 'lifecycleStage', 'Lifecycle stage')).toBe('مرحلة دورة الحياة')
  })

  it('names the two catalog fields the pinned chips ask for, not their English catalog label', () => {
    // The catalog calls these `owner_id`/`lead_status`; the chip must read like the table header.
    expect(filterFieldLabel('ar', 'owner_id', 'Contact owner')).toBe('مسؤول جهة الاتصال')
    expect(filterFieldLabel('ar', 'lead_status', 'Lead status')).toBe('حالة العميل المحتمل')
    expect(filterFieldLabel('en', 'owner_id', 'Contact owner')).toBe('Contact owner')
    expect(filterFieldLabel('en', 'lead_status', 'Lead status')).toBe('Lead status')
  })

  it('keeps the English name for an unknown field instead of inventing a translation', () => {
    expect(filterFieldLabel('ar', 'quick-context', 'Quick context')).toBe('Quick context')
    expect(filterFieldLabel('en', 'company-name', 'Company name')).toBe('Company name')
    // Company catalog fields gained Arabic labels in C2; they are known now, not invented.
    expect(filterFieldLabel('ar', 'annual-revenue', 'Annual revenue')).toBe('الإيرادات السنوية')
  })

  it('does not translate a custom field whose name matches a known label', () => {
    expect(filterFieldLabel('ar', 'my_custom_field', 'Company name')).toBe('Company name')
    expect(filterFieldLabel('ar', 'quick-context', 'Company')).toBe('Company')
    expect(filterFieldLabel('ar', 'property:7f3a', 'Company name')).toBe('Company name')
  })

  it('never renames a workspace property, whose label belongs to the user', () => {
    expect(filterFieldLabel('ar', 'property:7f3a', 'قطاع مخصص')).toBe('قطاع مخصص')
    expect(filterFieldLabel('ar', 'property:7f3a', 'Custom industry')).toBe('Custom industry')
  })

  it('translates all 11 C9 company activity, deal and contact More filter labels in Arabic', () => {
    const expected: [string, string, string][] = [
      ['last-engagement-date', 'Last Engagement Date', 'تاريخ آخر تفاعل'],
      ['last-contacted', 'Last contacted', 'آخر تواصل'],
      ['last-logged-call-date', 'Last Logged Call Date', 'تاريخ آخر مكالمة مسجلة'],
      ['number-of-times-contacted', 'Number of times contacted', 'عدد مرات التواصل'],
      ['next-activity-date', 'Next activity date', 'تاريخ النشاط التالي'],
      ['last-open-task-date', 'Last Open Task Date', 'تاريخ آخر مهمة مفتوحة'],
      ['number-of-associated-deals', 'Number of Associated Deals', 'عدد الصفقات المرتبطة'],
      ['number-of-open-deals', 'Number of open deals', 'عدد الصفقات المفتوحة'],
      ['first-deal-created-date', 'First deal created date', 'تاريخ إنشاء أول صفقة'],
      ['recent-deal-close-date', 'Recent deal close date', 'تاريخ إغلاق آخر صفقة رابحة'],
      ['number-of-associated-contacts', 'Number of associated contacts', 'عدد جهات الاتصال المرتبطة'],
    ]

    for (const [id, english, arabic] of expected) {
      expect(filterFieldLabel('ar', id, english), id).toBe(arabic)
      expect(filterFieldLabel('en', id, english), `${id} en`).toBe(english)
    }
  })
})

describe('filterUnavailableReason', () => {
  /** The `unavailable_groups[].key` values the two query engines publish today. */
  const GROUP_KEYS = [
    'activity', 'deals', 'signals', 'sales', 'enrichment', 'social', 'web', 'conversion', 'traffic',
    'target', 'orders', 'calculated', 'social_ads', 'email', 'facebook', 'lifecycle_history',
  ]
  const sentence = 'Calls, meetings, tasks and sequences are not stored yet.'

  it('names every catalog group reason in Arabic instead of printing the English sentence', () => {
    expect(GROUP_KEYS).toHaveLength(16)
    for (const key of GROUP_KEYS) {
      const translated = filterUnavailableReason('ar', key, sentence)
      expect(translated, `reason ${key}`).not.toBe(sentence)
      expect(translated, `reason ${key}`).toMatch(/[\u0600-\u06FF]/)
    }
  })

  it('keeps the catalog sentence verbatim in English, whether or not the key is known', () => {
    expect(filterUnavailableReason('en', 'activity', sentence)).toBe(sentence)
    expect(filterUnavailableReason('en', 'a_new_group', sentence)).toBe(sentence)
    expect(filterUnavailableReason('en', null, sentence)).toBe(sentence)
  })

  it('answers a group, a field and an unknown key with their own sentences', () => {
    expect(filterUnavailableReason('ar', 'activity', sentence))
      .toBe('الاجتماعات والحجوزات والتسلسلات وتتبع البريد الإلكتروني غير مخزنة بعد.')
    expect(filterUnavailableReason('ar', 'no_source', sentence))
      .toBe('هذا الفلتر بلا مصدر بيانات في الاستعلام بعد.')
    expect(filterUnavailableReason('ar', 'field', 'Postal codes are not imported.'))
      .toBe('لا يوجد مصدر بيانات لهذا الحقل بعد.')
  })

  it('never leaks the English sentence for a key it does not know yet', () => {
    const neutral = applicationText('ar', 'filter.reason.unknown')
    expect(filterUnavailableReason('ar', 'a_new_group', sentence)).toBe(neutral)
    expect(filterUnavailableReason('ar', null, sentence)).toBe(neutral)
    expect(neutral).toBe('هذا الفلتر غير متاح بعد.')
  })

  it('translates the updated C9 group reasons and per-actor permission reasons in Arabic', () => {
    expect(filterUnavailableReason('ar', 'activity', 'Meetings, emails and booking tools are not stored yet.'))
      .toBe('الاجتماعات والحجوزات والتسلسلات وتتبع البريد الإلكتروني غير مخزنة بعد.')
    expect(filterUnavailableReason('ar', 'deals', 'Deal amounts span several currencies and no exchange-rate source exists.'))
      .toBe('مبالغ الصفقات بعملات متعددة ولا يوجد مصدر لأسعار الصرف.')
    expect(filterUnavailableReason('ar', 'sales', 'Owner assignment history and team membership are not available for filtering.'))
      .toBe('تاريخ تعيين المسؤول وعضوية الفريق غير متاحين للتصفية.')

    expect(filterUnavailableReason('ar', 'permission_deals', 'Requires permission to view deals.'))
      .toBe('يتطلب صلاحية عرض الصفقات.')
    expect(filterUnavailableReason('ar', 'permission_calls', 'Requires permission to view calls.'))
      .toBe('يتطلب صلاحية عرض المكالمات.')
    expect(filterUnavailableReason('ar', 'permission_tasks', 'Requires permission to view tasks.'))
      .toBe('يتطلب صلاحية عرض المهام.')
    expect(filterUnavailableReason('ar', 'permission_contacts', 'Requires permission to view contacts.'))
      .toBe('يتطلب صلاحية عرض جهات الاتصال.')
    expect(filterUnavailableReason('ar', 'permission_activities', 'Requires permission to view calls, notes, or tasks.'))
      .toBe('يتطلب صلاحية عرض المكالمات أو الملاحظات أو المهام.')
    expect(filterUnavailableReason('en', 'permission_deals', 'Requires permission to view deals.'))
      .toBe('Requires permission to view deals.')
  })
})

describe('humanizeFilterCode', () => {
  it('matches the English rendering the sidebars already use', () => {
    expect(humanizeFilterCode('is_not_empty')).toBe('is not empty')
    expect(humanizeFilterCode('all')).toBe('all')
  })
})
