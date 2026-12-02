import type { VercelRequest, VercelResponse } from '@vercel/node'

const TOKEN_ADDRESS = '0x302822C1d64b4163b2AC2D27b52aec372498cCCC'
const BASE_RPC_URL = 'https://mainnet.base.org'
const DEXSCREENER_URL = `https://api.dexscreener.com/latest/dex/tokens/${TOKEN_ADDRESS}`

type RpcResponse = { result?: string; error?: { message?: string } }
type DexPair = {
  chainId?: string
  baseToken?: { address?: string }
  quoteToken?: { address?: string }
  priceUsd?: string
  priceNative?: string
  marketCap?: number
  fdv?: number
  volume?: { h24?: number }
  liquidity?: { usd?: number }
  url?: string
}
type DexResponse = { pairs?: DexPair[] | null }

function numeric(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

async function readContractCall(data: string): Promise<string | null> {
  const response = await fetch(BASE_RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: TOKEN_ADDRESS, data }, 'latest'] }),
    signal: AbortSignal.timeout(8_000),
  })
  if (!response.ok) return null
  const payload = await response.json() as RpcResponse
  return typeof payload.result === 'string' && /^0x[0-9a-f]+$/i.test(payload.result) ? payload.result : null
}

function formatTokenAmount(rawHex: string, decimals: number) {
  const raw = BigInt(rawHex)
  const divisor = 10n ** BigInt(decimals)
  const whole = raw / divisor
  const fraction = (raw % divisor).toString().padStart(decimals, '0').slice(0, Math.min(decimals, 6)).replace(/0+$/, '')
  return `${new Intl.NumberFormat('en-US').format(whole)}${fraction ? `.${fraction}` : ''}`
}

async function readTotalSupply() {
  try {
    const [supplyHex, decimalsHex] = await Promise.all([readContractCall('0x18160ddd'), readContractCall('0x313ce567')])
    if (!supplyHex || !decimalsHex) return { totalSupply: null, decimals: null }
    const decimals = Number(BigInt(decimalsHex))
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) return { totalSupply: null, decimals: null }
    return { totalSupply: formatTokenAmount(supplyHex, decimals), decimals }
  } catch {
    return { totalSupply: null, decimals: null }
  }
}

async function readMarketData() {
  try {
    const response = await fetch(DEXSCREENER_URL, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8_000) })
    if (!response.ok) return null
    const payload = await response.json() as DexResponse
    const token = TOKEN_ADDRESS.toLowerCase()
    const pairs = (payload.pairs ?? []).filter(pair => pair.chainId?.toLowerCase() === 'base' && (pair.baseToken?.address?.toLowerCase() === token || pair.quoteToken?.address?.toLowerCase() === token))
    pairs.sort((left, right) => (numeric(right.liquidity?.usd) ?? 0) - (numeric(left.liquidity?.usd) ?? 0))
    const pair = pairs[0]
    if (!pair) return null

    const tokenIsBase = pair.baseToken?.address?.toLowerCase() === token
    const basePriceUsd = numeric(pair.priceUsd)
    const nativePrice = numeric(pair.priceNative)
    const priceUsd = tokenIsBase ? basePriceUsd : basePriceUsd && nativePrice ? basePriceUsd / nativePrice : null
    const marketPairUrl = typeof pair.url === 'string' && pair.url.startsWith('https://dexscreener.com/') ? pair.url : null

    return {
      priceUsd,
      marketCapUsd: tokenIsBase ? numeric(pair.marketCap) : null,
      fdvUsd: tokenIsBase ? numeric(pair.fdv) : null,
      pairVolume24hUsd: tokenIsBase ? numeric(pair.volume?.h24) : null,
      pairLiquidityUsd: numeric(pair.liquidity?.usd),
      marketPairUrl,
    }
  } catch {
    return null
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const [supply, market] = await Promise.all([readTotalSupply(), readMarketData()])
  return res.status(200).json({
    checkedAt: new Date().toISOString(),
    totalSupply: supply.totalSupply,
    decimals: supply.decimals,
    priceUsd: market?.priceUsd ?? null,
    marketCapUsd: market?.marketCapUsd ?? null,
    fdvUsd: market?.fdvUsd ?? null,
    pairVolume24hUsd: market?.pairVolume24hUsd ?? null,
    pairLiquidityUsd: market?.pairLiquidityUsd ?? null,
    marketPairUrl: market?.marketPairUrl ?? null,
    marketSource: 'DexScreener',
    contractSource: 'Base public RPC',
  })
}
