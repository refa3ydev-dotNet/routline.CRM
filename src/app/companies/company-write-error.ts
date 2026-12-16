// The refusal helpers are shared by every record type (see `@/lib/record-write-error`); the company
// pages keep importing them from here under their original names.
export {
  RefusedWrite,
  draftOf,
  reportRecordWriteError as reportCompanyWriteError,
  type RecordWriteErrorOptions as CompanyWriteErrorOptions,
} from "@/lib/record-write-error"
