import React, { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import useSWR from 'swr'
import { AlertTriangle, ArrowRight, Copy, ExternalLink, Eye, Network, ShieldCheck, WalletCards } from 'lucide-react'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { PageMeta } from '@/components/PageMeta'
import { PublicChrome } from '@/components/PublicChrome'
import { PublicProjectWallet } from '@/components/PublicProjectWallet'
import { EVERMONT_PUBLIC_WALLET, EVERMONT_PUBLIC_WALLET_EXPLORER } from '@/constants/publicWallet'
import { pageByPath } from '@/content/publicPages'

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

const formatCheckedAt = (value?: string) => {
  if (!value) return 'Update time unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Update time unavailable'
  return `${new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`
}

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="grid gap-1.5 border-b border-evermont-border px-4 py-4 last:border-b-0 sm:grid-cols-[200px_1fr] sm:gap-6 sm:px-6">
    <dt className="text-xs font-semibold uppercase tracking-[0.13em] text-evermont-muted sm:pt-0.5">{label}</dt>
    <dd className="break-all text-sm leading-6 text-evermont-dark">{value}</dd>
  </div>
)

const overviewCards = [
  { label: 'Network', value: 'Base Mainnet', detail: 'Chain ID 8453 · read-only', icon: Network },
  { label: 'Access', value: 'View only', detail: 'No transaction can be submitted here', icon: Eye },
  { label: 'Custody', value: 'Not offered', detail: 'EVERMONT does not hold wallet keys', icon: ShieldCheck },
  { label: 'Risk', value: 'Volatile asset', detail: 'Not a bank deposit or guaranteed return', icon: AlertTriangle },
] as const

const transactionStatus = (snapshot?: TokenSnapshot) => {
  if (!snapshot) return 'Transaction status unavailable.'
  if (snapshot.transaction.status === 'success' && snapshot.transaction.createdContractAddress) return 'The standard receipt reports a successful transaction and a direct contract-creation address.'
  if (snapshot.transaction.status === 'success') return 'The transaction receipt is successful; it does not include a direct contract-creation address.'
  if (snapshot.transaction.status === 'pending') return 'The transaction is pending.'
  return 'The transaction receipt could not be verified from the current RPC response.'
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
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.08fr_.92fr] lg:gap-16 lg:px-12 lg:py-20">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em]">
                <span className="rounded-full border border-evermont-gold/50 px-3 py-1.5 text-evermont-gold">Base Mainnet · digital asset information</span>
                <span className="rounded-full border border-evermont-white/20 px-3 py-1.5 text-evermont-white/75">Read-only · no custody</span>
              </div>
              <h1 id="digital-assets-title" className="mt-6 max-w-3xl font-serif text-4xl leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">EVERMONT <span className="text-evermont-gold">Digital Assets</span></h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-evermont-white/85 sm:text-lg sm:leading-8">A transparent information desk for the EVERMONT token on Base. Review the contract, verified on-chain reads, attributed market data and wallet balance without submitting a transaction.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <a href="#token-information" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-white">View token details<ArrowRight className="size-4" aria-hidden="true" /></a>
                <a href="#risk-notice" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-white/45 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold">Read risk notice</a>
                <Link to="/contact" className="inline-flex min-h-11 items-center justify-center px-2 text-sm font-semibold text-evermont-white underline decoration-evermont-gold underline-offset-4 transition hover:text-evermont-gold">Contact EVERMONT</Link>
              </div>
              <p className="mt-5 max-w-2xl text-xs leading-5 text-evermont-white/65">This page is informational and educational. EVERMONT does not offer trading, custody, wallet management, exchange services or investment advice through this website.</p>
            </div>

            <div className="relative mx-auto w-full max-w-sm lg:max-w-md">
              <div className="rounded-[2rem] border border-evermont-gold/35 bg-evermont-white p-5 text-evermont-dark shadow-2xl sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-evermont-blue">Project-provided token</p>
                  <span className="rounded-full border border-evermont-border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-evermont-muted">Base Mainnet</span>
                </div>
                <BrandAssetImage asset="cryptoStockLogo" alt="Official EVERMONT Crypto Stock token medallion in blue, gold and white." className="mt-4 w-full rounded-2xl bg-evermont-light p-3" imageClassName="size-full object-contain" />
                <div className="mt-4 grid grid-cols-2 gap-2 text-left">
                  <div className="rounded-xl bg-evermont-light p-3"><p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-evermont-muted">On-chain symbol</p><p className="mt-1 truncate text-sm font-semibold text-evermont-dark">{snapshot?.symbol ?? (isLoading ? 'Reading…' : 'Unavailable')}</p></div>
                  <div className="rounded-xl bg-evermont-light p-3"><p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-evermont-muted">Decimals</p><p className="mt-1 text-sm font-semibold text-evermont-dark">{snapshot?.decimals ?? (isLoading ? 'Reading…' : 'Unavailable')}</p></div>
                </div>
                <p className="mt-3 text-[11px] leading-5 text-evermont-muted">A read-only view of public on-chain information. Not a valuation, offer or recommendation.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-evermont-border bg-evermont-light" aria-label="Digital asset information at a glance">
          <div className="mx-auto grid max-w-7xl gap-3 px-5 py-8 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:px-12 lg:py-10">
            {overviewCards.map(({ label, value, detail, icon: Icon }) => (
              <article key={label} className="flex items-start gap-4 rounded-2xl border border-evermont-border bg-evermont-white p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><Icon className="size-4" /></span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-evermont-muted">{label}</p>
                  <p className="mt-1 font-serif text-lg text-evermont-dark">{value}</p>
                  <p className="mt-1 text-xs leading-5 text-evermont-muted">{detail}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="token-information" className="scroll-mt-24 bg-evermont-white" aria-labelledby="token-information-title">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[.7fr_1.3fr] lg:gap-16 lg:px-12 lg:py-20">
            <div className="flex flex-col items-start gap-5">
              <span className="inline-flex size-11 items-center justify-center rounded-full border border-evermont-gold/50 bg-evermont-light text-evermont-blue" aria-hidden="true"><ShieldCheck className="size-5" /></span>
              <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Project-provided token</p><h2 id="token-information-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">Contract information</h2><p className="mt-4 text-sm leading-7 text-evermont-muted">On-chain values are read from Base Mainnet. They do not represent a bank balance, market valuation, or recommendation.</p><p className="mt-3 text-sm leading-7 text-evermont-muted">Everything below comes from public sources. Viewing this page never requests a wallet signature or submits a transaction.</p></div>
            </div>
            <div className="overflow-hidden rounded-3xl border border-evermont-border bg-evermont-white shadow-sm">
              <div className="flex items-center justify-between gap-4 border-b border-evermont-border px-4 py-4 sm:px-6">
                <p className="font-serif text-lg text-evermont-dark">Token details</p>
                <span className="rounded-full bg-evermont-light px-3 py-1 text-xs font-semibold text-evermont-blue">{chainVerified ? 'Verified reads' : isLoading ? 'Reading…' : 'Read status unavailable'}</span>
              </div>
              <dl>
              <DetailRow label="Network" value={<span>Base Mainnet · chain ID 8453{chainVerified ? ' · verified for this read' : ' · verification unavailable'}</span>} />
              <DetailRow label="Public token identity" value="EVERMONT" />
              <DetailRow label="On-chain name" value={snapshot?.tokenName ?? (isLoading ? 'Reading contract…' : 'Unavailable')} />
              <DetailRow label="On-chain symbol" value={snapshot?.symbol ?? (isLoading ? 'Reading contract…' : 'Unavailable')} />
              <DetailRow label="Decimals" value={snapshot?.decimals ?? (isLoading ? 'Reading contract…' : 'Unavailable')} />
              <DetailRow label="Total supply" value={snapshot?.totalSupply ? `${snapshot.totalSupply} EVERMONT` : (isLoading ? 'Reading contract…' : 'Unavailable')} />
              <DetailRow label="Base Name Service" value="evermont.base.eth · project-provided name; resolution is not independently verified." />
              <DetailRow label="Public project wallet (separate from token contract)" value={<a href={EVERMONT_PUBLIC_WALLET_EXPLORER} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-evermont-blue underline underline-offset-4">{EVERMONT_PUBLIC_WALLET}</a>} />
              <DetailRow label="Contract address" value={<div className="flex flex-col items-start gap-2"><span className="font-mono">{CONTRACT}</span><div className="flex flex-wrap gap-4"><button type="button" onClick={copyContract} className="inline-flex items-center gap-2 font-semibold text-evermont-blue underline underline-offset-4"><Copy className="size-4" aria-hidden="true" />Copy address</button><a href={CONTRACT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-evermont-blue underline underline-offset-4">View on BaseScan<ExternalLink className="size-4" aria-hidden="true" /></a></div><span role="status" aria-live="polite" className="text-xs">{copyStatus}</span></div>} />
              <DetailRow label="Contract read status" value={<span aria-live="polite">{readStatus}</span>} />
              <DetailRow label="Last checked" value={formatCheckedAt(snapshot?.checkedAt)} />
            </dl>
          </div>
        </div>
      </section>

      <section id="public-project-wallet" className="scroll-mt-24 bg-evermont-white" aria-labelledby="public-project-wallet-section-title">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
          <h2 id="public-project-wallet-section-title" className="sr-only">EVERMONT public project wallet reference</h2>
          <PublicProjectWallet />
        </div>
      </section>

      <section className="border-y border-evermont-border bg-evermont-light" aria-labelledby="wallet-section-title">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[.75fr_1.25fr] lg:gap-14 lg:px-12 lg:py-20">
          <div>
            <span className="inline-flex size-11 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><WalletCards className="size-5" /></span>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Personal wallet connection</p>
            <h2 id="wallet-section-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">Your wallet stays yours.</h2>
            <p className="mt-4 text-sm leading-7 text-evermont-muted">This optional read-only connection displays the selected visitor&apos;s personal wallet address and token balance. It is separate from the EVERMONT Public Wallet shown above. EVERMONT does not receive wallet custody or private keys.</p>
            <ul className="mt-5 grid gap-2 text-sm leading-6 text-evermont-dark">
              <li className="flex items-start gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-evermont-gold" aria-hidden="true" />Reads your public balance only.</li>
              <li className="flex items-start gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-evermont-gold" aria-hidden="true" />Never requests a transaction or approval.</li>
              <li className="flex items-start gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-evermont-gold" aria-hidden="true" />Disconnect at any time on this page.</li>
            </ul>
          </div>
          <Suspense fallback={<p role="status" className="rounded-3xl border border-evermont-border bg-evermont-white p-6 text-sm text-evermont-muted">Preparing the read-only wallet panel…</p>}><DigitalAssetWallet /></Suspense>
        </div>
      </section>

      <Suspense fallback={<div role="status" aria-live="polite" className="bg-evermont-light px-5 py-16 text-center text-sm text-evermont-muted">Loading attributed market information…</div>}><DigitalAssetMarket verifiedSupply={chainVerified ? snapshot?.totalSupply ?? null : null} /></Suspense>

      <section className="bg-evermont-white" aria-labelledby="transaction-reference-title">
        <div className="mx-auto grid max-w-7xl gap-4 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:px-12 lg:py-20">
          <article className="flex flex-col rounded-3xl border border-evermont-border bg-evermont-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Explorer reference</p>
            <h2 id="transaction-reference-title" className="mt-3 font-serif text-2xl text-evermont-dark sm:text-3xl">Project-provided deployment transaction</h2>
            <p className="mt-4 break-all rounded-xl bg-evermont-light p-3 font-mono text-sm leading-6 text-evermont-muted">{DEPLOYMENT_TX}</p>
            <a href={DEPLOYMENT_URL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">Open transaction on BaseScan<ExternalLink className="size-4" aria-hidden="true" /></a>
            <p className="mt-4 text-sm leading-7 text-evermont-muted">{transactionStatus(snapshot)} BaseScan reports an internal CREATE2 contract creation for this transaction. The standard receipt’s direct contractAddress field may be empty when a contract is created within an account-abstraction operation.</p>
          </article>
          <article className="rounded-3xl border border-evermont-border bg-evermont-light p-6 shadow-sm sm:p-8" aria-labelledby="audit-status-title">
            <div className="flex items-start gap-4"><span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-evermont-white text-evermont-blue" aria-hidden="true"><AlertTriangle className="size-5" /></span><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Contract transparency</p><h2 id="audit-status-title" className="mt-3 font-serif text-2xl text-evermont-dark sm:text-3xl">An independent security audit has not been verified.</h2><p className="mt-4 text-sm leading-7 text-evermont-muted">BaseScan identifies a TaxLaunchToken implementation and reports no contract security audit submitted. No independent ABI or smart-contract security review is claimed here.</p></div></div>
          </article>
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
              <p className="mt-4 border-t border-evermont-white/15 pt-4 text-xs leading-5 text-evermont-white/65">On-chain source: Base public RPC. Market source: CoinGecko GeckoTerminal, with DexScreener as a secondary source if available. Explorer: BaseScan.</p>
            </div>
          </div>
        </div>
      </section>
      </main>
    </PublicChrome>
  )
}

export default DigitalAssetsPage
