export const BANKING_SERVICES = {
  ach: {
    type: 'ach',
    title: 'ACH Transfer',
    path: '/services/ach',
    description: 'Routing number pending. ACH is unavailable.',
  },
  mobile: {
    type: 'mobile_deposit',
    title: 'Mobile Deposit',
    path: '/services/mobile-deposit',
    description: 'Prepare a deposit request with front and back images.',
  },
  check: {
    type: 'check_deposit',
    title: 'Check Deposit',
    path: '/services/check-deposit',
    description: 'Prepare a check deposit request to one of your accounts.',
  },
  wire: {
    type: 'wire',
    title: 'Wire Transfer',
    path: '/services/wire',
    description: 'Routing number pending. Wire transfers are unavailable.',
  },
} as const

export type BankingServiceKey = keyof typeof BANKING_SERVICES

export const GATED_FEATURES = [
  { key: 'transfer', title: 'Transfer', path: '/services/transfer', description: 'Move money between your accounts.' },
  { key: 'ach', title: 'ACH Transfer', path: '/services/ach', description: 'Routing number pending. ACH is unavailable.' },
  { key: 'bill-pay', title: 'Bill Pay', path: '/services/bill-pay', description: 'Prepare a bill payment request.' },
  { key: 'mobile', title: 'Mobile Deposit', path: '/services/mobile-deposit', description: 'Prepare a deposit with check images.' },
  { key: 'check', title: 'Check Deposit', path: '/services/check-deposit', description: 'Prepare a deposit to one of your accounts.' },
  { key: 'wire', title: 'Wire Transfer', path: '/services/wire', description: 'Routing number pending. Wire transfers are unavailable.' },
  { key: 'virtual-card', title: 'Virtual Card', path: '/services/virtual-card', description: 'Card access is not connected yet.' },
  { key: 'digital-assets', title: 'Buy & Sell Digital Assets', path: '/services/digital-assets-trade', description: 'Trading is not connected yet.' },
] as const

export const LINK_FEATURES = [
  { key: 'statements', title: 'Statements', path: '/statements', description: 'Statements returned for your accounts.' },
  { key: 'alerts', title: 'Alerts & Notifications', path: '/alerts', description: 'Messages stored for your account.' },
  { key: 'support', title: 'Support', path: '/support', description: 'Message the support team.' },
  { key: 'profile', title: 'Profile & Security', path: '/profile', description: 'Your profile and password settings.' },
] as const

export const BANKING_SERVICE_PATHS = [...Object.values(BANKING_SERVICES).map((service) => service.path), ...GATED_FEATURES.map((feature) => feature.path)]

export function bankingServiceForPath(path: string): { title: string; path: string } | null {
  const form = Object.values(BANKING_SERVICES).find((service) => service.path === path)
  if (form) return form
  return GATED_FEATURES.find((feature) => feature.path === path) ?? null
}

export const ACTIVATION_REQUIRED_TITLE = 'Account Activation Required'
export const ACTIVATION_REQUIRED_BODY = 'This banking service is currently unavailable. Your account must be activated and upgraded before you can use this feature. Please complete your account activation to unlock access to this service.'
export const ACTIVATE_ACCOUNT_LABEL = 'Go to Account Activation'

/** ABA routing checksum, weights 3-7-1. */
export function isValidAbaRouting(value: string): boolean {
  if (!/^\d{9}$/.test(value)) return false
  const digits = value.split('').map(Number)
  const sum = 3 * (digits[0] + digits[3] + digits[6]) + 7 * (digits[1] + digits[4] + digits[7]) + (digits[2] + digits[5] + digits[8])
  return sum % 10 === 0
}

/** ISO 9362 BIC: 8 or 11 characters. */
export function isValidSwiftBic(value: string): boolean {
  return /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(value.trim().toUpperCase())
}

export function parseAmount(value: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return null
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) return null
  return amount
}

export function accountLast4(value: string): string | null {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 4 || digits.length > 17) return null
  return digits.slice(-4)
}

export function maskAccount(value?: string | null): string {
  if (value && /^••••[0-9]{4}$/.test(value)) return value
  // Never expose a short legacy identifier in full.
  const last4 = value && /^[0-9]{5,17}$/.test(value) ? value.slice(-4) : null
  return last4 ? `••••${last4}` : '••••'
}
