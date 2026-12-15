import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  createChart,
  type MouseEventParams,
  type Time,
} from 'lightweight-charts'
import { Search, RotateCw } from 'lucide-react'
import {
  chartEndpoint,
  latestMarketObservation,
  marketBars,
  marketSourceUrl,
  marketTimeframes,
  publicAssets,
  type MarketBar,
  type MarketTimeframe,
  type PublicAsset,
} from '@/digital/publicMarket'

type Candle = Omit<MarketBar, 'time' | 'volume'> & { time: Time }
const usd = (value: number, digits = 2) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: digits, minimumFractionDigits: digits })
const dateTime = (seconds: number) => new Date(seconds * 1000).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC'

export const DigitalAssetMarketChart: React.FC = () => {
  const [selectedId, setSelectedId] = useState<PublicAsset['id']>('bitcoin')
  const [timeframe, setTimeframe] = useState<MarketTimeframe>('1D')
  const [bars, setBars] = useState<MarketBar[]>([])
  const [dataAsOf, setDataAsOf] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [requestKey, setRequestKey] = useState('')
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)
  const [hoveredBar, setHoveredBar] = useState<MarketBar | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const asset = publicAssets.find((item) => item.id === selectedId) ?? publicAssets[0]
  const filteredAssets = useMemo(() => publicAssets.filter((item) => `${item.name} ${item.symbol}`.toLowerCase().includes(search.toLowerCase())), [search])
  const queryKey = `${selectedId}:${timeframe}`
  const currentStatus = requestKey === queryKey ? status : 'loading'
  const currentBar = currentStatus === 'ready' ? (hoveredBar ?? bars[bars.length - 1] ?? null) : null
  const performance = currentStatus === 'ready' && bars.length > 1 ? ((bars[bars.length - 1].close - bars[0].open) / bars[0].open) * 100 : null

  useEffect(() => {
    const controller = new AbortController()
    setRequestKey(`${asset.id}:${timeframe}`)
    setStatus('loading')
    setError('')
    setBars([])
    setDataAsOf(null)
    setHoveredBar(null)
    fetch(chartEndpoint(asset, timeframe), {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
    }).then(async (response) => {
      if (response.status === 429) throw new Error('The data provider is rate-limiting requests. Wait a moment before refreshing.')
      if (!response.ok) throw new Error('Market history is temporarily unavailable from the data provider.')
      const payload: unknown = await response.json()
      return { bars: marketBars(payload, timeframe), asOf: latestMarketObservation(payload) }
    }).then((result) => {
      if (!controller.signal.aborted) {
        setBars(result.bars)
        setDataAsOf(result.asOf)
        setStatus('ready')
      }
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : 'Market history is temporarily unavailable. Please try again later.')
        setStatus('error')
      }
    })
    return () => controller.abort()
  }, [asset, timeframe, refreshCount])

  useEffect(() => {
    const container = containerRef.current
    if (!container || status !== 'ready' || bars.length === 0) return
    const chart = createChart(container, {
      width: container.clientWidth,
      height: 390,
      layout: { background: { type: ColorType.Solid, color: '#07142D' }, textColor: '#D5DCE8', attributionLogo: true },
      grid: { vertLines: { color: '#142541' }, horzLines: { color: '#142541' } },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: '#C9A227', width: 1, style: 2, labelBackgroundColor: '#C9A227' }, horzLine: { color: '#C9A227', width: 1, style: 2, labelBackgroundColor: '#C9A227' } },
      rightPriceScale: { borderColor: '#263752', scaleMargins: { top: 0.12, bottom: 0.3 } },
      timeScale: { borderColor: '#263752', timeVisible: true, secondsVisible: false, rightOffset: 4 },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      localization: { priceFormatter: (price: number) => usd(price, price < 1 ? 5 : 2) },
    })
    const priceSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#C9A227', downColor: '#8290A7', borderUpColor: '#C9A227', borderDownColor: '#8290A7', wickUpColor: '#C9A227', wickDownColor: '#8290A7',
    })
    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' }, priceScaleId: 'volume',
      lastValueVisible: false, priceLineVisible: false,
    })
    volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.78, bottom: 0.02 }, visible: false })
    const candleData: Candle[] = bars.map(({ time, open, high, low, close }) => ({ time: time as Time, open, high, low, close }))
    priceSeries.setData(candleData)
    volumeSeries.setData(bars.map((bar) => ({ time: bar.time as Time, value: bar.volume, color: bar.close >= bar.open ? '#806C30' : '#34445C' })))
    chart.timeScale().fitContent()
    const resizeObserver = new ResizeObserver(([entry]) => {
      if (entry) chart.applyOptions({ width: Math.floor(entry.contentRect.width) })
    })
    resizeObserver.observe(container)
    const onCrosshairMove = (event: MouseEventParams<Time>) => {
      const datum = event.seriesData.get(priceSeries)
      if (datum && 'open' in datum) {
        const candle = datum as Candle
        const matching = bars.find((bar) => bar.time === Number(candle.time))
        setHoveredBar(matching ?? null)
      } else {
        setHoveredBar(null)
      }
    }
    chart.subscribeCrosshairMove(onCrosshairMove)
    return () => {
      resizeObserver.disconnect()
      chart.unsubscribeCrosshairMove(onCrosshairMove)
      chart.remove()
    }
  }, [bars, status])

  return (
    <section aria-labelledby="market-chart-title" className="mt-14 overflow-hidden rounded-3xl border border-[#243450] bg-[#07142D] text-[#F8FAFC] shadow-2xl shadow-[#07142D]/15">
      <div className="flex flex-col gap-6 border-b border-[#263752] p-5 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C9A227]">Market reference · USD</p>
          <h2 id="market-chart-title" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Digital asset markets</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#B7C1D0]">Historical market observations for educational reference. This is not an order or portfolio interface.</p>
        </div>
        <label className="relative block w-full lg:max-w-xs">
          <span className="sr-only">Search digital assets</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8290A7]" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search assets" className="w-full rounded-xl border border-[#34445C] bg-[#0B1A35] py-3 pl-10 pr-3 text-sm text-[#F8FAFC] outline-none placeholder:text-[#8290A7] focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227]" />
        </label>
      </div>

      <div className="grid gap-0 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside aria-label="Asset watchlist" className="border-b border-[#263752] p-4 lg:border-b-0 lg:border-r lg:p-5">
          <div className="flex items-center justify-between px-2 pb-3"><h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-[#B7C1D0]">Watchlist</h3><span className="text-xs text-[#8290A7]">{filteredAssets.length} assets</span></div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {filteredAssets.map((item) => (
              <button key={item.id} type="button" onClick={() => setSelectedId(item.id)} aria-pressed={item.id === selectedId} className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-3 text-left transition-colors ${item.id === selectedId ? 'border-[#C9A227] bg-[#142541]' : 'border-transparent bg-[#0B1A35] hover:border-[#34445C]'}`}>
                <span className="min-w-0"><span className="block text-sm font-semibold">{item.symbol}</span><span className="block truncate text-xs text-[#8290A7]">{item.name}</span></span>
                {item.id === selectedId && <span className="size-2 shrink-0 rounded-full bg-[#C9A227]" aria-hidden="true" />}
              </button>
            ))}
          </div>
          {filteredAssets.length === 0 && <p className="px-2 py-4 text-sm text-[#B7C1D0]">No matching assets.</p>}
          <p className="mt-4 px-2 text-xs leading-5 text-[#8290A7]">Reference assets only. No wallet, order, deposit or withdrawal features.</p>
        </aside>

        <div className="min-w-0 p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm text-[#B7C1D0]">{asset.name} <span className="text-[#8290A7]">· {asset.pair}</span></p>
              {currentBar ? <><p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">{usd(currentBar.close, currentBar.close < 1 ? 5 : 2)}</p><p className={`mt-1 text-sm tabular-nums ${currentBar.close >= currentBar.open ? 'text-[#C9A227]' : 'text-[#B7C1D0]'}`}>Range performance {performance === null ? '—' : `${performance >= 0 ? '+' : ''}${performance.toFixed(2)}%`}</p></> : <p className="mt-2 text-2xl font-semibold">{currentStatus === 'loading' ? 'Loading market history' : 'Market data unavailable'}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Chart timeframe">
              {marketTimeframes.map((range) => <button key={range} type="button" aria-pressed={timeframe === range} onClick={() => setTimeframe(range)} className={`min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors ${timeframe === range ? 'bg-[#C9A227] text-[#07142D]' : 'text-[#B7C1D0] hover:bg-[#142541] hover:text-[#F8FAFC]'}`}>{range}</button>)}
            </div>
          </div>

          <div className="mt-5 flex min-h-7 flex-wrap items-center justify-between gap-2 border-y border-[#263752] py-2 text-xs text-[#B7C1D0]" aria-live="polite">
            {currentBar ? <span>O {usd(currentBar.open, currentBar.open < 1 ? 5 : 2)} <span className="mx-1 text-[#8290A7]">·</span> H {usd(currentBar.high, currentBar.high < 1 ? 5 : 2)} <span className="mx-1 text-[#8290A7]">·</span> L {usd(currentBar.low, currentBar.low < 1 ? 5 : 2)} <span className="mx-1 text-[#8290A7]">·</span> C {usd(currentBar.close, currentBar.close < 1 ? 5 : 2)}</span> : <span>OHLC data unavailable</span>}
            {currentBar && <span>{dateTime(currentBar.time)}</span>}
          </div>

          <div className="relative mt-2 min-h-[390px]" aria-label={`${asset.name} price chart with volume`}>
            <div ref={containerRef} className="h-[390px] w-full" />
            {currentStatus === 'loading' && <div className="absolute inset-0 flex items-center justify-center bg-[#07142D]/90 text-sm text-[#B7C1D0]" role="status">Loading verified provider observations…</div>}
            {currentStatus === 'error' && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#07142D] px-5 text-center" role="alert"><p className="max-w-md text-sm leading-6 text-[#B7C1D0]">{error}</p><button type="button" onClick={() => setRefreshCount((count) => count + 1)} className="inline-flex items-center gap-2 rounded-lg border border-[#34445C] px-4 py-2 text-sm font-semibold hover:border-[#C9A227]"><RotateCw aria-hidden="true" className="size-4" />Try again</button></div>}
          </div>
          <p className="mt-2 text-xs leading-5 text-[#8290A7]">Candles are derived from CoinGecko price observations; volume bars show provider-reported rolling-volume observations. Intervals vary with provider granularity. Scroll or pinch to zoom, drag to pan, and hover for candle details.</p>
          <div className="mt-5 flex flex-col gap-2 border-t border-[#263752] pt-4 text-xs leading-5 text-[#8290A7] sm:flex-row sm:items-start sm:justify-between">
            <p>Source: <a className="text-[#C9A227] underline underline-offset-2 hover:text-[#F8FAFC]" href={marketSourceUrl} target="_blank" rel="noreferrer">CoinGecko</a>. Public market data may be delayed. Last observation: {dataAsOf ? dateTime(Math.floor(dataAsOf / 1000)) : 'unavailable'}.</p>
            <p className="max-w-xl">For information only, not investment advice or a recommendation. Digital assets are volatile; historical performance is not indicative of future results. You may lose some or all of your capital.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
