export const publicAssets = [
  { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', pair: 'BTC / USD' },
  { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', pair: 'ETH / USD' },
  { id: 'solana', symbol: 'SOL', name: 'Solana', pair: 'SOL / USD' },
  { id: 'usd-coin', symbol: 'USDC', name: 'USD Coin', pair: 'USDC / USD' },
] as const

export type PublicAsset = (typeof publicAssets)[number]
export const marketTimeframes = ['1H', '4H', '1D', '1W', '1M', '1Y'] as const
export type MarketTimeframe = (typeof marketTimeframes)[number]
export interface MarketBar {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

const timeframeConfig: Record<MarketTimeframe, { days: string; windowMs: number; bucketMs: number }> = {
  '1H': { days: '1', windowMs: 60 * 60_000, bucketMs: 5 * 60_000 },
  '4H': { days: '1', windowMs: 4 * 60 * 60_000, bucketMs: 15 * 60_000 },
  '1D': { days: '1', windowMs: 24 * 60 * 60_000, bucketMs: 60 * 60_000 },
  '1W': { days: '7', windowMs: 7 * 24 * 60 * 60_000, bucketMs: 4 * 60 * 60_000 },
  '1M': { days: '30', windowMs: 30 * 24 * 60 * 60_000, bucketMs: 24 * 60 * 60_000 },
  '1Y': { days: '365', windowMs: 365 * 24 * 60 * 60_000, bucketMs: 7 * 24 * 60 * 60_000 },
}

export const chartEndpoint = (asset: PublicAsset, timeframe: MarketTimeframe) => {
  const { days } = timeframeConfig[timeframe]
  return `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(asset.id)}/market_chart?vs_currency=usd&days=${days}`
}

const validObservations = (input: unknown): [number, number][] => {
  if (!Array.isArray(input)) return []
  return input.flatMap((point): [number, number][] => {
    if (!Array.isArray(point) || point.length < 2) return []
    const [time, value] = point
    return typeof time === 'number' && Number.isFinite(time) && time > 0 &&
      typeof value === 'number' && Number.isFinite(value) && value > 0
      ? [[time, value]]
      : []
  }).sort((a, b) => a[0] - b[0])
}

export function latestMarketObservation(input: unknown): number | null {
  if (!input || typeof input !== 'object') return null
  const record = input as Record<string, unknown>
  const prices = validObservations(record.prices)
  return prices.length ? prices[prices.length - 1][0] : null
}

export function marketBars(input: unknown, timeframe: MarketTimeframe, now = Date.now()): MarketBar[] {
  if (!input || typeof input !== 'object') throw new Error('Invalid market response')
  const record = input as Record<string, unknown>
  const prices = validObservations(record.prices)
  const volumes = validObservations(record.total_volumes)
  if (prices.length < 2) throw new Error('Price history is unavailable')

  const { windowMs, bucketMs } = timeframeConfig[timeframe]
  const end = Math.min(now, prices[prices.length - 1][0])
  const start = Math.max(end - windowMs, prices[0][0])
  const grouped = new Map<number, MarketBar>()

  for (const [timestamp, price] of prices) {
    if (timestamp < start || timestamp > end) continue
    const bucket = Math.floor(timestamp / bucketMs) * bucketMs
    const bar = grouped.get(bucket)
    if (bar) {
      bar.high = Math.max(bar.high, price)
      bar.low = Math.min(bar.low, price)
      bar.close = price
    } else {
      grouped.set(bucket, { time: Math.floor(bucket / 1000), open: price, high: price, low: price, close: price, volume: 0 })
    }
  }

  for (const [timestamp, volume] of volumes) {
    if (timestamp < start || timestamp > end) continue
    const bucket = Math.floor(timestamp / bucketMs) * bucketMs
    const bar = grouped.get(bucket)
    if (bar) bar.volume = volume
  }

  const result = [...grouped.values()].sort((a, b) => a.time - b.time)
  if (result.length < 2) throw new Error('Not enough provider observations for this range')
  return result
}

export const marketSourceUrl = 'https://www.coingecko.com/en/api'
