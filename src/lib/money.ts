const formatters = new Map<string, Intl.NumberFormat>()

/** Formats cents; whole amounts drop the decimals ("$ 14" instead of "$ 14,00"). */
export function formatMoney(cents: number, currency: string): string {
  const whole = cents % 100 === 0
  const key = `${currency}:${whole}`
  let f = formatters.get(key)
  if (!f) {
    f = new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    })
    formatters.set(key, f)
  }
  return f.format(cents / 100)
}

/**
 * Parses user-typed amounts like "1234.5", "1.234,50", "1,234.50" or "1.500" into cents.
 * Returns null when the input isn't a valid positive amount.
 */
export function parseAmount(input: string): number | null {
  let s = input.replace(/[\s$]/g, '')
  if (!s) return null
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  if (lastDot !== -1 && lastComma !== -1) {
    // Both present: whichever comes last is the decimal separator.
    const dec = lastDot > lastComma ? '.' : ','
    const thousands = dec === '.' ? ',' : '.'
    s = s.split(thousands).join('').replace(dec, '.')
  } else if (lastComma !== -1) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) && s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.500" or "12.345.678" → thousands separators (common in es-AR)
    s = s.replace(/\./g, '')
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null
  const cents = Math.round(Number(s) * 100)
  return cents > 0 ? cents : null
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(/\.00$/, '').replace('.', ',')
}
