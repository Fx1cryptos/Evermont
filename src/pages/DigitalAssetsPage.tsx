import React from 'react'
import useSWR from 'swr'
import { AlertTriangle, ExternalLink, ShieldCheck } from 'lucide-react'
import { PublicDocument } from '@/components/PageBanner'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { pageByPath } from '@/content/publicPages'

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

const CONTRACT = '0x302822C1d64b4163b2AC2D27b52aec372498cCCC'
const DEPLOYMENT_TX = '0xb62a7b8c5063a9e9e6d1bbf1420bfe88febcb3c1397e8e2e6e88c18ee905354b'
const CONTRACT_URL = `https://basescan.org/token/${CONTRACT}`
const DEPLOYMENT_URL = `https://basescan.org/tx/${DEPLOYMENT_TX}`
const BASE_CHAIN_ID = '0x2105'

type RpcResponse<T> = { result?: T; error?: { message?: string } }
type RpcTransaction = { to?: string | null } | null
type RpcReceipt = { status?: string; contractAddress?: string | null } | null

const RPC_URLS = ['https://mainnet.base.org', 'https://base-rpc.publicnode.com']

const rpc = async <T,>(method: string, params: unknown[] = []): Promise<T> => {
  for (const rpcUrl of RPC_URLS) {
    try {
      const response = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!response.ok) throw new Error(`RPC returned HTTP ${response.status}`)
      const payload = await response.json() as RpcResponse<T>
      if (payload.error || payload.result === undefined) throw new Error(payload.error?.message ?? 'RPC returned no result')
      return payload.result
    } catch {
      if (rpcUrl === RPC_URLS[RPC_URLS.length - 1]) throw new Error('Base RPC is unavailable')
    }
  }
  throw new Error('Base RPC is unavailable')
}

const readContractCall = (data: string) => rpc<string>('eth_call', [{ to: CONTRACT, data }, 'latest'])

const decodeAbiString = (hex: string): string | null => {
  const pairs = hex.slice(2).match(/.{2}/g) ?? []
  const bytes = Uint8Array.from(pairs.map((byte) => Number.parseInt(byte, 16)))
  if (bytes.length < 32) return null
  const readUint = (chunk: Uint8Array) => BigInt(`0x${Array.from(chunk, (byte) => byte.toString(16).padStart(2, '0')).join('')}`)
  const offset = Number(readUint(bytes.subarray(0, 32)))
  if (Number.isSafeInteger(offset) && offset + 32 <= bytes.length) {
    const length = Number(readUint(bytes.subarray(offset, offset + 32)))
    if (Number.isSafeInteger(length) && length >= 0 && offset + 32 + length <= bytes.length) {
      return new TextDecoder().decode(bytes.subarray(offset + 32, offset + 32 + length))
    }
  }
  return new TextDecoder().decode(bytes.subarray(0, 32)).replace(/\0+$/g, '') || null
}

const formatTokenAmount = (rawHex: string, decimals: number) => {
  const raw = BigInt(rawHex)
  const divisor = 10n ** BigInt(decimals)
  const whole = raw / divisor
  const fraction = (raw % divisor).toString().padStart(decimals, '0').slice(0, Math.min(decimals, 8)).replace(/0+$/, '')
  return `${new Intl.NumberFormat('en-US').format(whole)}${fraction ? `.${fraction}` : ''}`
}

const readDirectSnapshot = async (): Promise<TokenSnapshot> => {
  const [chainId, code, nameHex, symbolHex, decimalsHex, supplyHex] = await Promise.all([
    rpc<string>('eth_chainId'),
    rpc<string>('eth_getCode', [CONTRACT, 'latest']),
    readContractCall('0x06fdde03'),
    readContractCall('0x95d89b41'),
    readContractCall('0x313ce567'),
    readContractCall('0x18160ddd'),
  ])
  const decimals = Number(BigInt(decimalsHex))
  const contractCodePresent = code !== '0x' && /^0x[0-9a-f]+$/i.test(code)
  const tokenName = decodeAbiString(nameHex)
  const symbol = decodeAbiString(symbolHex)
  const isExpectedNetwork = chainId.toLowerCase() === BASE_CHAIN_ID
  const isValidDecimals = Number.isInteger(decimals) && decimals >= 0 && decimals <= 36
  let transaction: TokenSnapshot['transaction'] = { hash: DEPLOYMENT_TX, status: 'unavailable', recipient: null, createdContractAddress: null }

  try {
    const [tx, receipt] = await Promise.all([
      rpc<RpcTransaction>('eth_getTransactionByHash', [DEPLOYMENT_TX]),
      rpc<RpcReceipt>('eth_getTransactionReceipt', [DEPLOYMENT_TX]),
    ])
    transaction = !tx
      ? { hash: DEPLOYMENT_TX, status: 'unavailable', recipient: null, createdContractAddress: null }
      : !receipt
        ? { hash: DEPLOYMENT_TX, status: 'pending', recipient: tx.to ?? null, createdContractAddress: null }
        : { hash: DEPLOYMENT_TX, status: receipt.status?.toLowerCase() === '0x1' ? 'success' : 'unavailable', recipient: tx.to ?? null, createdContractAddress: receipt.contractAddress ?? null }
  } catch {
    transaction = { hash: DEPLOYMENT_TX, status: 'unavailable', recipient: null, createdContractAddress: null }
  }

  return {
    checkedAt: new Date().toISOString(),
    chainId,
    contractCodePresent,
    tokenName,
    symbol,
    decimals: isValidDecimals ? decimals : null,
    totalSupply: contractCodePresent && isValidDecimals ? formatTokenAmount(supplyHex, decimals) : null,
    contractReadStatus: contractCodePresent && isExpectedNetwork && isValidDecimals && Boolean(tokenName && symbol) ? 'verified' : 'unavailable',
    transaction,
  }
}

const fetchSnapshot = async (url: string): Promise<TokenSnapshot> => {
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } })
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      const snapshot = await response.json() as TokenSnapshot
      if (snapshot.checkedAt && snapshot.transaction) return snapshot
    }
  } catch {
    // Vite previews do not serve Vercel's API functions; fall through to the public read-only RPC.
  }
  return readDirectSnapshot()
}

const formatCheckedAt = (value?: string) => {
  if (!value) return 'Update time unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Update time unavailable'
  return `${new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`
}

const ExplorerLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline-offset-4 hover:underline">{children}<ExternalLink className="size-4" aria-hidden="true" /></a>
)

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="grid gap-2 border-b border-evermont-border py-4 last:border-b-0 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-evermont-dark">{label}</dt><dd className="break-all text-sm leading-6 text-evermont-muted">{value}</dd></div>
)

const transactionStatus = (snapshot?: TokenSnapshot) => {
  if (!snapshot) return 'Transaction status unavailable'
  if (snapshot.transaction.status === 'success' && snapshot.transaction.createdContractAddress) return 'Successful receipt with a direct contract-creation address'
  if (snapshot.transaction.status === 'success') return 'Successful receipt; no direct contract-creation address is included in the receipt'
  if (snapshot.transaction.status === 'pending') return 'Transaction is pending'
  return 'Transaction receipt unavailable'
}

export const DigitalAssetsPage: React.FC = () => {
  const { data, error, isLoading } = useSWR<TokenSnapshot>('/api/digital-assets', fetchSnapshot, { refreshInterval: 60_000, revalidateOnFocus: false, keepPreviousData: true })
  const snapshot = error ? undefined : data
  const seo = pageByPath('/digital-assets')!
  const chainVerified = snapshot?.chainId === BASE_CHAIN_ID && snapshot.contractCodePresent === true
  const readStatus = isLoading && !data ? 'Reading Base Mainnet…' : error ? 'On-chain data unavailable' : snapshot?.contractReadStatus === 'verified' ? 'Read-only contract calls succeeded' : 'Contract reads unavailable'

  return (
    <PublicDocument path={seo.path} eyebrow="Base Mainnet · Digital asset information" title="EVERMONT CRYPTO STOCK" lede="Powering the Future of Private Wealth. Discover EVERMONT’s digital asset ecosystem, designed to connect modern wealth management with the evolving world of blockchain technology." imageAlt="Official EVERMONT Crypto Stock logo in blue, white and gold." actions={[{ href: '#token-information', label: 'View on-chain information' }, { href: '/contact', label: 'Contact EVERMONT' }]}>
      <section id="token-information" className="scroll-mt-8 bg-evermont-light" aria-labelledby="token-information-title">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[.65fr_1.35fr] lg:gap-16">
            <div className="flex flex-col items-start gap-5">
              <BrandAssetImage asset="cryptoStockLogo" alt="Official EVERMONT Crypto Stock logo; a blue-and-gold medallion with EVERMONT Credit Union lettering." className="w-40 sm:w-48" imageClassName="size-full object-contain" />
              <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Read-only Base data</p><h2 id="token-information-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">Contract information</h2><p className="mt-4 text-sm leading-7 text-evermont-muted">Values below are read from Base Mainnet at page load. They are not a price, market valuation, bank balance or recommendation.</p></div>
            </div>
            <div className="border border-evermont-border bg-evermont-white px-5 sm:px-8">
              <dl>
                <DetailRow label="Network" value={<span>Base Mainnet · chain ID 8453 {chainVerified ? '· network and contract code confirmed' : '· current verification unavailable'}</span>} />
                <DetailRow label="Token name" value={snapshot?.tokenName ?? (isLoading ? 'Reading…' : 'Data unavailable')} />
                <DetailRow label="Symbol" value={snapshot?.symbol ?? (isLoading ? 'Reading…' : 'Data unavailable')} />
                <DetailRow label="Decimals" value={snapshot?.decimals ?? (isLoading ? 'Reading…' : 'Data unavailable')} />
                <DetailRow label="Total supply" value={snapshot?.totalSupply ? `${snapshot.totalSupply} EVERMONT` : (isLoading ? 'Reading…' : 'Data unavailable')} />
                <DetailRow label="Base Name Service" value="evermont.base.eth (project-provided; name resolution is not independently verified)" />
                <DetailRow label="Contract address" value={<><span>{CONTRACT}</span><div className="mt-2"><ExplorerLink href={CONTRACT_URL}>View contract on BaseScan</ExplorerLink></div></>} />
                <DetailRow label="Read status" value={<span aria-live="polite">{readStatus}</span>} />
                <DetailRow label="Source and audit" value="BaseScan identifies a TaxLaunchToken implementation and reports no contract security audit submitted. A full independent ABI and security review has not been completed here." />
                <DetailRow label="Last checked" value={formatCheckedAt(snapshot?.checkedAt)} />
              </dl>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-evermont-white" aria-labelledby="transaction-reference-title">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1fr] lg:px-12 lg:py-20">
          <article className="border border-evermont-border p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Explorer reference</p>
            <h2 id="transaction-reference-title" className="mt-3 font-serif text-2xl text-evermont-dark">Project-provided transaction</h2>
            <p className="mt-4 break-all text-sm leading-6 text-evermont-muted">{DEPLOYMENT_TX}</p>
            <div className="mt-3"><ExplorerLink href={DEPLOYMENT_URL}>Open transaction on BaseScan</ExplorerLink></div>
            <p className="mt-4 text-sm leading-7 text-evermont-muted">{transactionStatus(snapshot)}. BaseScan reports an internal CREATE2 contract creation at this address through EntryPoint 0.6.0 and marks the supplied transaction successful. The standard receipt’s direct contractAddress field is null because the creation occurred inside the account-abstraction operation.</p>
          </article>
          <article className="border border-evermont-border bg-evermont-light p-6 sm:p-8" aria-labelledby="market-data-title">
            <div className="flex items-start gap-3"><AlertTriangle className="mt-1 size-5 shrink-0 text-evermont-blue" aria-hidden="true" /><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Market data</p><h2 id="market-data-title" className="mt-3 font-serif text-2xl text-evermont-dark">No valuation figures are shown.</h2><p className="mt-4 text-sm leading-7 text-evermont-muted">A public market-data endpoint returned a single Base pair during verification, but the data has not been independently validated for reliability. This page therefore does not display price, market capitalization, liquidity, trading volume or exchange availability.</p></div></div>
          </article>
        </div>
      </section>

      <section className="bg-evermont-dark text-evermont-white" aria-labelledby="digital-asset-risk-title">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
          <div className="flex max-w-4xl items-start gap-4"><ShieldCheck className="mt-1 size-5 shrink-0 text-evermont-gold" aria-hidden="true" /><div><h2 id="digital-asset-risk-title" className="font-serif text-2xl">Digital asset risk notice</h2><p className="mt-3 text-sm leading-7 text-evermont-white/75">Digital assets can be volatile and may lose value. EVERMONT is not company equity or shares, a bank deposit, or a guaranteed-return product. This information is not financial, investment, legal or tax advice and is not an offer to buy or sell. No Coinbase endorsement, listing, custody or trading support is implied.</p><p className="mt-4 text-xs leading-5 text-evermont-white/60">On-chain source: Base public RPC. Explorer references: BaseScan. Market data is intentionally not shown because the available public result has not been independently validated.</p></div></div>
        </div>
      </section>
    </PublicDocument>
  )
}

export default DigitalAssetsPage
