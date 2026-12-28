/**
 * Evermont Christmas and New Year welcome campaign.
 * Set VITE_WELCOME_CAMPAIGN_ENABLED=false to retire the campaign without a code change.
 * Dates can be overridden with VITE_WELCOME_CAMPAIGN_START / VITE_WELCOME_CAMPAIGN_END (ISO 8601).
 * The $500 welcome gift is always presented as proposed until the status API confirms
 * that every approval flag and the public terms are configured.
 */
const DEFAULT_START = '2026-12-24T00:00:00-08:00'
const DEFAULT_END = '2027-01-10T00:00:00-08:00'

const env = import.meta.env
const rawEnabled = (env.VITE_WELCOME_CAMPAIGN_ENABLED ?? env.VITE_SEASONAL_GREETING_ENABLED)?.trim().toLowerCase()
const isValidDate = (value: string | undefined): value is string => Boolean(value && !Number.isNaN(Date.parse(value)))
const startAt = isValidDate(env.VITE_WELCOME_CAMPAIGN_START) ? env.VITE_WELCOME_CAMPAIGN_START : isValidDate(env.VITE_SEASONAL_GREETING_START) ? env.VITE_SEASONAL_GREETING_START : DEFAULT_START
const endAt = isValidDate(env.VITE_WELCOME_CAMPAIGN_END) ? env.VITE_WELCOME_CAMPAIGN_END : isValidDate(env.VITE_SEASONAL_GREETING_END) ? env.VITE_SEASONAL_GREETING_END : DEFAULT_END

export const welcomeCampaignConfig = {
  enabled: rawEnabled ? !['0', 'false', 'off', 'no'].includes(rawEnabled) : true,
  campaignId: (env.VITE_WELCOME_CAMPAIGN_ID ?? env.VITE_SEASONAL_GREETING_CAMPAIGN_ID)?.trim() || 'evermont-welcome-2026-2027',
  startAt,
  endAt,
  // The seasonal welcome opens only when a visitor chooses "View the welcome"; it never pops up on its own.
  autoOpenOn: [] as readonly string[],
}

export const welcomeCampaignCopy = {
  headline: 'Celebrate the Season with Evermont!',
  offer: 'New Member Welcome Gift — Up to $500 in $EVERMONT',
  supporting: 'Start your Evermont journey with a special seasonal welcome. Eligible new members can participate in our Christmas and New Year welcome promotion.',
  proposedLabel: 'Proposed offer · Not active',
  proposedNotice: 'This offer is not yet active. Eligibility, funding and redemption terms require confirmation before activation; no $500 gift is currently promised or available.',
  activeLabel: 'Active seasonal welcome offer',
} as const

export const OPEN_WELCOME_CAMPAIGN_EVENT = 'evermont:open-welcome-campaign'

export const isWelcomeCampaignLive = (now = new Date()) => {
  if (!welcomeCampaignConfig.enabled) return false
  const start = Date.parse(welcomeCampaignConfig.startAt)
  const end = Date.parse(welcomeCampaignConfig.endAt)
  if (Number.isNaN(start) || Number.isNaN(end) || start >= end) return false
  return now.getTime() >= start && now.getTime() < end
}

const seenKey = () => `evermont:welcome-campaign:${welcomeCampaignConfig.campaignId}:seen`
const dismissedKey = () => `evermont:welcome-campaign:${welcomeCampaignConfig.campaignId}:dismissed`

export const hasSeenWelcomeCampaign = () => {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(seenKey()) === 'true'
  } catch {
    return false
  }
}

export const markWelcomeCampaignSeen = () => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(seenKey(), 'true')
  } catch {
    // Storage can be unavailable in private browsing or locked-down browsers.
  }
}

export const hasDismissedWelcomeCampaign = () => {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(dismissedKey()) === 'true'
  } catch {
    return false
  }
}

export const dismissWelcomeCampaign = () => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(seenKey(), 'true')
    window.localStorage.setItem(dismissedKey(), 'true')
  } catch {
    // Storage can be unavailable in private browsing or locked-down browsers.
  }
}
