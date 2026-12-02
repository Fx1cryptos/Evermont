import React from 'react'
import { Link } from 'react-router-dom'
import useSWR from 'swr'
import { AlertTriangle, ArrowUpRight, ExternalLink, ShieldCheck } from 'lucide-react'
import { PageMeta } from '@/components/PageMeta'
import { PublicChrome } from '@/components/PublicChrome'
import { pageByPath } from '@/content/publicPages'

const CONTRACT = '0x302822C1d64b4163b2AC2D27b52aec372498cCCC'
const DEPLOYMENT_TX = '0xb62a7b8c5063a9e9e6d1bbf1420bfe88febcb3c1397e8e2e6e88c18ee905354b'
const PROJECT_WALLET = '0x44654c8F41a73514c205f67D643Ee7B4eA698364'
const CONTRACT_URL = `https://basescan.org/address/${CONTRACT}`
const DEPLOYMENT_URL = `https://basescan.org/tx/${DEPLOYMENT_TX}`
const WALLET_URL = `https://basescan.org/address/${PROJECT_WALLET}`

 type MarketSnapshot = {
  checkedAt: string
  totalSupply: string | null
  decimals: number | null
  priceUsd: number | null
  marketCapUsd: number | null
  fdvUsd: number | null
  pairVolume24hUsd: number | null
  pairLiquidityUsd: number | null
  marketPairUrl: string | null
  marketSource: string
}

const fetchSnapshot = async (url: string): Promise<MarketSnapshot> => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Market data is unavailable')
  return response.json() as Promise<MarketSnapshot>
}

const formatUsd = (value: number | null | undefined) => value == null
  ? 'Data unavailable'
  : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: 6 }).format(value)

const formatCheckedAt = (value?: string) => {
  if (!value) return 'Update time unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Update time unavailable'
  return `${new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`
}

const Metric: React.FC<{ label: string; value: string; source?: string }> = ({ label, value, source }) => (
  <article className="min-h-32 border border-slate-200 bg-white p-5 sm:p-6">
    <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">{label}</h2>
    <p className="mt-4 break-words font-serif text-2xl text-[#111B32] sm:text-3xl">{value}</p>
    {source && <p className="mt-2 text-xs text-slate-500">Source: {source}</p>}
  </article>
)

const ExplorerLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-[#0504AA] underline-offset-4 hover:underline">{children}<ExternalLink className="size-4" aria-hidden="true" /></a>
)

const seo = pageByPath('/digital-assets')!

export const DigitalAssetsPage: React.FC = () => {
  const { data, error, isLoading } = useSWR<MarketSnapshot>('/api/digital-assets', fetchSnapshot, { refreshInterval: 60_000, revalidateOnFocus: false, keepPreviousData: true })
  const snapshot = error ? undefined : data
  const unavailable = isLoading && !data ? 'Checking source…' : 'Data unavailable'

  return (
    <PublicChrome>
      <PageMeta title={seo.title} description={seo.description} path={seo.path} image={seo.image} jsonLd />
      <main id="main">
        <section className="relative isolate overflow-hidden bg-[#10182B] text-white" aria-labelledby="digital-assets-title">
          <img src="/images/banners/wealth.webp" alt="" aria-hidden="true" loading="eager" decoding="async" className="absolute inset-0 -z-20 size-full object-cover opacity-35" />
          <div className="absolute inset-0 -z-10 bg-[#10182B]/75" aria-hidden="true" />
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#E3C978]">Base · Digital Asset Information</p>
            <h1 id="digital-assets-title" className="mt-4 max-w-3xl font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">EVERMONT Crypto</h1>
            <p className="mt-4 text-sm font-semibold uppercase tracking-[0.16em] text-white/80">Powering the Future of Private Wealth.</p>
            <p className="mt-6 max-w-3xl text-base leading-8 text-white/80">EVERMONT is a premium digital asset built on the Base blockchain, created to advance the vision of EVERMONT’s exclusive private wealth membership ecosystem. Designed around integrity, innovation and long-term growth, the token aims to support future membership initiatives, exclusive digital opportunities, member benefits and strategic digital asset programs for eligible members.</p>
            <p className="mt-5 max-w-3xl text-sm leading-7 text-white/70">This page describes a digital asset, not company equity or shares. It is not a bank deposit, guaranteed investment, offer or promise of returns. Membership benefits and future programs are not guaranteed or represented as currently available.</p>
          </div>
        </section>

        <section className="bg-[#F7F8FA]" aria-labelledby="market-dashboard-title">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Market information</p><h2 id="market-dashboard-title" className="mt-2 font-serif text-3xl text-[#111B32] sm:text-4xl">A sourced view of available data.</h2></div><p className="text-xs text-slate-500" aria-live="polite">Last checked: {formatCheckedAt(snapshot?.checkedAt)}</p></div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="Token price" value={snapshot ? formatUsd(snapshot.priceUsd) : unavailable} source="DexScreener" />
              <Metric label="Market capitalization" value={snapshot ? formatUsd(snapshot.marketCapUsd) : unavailable} source="DexScreener" />
              <Metric label="Fully diluted valuation" value={snapshot ? formatUsd(snapshot.fdvUsd) : unavailable} source="DexScreener" />
              <Metric label="24-hour pair volume" value={snapshot ? formatUsd(snapshot.pairVolume24hUsd) : unavailable} source="DexScreener" />
              <Metric label="Current total supply" value={snapshot?.totalSupply ? `${snapshot.totalSupply} EVERMONT` : unavailable} source="Base public RPC · totalSupply()" />
              <Metric label="Available / circulating supply" value="Data unavailable" source="No verified circulating-supply source" />
              <Metric label="Holder count" value="Data unavailable" source="No verified holder indexer connected" />
              <Metric label="Token distribution" value="Data unavailable" source="No verified distribution source" />
            </div>
            <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
              <section className="border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="price-history-title">
                <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#8D6A13]" aria-hidden="true" /><div><h3 id="price-history-title" className="font-serif text-2xl text-[#111B32]">Historical price performance</h3><p className="mt-3 text-sm leading-7 text-slate-600">Data unavailable. No verified historical price series is currently connected for 24-hour, 7-day, 30-day or all-time views. No chart values are estimated or fabricated.</p></div></div>
              </section>
              <section className="border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="on-chain-activity-title">
                <h3 id="on-chain-activity-title" className="font-serif text-2xl text-[#111B32]">On-chain record</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">BaseScan shows the supplied deployment transaction as successful and creating the listed contract. This is a deployment record, not evidence of ongoing trading activity.</p>
                <ExplorerLink href={DEPLOYMENT_URL}>View deployment transaction</ExplorerLink>
                {snapshot?.marketPairUrl && <p className="mt-4"><ExplorerLink href={snapshot.marketPairUrl}>View market-pair source</ExplorerLink></p>}
              </section>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">Market figures are shown only when returned by the named data source. An unavailable value does not imply zero value or activity.</p>
          </div>
        </section>

        <section className="bg-white" aria-labelledby="token-details-title">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr] lg:gap-16">
              <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">Network details</p><h2 id="token-details-title" className="mt-3 font-serif text-3xl text-[#111B32] sm:text-4xl">Project information and explorer links.</h2><p className="mt-4 text-sm leading-7 text-slate-600">The identifiers below are provided by the project or visible on BaseScan. A listed address is not an endorsement or safety assessment.</p></div>
              <dl className="divide-y divide-slate-200 border-y border-slate-200">
                <div className="grid gap-2 py-4 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-[#111B32]">Blockchain</dt><dd className="text-sm text-slate-600">Base</dd></div>
                <div className="grid gap-2 py-4 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-[#111B32]">Token name</dt><dd className="text-sm text-slate-600">EVERMONT</dd></div>
                <div className="grid gap-2 py-4 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-[#111B32]">Base Name Service name</dt><dd className="break-all text-sm text-slate-600">evermont.base.eth <span className="text-xs text-slate-500">(project-provided)</span></dd></div>
                <div className="grid gap-2 py-4 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-[#111B32]">Contract address</dt><dd className="break-all text-sm text-slate-600">{CONTRACT}<div className="mt-2"><ExplorerLink href={CONTRACT_URL}>Open contract on BaseScan</ExplorerLink></div></dd></div>
                <div className="grid gap-2 py-4 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-[#111B32]">Deployment transaction</dt><dd className="break-all text-sm text-slate-600">{DEPLOYMENT_TX}<div className="mt-2"><ExplorerLink href={DEPLOYMENT_URL}>Open transaction on BaseScan</ExplorerLink></div></dd></div>
                <div className="grid gap-2 py-4 sm:grid-cols-[190px_1fr]"><dt className="text-sm font-semibold text-[#111B32]">Project wallet</dt><dd className="break-all text-sm text-slate-600">{PROJECT_WALLET}<div className="mt-1 text-xs text-slate-500">Project-provided address; ownership is not independently verified.</div><div className="mt-2"><ExplorerLink href={WALLET_URL}>Open address on BaseScan</ExplorerLink></div></dd></div>
              </dl>
            </div>
            <aside className="mt-10 flex gap-3 border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950" aria-label="Contract source and audit note"><ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><p>BaseScan lists the contract address and successful deployment transaction. The source code is not verified on BaseScan, and BaseScan reports no audit submitted. This page does not certify the contract, token safety or investment merit.</p></aside>
          </div>
        </section>
        <section className="border-t border-slate-200 bg-[#F8F6F0]">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-12 sm:px-8 lg:px-12"><h2 className="font-serif text-2xl text-[#111B32]">Digital asset risk notice</h2><p className="max-w-4xl text-sm leading-7 text-slate-600">Digital assets can be volatile and may lose value. The EVERMONT token is not company equity, shares, a bank deposit or a guaranteed-return product. This information is not financial, investment, legal or tax advice and is not an offer to buy or sell. Do your own research and consult qualified professionals. No purchase, trading or custody service is represented as available here.</p><p className="text-xs text-slate-500">Data sources: Base public RPC for current contract supply; DexScreener for market-pair data; BaseScan for contract and deployment references. <span aria-live="polite">{snapshot?.checkedAt ? `Data checked ${formatCheckedAt(snapshot.checkedAt)}.` : isLoading ? 'Checking data sources.' : error ? 'A source could not be reached.' : 'Source update time unavailable.'}</span></p><Link to="/contact" className="inline-flex items-center gap-2 text-sm font-semibold text-[#0504AA] hover:underline">Contact EVERMONT <ArrowUpRight className="size-4" aria-hidden="true" /></Link></div>
        </section>
      </main>
    </PublicChrome>
  )
}

export default DigitalAssetsPage
