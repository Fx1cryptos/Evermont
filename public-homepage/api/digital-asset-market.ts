import type { VercelRequest, VercelResponse } from '@vercel/node'

const TOKEN_ADDRESS = '0x302822c1d64b4163b2ac2d27b52aec372498cccc'
const GECKOTERMINAL_API = 'https://api.geckoterminal.com/api/v2'
const DEXSCREENER_API = 'https://api.dexscreener.com/token-pairs/v1/base'
const GECKOTERMINAL_SOURCE = 'GeckoTerminal API v2 (CoinGecko)'
const DEXSCREENER_SOURCE = 'DexScreener API'

const ranges = {
  '1D': { timeframe: 'hour', aggregate: 1, limit: 24 },
  '7D': { timeframe: 'day', aggregate: 1, limit: 7 },
  '30D': { timeframe: 'day', aggregate: 1, limit: 30 },
  '90D': { timeframe: 'day', aggregate: 1, limit: 90 },
  '1Y': { timeframe: 'day', aggregate: 1, limit: 365 },
  ALL: { timeframe: 'day', aggregate: 1, limit: 1000 },
} as const

type Range = keyof typeof ranges
type Numeric = number | null

type PricePoint = { timestamp: number; priceUsd: number; volumeUsd: number }
type MarketSnapshot = {
  available: boolean
  source: string | null
  checkedAt: string
  tokenAddress: string
  pairName: string | null
  pairAddress: string | null
  priceUsd: Numeric
  change24h: Numeric
  marketCapUsd: Numeric
  fdvUsd: Numeric
  volume24hUsd: Numeric
  poolReserveUsd: Numeric
  chart: PricePoint[]
  latestCandleAt: string | null
  note: string | null
}

type GeckoResponse = {
  data?: {
    attributes?: Record<string, unknown>
    relationships?: { top_pools?: { data?: { id?: string }[] } }
  }
}

type GeckoPoolResponse = {
  data?: {
    attributes?: Record<string, unknown>
    relationships?: { base_token?: { data?: { id?: string } } }
  }
}
type GeckoOhlcvResponse = { data?: { attributes?: { ohlcv_list?: unknown[][] } } }
type DexPair = {
  chainId?: string
  pairAddress?: string
  baseToken?: { address?: string; name?: string; symbol?: string }
  priceUsd?: string
  priceChange?: { h24?: number }
  marketCap?: number
  fdv?: number
  volume?: { h24?: number }
  liquidity?: { usd?: number }
}

const numeric = (value: unknown): Numeric => {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const nestedNumber = (value: unknown, key: string): Numeric => {
  if (!value || typeof value !== 'object') return null
  return numeric((value as Record<string, unknown>)[key])
}

const fetchJson = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) throw new Error(`Market provider returned HTTP ${response.status}`)
  return await response.json() as T
}

const emptySnapshot = (note: string): MarketSnapshot => ({
  available: false,
  source: null,
  checkedAt: new Date().toISOString(),
  tokenAddress: TOKEN_ADDRESS,
  pairName: null,
  pairAddress: null,
  priceUsd: null,
  change24h: null,
  marketCapUsd: null,
  fdvUsd: null,
  volume24hUsd: null,
  poolReserveUsd: null,
  chart: [],
  latestCandleAt: null,
  note,
})

async function readGeckoTerminal(range: Range): Promise<MarketSnapshot | null> {
  const tokenPayload = await fetchJson<GeckoResponse>(`${GECKOTERMINAL_API}/networks/base/tokens/${TOKEN_ADDRESS}`)
  const tokenAttributes = tokenPayload.data?.attributes ?? {}
  const candidatePoolIds = tokenPayload.data?.relationships?.top_pools?.data ?? []
  let poolAddress: string | null = null
  let poolAttributes: Record<string, unknown> = {}
  let chart: PricePoint[] = []

  // Only use a pool whose base token is the exact contract. This prevents charting
  // a quote-side or similarly named token returned by an unrelated pool.
  for (const candidate of candidatePoolIds) {
    const candidateAddress = candidate.id?.match(/0x[a-f0-9]{40}/i)?.[0]
    if (!candidateAddress) continue
    try {
      const poolPayload = await fetchJson<GeckoPoolResponse>(`${GECKOTERMINAL_API}/networks/base/pools/${candidateAddress}`)
      const baseTokenId = poolPayload.data?.relationships?.base_token?.data?.id
      const baseTokenAddress = baseTokenId?.match(/0x[a-f0-9]{40}/i)?.[0]
      if (baseTokenAddress?.toLowerCase() !== TOKEN_ADDRESS) continue
      poolAddress = candidateAddress
      poolAttributes = poolPayload.data?.attributes ?? {}
      break
    } catch {
      continue
    }
  }

  if (poolAddress) {
    try {
      const { timeframe, aggregate, limit } = ranges[range]
      const query = new URLSearchParams({ aggregate: String(aggregate), limit: String(limit), currency: 'usd', token: 'base' })
      const history = await fetchJson<GeckoOhlcvResponse>(`${GECKOTERMINAL_API}/networks/base/pools/${poolAddress}/ohlcv/${timeframe}?${query}`)
      const rows = history.data?.attributes?.ohlcv_list ?? []
      chart = rows.flatMap((row) => {
        if (row.length < 6) return []
        const timestamp = numeric(row[0])
        const priceUsd = numeric(row[4])
        const volumeUsd = numeric(row[5])
        return timestamp !== null && priceUsd !== null ? [{ timestamp, priceUsd, volumeUsd: volumeUsd ?? 0 }] : []
      }).sort((a, b) => a.timestamp - b.timestamp)
    } catch {
      chart = []
    }
  }

  const priceUsd = numeric(tokenAttributes.price_usd) ?? numeric(poolAttributes.base_token_price_usd) ?? numeric(poolAttributes.token_price_usd)
  if (priceUsd === null) return null

  const latestCandle = chart[chart.length - 1]
  return {
    available: true,
    source: GECKOTERMINAL_SOURCE,
    checkedAt: new Date().toISOString(),
    tokenAddress: TOKEN_ADDRESS,
    pairName: typeof poolAttributes.name === 'string' ? poolAttributes.name : null,
    pairAddress: poolAddress,
    priceUsd,
    change24h: nestedNumber(poolAttributes.price_change_percentage, 'h24'),
    marketCapUsd: numeric(tokenAttributes.market_cap_usd) ?? numeric(poolAttributes.market_cap_usd),
    fdvUsd: numeric(tokenAttributes.fdv_usd) ?? numeric(poolAttributes.fdv_usd),
    volume24hUsd: nestedNumber(tokenAttributes.volume_usd, 'h24') ?? nestedNumber(poolAttributes.volume_usd, 'h24'),
    poolReserveUsd: numeric(poolAttributes.reserve_in_usd) ?? numeric(tokenAttributes.total_reserve_in_usd),
    chart,
    latestCandleAt: latestCandle ? new Date(latestCandle.timestamp * 1000).toISOString() : null,
    note: null,
  }
}

async function readDexScreener(): Promise<MarketSnapshot | null> {
  const pairs = await fetchJson<DexPair[]>(`${DEXSCREENER_API}/${TOKEN_ADDRESS}`)
  const pair = Array.isArray(pairs) ? pairs.find((item) => item.chainId === 'base' && item.baseToken?.address?.toLowerCase() === TOKEN_ADDRESS) : undefined
  const priceUsd = numeric(pair?.priceUsd)
  if (!pair || priceUsd === null) return null
  return {
    available: true,
    source: DEXSCREENER_SOURCE,
    checkedAt: new Date().toISOString(),
    tokenAddress: TOKEN_ADDRESS,
    pairName: pair.baseToken?.symbol ? `${pair.baseToken.symbol} / USD pair` : null,
    pairAddress: pair.pairAddress ?? null,
    priceUsd,
    change24h: numeric(pair.priceChange?.h24),
    marketCapUsd: numeric(pair.marketCap),
    fdvUsd: numeric(pair.fdv),
    volume24hUsd: numeric(pair.volume?.h24),
    poolReserveUsd: numeric(pair.liquidity?.usd),
    chart: [],
    latestCandleAt: null,
    note: 'Historical candles are not available from this fallback source.',
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const requestedRange = typeof req.query.range === 'string' ? req.query.range.toUpperCase() : '1D'
  const range = Object.prototype.hasOwnProperty.call(ranges, requestedRange) ? requestedRange as Range : '1D'

  let providerFailed = false

  try {
    const geckoTerminal = await readGeckoTerminal(range)
    if (geckoTerminal) return res.status(200).json(geckoTerminal)
  } catch {
    providerFailed = true
  }

  try {
    const dexScreener = await readDexScreener()
    if (dexScreener) return res.status(200).json(dexScreener)
  } catch {
    providerFailed = true
  }

  return res.status(200).json(emptySnapshot(providerFailed
    ? 'Market data is temporarily unavailable from the configured providers.'
    : `No indexed price or Base trading pool was returned by ${GECKOTERMINAL_SOURCE} or ${DEXSCREENER_SOURCE} for this contract.`))
}
