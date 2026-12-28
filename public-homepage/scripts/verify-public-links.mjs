import assert from 'node:assert/strict'

const base = (process.argv[2] || process.env.PUBLIC_SITE_URL || 'https://evermontcredit.online').replace(/\/$/, '')
const CANONICAL_ORIGIN = 'https://evermontcredit.online'
const PORTAL_ORIGIN = 'https://app.evermontcredit.online'
const MALFORMED = /onlinesvg|registersvg|loginsvg/i
const REQUIRED_ROUTES = ['/', '/about', '/digital-assets', '/open-account']

const attr = (tag, name) => {
  const match = tag?.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i'))
  return match?.[1]?.replaceAll('&amp;', '&') ?? null
}

const fetchText = async (url) => {
  const response = await fetch(url, {
    redirect: 'follow',
    headers: { Accept: 'text/html,application/xhtml+xml,application/json,application/xml;q=0.9,*/*;q=0.8' },
    signal: AbortSignal.timeout(30_000),
  })
  assert.equal(response.status, 200, `${url} returned HTTP ${response.status}`)
  return { response, text: await response.text() }
}

const fetchJson = async (url) => {
  const { response, text } = await fetchText(url)
  assert.match(response.headers.get('content-type') ?? '', /application\/json/i, `${url} did not return JSON`)
  return JSON.parse(text)
}

const sitemap = await fetchText(`${base}/sitemap.xml`)
const routes = [...new Set([...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname || '/'))]
for (const route of REQUIRED_ROUTES) assert.ok(routes.includes(route), `Sitemap is missing ${route}`)

const pages = new Map()
const internalLinks = new Set()
const portalPaths = new Set()

for (const route of routes) {
  const url = route === '/' ? `${base}/` : `${base}${route}`
  const { response, text } = await fetchText(url)
  assert.match(response.headers.get('content-type') ?? '', /text\/html/i, `${url} did not return HTML`)
  assert.doesNotMatch(text, MALFORMED, `${url} contains a malformed domain or member path`)
  pages.set(route, text)

  const expectedCanonical = route === '/' ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${route}`
  const canonicalTag = text.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/i)?.[0]
  const ogUrlTag = text.match(/<meta\b[^>]*\bproperty=["']og:url["'][^>]*>/i)?.[0]
  assert.equal(attr(canonicalTag, 'href'), expectedCanonical, `${url} has an unexpected canonical URL`)
  assert.equal(attr(ogUrlTag, 'content'), expectedCanonical, `${url} has an unexpected og:url`)

  for (const match of text.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
    const href = match[1].replaceAll('&amp;', '&')
    if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(href)) continue
    if (href.startsWith(PORTAL_ORIGIN)) {
      const portalPath = new URL(href).pathname
      portalPaths.add(portalPath)
      assert.ok(['/login', '/register'].includes(portalPath), `${url} links to an unexpected member portal path: ${portalPath}`)
      continue
    }
    if (/^https?:\/\//i.test(href)) continue
    if (href.startsWith('/')) {
      const pathname = href.split('#')[0].split('?')[0]
      if (!pathname || pathname.startsWith('/api/') || /\.(svg|png|jpe?g|webp|avif|ico|pdf|xml|json|js|css)$/i.test(pathname)) continue
      internalLinks.add(new URL(pathname, base).href)
    }
  }
}

for (const url of internalLinks) await fetchText(url)

assert.ok(pages.get('/').includes(`${PORTAL_ORIGIN}/login`), 'Homepage is missing the canonical member login URL')
assert.ok(pages.get('/open-account').includes(`${PORTAL_ORIGIN}/register`), 'Membership enquiry page is missing the canonical member registration URL')
assert.deepEqual([...portalPaths].sort(), ['/login', '/register'])

for (const portalPath of ['/login', '/register']) {
  const response = await fetch(`${PORTAL_ORIGIN}${portalPath}`, { redirect: 'follow', signal: AbortSignal.timeout(30_000) })
  assert.equal(response.status, 200, `${PORTAL_ORIGIN}${portalPath} returned HTTP ${response.status}`)
}

const campaign = await fetchJson(`${base}/api/christmas-campaign`)
assert.equal(campaign.authorized, false)
assert.equal(campaign.status, 'proposed')
assert.equal(campaign.publicTerms, undefined)
assert.equal(campaign.startsAt, '2026-12-24T08:00:00.000Z')
assert.equal(campaign.endsAt, '2027-01-10T08:00:00.000Z')

const token = await fetchJson(`${base}/api/digital-assets`)
assert.equal(token.chainId, '0x2105')
assert.equal(token.contractCodePresent, true)
assert.equal(token.tokenName, 'EVERMONT CREDIT UNION')
assert.equal(token.symbol, 'EVERMONT')
assert.equal(token.decimals, 18)
assert.equal(token.totalSupply, '1,000,000,000')
assert.equal(token.contractReadStatus, 'verified')
assert.equal(token.transaction.status, 'success')

const market = await fetchJson(`${base}/api/digital-asset-market?range=1D`)
assert.equal(market.tokenAddress.toLowerCase(), '0x302822c1d64b4163b2ac2d27b52aec372498cccc')
assert.equal(typeof market.available, 'boolean')
if (!market.available) {
  assert.equal(market.priceUsd, null)
  assert.equal(market.change24h, null)
  assert.deepEqual(market.chart, [])
}

console.log(JSON.stringify({
  verifiedBase: base,
  routesChecked: routes.length,
  internalLinksChecked: internalLinks.size,
  memberPortalPaths: [...portalPaths].sort(),
  campaign: { authorized: campaign.authorized, status: campaign.status, startsAt: campaign.startsAt, endsAt: campaign.endsAt },
  contract: { chainId: token.chainId, name: token.tokenName, symbol: token.symbol, decimals: token.decimals, totalSupply: token.totalSupply, status: token.contractReadStatus },
  market: { available: market.available, source: market.source, note: market.note },
}, null, 2))
