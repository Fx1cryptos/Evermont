import React, { lazy, Suspense, useState } from 'react'
import useSWR from 'swr'
import { AlertTriangle, Copy, ExternalLink, ShieldCheck } from 'lucide-react'
import { PublicDocument } from '@/components/PageBanner'
import { BrandAssetImage } from '@/components/BrandAssetImage'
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
  <div className="grid gap-2 border-b border-evermont-border py-4 last:border-b-0 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-evermont-dark">{label}</dt><dd className="break-all text-sm leading-6 text-evermont-muted">{value}</dd></div>
)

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
    <PublicDocument path={seo.path} eyebrow="Base Mainnet · digital asset information" title="EVERMONT Digital Assets" lede="A transparent information desk for the EVERMONT token on Base. Review the contract, verified on-chain reads, attributed market data and wallet balance without submitting a transaction." imageAlt="Official EVERMONT Crypto Stock token medallion in blue, gold and white." actions={[{ href: '#token-information', label: 'View token information' }, { href: '/contact', label: 'Contact EVERMONT' }]}>
      <section id="token-information" className="scroll-mt-8 bg-evermont-white" aria-labelledby="token-information-title">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[.7fr_1.3fr] lg:gap-16 lg:px-12 lg:py-20">
          <div className="flex flex-col items-start gap-5">
            <BrandAssetImage asset="cryptoStockLogo" alt="Official EVERMONT Crypto Stock token medallion, in blue and gold." className="w-40 sm:w-48" imageClassName="size-full object-contain" />
            <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Project-provided token</p><h2 id="token-information-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">Contract information</h2><p className="mt-4 text-sm leading-7 text-evermont-muted">On-chain values are read from Base Mainnet. They do not represent a bank balance, market valuation, or recommendation.</p></div>
          </div>
          <div className="border border-evermont-border px-5 sm:px-8">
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

      <section className="bg-evermont-white" aria-labelledby="public-project-wallet-section-title">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
          <h2 id="public-project-wallet-section-title" className="sr-only">EVERMONT public project wallet reference</h2>
          <PublicProjectWallet />
        </div>
      </section>

      <section className="bg-evermont-light" aria-labelledby="wallet-section-title">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[.75fr_1.25fr] lg:px-12 lg:py-20">
          <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Personal wallet connection</p><h2 id="wallet-section-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">Your wallet stays yours.</h2><p className="mt-4 text-sm leading-7 text-evermont-muted">This optional read-only connection displays the selected visitor&apos;s personal wallet address and token balance. It is separate from the EVERMONT Public Wallet shown above. EVERMONT does not receive wallet custody or private keys.</p></div>
          <Suspense fallback={<p role="status" className="border border-evermont-border bg-evermont-white p-6 text-sm text-evermont-muted">Preparing the read-only wallet panel…</p>}><DigitalAssetWallet /></Suspense>
        </div>
      </section>

      <Suspense fallback={<div role="status" aria-live="polite" className="bg-evermont-light px-5 py-16 text-center text-sm text-evermont-muted">Loading attributed market information…</div>}><DigitalAssetMarket verifiedSupply={chainVerified ? snapshot?.totalSupply ?? null : null} /></Suspense>

      <section className="bg-evermont-white" aria-labelledby="transaction-reference-title">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:px-12 lg:py-20">
          <article className="border border-evermont-border p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Explorer reference</p>
            <h2 id="transaction-reference-title" className="mt-3 font-serif text-2xl text-evermont-dark">Project-provided deployment transaction</h2>
            <p className="mt-4 break-all font-mono text-sm leading-6 text-evermont-muted">{DEPLOYMENT_TX}</p>
            <a href={DEPLOYMENT_URL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline underline-offset-4">Open transaction on BaseScan<ExternalLink className="size-4" aria-hidden="true" /></a>
            <p className="mt-4 text-sm leading-7 text-evermont-muted">{transactionStatus(snapshot)} BaseScan reports an internal CREATE2 contract creation for this transaction. The standard receipt’s direct contractAddress field may be empty when a contract is created within an account-abstraction operation.</p>
          </article>
          <article className="border border-evermont-border bg-evermont-light p-6 sm:p-8" aria-labelledby="audit-status-title">
            <div className="flex items-start gap-3"><AlertTriangle className="mt-1 size-5 shrink-0 text-evermont-blue" aria-hidden="true" /><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Contract transparency</p><h2 id="audit-status-title" className="mt-3 font-serif text-2xl text-evermont-dark">An independent security audit has not been verified.</h2><p className="mt-4 text-sm leading-7 text-evermont-muted">BaseScan identifies a TaxLaunchToken implementation and reports no contract security audit submitted. No independent ABI or smart-contract security review is claimed here.</p></div></div>
          </article>
        </div>
      </section>

      <section className="bg-evermont-dark text-evermont-white" aria-labelledby="digital-asset-risk-title">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
          <div className="flex max-w-4xl items-start gap-4"><ShieldCheck className="mt-1 size-5 shrink-0 text-evermont-gold" aria-hidden="true" /><div><h2 id="digital-asset-risk-title" className="font-serif text-2xl">Digital asset risk notice</h2><p className="mt-3 text-sm leading-7 text-evermont-white/80">Digital assets can be volatile and may lose value. On-chain networks can experience outages, congestion or irreversible transaction errors. Pool liquidity may be limited, and smart-contract defects or exploits may result in losses. Wallet security and recovery phrases remain the user’s responsibility. EVERMONT token information is not financial, investment, legal or tax advice and does not guarantee a return or token value.</p><p className="mt-4 text-sm leading-7 text-evermont-white/80">Digital assets are not insured bank deposits. EVERMONT does not represent custody of connected wallets, a token listing, trading support or endorsement by Coinbase.</p><p className="mt-4 text-xs leading-5 text-evermont-white/65">On-chain source: Base public RPC. Market source: CoinGecko GeckoTerminal, with DexScreener as a secondary source if available. Explorer: BaseScan.</p></div></div>
        </div>
      </section>
    </PublicDocument>
  )
}

export default DigitalAssetsPage
