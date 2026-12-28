export const formatUsd = (value: number | null, options: { compact?: boolean; unavailable?: string } = {}) => {
  const unavailable = options.unavailable ?? 'Unavailable'
  if (value === null || !Number.isFinite(value)) return unavailable
  const isSubCent = value > 0 && value < 0.01
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: options.compact ? 'compact' : 'standard',
    minimumFractionDigits: isSubCent ? 4 : 2,
    maximumFractionDigits: isSubCent ? 8 : 2,
  }).format(value)
}

export const formatPercent = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return 'Unavailable'
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`
}

export const formatMarketDate = (timestamp: number) => new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
}).format(new Date(timestamp * 1000))

export const formatMarketTimestamp = (value?: string | null) => {
  if (!value) return 'Update time unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Update time unavailable'
  return `${new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`
}
