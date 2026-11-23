const MINOR_UNITS: Record<string, number> = {
  BHD: 3,
  IQD: 3,
  JOD: 3,
  KWD: 3,
  LYD: 3,
  OMR: 3,
  TND: 3,
  JPY: 0,
  KRW: 0,
  VND: 0,
  CLP: 0,
  ISK: 0,
  HUF: 0,
  TWD: 0,
}

export function getCurrencyMinorUnit(currency?: string | null, serverMinorUnit?: number): number {
  if (typeof serverMinorUnit === 'number' && Number.isFinite(serverMinorUnit) && serverMinorUnit >= 0) {
    return serverMinorUnit
  }
  const code = (currency || 'USD').trim().toUpperCase()
  return MINOR_UNITS[code] ?? 2
}

export function formatOrderMoney(
  amount: number | string | null | undefined,
  currency = 'USD',
  minorUnit?: number
): string {
  const numeric = typeof amount === 'string' ? Number(amount) : Number(amount ?? 0)
  const safeValue = Number.isFinite(numeric) ? numeric : 0
  const code = (currency || 'USD').trim().toUpperCase()
  const decimals = getCurrencyMinorUnit(code, minorUnit)

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(safeValue)
  } catch {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(safeValue)
    return `${code} ${formatted}`
  }
}

export interface PreviewLineInput {
  quantity: number
  unit_price: number
  discount_percent?: number
  tax_rate?: number
}

export interface OrderPreviewTotals {
  subtotal: number
  discount: number
  tax: number
  shipping: number
  total: number
  minorUnit: number
}

/**
 * Display-only preview matching server rounding semantics; the backend calculates and persists all authoritative totals.
 */
export function estimateOrderPreview(
  lines: PreviewLineInput[],
  headerDiscount: number,
  shipping: number,
  currency = 'USD',
  minorUnit?: number
): OrderPreviewTotals {
  const unit = getCurrencyMinorUnit(currency, minorUnit)
  const round = (n: number, scale = unit) => {
    const factor = 10 ** scale
    return Math.round((n + Number.EPSILON) * factor) / factor
  }

  let subtotal = 0
  const lineNets = lines.map((line) => {
    const qty = Math.max(0, Number(line.quantity) || 0)
    const price = Math.max(0, Number(line.unit_price) || 0)
    const lineDiscPct = Math.min(100, Math.max(0, Number(line.discount_percent) || 0))
    const taxRate = Math.min(100, Math.max(0, Number(line.tax_rate) || 0))
    const gross = round(qty * price, 4)
    const afterDisc = round(gross * (1 - lineDiscPct / 100), 4)
    subtotal += afterDisc
    return { net: afterDisc, taxRate }
  })

  const clampedDiscount = Math.min(subtotal, Math.max(0, Number(headerDiscount) || 0))
  let allocatedTotal = 0
  let totalTax = 0

  lineNets.forEach((line, idx) => {
    let allocated = 0
    if (subtotal > 0 && clampedDiscount > 0) {
      if (idx === lineNets.length - 1) {
        allocated = round(clampedDiscount - allocatedTotal, 4)
      } else {
        allocated = round((line.net / subtotal) * clampedDiscount, 4)
        allocatedTotal += allocated
      }
    }
    const taxable = Math.max(0, line.net - allocated)
    totalTax += round(taxable * (line.taxRate / 100), 4)
  })

  const safeShipping = Math.max(0, Number(shipping) || 0)
  const finalSubtotal = round(subtotal)
  const finalDiscount = round(clampedDiscount)
  const finalTax = round(totalTax)
  const finalShipping = round(safeShipping)
  const finalTotal = round(Math.max(0, finalSubtotal - finalDiscount + finalTax + finalShipping))

  return {
    subtotal: finalSubtotal,
    discount: finalDiscount,
    tax: finalTax,
    shipping: finalShipping,
    total: finalTotal,
    minorUnit: unit,
  }
}
