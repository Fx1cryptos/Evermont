import type { Account } from '@/types'
import { asLedgerDecimal } from './ledgerMapping'

/** Recorded balances only. Keep each currency and its decimal scale independent. */
export function recordedBalances(accounts: Pick<Account, 'balance' | 'currency'>[]) {
  const groups = new Map<string, { units: bigint; scale: number; valid: boolean }>()
  for (const account of accounts) {
    const currency = /^[A-Z]{3}$/.test(account.currency) ? account.currency : ''
    const group = groups.get(currency) ?? { units: 0n, scale: 0, valid: true }
    const decimal = asLedgerDecimal(account.balance)
    if (!decimal || !currency) group.valid = false
    else {
      const [whole, fraction = ''] = decimal.split('.')
      const scale = Math.max(group.scale, fraction.length)
      group.units = group.units * 10n ** BigInt(scale - group.scale) +
        BigInt(whole + fraction.padEnd(scale, '0'))
      group.scale = scale
    }
    groups.set(currency, group)
  }
  return Array.from(groups, ([currency, { units, scale, valid }]) => {
    const magnitude = (units < 0n ? -units : units).toString().padStart(scale + 1, '0')
    const decimal = scale ? magnitude.slice(0, -scale) + '.' + magnitude.slice(-scale) : magnitude
    return { currency, balance: valid ? (units < 0n ? '-' : '') + decimal : null }
  })
}
