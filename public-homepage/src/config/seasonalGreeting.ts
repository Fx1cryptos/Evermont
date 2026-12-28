/**
 * Seasonal greeting settings.
 * Retire the campaign without touching the homepage by deploying with
 * VITE_SEASONAL_GREETING_ENABLED=false. Dates can be overridden with
 * VITE_SEASONAL_GREETING_START and VITE_SEASONAL_GREETING_END (ISO 8601).
 */
const DEFAULT_START = '2026-12-01T00:00:00-05:00'
const DEFAULT_END = '2027-01-07T00:00:00-05:00'

type SeasonalGreetingConfig = {
  enabled: boolean
  campaignId: string
  startAt: string
  endAt: string
  autoOpenOn: readonly string[]
}

const env = import.meta.env
const rawEnabled = env.VITE_SEASONAL_GREETING_ENABLED?.trim().toLowerCase()
const isValidDate = (value: string | undefined): value is string => Boolean(value && !Number.isNaN(Date.parse(value)))
const startAt = isValidDate(env.VITE_SEASONAL_GREETING_START) ? env.VITE_SEASONAL_GREETING_START : DEFAULT_START
const endAt = isValidDate(env.VITE_SEASONAL_GREETING_END) ? env.VITE_SEASONAL_GREETING_END : DEFAULT_END

export const seasonalGreetingConfig: SeasonalGreetingConfig = {
  enabled: rawEnabled ? !['0', 'false', 'off', 'no'].includes(rawEnabled) : true,
  campaignId: env.VITE_SEASONAL_GREETING_CAMPAIGN_ID?.trim() || 'evermont-2026-2027',
  startAt,
  endAt,
  autoOpenOn: ['/'],
}

export const OPEN_SEASONAL_GREETING_EVENT = 'evermont:open-seasonal-greeting'

export const isSeasonalGreetingActive = (now = new Date()) => {
  if (!seasonalGreetingConfig.enabled) return false
  const start = Date.parse(seasonalGreetingConfig.startAt)
  const end = Date.parse(seasonalGreetingConfig.endAt)
  if (Number.isNaN(start) || Number.isNaN(end) || start >= end) return false
  return now.getTime() >= start && now.getTime() < end
}

export const seasonalGreetingStorageKey = () => `evermont:seasonal-greeting:${seasonalGreetingConfig.campaignId}`

export const hasDismissedSeasonalGreeting = () => {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(seasonalGreetingStorageKey()) === 'dismissed'
  } catch {
    return false
  }
}

export const dismissSeasonalGreeting = () => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(seasonalGreetingStorageKey(), 'dismissed')
  } catch {
    // Storage can be unavailable in private browsing or locked-down browsers.
  }
}
