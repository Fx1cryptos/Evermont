import type { VercelRequest, VercelResponse } from '@vercel/node'

const CAMPAIGN_START = '2026-12-24T00:00:00-08:00'
const CAMPAIGN_END = '2027-01-10T00:00:00-08:00'

const approvalKeys = [
  'EVERMONT_BONUS_MANAGEMENT_APPROVED',
  'EVERMONT_BONUS_FUNDING_VERIFIED',
  'EVERMONT_BONUS_ELIGIBILITY_VERIFIED',
  'EVERMONT_BONUS_FULFILLMENT_VERIFIED',
  'EVERMONT_BONUS_COMPLIANCE_APPROVED',
] as const

const isAuthorized = (env: NodeJS.ProcessEnv) =>
  approvalKeys.every((key) => env[key] === 'true') && Boolean(env.EVERMONT_BONUS_PUBLIC_TERMS?.trim())

export default function handler(request: VercelRequest, response: VercelResponse) {
  response.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const publicTerms = process.env.EVERMONT_BONUS_PUBLIC_TERMS?.trim() ?? ''
  const authorized = isAuthorized(process.env)
  return response.status(200).json({
    authorized,
    status: authorized ? 'active' : 'proposed',
    ...(authorized ? { publicTerms } : {}),
    startsAt: new Date(CAMPAIGN_START).toISOString(),
    endsAt: new Date(CAMPAIGN_END).toISOString(),
    checkedAt: new Date().toISOString(),
  })
}
