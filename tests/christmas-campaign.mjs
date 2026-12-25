import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHRISTMAS_CAMPAIGN_END,
  CHRISTMAS_CAMPAIGN_START,
  countdownParts,
  hasAuthorizedChristmasBonus,
  isChristmasCampaignLive,
} from '../shared/christmasCampaign.ts'

const approvals = {
  EVERMONT_BONUS_MANAGEMENT_APPROVED: 'true',
  EVERMONT_BONUS_FUNDING_VERIFIED: 'true',
  EVERMONT_BONUS_ELIGIBILITY_VERIFIED: 'true',
  EVERMONT_BONUS_FULFILLMENT_VERIFIED: 'true',
  EVERMONT_BONUS_COMPLIANCE_APPROVED: 'true',
  EVERMONT_BONUS_PUBLIC_TERMS: 'Approved example terms',
}

test('monetary promotion stays disabled without every server authorization and terms', () => {
  assert.equal(hasAuthorizedChristmasBonus({}), false)
  assert.equal(hasAuthorizedChristmasBonus({ ...approvals, EVERMONT_BONUS_FUNDING_VERIFIED: 'false' }), false)
  assert.equal(hasAuthorizedChristmasBonus({ ...approvals, EVERMONT_BONUS_PUBLIC_TERMS: '  ' }), false)
})

test('monetary promotion can only be enabled by complete server authorization', () => {
  assert.equal(hasAuthorizedChristmasBonus(approvals), true)
})

test('seasonal campaign boundaries use Pacific Standard Time offsets', () => {
  assert.equal(new Date(CHRISTMAS_CAMPAIGN_START).toISOString(), '2026-12-24T08:00:00.000Z')
  assert.equal(new Date(CHRISTMAS_CAMPAIGN_END).toISOString(), '2027-01-13T08:00:00.000Z')
  assert.equal(isChristmasCampaignLive(CHRISTMAS_CAMPAIGN_START - 1), false)
  assert.equal(isChristmasCampaignLive(CHRISTMAS_CAMPAIGN_START), true)
  assert.equal(isChristmasCampaignLive(CHRISTMAS_CAMPAIGN_END - 1), true)
  assert.equal(isChristmasCampaignLive(CHRISTMAS_CAMPAIGN_END), false)
})

test('countdown returns exact day/hour/minute/second fields and clamps after deadline', () => {
  assert.deepEqual(countdownParts(0, 90_061_000), { days: 1, hours: 1, minutes: 1, seconds: 1 })
  assert.deepEqual(countdownParts(10, 0), { days: 0, hours: 0, minutes: 0, seconds: 0 })
})
