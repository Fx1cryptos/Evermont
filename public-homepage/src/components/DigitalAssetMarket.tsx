import React from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AreaChart as AreaChartIcon, ArrowUpRight, RefreshCw } from 'lucide-react'
import { marketRanges, useEvermontMarket, type MarketRange } from '@/hooks/useEvermontMarket'
import { formatMarketDate, formatMarketTimestamp, formatPercent, formatUsd } from '@/utils/marketFormatting'

const rangeDescriptions: Record<MarketRange, string> = {
  '1D': '24-hour price history',
  '7D': '7-day price history',
  '30D': '30-day price history',
  '90D': '90-day price history',
  '1Y': '1-year price history',
}

const Stat: React.FC<{ label: string; value: string; tone?: 'neutral' | 'positive' | 'negative' }> = ({ label, value, tone = 'neutral' }) => {
  const toneClass = tone === 'positive' ? 'text-evermont-blue' : 'text-evermont-dark'
  return (
    <div className="border-l border-evermont-border pl-4">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.15em] text-evermont-muted">{label}</dt>
      <dd className={`mt-1.5 break-words text-lg font-semibold tabular-nums sm:text-xl ${toneClass}`}>{value}</dd>
    </div>
  )
}

export const DigitalAssetMarket: React.FC<{ verifiedSupply: string | null }> = ({ verifiedSupply }) => {
  const [range, setRange] = React.useState<MarketRange>('1D')
  const { data, error, isLoading, mutate } = useEvermontMarket(range)
  const available = Boolean(data?.available) && !error
  const chart = data?.chart ?? []
  const hasChart = available && chart.length >= 2
  const change = data?.change24h ?? null
  const sourceCheckedAt = formatMarketTimestamp(data?.checkedAt)
  const activeRange = marketRanges.find((item) => item.id === range) ?? marketRanges[0]
  const marketStats = data ? [
    { label: 'Price', value: formatUsd(data.priceUsd) },
    { label: '24h change', value: formatPercent(data.change24h), tone: change == null ? 'neutral' as const : change > 0 ? 'positive' as const : change < 0 ? 'negative' as const : 'neutral' as const },
    { label: '24h volume', value: formatUsd(data.volume24hUsd, { compact: true }) },
    { label: 'Market cap', value: formatUsd(data.marketCapUsd, { compact: true }) },
    { label: 'Fully diluted valuation', value: formatUsd(data.fdvUsd, { compact: true }) },
    { label: 'Total supply', value: verifiedSupply ? `${verifiedSupply} EVERMONT` : 'On-chain read unavailable' },
  ] : []

  return (
    <section id="market" className="scroll-mt-24 bg-evermont-white" aria-labelledby="market-data-title">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">$EVERMONT market</p>
            <h2 id="market-data-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl lg:text-5xl">Price and historical data, with the source in view.</h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-evermont-muted sm:text-base">Public market observations for the exact Base contract are supplied by third-party aggregators. Missing data is shown as unavailable and is never estimated.</p>
          </div>
          <a href="https://www.geckoterminal.com/base/tokens/0x302822c1d64b4163b2ac2d27b52aec372498cccc" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full border border-evermont-border px-5 py-2.5 text-sm font-semibold text-evermont-blue transition hover:border-evermont-blue lg:self-auto">
            Verify token on GeckoTerminal
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-10 overflow-hidden rounded-[2rem] border border-evermont-border bg-evermont-white shadow-sm">
          <div className="flex flex-col gap-5 border-b border-evermont-border bg-evermont-light/60 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><AreaChartIcon className="size-4" /></span>
              <div>
                <p className="font-serif text-xl text-evermont-dark"><span className="text-evermont-blue">$</span>EVERMONT / USD</p>
                <p className="text-xs text-evermont-muted">Base Mainnet · contract 0x3028…cCCC</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1 rounded-full border border-evermont-border bg-evermont-white p-1" role="group" aria-label="Historical price range">
              {marketRanges.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={range === item.id}
                  aria-label={item.description}
                  onClick={() => setRange(item.id)}
                  className={`min-h-9 min-w-11 rounded-full px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 ${range === item.id ? 'bg-evermont-dark text-evermont-white' : 'text-evermont-muted hover:bg-evermont-light hover:text-evermont-dark'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {isLoading && !data ? (
            <div className="grid gap-5 p-5 sm:p-7" role="status" aria-label="Loading market data">
              <div className="grid gap-5 sm:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-16 animate-pulse rounded-xl bg-evermont-light" />)}</div>
              <div className="h-72 animate-pulse rounded-2xl bg-evermont-light" />
              <span className="sr-only">Checking verified market sources…</span>
            </div>
          ) : error || !data ? (
            <div className="p-5 sm:p-7">
              <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-evermont-border bg-evermont-light/50 px-6 py-10 text-center" role="status" aria-live="polite">
                <span className="flex size-12 items-center justify-center rounded-full bg-evermont-white text-evermont-muted" aria-hidden="true"><AreaChartIcon className="size-5" /></span>
                <p className="mt-4 font-serif text-2xl text-evermont-dark">Market data is temporarily unavailable.</p>
                <p className="mt-2 max-w-xl text-sm leading-6 text-evermont-muted">The market-data request could not be completed. No price, volume, percentage change or historical points are estimated.</p>
                <button type="button" onClick={() => void mutate()} disabled={isLoading} className="mt-6 inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-evermont-blue px-5 py-2 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-dark hover:text-evermont-white disabled:opacity-60">
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry market data
                </button>
              </div>
            </div>
          ) : !available ? (
            <div className="p-5 sm:p-7">
              <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-evermont-border bg-evermont-light/50 px-6 py-10 text-center" role="status" aria-live="polite">
                <span className="flex size-12 items-center justify-center rounded-full bg-evermont-white text-evermont-muted" aria-hidden="true"><AreaChartIcon className="size-5" /></span>
                <p className="mt-4 font-serif text-2xl text-evermont-dark">No verified market data is available for $EVERMONT.</p>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-evermont-muted">GeckoTerminal API v2 (CoinGecko) and DexScreener API were checked against the exact Base contract. No indexed trading pool currently returns a price or historical candles, so no chart is shown.</p>
                <p className="mt-4 rounded-full bg-evermont-white px-4 py-1.5 text-xs text-evermont-muted">Active range: {activeRange.label} · Last checked: {sourceCheckedAt}</p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <button type="button" onClick={() => void mutate()} disabled={isLoading} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-evermont-blue px-5 py-2 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-dark hover:text-evermont-white disabled:opacity-60">
                    <RefreshCw className={`size-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    {isLoading ? 'Checking…' : 'Check again'}
                  </button>
                  <a href="https://basescan.org/token/0x302822C1d64b4163b2AC2D27b52aec372498cCCC" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-evermont-dark px-5 py-2 text-sm font-semibold text-evermont-white transition hover:bg-evermont-blue">
                    View contract on BaseScan
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-5 px-5 py-6 sm:grid-cols-2 sm:px-7 lg:grid-cols-3">
                {marketStats.map((stat) => <Stat key={stat.label} label={stat.label} value={stat.value} tone={stat.tone} />)}
              </div>
              <div className="border-t border-evermont-border px-5 pb-7 pt-6 sm:px-7">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 className="font-serif text-2xl text-evermont-dark">{activeRange.description}</h3>
                    <p className="mt-1 text-sm leading-6 text-evermont-muted">Only provider-returned observations are plotted. Gaps are not interpolated or filled.</p>
                  </div>
                  <p className="text-xs text-evermont-muted">Updated {sourceCheckedAt}</p>
                </div>
                {hasChart ? (
                  <div className="mt-6 h-80 w-full" role="img" aria-label={`$EVERMONT USD ${rangeDescriptions[range]} from ${data.source ?? 'a third-party provider'}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chart} margin={{ top: 12, right: 8, left: 4, bottom: 0 }}>
                        <defs>
                          <linearGradient id="evermont-price-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--evermont-royal)" stopOpacity={0.22} />
                            <stop offset="100%" stopColor="var(--evermont-royal)" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="var(--evermont-border)" strokeDasharray="3 4" vertical={false} />
                        <XAxis dataKey="timestamp" tickFormatter={formatMarketDate} minTickGap={28} tick={{ fill: 'var(--evermont-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--evermont-border)' }} tickLine={false} />
                        <YAxis dataKey="priceUsd" domain={['auto', 'auto']} width={92} tickFormatter={(value: number) => formatUsd(value)} tick={{ fill: 'var(--evermont-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          labelFormatter={(value) => typeof value === 'number' ? `${formatMarketDate(value)} UTC` : value}
                          formatter={(value) => [formatUsd(Number(value)), 'Price']}
                          contentStyle={{ background: 'var(--evermont-white)', border: '1px solid var(--evermont-border)', borderRadius: 14, color: 'var(--evermont-navy)' }}
                        />
                        <Area type="monotone" dataKey="priceUsd" stroke="var(--evermont-royal)" strokeWidth={2.25} fill="url(#evermont-price-fill)" activeDot={{ r: 4 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="mt-6 flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-evermont-border bg-evermont-light/50 px-6 text-center" role="status" aria-live="polite">
                    <p className="font-serif text-2xl text-evermont-dark">Historical data is unavailable for this range.</p>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-evermont-muted">The provider returned fewer than two genuine observations. Select another range or check again later; no sample chart is shown.</p>
                  </div>
                )}
                <div className="mt-6 flex flex-col gap-2 border-t border-evermont-border pt-4 text-xs leading-5 text-evermont-muted sm:flex-row sm:flex-wrap sm:justify-between">
                  <p>Source: {data.source ?? 'Unavailable'}. Checked {sourceCheckedAt}.</p>
                  <p>{data.latestCandleAt ? `Latest observation: ${formatMarketTimestamp(data.latestCandleAt)}.` : 'Latest observation time unavailable.'}</p>
                  {data.pairAddress && (
                    <a className="font-semibold text-evermont-blue underline underline-offset-4" href={`https://www.geckoterminal.com/base/pools/${data.pairAddress}`} target="_blank" rel="noopener noreferrer">Open reported pool</a>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <p className="mt-5 max-w-4xl text-xs leading-5 text-evermont-muted">Market information is provided “as is” for general information only. It is not a quote, valuation, recommendation or indication of bank-held funds, and it does not guarantee liquidity or value. GeckoTerminal API v2 (CoinGecko) is the primary provider; DexScreener API is used as a secondary source when available.</p>
      </div>
    </section>
  )
}
