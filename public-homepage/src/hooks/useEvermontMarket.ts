import useSWR from 'swr'

export type MarketRange = '1D' | '7D' | '30D' | '90D' | '1Y'

export const marketRanges: readonly { id: MarketRange; label: string; description: string }[] = [
  { id: '1D', label: '24H', description: 'Past 24 hours' },
  { id: '7D', label: '7D', description: 'Past 7 days' },
  { id: '30D', label: '30D', description: 'Past 30 days' },
  { id: '90D', label: '90D', description: 'Past 90 days' },
  { id: '1Y', label: '1Y', description: 'Past year' },
]

export type PricePoint = { timestamp: number; priceUsd: number; volumeUsd: number }

export type MarketSnapshot = {
  available: boolean
  source: string | null
  checkedAt: string
  tokenAddress: string
  pairName: string | null
  pairAddress: string | null
  priceUsd: number | null
  change24h: number | null
  marketCapUsd: number | null
  fdvUsd: number | null
  volume24hUsd: number | null
  poolReserveUsd: number | null
  chart: PricePoint[]
  latestCandleAt: string | null
  note: string | null
}

const fetchMarket = async (url: string): Promise<MarketSnapshot> => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Market data request failed.')
  const payload = await response.json() as MarketSnapshot
  if (typeof payload.available !== 'boolean' || !Array.isArray(payload.chart) || typeof payload.checkedAt !== 'string') {
    throw new Error('Market data response was not valid.')
  }
  return payload
}

export const useEvermontMarket = (range: MarketRange = '1D') => useSWR<MarketSnapshot>(
  `/api/digital-asset-market?range=${range}`,
  fetchMarket,
  {
    refreshInterval: 60_000,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    dedupingInterval: 60_000,
    keepPreviousData: true,
  },
)
