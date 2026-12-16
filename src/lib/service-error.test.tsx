import { describe, expect, it } from 'vitest'
import { fromThrown, serviceErrorText, thrownServiceError, toServiceError } from './service-error'

/**
 * L5 acceptance for failures: the screens share one renderer, so the sentence must be chosen by the
 * machine meaning the transport carried — never by matching the English sentence the server sent.
 * Every case below states the exact words, because "different from the server message" would also
 * be true for a broken or empty translation.
 */
describe('serviceErrorText', () => {
  it('picks the Arabic sentence from the problem code', () => {
    expect(serviceErrorText('ar', { message: 'Company was modified by someone else.', status: 409, code: 'version_conflict' }))
      .toBe('عُدّل هذا السجل في مكان آخر. أعد تحميله ثم أعد المحاولة.')
  })

  it('prefers the code over the status when both arrive', () => {
    // 400 alone reads as "the payload is invalid"; the code says which part was rejected.
    expect(serviceErrorText('ar', { message: 'Unknown filter field.', status: 400, code: 'invalid_filter' }))
      .toBe('أحد شروط الفلتر غير مدعوم في هذا العرض.')
    expect(serviceErrorText('ar', { message: 'Unknown filter field.', status: 400 }))
      .toBe('البيانات المرسلة غير صالحة.')
  })

  it('falls back to the status when the code is one the dictionary does not know', () => {
    expect(serviceErrorText('ar', { message: 'Too many requests.', status: 429, code: 'a_new_code' }))
      .toBe('طلبات كثيرة في وقت قصير. انتظر قليلًا ثم أعد المحاولة.')
  })

  it('says the neutral sentence when the transport carried neither a code nor a status', () => {
    // A network failure and a client-side guard look identical here, so the sentence claims neither.
    expect(serviceErrorText('ar', { message: 'Failed to fetch' }))
      .toBe('تعذّر إكمال الطلب. تحقّق من الاتصال ثم أعد المحاولة.')
  })

  it('words a broken Property rule around the property label instead of a generic sentence', () => {
    const refused = (details: object, code = 'invalid_record', status = 400) =>
      serviceErrorText('ar', { message: 'English reason.', status, code, details })
    expect(refused({ rule: 'max_chars', property: 'code', label: 'Code', limit: 6 })).toBe('«Code» يجب ألا يزيد على 6 من الأحرف.')
    expect(refused({ rule: 'uppercase', property: 'code', label: 'Code' })).toBe('«Code» يجب أن يُكتب بأحرف كبيرة.')
    expect(refused({ rule: 'required', property: 'ref', label: 'المرجع' })).toBe('«المرجع» مطلوب ولا يمكن مسحه.')
    // 409 alone would claim the record changed; a duplicate value is a different refusal.
    expect(refused({ rule: 'unique', property: 'ref', label: 'Reference' }, 'value_not_unique', 409))
      .toBe('يوجد سجل آخر بقيمة «Reference» نفسها.')
    expect(serviceErrorText('ar', { message: 'Another company already has this value.', status: 409, code: 'value_not_unique' }))
      .toBe('يوجد سجل آخر بالقيمة نفسها.')
    // The administrator's own invalid-value message is theirs to word.
    expect(refused({ rule: 'pattern', property: 'ref', label: 'Reference', message: 'استخدم REF-123.' })).toBe('استخدم REF-123.')
    // A rule this build does not know falls back to the code's sentence.
    expect(refused({ rule: 'a_future_rule', label: 'Code' })).toBe('البيانات المرسلة غير صالحة.')
    expect(serviceErrorText('en', { message: 'Code must be uppercase.', status: 400, code: 'invalid_record', details: { rule: 'uppercase', label: 'Code' } }))
      .toBe('Code must be uppercase.')
  })

  it('carries the details of a failure when the transport read them', () => {
    const details = { rule: 'unique', label: 'Reference' }
    expect(toServiceError('Duplicate.', 409, 'value_not_unique', details)).toEqual({ message: 'Duplicate.', status: 409, code: 'value_not_unique', details })
    expect(toServiceError('Duplicate.', 409, 'value_not_unique')).not.toHaveProperty('details')
  })

  it('keeps the server message byte for byte in English', () => {
    const message = 'Company was modified by someone else.'
    expect(serviceErrorText('en', { message, status: 409, code: 'version_conflict' })).toBe(message)
    expect(serviceErrorText('en', { message }, 'fallback')).toBe(message)
  })

  it('returns null when nothing failed, so the caller renders the list instead', () => {
    expect(serviceErrorText('ar', null)).toBeNull()
    expect(serviceErrorText('en', undefined)).toBeNull()
  })

  it('picks distinct Arabic sentences for document storage, validation, conflict, and rate-limit codes', () => {
    expect(serviceErrorText('ar', { message: 'File exceeds 25 MB limit.', status: 413, code: 'file_too_large' }))
      .toBe('حجم الملف يتجاوز الحد المسموح به للرفع.')
    expect(serviceErrorText('ar', { message: 'Unsupported media type.', status: 415, code: 'unsupported_file_type' }))
      .toBe('نوع الملف غير مدعوم.')
    // storage_unavailable carries HTTP 503: must keep its own message instead of collapsing into generic 503 server error.
    expect(serviceErrorText('ar', { message: 'Object storage unavailable.', status: 503, code: 'storage_unavailable' }))
      .toBe('خدمة تخزين الملفات غير متاحة حاليًا. أعد المحاولة بعد قليل.')
    expect(serviceErrorText('ar', { message: 'Service unavailable', status: 503 }))
      .toBe('حدث خطأ في الخادم. أعد المحاولة بعد قليل.')
    // 409 codes in Documents carry distinct meanings from version_conflict.
    expect(serviceErrorText('ar', { message: 'Upload has not finished yet.', status: 409, code: 'upload_incomplete' }))
      .toBe('لم يكتمل رفع الملف. أعد الرفع ثم أعد المحاولة.')
    expect(serviceErrorText('ar', { message: 'Folder already exists.', status: 409, code: 'folder_exists' }))
      .toBe('يوجد مجلد بهذا الاسم بالفعل في هذا المسار.')
    expect(serviceErrorText('ar', { message: 'Already linked.', status: 409, code: 'link_exists' }))
      .toBe('هذا السجل مرتبط بهذا المستند بالفعل.')
    expect(serviceErrorText('ar', { message: 'Document missing.', status: 404, code: 'document_not_found' }))
      .toBe('لم يعد هذا المستند موجودًا.')
    expect(serviceErrorText('ar', { message: 'Folder missing.', status: 404, code: 'folder_not_found' }))
      .toBe('لم يعد هذا المجلد موجودًا.')
    expect(serviceErrorText('ar', { message: 'Missing.', status: 404, code: 'link_not_found' }))
      .toBe('لم يعد هذا الارتباط موجودًا.')
    expect(serviceErrorText('ar', { message: 'Version header missing.', status: 428 }))
      .toBe('تعذّر التحقق من نسخة السجل. أعد تحميله ثم أعد المحاولة.')
    // Unknown 413 / 415 without a specific code falls back by HTTP status, and unknown code + status stays safe.
    expect(serviceErrorText('ar', { message: 'Payload Too Large', status: 413, code: 'unexpected_413' }))
      .toBe('حجم الملف يتجاوز الحد المسموح به للرفع.')
    expect(serviceErrorText('ar', { message: 'Unsupported Media Type', status: 415, code: 'unexpected_415' }))
      .toBe('نوع الملف غير مدعوم.')
    expect(serviceErrorText('ar', { message: 'Opaque backend failure', code: 'future_doc_error' }))
      .toBe('تعذّر إكمال الطلب. تحقّق من الاتصال ثم أعد المحاولة.')
  })
})

describe('toServiceError', () => {
  it('carries the status and code only when the transport read them', () => {
    expect(toServiceError('Failed to fetch')).toEqual({ message: 'Failed to fetch' })
    expect(toServiceError('Conflict', 409, 'version_conflict'))
      .toEqual({ message: 'Conflict', status: 409, code: 'version_conflict' })
  })

  it('treats an empty message as no failure at all', () => {
    expect(toServiceError(null)).toBeNull()
    expect(toServiceError('')).toBeNull()
  })
})

describe('thrownServiceError', () => {
  it('keeps the status and code on an error that a catcher receives', () => {
    const thrown = thrownServiceError('Filter metadata rejected by the server', 400, 'invalid_filter')
    expect(thrown).toBeInstanceOf(Error)
    expect(fromThrown(thrown)).toEqual({
      message: 'Filter metadata rejected by the server', status: 400, code: 'invalid_filter',
    })
    // The whole point of keeping the code: the sentence is picked by meaning, not by the English text.
    expect(serviceErrorText('ar', fromThrown(thrown))).toBe('أحد شروط الفلتر غير مدعوم في هذا العرض.')
  })

  it('omits the fields the throw did not carry', () => {
    expect(fromThrown(thrownServiceError('Boom'))).toEqual({ message: 'Boom' })
  })

  it('normalizes a bare error or a bare string to the neutral Arabic sentence', () => {
    expect(fromThrown(new Error('Failed to fetch'))).toEqual({ message: 'Failed to fetch' })
    expect(serviceErrorText('ar', fromThrown(new Error('Failed to fetch'))))
      .toBe('تعذّر إكمال الطلب. تحقّق من الاتصال ثم أعد المحاولة.')
    expect(fromThrown('plain string')).toEqual({ message: 'plain string' })
  })

  it('uses the caller sentence when the thrown value has no message', () => {
    expect(fromThrown(undefined, 'The contacts could not be loaded.'))
      .toEqual({ message: 'The contacts could not be loaded.' })
    // A status without a message still describes the class of failure, so it survives the fallback.
    expect(fromThrown({ status: 409 })).toEqual({ message: 'The request could not be completed.', status: 409 })
  })
})
