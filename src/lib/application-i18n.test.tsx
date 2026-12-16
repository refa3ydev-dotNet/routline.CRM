import { describe, expect, it } from 'vitest'
import { applicationPlural, applicationText, displayDir, displayLanguage, displayText, formatCount } from './application-i18n'
import { documentSizeUnit, documentTypeLabel, formatDocumentSize, localizeDocumentField } from './field-configs/documents'

describe('applicationText', () => {
  it('keeps every shell translation the navigation already relies on', () => {
    expect(applicationText('ar', 'Dashboard')).toBe('لوحة التحكم')
    expect(applicationText('ar', 'Contacts')).toBe('جهات الاتصال')
    expect(applicationText('ar', 'Companies')).toBe('الشركات')
    expect(applicationText('ar', 'Settings')).toBe('الإعدادات')
    expect(applicationText('ar', 'My Profile')).toBe('ملفي الشخصي')
    expect(applicationText('ar', 'Close')).toBe('إغلاق')
    expect(applicationText('ar', 'Expand sidebar')).toBe('توسيع القائمة الجانبية')
    expect(applicationText('ar', 'Loading workspace…')).toBe('جارٍ تحميل مساحة العمل…')
    expect(applicationText('ar', 'Midnight')).toBe('أزرق ليلي')
  })

  it('returns the English sentence untouched in English mode', () => {
    expect(applicationText('en', 'Contacts')).toBe('Contacts')
    expect(applicationText('en', 'Save')).toBe('Save')
    expect(applicationText('en', 'Showing {start}–{end} of {total} records', { start: 1, end: 25, total: 120 }))
      .toBe('Showing 1–25 of 120 records')
    expect(applicationText('en', '{label} from', { label: 'Create date' })).toBe('Create date from')
    expect(applicationText('en', '{label} to', { label: 'Create date' })).toBe('Create date to')
    expect(applicationText('en', 'From {from} to {to}', { from: '2026-05-01', to: '2026-05-10' }))
      .toBe('From 2026-05-01 to 2026-05-10')
    expect(applicationText('en', 'Until {date}', { date: '2026-05-10' })).toBe('Until 2026-05-10')
    expect(applicationText('en', 'End date must be on or after start date'))
      .toBe('End date must be on or after start date')
    expect(applicationText('ar', '{label} from', { label: 'تاريخ الإنشاء' })).toBe('من تاريخ تاريخ الإنشاء')
    expect(applicationText('ar', '{label} to', { label: 'تاريخ الإنشاء' })).toBe('إلى تاريخ تاريخ الإنشاء')
    expect(applicationText('ar', 'From {from} to {to}', { from: '2026-05-01', to: '2026-05-10' }))
      .toBe('من 2026-05-01 إلى 2026-05-10')
    expect(applicationText('ar', 'Until {date}', { date: '2026-05-10' })).toBe('حتى 2026-05-10')
    expect(applicationText('ar', 'End date must be on or after start date'))
      .toBe('يجب أن يكون تاريخ الانتهاء في تاريخ البدء أو بعده')
    expect(applicationText('ar', 'Expand')).toBe('توسيع')
    expect(applicationText('ar', 'Collapse')).toBe('تصغير')
    expect(applicationText('ar', 'Time')).toBe('الوقت')
    expect(applicationText('ar', 'Select date & time')).toBe('اختر التاريخ والوقت')
    expect(applicationText('ar', 'e.g. 05:30')).toBe('مثال: 05:30')
    expect(applicationText('ar', 'Assigned To')).toBe('مُعيّن إلى')
    expect(
      applicationText('ar', 'Invalid number filter for {filters}. Enter a valid non-negative number.', {
        filters: 'عدد الموظفين',
      })
    ).toBe('قيمة فلتر رقمي غير صالحة للحقل: عدد الموظفين. أدخل رقمًا غير سالب صالحًا.')
  })

  it('falls back to the key instead of breaking on an unknown entry', () => {
    expect(applicationText('ar', 'Not in the dictionary')).toBe('Not in the dictionary')
    expect(applicationText('en', 'Not in the dictionary')).toBe('Not in the dictionary')
  })

  it('fills placeholders after the lookup, not by composing a sentence key', () => {
    const filled = applicationText('ar', 'Showing {start}–{end} of {total} records', { start: 26, end: 50, total: 120 })
    expect(filled).toBe('عرض 26–50 من 120 سجل')
  })

  it('leaves an unknown placeholder visible rather than printing undefined', () => {
    expect(applicationText('ar', '{first} / {second}', { first: 'أ' })).toBe('أ / {second}')
  })

  it('never translates record data or API identifiers', () => {
    expect(applicationText('ar', 'شركة النور')).toBe('شركة النور')
    expect(applicationText('ar', 'lifecycle_stage')).toBe('lifecycle_stage')
    expect(applicationText('en', 'شركة النور')).toBe('شركة النور')
    expect(applicationText('ar', 'Cairo Branch 2026')).toBe('Cairo Branch 2026')
  })
})

describe('applicationPlural', () => {
  const forms = {
    zero: 'لا عناصر',
    one: 'عنصر واحد',
    two: 'عنصران',
    few: '{count} عناصر',
    many: '{count} عنصرًا',
    other: '{count} عنصر',
  }

  it('picks the Arabic category from Intl.PluralRules', () => {
    expect(applicationPlural('ar', 0, forms)).toBe('لا عناصر')
    expect(applicationPlural('ar', 1, forms)).toBe('عنصر واحد')
    expect(applicationPlural('ar', 2, forms)).toBe('عنصران')
    expect(applicationPlural('ar', 3, forms)).toBe('3 عناصر')
    expect(applicationPlural('ar', 11, forms)).toBe('11 عنصرًا')
    expect(applicationPlural('ar', 100, forms)).toBe('100 عنصر')
  })

  it('falls back to `other` when a category is missing instead of appending an English s', () => {
    expect(applicationPlural('ar', 3, { one: 'واحد', other: '{count} عنصر' })).toBe('3 عنصر')
  })

  it('uses one/other in English', () => {
    const english = { one: '1 record', other: '{count} records' }
    expect(applicationPlural('en', 1, english)).toBe('1 record')
    expect(applicationPlural('en', 2, english)).toBe('2 records')
  })

  it('carries extra params through with the formatted count', () => {
    expect(applicationPlural('en', 3, { one: '{count} row of {total}', other: '{count} rows of {total}' }, { total: 90 }))
      .toBe('3 rows of 90')
  })
})

describe('formatCount', () => {
  it('groups numbers with Latin digits in Arabic, matching the settings screens', () => {
    expect(formatCount('ar', 1234)).toBe('1,234')
    expect(formatCount('en', 1234)).toBe('1,234')
    expect(formatCount('ar', 1234567)).toMatch(/^[\d,]+$/)
  })
})

describe('display props of the shared components', () => {
  it('defaults to English and LTR so non-target modules keep their behaviour', () => {
    expect(displayLanguage({})).toBe('en')
    expect(displayDir({})).toBe('ltr')
    expect(displayText({}, 'Save')).toBe('Save')
  })

  it('follows the language unless a direction is given explicitly', () => {
    expect(displayDir({ language: 'ar' })).toBe('rtl')
    expect(displayDir({ language: 'en' })).toBe('ltr')
    expect(displayDir({ language: 'ar', dir: 'ltr' })).toBe('ltr')
    expect(displayText({ language: 'ar' }, 'Save')).toBe('حفظ')
  })
})

describe('documents AR1 dictionary and field helpers', () => {
  it('translates document types visually via doc type.* while preserving canonical API values', () => {
    expect(documentTypeLabel('ar', 'Proposal')).toBe('عرض سعر')
    expect(documentTypeLabel('ar', 'Contract')).toBe('عقد')
    expect(documentTypeLabel('ar', 'Invoice')).toBe('فاتورة')
    expect(documentTypeLabel('ar', 'General')).toBe('عام')
    expect(documentTypeLabel('en', 'Contract')).toBe('Contract')
    expect(documentTypeLabel('ar', 'CustomType')).toBe('CustomType')
  })

  it('formats document sizes with consistent 1024 binary units in Arabic and English', () => {
    expect(documentSizeUnit('KB', 'en')).toBe('KB')
    expect(documentSizeUnit('KB', 'ar')).toBe('ك.ب')
    expect(formatDocumentSize(512, 'en')).toBe('512 B')
    expect(formatDocumentSize(512, 'ar')).toBe('512 بايت')
    expect(formatDocumentSize(2048, 'en')).toBe('2 KB')
    expect(formatDocumentSize(2048, 'ar')).toBe('2 ك.ب')
    expect(formatDocumentSize(1572864, 'en')).toBe('1.5 MB')
    expect(formatDocumentSize(1572864, 'ar')).toBe('1.5 م.ب')
  })

  it('keeps summary count keys separate from Contacts duplicates while translating Documents labels', () => {
    expect(applicationText('ar', 'duplicates')).toBe('مكرر')
    expect(applicationText('ar', 'doc summary.documents')).toBe('مستندات')
    expect(applicationText('ar', 'doc summary.folders')).toBe('مجلدات')
    expect(applicationText('ar', 'doc summary.no_type')).toBe('بدون نوع')
    expect(applicationText('ar', 'doc summary.duplicates')).toBe('المكررات')
  })

  it('localizes untouched built-in document field labels/options only, keeping custom names untouched', () => {
    const builtInType = localizeDocumentField(
      { key: 'type', label: 'File type', type: 'select', editable: true, group: 'File information', options: [{ label: 'Contract', value: 'Contract' }] },
      'ar'
    )
    expect(builtInType.label).toBe('نوع الملف')
    expect(builtInType.group).toBe('معلومات الملف')
    expect(builtInType.options).toEqual([{ label: 'عقد', value: 'Contract' }])

    const renamed = localizeDocumentField(
      { key: 'type', label: 'My Document Category', type: 'select', editable: true, group: 'Workspace Docs', options: [{ label: 'Contract', value: 'Contract' }] },
      'ar'
    )
    expect(renamed.label).toBe('My Document Category')
    expect(renamed.group).toBe('Workspace Docs')
    expect(renamed.options).toEqual([{ label: 'عقد', value: 'Contract' }])

    // Custom property inside a built-in group: its own label stays verbatim while the built-in section header translates.
    const customInBuiltInGroup = localizeDocumentField(
      { key: 'custom_1', label: 'File name', type: 'text', editable: true, group: 'File information' },
      'ar'
    )
    expect(customInBuiltInGroup.label).toBe('File name')
    expect(customInBuiltInGroup.group).toBe('معلومات الملف')
  })
})
