// PostgREST casts SQL numeric sums to text before JSON serialization.
// Preserve the database precision, including cents above Number.MAX_SAFE_INTEGER.
export type CurrencyTotal = {currency:string; total:string|null}
export function formatCurrencyTotal({currency,total}:CurrencyTotal):string {
  if (!/^[A-Z]{3}$/.test(currency) || typeof total !== 'string' || !/^-?\d+(\.\d+)?$/.test(total)) return 'Unavailable'
  const negative = total.startsWith('-')
  const [whole,fraction=''] = total.replace(/^-/,'').split('.')
  const significant = fraction.replace(/0+$/,'')
  if (significant.length > 20) return 'Unavailable'
  const formatter = new Intl.NumberFormat('en-US',{style:'currency',currency})
  const digits = Math.max(formatter.resolvedOptions().minimumFractionDigits ?? 0, significant.length)
  const exact = new Intl.NumberFormat('en-US',{style:'currency',currency,minimumFractionDigits:digits,maximumFractionDigits:digits})
  const units = BigInt(whole)
  return exact.formatToParts(negative ? (units===0n ? -0 : -units) : units)
    .map(p=>p.type==='fraction' ? significant.padEnd(digits,'0') : p.value).join('')
}
