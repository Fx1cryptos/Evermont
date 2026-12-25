export const CHRISTMAS_CAMPAIGN_START = Date.parse('2026-12-24T00:00:00-08:00')
export const CHRISTMAS_CAMPAIGN_END = Date.parse('2027-01-13T00:00:00-08:00')

const approvalKeys = [
  'EVERMONT_BONUS_MANAGEMENT_APPROVED',
  'EVERMONT_BONUS_FUNDING_VERIFIED',
  'EVERMONT_BONUS_ELIGIBILITY_VERIFIED',
  'EVERMONT_BONUS_FULFILLMENT_VERIFIED',
  'EVERMONT_BONUS_COMPLIANCE_APPROVED',
] as const

type BonusEnvironment = Partial<Record<(typeof approvalKeys)[number], string>> & {
  EVERMONT_BONUS_PUBLIC_TERMS?: string
}

export function isChristmasCampaignLive(now: number): boolean {
  return now >= CHRISTMAS_CAMPAIGN_START && now < CHRISTMAS_CAMPAIGN_END
}

export function hasAuthorizedChristmasBonus(env: BonusEnvironment): boolean {
  return approvalKeys.every(key => env[key] === 'true') && Boolean(env.EVERMONT_BONUS_PUBLIC_TERMS?.trim())
}

export function countdownParts(now: number, deadline: number) {
  const remaining = Math.max(0, deadline - now)
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining % 86_400_000) / 3_600_000),
    minutes: Math.floor((remaining % 3_600_000) / 60_000),
    seconds: Math.floor((remaining % 60_000) / 1000),
  }
}
