import React from 'react'
import useSWR from 'swr'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RefreshCw } from 'lucide-react'

type PricePoint = { timestamp: number; priceUsd: number; volumeUsd: number }
type MarketSnapshot = {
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

const ranges = ['1D', '7D', '30D', '90D', '1Y', 'ALL'] as const
type ChartRange = (typeof ranges)[number]

const fetchMarket = async (url: string): Promise<MarketSnapshot> => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Market data request failed.')
  return response.json() as Promise<MarketSnapshot>
}

const formatUsd = (value: number | null, compact = false) => {
  if (value === null || !Number.isFinite(value)) return 'Not reported'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: compact ? 'compact' : 'standard',
    maximumSignificantDigits: value > 0 && value < 0.01 ? 7 : 5,
  }).format(value)
}

const formatDate = (timestamp: number) => new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
}).format(new Date(timestamp * 1000))

const formatCheckedAt = (value: string) => new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
}).format(new Date(value))

const Stat: React.FC<{ label: string; value: string; detail?: string }> = ({ label, value, detail }) => (
  <div className="rounded-2xl border border-evermont-border bg-evermont-white p-5 shadow-sm">
    <dt className="text-[11px] font-semibold uppercase tracking-[0.15em] text-evermont-muted">{label}</dt>
    <dd className="mt-3 break-words text-xl font-semibold tabular-nums text-evermont-dark">{value}</dd>
    {detail && <p className="mt-2 text-xs leading-5 text-evermont-muted">{detail}</p>}
  </div>
)

export const DigitalAssetMarket: React.FC<{ verifiedSupply: string | null }> = ({ verifiedSupply }) => {
  const [range, setRange] = React.useState<ChartRange>('1D')
  const endpoint = `/api/digital-asset-market?range=${range}`
  const { data, error, isLoading, mutate } = useSWR<MarketSnapshot>(endpoint, fetchMarket, {
    refreshInterval: 60_000,
    revalidateOnFocus: true,
    keepPreviousData: true,
  })
  const hasData = Boolean(data?.available)
  const checkedAt = data?.checkedAt && !Number.isNaN(Date.parse(data.checkedAt)) ? formatCheckedAt(data.checkedAt) : null
  const hasChart = Boolean(data?.chart && data.chart.length >= 2)
  const change = data?.change24h
  const volumeDetail = data?.volume24hUsd === 0 ? 'No 24-hour trading volume reported.' : undefined
  const supplyValue = verifiedSupply ? `${verifiedSupply} EVERMONT` : 'On-chain read unavailable'

  return (
    <section className="bg-evermont-light" aria-labelledby="market-data-title">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Market information · Base</p><h2 id="market-data-title" className="mt-3 font-serif text-3xl text-evermont-dark sm:text-4xl">Public market data</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-evermont-muted">Figures are supplied by third-party market-data providers and are not a quote, valuation, recommendation or indication of bank-held funds.</p></div>
          <button type="button" onClick={() => void mutate()} disabled={isLoading} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-evermont-blue bg-evermont-white px-5 py-2 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-dark hover:text-evermont-white disabled:opacity-60"><RefreshCw className="size-4" aria-hidden="true" />Retry</button>
        </div>

        {isLoading && !data ? (
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading market data">
            {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl border border-evermont-border bg-evermont-white" />)}
          </div>
        ) : error || !hasData ? (
          <div className="mt-8 rounded-3xl border border-evermont-border bg-evermont-white p-6 shadow-sm" role="status" aria-live="polite">
            <p className="font-semibold text-evermont-dark">Market data is temporarily unavailable.</p>
            <p className="mt-2 text-sm leading-6 text-evermont-muted">No reliable provider response is available for this token right now. No price or historical points are estimated.</p>
          </div>
        ) : data ? (
          <>
            <dl className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Stat label="Price (USD)" value={formatUsd(data.priceUsd)} detail="Last indexed pool price; not an executable quote." />
              <Stat label="24-hour change" value={change == null ? 'Not reported' : `${change > 0 ? '+' : ''}${change.toFixed(2)}%`} />
              <Stat label="Market capitalization" value={formatUsd(data.marketCapUsd)} detail="Provider has not reported a market-cap figure." />
              <Stat label="Fully diluted valuation" value={formatUsd(data.fdvUsd)} />
              <Stat label="24-hour volume" value={formatUsd(data.volume24hUsd)} detail={volumeDetail} />
              <Stat label="Total supply" value={supplyValue} detail="Read from the token contract on Base when available." />
            </dl>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Stat label="Reported pool reserve" value={formatUsd(data.poolReserveUsd)} detail="Provider-reported pool reserve; not a promise of available liquidity." />
              <Stat label="Market source" value={data.source ?? 'Unavailable'} detail={data.pairName ? `${data.pairName} · Base` : 'No indexed trading pair reported.'} />
            </div>

            <div className="mt-4 rounded-3xl border border-evermont-border bg-evermont-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div><h3 className="font-serif text-2xl text-evermont-dark">Historical price</h3><p className="mt-2 text-sm leading-6 text-evermont-muted">Only provider-returned observations are plotted. Missing intervals are not interpolated or fabricated.</p></div>
                <div className="flex flex-wrap gap-1 rounded-full border border-evermont-border bg-evermont-light p-1" role="group" aria-label="Historical price range">
                  {ranges.map((item) => <button key={item} type="button" aria-pressed={range === item} onClick={() => setRange(item)} className={`min-h-9 min-w-10 rounded-full px-3 text-xs font-semibold transition ${range === item ? 'bg-evermont-dark text-evermont-white' : 'text-evermont-muted hover:bg-evermont-white hover:text-evermont-dark'}`}>{item}</button>)}
                </div>
              </div>
              {hasChart ? (
                <div className="mt-6 h-72 w-full" role="img" aria-label={`EVERMONT USD price history over ${range}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.chart} margin={{ top: 12, right: 8, left: 8, bottom: 0 }}>
                      <CartesianGrid stroke="var(--evermont-border)" strokeDasharray="3 4" vertical={false} />
                      <XAxis dataKey="timestamp" tickFormatter={formatDate} minTickGap={24} tick={{ fill: 'var(--evermont-muted)', fontSize: 11 }} axisLine={{ stroke: 'var(--evermont-border)' }} tickLine={false} />
                      <YAxis dataKey="priceUsd" domain={['auto', 'auto']} width={88} tickFormatter={(value: number) => formatUsd(value)} tick={{ fill: 'var(--evermont-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip labelFormatter={(value) => typeof value === 'number' ? `${formatDate(value)} UTC` : value} formatter={(value) => [formatUsd(Number(value)), 'Price']} contentStyle={{ background: 'var(--evermont-white)', border: '1px solid var(--evermont-border)', borderRadius: 12, color: 'var(--evermont-navy)' }} />
                      <Area type="monotone" dataKey="priceUsd" stroke="var(--evermont-royal)" strokeWidth={2} fill="var(--evermont-royal)" fillOpacity={0.12} activeDot={{ r: 4 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-evermont-border bg-evermont-light/50 px-6 text-center" role="status" aria-live="polite">
                  <p className="font-semibold text-evermont-dark">Historical data is unavailable for this range.</p>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-evermont-muted">The provider has returned fewer than two genuine observations. Select another range or retry; no sample chart is shown.</p>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2 text-xs leading-5 text-evermont-muted sm:flex-row sm:flex-wrap sm:justify-between">
              <p>Source: {data.source}. Updated: {checkedAt ? `${checkedAt} UTC` : 'time unavailable'}.</p>
              <p>{data.latestCandleAt ? `Latest indexed candle: ${formatCheckedAt(data.latestCandleAt)} UTC.` : 'Latest candle time unavailable.'}</p>
              {data.pairAddress && <a className="font-semibold text-evermont-blue underline underline-offset-4" href={`https://www.geckoterminal.com/base/pools/${data.pairAddress}`} target="_blank" rel="noopener noreferrer">Open reported pool</a>}
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}
