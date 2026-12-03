import type { VercelRequest, VercelResponse } from '@vercel/node'

const TOKEN_ADDRESS = '0x302822C1d64b4163b2AC2D27b52aec372498cCCC'
const DEPLOYMENT_TX = '0xb62a7b8c5063a9e9e6d1bbf1420bfe88febcb3c1397e8e2e6e88c18ee905354b'
const BASE_RPC_URL = 'https://mainnet.base.org'
const BASE_CHAIN_ID = '0x2105'

type RpcResponse<T> = { result?: T; error?: { message?: string } }
type TransactionReceipt = { status?: string; contractAddress?: string | null; blockNumber?: string } | null
type BaseTransaction = { to?: string | null } | null

type TokenSnapshot = {
  checkedAt: string
  chainId: string | null
  contractCodePresent: boolean | null
  tokenName: string | null
  symbol: string | null
  decimals: number | null
  totalSupply: string | null
  contractReadStatus: 'verified' | 'unavailable'
  transaction: {
    hash: string
    status: 'success' | 'pending' | 'unavailable'
    recipient: string | null
    createdContractAddress: string | null
  }
}

async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const response = await fetch(BASE_RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Base RPC returned HTTP ${response.status}`)
  const payload = await response.json() as RpcResponse<T>
  if (payload.error || payload.result === undefined) throw new Error(payload.error?.message ?? 'Base RPC returned no result')
  return payload.result
}

async function readContractCall(data: string): Promise<string> {
  const result = await rpc<string>('eth_call', [{ to: TOKEN_ADDRESS, data }, 'latest'])
  if (!/^0x[0-9a-f]+$/i.test(result)) throw new Error('Contract call returned invalid data')
  return result
}

function decodeAbiString(hex: string): string | null {
  const bytes = Buffer.from(hex.slice(2), 'hex')
  if (bytes.length < 32) return null

  const offset = Number(BigInt(`0x${bytes.subarray(0, 32).toString('hex')}`))
  if (Number.isSafeInteger(offset) && offset + 32 <= bytes.length) {
    const length = Number(BigInt(`0x${bytes.subarray(offset, offset + 32).toString('hex')}`))
    if (Number.isSafeInteger(length) && length >= 0 && offset + 32 + length <= bytes.length) {
      return bytes.subarray(offset + 32, offset + 32 + length).toString('utf8')
    }
  }

  return bytes.subarray(0, 32).toString('utf8').replace(/\0+$/g, '') || null
}

function formatTokenAmount(rawHex: string, decimals: number): string {
  const raw = BigInt(rawHex)
  const divisor = 10n ** BigInt(decimals)
  const whole = raw / divisor
  const fraction = (raw % divisor).toString().padStart(decimals, '0').slice(0, Math.min(decimals, 8)).replace(/0+$/, '')
  return `${new Intl.NumberFormat('en-US').format(whole)}${fraction ? `.${fraction}` : ''}`
}

async function readToken(): Promise<Pick<TokenSnapshot, 'chainId' | 'contractCodePresent' | 'tokenName' | 'symbol' | 'decimals' | 'totalSupply' | 'contractReadStatus'>> {
  try {
    const [chainId, code, nameHex, symbolHex, decimalsHex, supplyHex] = await Promise.all([
      rpc<string>('eth_chainId'),
      rpc<string>('eth_getCode', [TOKEN_ADDRESS, 'latest']),
      readContractCall('0x06fdde03'),
      readContractCall('0x95d89b41'),
      readContractCall('0x313ce567'),
      readContractCall('0x18160ddd'),
    ])
    const decimals = Number(BigInt(decimalsHex))
    const contractCodePresent = code !== '0x' && /^0x[0-9a-f]+$/i.test(code)
    const isExpectedNetwork = chainId.toLowerCase() === BASE_CHAIN_ID
    const isValidDecimals = Number.isInteger(decimals) && decimals >= 0 && decimals <= 36
    const tokenName = decodeAbiString(nameHex)
    const symbol = decodeAbiString(symbolHex)

    return {
      chainId,
      contractCodePresent,
      tokenName,
      symbol,
      decimals: isValidDecimals ? decimals : null,
      totalSupply: contractCodePresent && isValidDecimals ? formatTokenAmount(supplyHex, decimals) : null,
      contractReadStatus: contractCodePresent && isExpectedNetwork && isValidDecimals && Boolean(tokenName && symbol) ? 'verified' : 'unavailable',
    }
  } catch {
    return { chainId: null, contractCodePresent: null, tokenName: null, symbol: null, decimals: null, totalSupply: null, contractReadStatus: 'unavailable' }
  }
}

async function readTransaction(): Promise<TokenSnapshot['transaction']> {
  try {
    const [transaction, receipt] = await Promise.all([
      rpc<BaseTransaction>('eth_getTransactionByHash', [DEPLOYMENT_TX]),
      rpc<TransactionReceipt>('eth_getTransactionReceipt', [DEPLOYMENT_TX]),
    ])
    if (!transaction || !receipt) return { hash: DEPLOYMENT_TX, status: transaction && !receipt ? 'pending' : 'unavailable', recipient: transaction?.to ?? null, createdContractAddress: null }
    return {
      hash: DEPLOYMENT_TX,
      status: receipt.status?.toLowerCase() === '0x1' ? 'success' : 'unavailable',
      recipient: transaction.to ?? null,
      createdContractAddress: receipt.contractAddress ?? null,
    }
  } catch {
    return { hash: DEPLOYMENT_TX, status: 'unavailable', recipient: null, createdContractAddress: null }
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60')
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const [token, transaction] = await Promise.all([readToken(), readTransaction()])
  const snapshot: TokenSnapshot = {
    checkedAt: new Date().toISOString(),
    ...token,
    transaction,
  }
  return res.status(200).json(snapshot)
}
