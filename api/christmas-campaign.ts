import { memberWinterStatus } from '../shared/memberWinter.js'
import { setJsonHeaders, type RequestLike, type ResponseLike } from './_lib/support.js'
import { CHRISTMAS_CAMPAIGN_END, CHRISTMAS_CAMPAIGN_START, hasAuthorizedChristmasBonus } from '../shared/christmasCampaign.js'

export default function handler(request: RequestLike, response: ResponseLike): void {
  setJsonHeaders(response, 'GET, OPTIONS')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  if (request.method === 'OPTIONS') { response.status(204).end(); return }
  if (request.method !== 'GET') { response.status(405).json({ error: 'Method not allowed.' }); return }

  if (request.query?.campaign === 'member-winter') {
    response.status(200).json(memberWinterStatus(Date.now()))
    return
  }

  const publicTerms = process.env.EVERMONT_BONUS_PUBLIC_TERMS?.trim() ?? ''
  const authorized = hasAuthorizedChristmasBonus(process.env)
  response.status(200).json({
    authorized,
    ...(authorized ? { publicTerms } : {}),
    startsAt: new Date(CHRISTMAS_CAMPAIGN_START).toISOString(),
    endsAt: new Date(CHRISTMAS_CAMPAIGN_END).toISOString(),
  })
}
