import React, { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import useSWR from 'swr'
import { AlertTriangle, ArrowRight, ArrowUpRight, Copy, ExternalLink, Eye, Network, RefreshCw, ShieldCheck } from 'lucide-react'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { PageMeta } from '@/components/PageMeta'
import { PublicChrome } from '@/components/PublicChrome'
import { PublicProjectWallet } from '@/components/PublicProjectWallet'
import { pageByPath } from '@/content/publicPages'
import { useEvermontMarket } from '@/hooks/useEvermontMarket'
import { formatMarketTimestamp, formatPercent, formatUsd } from '@/utils/marketFormatting'

const DigitalAssetMarket = lazy(() => import('@/components/DigitalAssetMarket').then((module) => ({ default: module.DigitalAssetMarket })))
const DigitalAssetWallet = lazy(() => import('@/components/DigitalAssetWallet').then((module) => ({ default: module.DigitalAssetWallet })))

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
const GECKOTERMINAL_TOKEN_URL = `https://www.geckoterminal.com/base/tokens/${CONTRACT.toLowerCase()}`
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
    // Vite previews do not serve Vercel API functions; try the public read-only Base RPC next.
  }
  return readDirectSnapshot()
}

const formatCheckedAt = formatMarketTimestamp

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="grid gap-1.5 border-b border-evermont-border px-4 py-4 last:border-b-0 sm:grid-cols-[190px_1fr] sm:gap-6 sm:px-6">
    <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-evermont-muted sm:pt-0.5">{label}</dt>
    <dd className="break-all text-sm leading-6 text-evermont-dark">{value}</dd>
  </div>
)

const overviewCards = [
  { label: 'Network', value: 'Base Mainnet', detail: 'Chain ID 8453 · read-only', icon: Network },
  { label: 'Access', value: 'View only', detail: 'No transaction can be submitted here', icon: Eye },
  { label: 'Custody', value: 'Not offered', detail: 'No wallet keys are held', icon: ShieldCheck },
  { label: 'Risk', value: 'Volatile asset', detail: 'Not a bank deposit or guaranteed return', icon: AlertTriangle },
] as const

const transactionStatus = (snapshot?: TokenSnapshot) => {
  if (!snapshot) return 'Transaction status unavailable.'
  if (snapshot.transaction.status === 'success' && snapshot.transaction.createdContractAddress) return 'The standard receipt reports a successful transaction and a direct contract-creation address.'
  if (snapshot.transaction.status === 'success') return 'The transaction receipt is successful; it does not include a direct contract-creation address.'
  if (snapshot.transaction.status === 'pending') return 'The transaction is pending.'
  return 'The transaction receipt could not be verified from the current RPC response.'
}

const FeaturedTokenPanel: React.FC<{ snapshot?: TokenSnapshot; isLoading: boolean }> = ({ snapshot, isLoading }) => {
  const { data: market, error: marketError, isLoading: marketLoading, mutate } = useEvermontMarket('1D')
  const livePrice = market?.available && !marketError ? market.priceUsd : null
  const marketAvailable = livePrice !== null
  const change = marketAvailable ? market?.change24h ?? null : null
  const changed = change !== null && change !== 0
  const priceLabel = marketLoading && !market ? 'Checking market…' : livePrice !== null ? formatUsd(livePrice) : 'Unavailable'
  const changeLabel = change !== null ? `${formatPercent(change)} in 24h` : marketLoading && !market ? 'Checking 24h movement…' : 'No verified 24h change reported'
  const sourceLabel = marketAvailable && market?.source
    ? `${market.source} · ${formatMarketTimestamp(market.checkedAt)}`
    : marketError
      ? 'Market data request unavailable.'
      : market && !marketAvailable
        ? 'No indexed price reported by GeckoTerminal API v2 (CoinGecko) or DexScreener API.'
        : 'Checking public market sources.'

  return (
    <aside className="relative mx-auto w-full max-w-xl rounded-[2rem] border border-evermont-gold/30 bg-evermont-white p-5 text-evermont-dark shadow-2xl sm:p-7 lg:mx-0" aria-labelledby="featured-token-title">
      <div className="flex items-center justify-between gap-3 border-b border-evermont-border pb-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-evermont-blue">Featured digital asset</p>
        <span className="rounded-full border border-evermont-border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-evermont-muted">Base Mainnet</span>
      </div>

      <div className="mt-5 grid items-center gap-5 sm:grid-cols-[9.5rem_1fr]">
        <BrandAssetImage
          asset="cryptoStockLogo"
          alt="$EVERMONT token artwork: a blue, white and gold medallion on a royal blue field."
          className="w-40 rounded-[1.5rem] bg-evermont-dark shadow-lg sm:w-full"
          imageClassName="size-full object-contain"
          loading="eager"
          sizes="(min-width: 640px) 152px, 160px"
        />
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-evermont-muted">Public token ticker</p>
          <h2 id="featured-token-title" className="mt-1 font-serif text-4xl leading-none text-evermont-dark"><span className="text-evermont-blue">$</span>EVERMONT</h2>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-evermont-muted">{snapshot?.tokenName ?? (isLoading ? 'Reading contract…' : 'EVERMONT CREDIT UNION')}</p>

          <div className="mt-5 border-t border-evermont-border pt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-evermont-muted">Indicative market price</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-evermont-dark">{priceLabel}</p>
            <p className={`mt-1.5 text-sm font-semibold tabular-nums ${changed ? 'text-evermont-blue' : 'text-evermont-muted'}`}>{changeLabel}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-evermont-light p-3 text-left">
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-evermont-muted">Symbol</p><p className="mt-1 truncate text-sm font-semibold text-evermont-dark">{snapshot?.symbol ?? (isLoading ? 'Reading…' : 'Unavailable')}</p></div>
        <div className="border-l border-evermont-border pl-3"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-evermont-muted">Decimals</p><p className="mt-1 text-sm font-semibold text-evermont-dark">{snapshot?.decimals ?? (isLoading ? 'Reading…' : 'Unavailable')}</p></div>
        <div className="border-l border-evermont-border pl-3"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-evermont-muted">Network</p><p className="mt-1 text-sm font-semibold text-evermont-dark">Base</p></div>
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <p className="text-[11px] leading-5 text-evermont-muted">Market source: <span className="font-medium text-evermont-dark">{sourceLabel}</span></p>
        <button
          type="button"
          onClick={() => void mutate()}
          disabled={marketLoading}
          aria-label="Refresh $EVERMONT market data"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-evermont-border text-evermont-blue transition hover:border-evermont-blue disabled:opacity-50"
        >
          <RefreshCw className={`size-3.5 ${marketLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-evermont-border pt-4 sm:flex-row">
        <a href="#market" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-evermont-dark px-5 py-2.5 text-sm font-semibold text-evermont-white transition hover:bg-evermont-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">
          View market &amp; chart
          <ArrowRight className="size-4" aria-hidden="true" />
        </a>
        <a href="#contract" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-border px-5 py-2.5 text-sm font-semibold text-evermont-blue transition hover:border-evermont-blue">
          Contract details
        </a>
      </div>
    </aside>
  )
}

export const DigitalAssetsPage: React.FC = () => {
  const { data, error, isLoading } = useSWR<TokenSnapshot>('/api/digital-assets', fetchSnapshot, { refreshInterval: 60_000, revalidateOnFocus: false, keepPreviousData: true })
  const [copyStatus, setCopyStatus] = useState('')
  const snapshot = error ? undefined : data
  const seo = pageByPath('/digital-assets')!
  const chainVerified = snapshot?.chainId?.toLowerCase() === BASE_CHAIN_ID && snapshot.contractCodePresent === true && snapshot.contractReadStatus === 'verified'
  const readStatus = isLoading && !data ? 'Reading Base Mainnet…' : error ? 'On-chain data unavailable' : chainVerified ? 'Read-only contract calls succeeded on Base Mainnet' : 'Contract reads are not currently verified'

  const copyContract = async () => {
    try {
      await navigator.clipboard.writeText(CONTRACT)
      setCopyStatus('Contract address copied.')
    } catch {
      setCopyStatus('Copy is unavailable in this browser. Select the address to copy it manually.')
    }
  }

  return (
    <PublicChrome>
      <PageMeta title={seo.title} description={seo.description} path={seo.path} image={seo.image} jsonLd={seo.jsonLd} />
      <main id="main">
        <nav aria-label="Breadcrumb" className="mx-auto flex max-w-7xl items-center gap-2 px-5 py-3 text-xs text-evermont-muted sm:px-8 lg:px-12">
          <Link to="/" className="font-semibold text-evermont-blue underline-offset-4 hover:underline">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="truncate">{seo.title.split('|')[0].trim()}</span>
        </nav>

        <section className="relative isolate overflow-hidden bg-evermont-dark text-evermont-white" aria-labelledby="digital-assets-title">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_88%_12%,rgba(5,4,170,.42),transparent_38%)]" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.02fr_.98fr] lg:gap-16 lg:px-12 lg:py-20">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em]">
                <span className="rounded-full border border-evermont-gold/50 px-3 py-1.5 text-evermont-gold">Digital assets · Base Mainnet</span>
                <span className="rounded-full border border-evermont-white/20 px-3 py-1.5 text-evermont-white/75">Read-only</span>
              </div>
              <h1 id="digital-assets-title" className="mt-6 font-serif text-5xl leading-[.98] tracking-tight text-balance sm:text-6xl lg:text-7xl">
                <span className="text-evermont-gold">$</span>EVERMONT
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-evermont-white/85 sm:text-lg sm:leading-8">Digital asset information for the EVERMONT token on Base Mainnet. Review the token contract, read-only on-chain data, market history and public wallet references in one clear place.</p>
              <p className="mt-5 max-w-2xl border-l-2 border-evermont-gold pl-4 text-sm font-medium leading-6 text-evermont-white/80">Read-only digital asset information. No custody or transaction execution is provided through this page.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <a href="#market" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-white">Explore market data<ArrowRight className="size-4" aria-hidden="true" /></a>
                <a href="#contract" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-white/45 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold">Inspect the contract</a>
                <Link to="/contact" className="inline-flex min-h-11 items-center justify-center px-2 text-sm font-semibold text-evermont-white underline decoration-evermont-gold underline-offset-4 transition hover:text-evermont-gold">Contact Evermont</Link>
              </div>
            </div>

            <FeaturedTokenPanel snapshot={snapshot} isLoading={isLoading} />
          </div>
        </section>

        <section className="border-b border-evermont-border bg-evermont-light" aria-label="Digital asset information at a glance">
          <dl className="mx-auto grid max-w-7xl gap-px bg-evermont-border sm:grid-cols-2 lg:grid-cols-4">
            {overviewCards.map(({ label, value, detail, icon: Icon }) => (
              <div key={label} className="flex items-start gap-4 bg-evermont-light px-5 py-6 sm:px-6 lg:px-6">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-evermont-border bg-evermont-white text-evermont-blue" aria-hidden="true"><Icon className="size-4" /></span>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.17em] text-evermont-muted">{label}</dt>
                  <dd className="mt-1 font-serif text-lg leading-tight text-evermont-dark">{value}</dd>
                  <dd className="mt-1 text-xs leading-5 text-evermont-muted">{detail}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        <Suspense fallback={
          <div className="bg-evermont-white" role="status" aria-live="polite">
            <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
              <div className="h-8 w-48 animate-pulse rounded bg-evermont-light" />
              <div className="mt-3 h-12 max-w-xl animate-pulse rounded bg-evermont-light" />
              <div className="mt-10 h-[28rem] animate-pulse rounded-[2rem] bg-evermont-light" />
              <span className="sr-only">Loading attributed market data…</span>
            </div>
          </div>
        }>
          <DigitalAssetMarket verifiedSupply={chainVerified ? snapshot?.totalSupply ?? null : null} />
        </Suspense>

        <section id="contract" className="scroll-mt-24 border-y border-evermont-border bg-evermont-light" aria-labelledby="token-information-title">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[.55fr_1.45fr] lg:gap-16 lg:px-12 lg:py-20">
            <div className="flex flex-col items-start">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">On-chain reference</p>
              <h2 id="token-information-title" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark sm:text-5xl">Contract &amp; verification.</h2>
              <p className="mt-4 text-sm leading-7 text-evermont-muted">Values below are read from Base Mainnet. They confirm contract information only and do not establish a bank balance, market valuation or endorsement.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={CONTRACT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-evermont-blue px-4 py-2 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-dark hover:text-evermont-white">View on BaseScan<ExternalLink className="size-4" aria-hidden="true" /></a>
                <a href={GECKOTERMINAL_TOKEN_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-evermont-border bg-evermont-white px-4 py-2 text-sm font-semibold text-evermont-blue transition hover:border-evermont-blue">Market reference<ArrowUpRight className="size-4" aria-hidden="true" /></a>
              </div>
              <div className="mt-8 w-full rounded-2xl border border-evermont-border bg-evermont-white p-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 size-5 shrink-0 text-evermont-blue" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-evermont-dark">No independent security audit has been verified.</p>
                    <p className="mt-2 text-xs leading-5 text-evermont-muted">BaseScan identifies a TaxLaunchToken implementation and reports no contract security audit submitted. No independent ABI or smart-contract security review is claimed here.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-[2rem] border border-evermont-border bg-evermont-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-evermont-border px-4 py-4 sm:px-6">
                <p className="font-serif text-2xl text-evermont-dark"><span className="text-evermont-blue">$</span>EVERMONT token details</p>
                <span className="rounded-full border border-evermont-border px-3 py-1 text-xs font-semibold text-evermont-blue">{chainVerified ? 'Verified on-chain reads' : isLoading ? 'Reading…' : 'Read status unavailable'}</span>
              </div>
              <dl>
                <DetailRow label="Network" value={<span>Base Mainnet · chain ID 8453{chainVerified ? ' · verified for this read' : ' · verification unavailable'}</span>} />
                <DetailRow label="On-chain name" value={snapshot?.tokenName ?? (isLoading ? 'Reading contract…' : 'Unavailable')} />
                <DetailRow label="On-chain symbol" value={snapshot?.symbol ?? (isLoading ? 'Reading contract…' : 'Unavailable')} />
                <DetailRow label="Decimals" value={snapshot?.decimals ?? (isLoading ? 'Reading contract…' : 'Unavailable')} />
                <DetailRow label="Total supply" value={snapshot?.totalSupply ? `${snapshot.totalSupply} EVERMONT` : (isLoading ? 'Reading contract…' : 'Unavailable')} />
                <DetailRow label="Contract address" value={
                  <div className="flex flex-col items-start gap-2">
                    <span className="font-mono">{CONTRACT}</span>
                    <div className="flex flex-wrap gap-4">
                      <button type="button" onClick={copyContract} className="inline-flex items-center gap-2 font-semibold text-evermont-blue underline underline-offset-4"><Copy className="size-4" aria-hidden="true" />Copy address</button>
                      <a href={CONTRACT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-evermont-blue underline underline-offset-4">View on BaseScan<ExternalLink className="size-4" aria-hidden="true" /></a>
                    </div>
                    <span role="status" aria-live="polite" className="text-xs">{copyStatus}</span>
                  </div>
                } />
                <DetailRow label="Deployment transaction" value={
                  <div className="flex flex-col items-start gap-2">
                    <span className="font-mono text-xs leading-5 sm:text-sm">{DEPLOYMENT_TX}</span>
                    <a href={DEPLOYMENT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-evermont-blue underline underline-offset-4">Open transaction<ExternalLink className="size-4" aria-hidden="true" /></a>
                    <span className="text-xs leading-5 text-evermont-muted">{transactionStatus(snapshot)} BaseScan reports an internal CREATE2 contract creation for this transaction.</span>
                  </div>
                } />
                <DetailRow label="Contract read status" value={<span aria-live="polite">{readStatus}</span>} />
                <DetailRow label="Last checked" value={formatCheckedAt(snapshot?.checkedAt)} />
              </dl>
            </div>
          </div>
        </section>

        <section id="wallets" className="scroll-mt-24 bg-evermont-white" aria-labelledby="wallet-section-title">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Wallet references</p>
              <h2 id="wallet-section-title" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark sm:text-5xl">Public references. Personal control.</h2>
              <p className="mt-4 text-sm leading-7 text-evermont-muted">Review the configured EVERMONT public project wallet, or optionally connect a wallet to read its public $EVERMONT balance. Neither panel can move assets, request approvals or access private keys.</p>
            </div>
            <div className="mt-9 grid gap-5 lg:grid-cols-2">
              <PublicProjectWallet />
              <Suspense fallback={<p role="status" className="rounded-3xl border border-evermont-border bg-evermont-white p-6 text-sm text-evermont-muted">Preparing the read-only wallet panel…</p>}><DigitalAssetWallet /></Suspense>
            </div>
          </div>
        </section>

        <section id="risk-notice" className="scroll-mt-24 bg-evermont-dark text-evermont-white" aria-labelledby="digital-asset-risk-title">
          <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
            <div className="grid gap-8 rounded-[2rem] border border-evermont-gold/30 bg-evermont-white/[.04] p-7 sm:p-10 lg:grid-cols-[.34fr_1fr] lg:gap-12 lg:p-12">
              <div>
                <span className="inline-flex size-12 items-center justify-center rounded-full border border-evermont-gold/50 text-evermont-gold" aria-hidden="true"><ShieldCheck className="size-5" /></span>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">Risk &amp; transparency</p>
                <h2 id="digital-asset-risk-title" className="mt-3 font-serif text-2xl leading-tight sm:text-3xl">Digital asset risk notice</h2>
              </div>
              <div>
                <p className="text-sm leading-7 text-evermont-white/80">Digital assets can be volatile and may lose value. On-chain networks can experience outages, congestion or irreversible transaction errors. Pool liquidity may be limited, and smart-contract defects or exploits may result in losses. Wallet security and recovery phrases remain the user’s responsibility. EVERMONT token information is not financial, investment, legal or tax advice and does not guarantee a return or token value.</p>
                <p className="mt-4 text-sm leading-7 text-evermont-white/80">Digital assets are not insured bank deposits. EVERMONT does not represent custody of connected wallets, a token listing, trading support or endorsement by Coinbase.</p>
                <p className="mt-4 border-t border-evermont-white/15 pt-4 text-xs leading-5 text-evermont-white/65">On-chain source: Base public RPC. Market source: GeckoTerminal API v2 (CoinGecko), with DexScreener API as a secondary source when available. Explorer: BaseScan.</p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicChrome>
  )
}

export default DigitalAssetsPage
