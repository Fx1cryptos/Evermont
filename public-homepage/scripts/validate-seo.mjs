import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.resolve(process.argv[2] || path.join(root, 'dist'))
const ORIGIN = 'https://evermontcredit.online'
const PORTAL_ORIGIN = 'https://app.evermontcredit.online'
const REQUIRED_ROUTES = ['/', '/about', '/digital-assets', '/open-account', '/mortgages', '/how-it-works', '/faq', '/services', '/contact', '/security']
const PRIVATE_ROUTES = ['/admin', '/login', '/sign-in', '/register', '/signup', '/forgot-password', '/reset-password', '/dashboard', '/accounts', '/account', '/activation', '/transactions', '/profile', '/settings']
const SPA_ROUTES = new Set(['/login', '/sign-in', '/register', '/signup', '/forgot-password', '/reset-password', '/admin'])
const LEGACY_REDIRECTS = ['/open-checking', '/banking/private-checking', '/banking/private-savings', '/banking/credit-card', '/banking/retirement-401k', '/loans/personal', '/loans/auto', '/banking/digital-asset-lending', '/mission', '/membership', '/fraud-prevention', '/cryptocurrency']
const MALFORMED = /onlinesvg|registersvg|loginsvg/i

const failures = []
const warnings = []
const fail = (message) => failures.push(message)
const warn = (message) => warnings.push(message)
const decode = (value) => value
  .replaceAll('&amp;', '&')
  .replaceAll('&lt;', '<')
  .replaceAll('&gt;', '>')
  .replaceAll('&quot;', '"')
  .replaceAll('&#x27;', "'")
  .replaceAll('&#39;', "'")
const attr = (tag, name) => {
  const match = tag?.match(new RegExp(`\\b${name}=["']([^"']*)["']`, 'i'))
  return match ? decode(match[1]) : null
}
const tagContent = (html, pattern) => html.match(pattern)?.[1] ? decode(html.match(pattern)[1].trim()) : null
const pageFile = (route) => (route === '/' ? 'index.html' : `${route.replace(/^\//, '')}.html`)

const sitemapPath = path.join(distDir, 'sitemap.xml')
const robotsPath = path.join(distDir, 'robots.txt')
if (!fs.existsSync(sitemapPath)) fail('dist/sitemap.xml is missing')
if (!fs.existsSync(robotsPath)) fail('dist/robots.txt is missing')
if (failures.length) {
  console.error(JSON.stringify({ failures }, null, 2))
  process.exit(1)
}

const sitemap = fs.readFileSync(sitemapPath, 'utf8')
if (!sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')) fail('Sitemap is missing the sitemaps.org namespace')
if (/<lastmod>/i.test(sitemap)) fail('Sitemap contains lastmod dates; only justified dates may be included')
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
if (new Set(locations).size !== locations.length) fail('Sitemap contains duplicate URLs')
const routes = locations.map((location) => {
  if (!location.startsWith(ORIGIN)) fail(`Sitemap URL is not on the canonical origin: ${location}`)
  const pathname = new URL(location).pathname
  return pathname === '/' ? '/' : pathname.replace(/\/$/, '')
})
for (const route of REQUIRED_ROUTES) if (!routes.includes(route)) fail(`Sitemap is missing required route ${route}`)
for (const route of routes) {
  if (PRIVATE_ROUTES.some((privateRoute) => route === privateRoute || route.startsWith(`${privateRoute}/`))) fail(`Sitemap includes private route ${route}`)
  if (!fs.existsSync(path.join(distDir, pageFile(route)))) fail(`Sitemap route ${route} has no prerendered HTML file`)
  if (locations.some((location) => /\/(?:index\.html)?$/.test(location) && location !== `${ORIGIN}/` && route !== '/')) warn(`Non-canonical sitemap URL form: ${route}`)
}

const robots = fs.readFileSync(robotsPath, 'utf8')
if (!/^User-agent:\s*\*/m.test(robots)) fail('robots.txt is missing a wildcard User-agent group')
if (!/^Allow:\s*\/\s*$/m.test(robots)) fail('robots.txt does not allow crawling of /')
if (/^Disallow:\s*\/\s*$/m.test(robots)) fail('robots.txt blocks the whole site')
if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`)) fail('robots.txt does not reference the canonical sitemap')
for (const privateRoute of ['/api/', '/admin', '/login', '/register', '/dashboard', '/accounts']) {
  if (!robots.includes(`Disallow: ${privateRoute}`)) fail(`robots.txt is missing Disallow: ${privateRoute}`)
}
for (const route of routes) {
  if (new RegExp(`^Disallow:\\s*${route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm').test(robots)) fail(`robots.txt blocks public route ${route}`)
}

const pages = new Map()
const titles = new Map()
const descriptions = new Map()
const inbound = new Map(routes.map((route) => [route, 0]))
const pendingLinks = []

for (const route of routes) {
  const file = path.join(distDir, pageFile(route))
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  pages.set(route, html)
  const head = html.slice(0, html.indexOf('</head>'))
  const expectedUrl = route === '/' ? `${ORIGIN}/` : `${ORIGIN}${route}`
  const label = route

  if (!/<html lang="en"[^>]*>/i.test(html)) fail(`${label}: <html lang="en"> is missing`)
  if (MALFORMED.test(html)) fail(`${label}: contains a malformed domain or member path`)

  const title = tagContent(head, /<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!title) fail(`${label}: title is missing`)
  else {
    if (titles.has(title)) fail(`${label}: duplicate title also used by ${titles.get(title)}`)
    titles.set(title, label)
    if (title.length > 65) warn(`${label}: title is ${title.length} characters (${title})`)
    if (!/EVERMONT/.test(title)) warn(`${label}: title does not mention EVERMONT (${title})`)
  }

  const description = tagContent(head, /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i)
  if (!description) fail(`${label}: meta description is missing`)
  else {
    if (descriptions.has(description)) fail(`${label}: duplicate meta description also used by ${descriptions.get(description)}`)
    descriptions.set(description, label)
    if (description.length < 100 || description.length > 165) warn(`${label}: meta description is ${description.length} characters`)
  }

  const canonicalTag = head.match(/<link[^>]*rel=["']canonical["'][^>]*>/i)?.[0]
  if (!canonicalTag) fail(`${label}: canonical link is missing`)
  else if (attr(canonicalTag, 'href') !== expectedUrl) fail(`${label}: canonical is ${attr(canonicalTag, 'href')}, expected ${expectedUrl}`)

  const ogTag = (property) => head.match(new RegExp(`<meta[^>]*property=["']${property}["'][^>]*>`, 'i'))?.[0]
  const metaName = (name) => head.match(new RegExp(`<meta[^>]*name=["']${name}["'][^>]*>`, 'i'))?.[0]
  if (!attr(ogTag('og:title'), 'content')) fail(`${label}: og:title is missing`)
  if (!attr(ogTag('og:description'), 'content')) fail(`${label}: og:description is missing`)
  if (attr(ogTag('og:url'), 'content') !== expectedUrl) fail(`${label}: og:url does not match canonical URL`)
  if (attr(ogTag('og:type'), 'content') !== 'website') fail(`${label}: og:type is missing or unexpected`)
  if (attr(ogTag('og:site_name'), 'content') !== 'EVERMONT Credit Union') fail(`${label}: og:site_name is missing or unexpected`)
  if (attr(ogTag('og:image'), 'content') !== undefined) {
    const imageUrl = attr(ogTag('og:image'), 'content')
    if (!imageUrl?.startsWith(`${ORIGIN}/`)) fail(`${label}: og:image is not an absolute canonical URL`)
    else {
      const imagePath = path.join(distDir, imageUrl.slice(ORIGIN.length))
      if (!fs.existsSync(imagePath)) fail(`${label}: og:image file is missing in dist (${imageUrl})`)
    }
    if (!attr(ogTag('og:image:width'), 'content') || !attr(ogTag('og:image:height'), 'content')) fail(`${label}: og:image dimensions are missing`)
    if (!attr(ogTag('og:image:alt'), 'content')) fail(`${label}: og:image:alt is missing`)
  } else fail(`${label}: og:image is missing`)
  if (attr(metaName('twitter:card'), 'content') !== 'summary_large_image') fail(`${label}: twitter:card is missing or unexpected`)
  if (!attr(metaName('twitter:title'), 'content') || !attr(metaName('twitter:description'), 'content') || !attr(metaName('twitter:image'), 'content')) fail(`${label}: twitter metadata is incomplete`)

  const robotsContent = attr(metaName('robots'), 'content')
  if (!robotsContent || !/index/.test(robotsContent) || /noindex/.test(robotsContent)) fail(`${label}: robots meta is not indexable (${robotsContent})`)
  if (/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(head)) fail(`${label}: unexpected noindex directive`)

  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  if (scripts.length === 0) fail(`${label}: no JSON-LD structured data found`)
  if (scripts.length > 1) fail(`${label}: expected a single JSON-LD graph, found ${scripts.length} script blocks`)
  let graph = []
  for (const [, raw] of scripts) {
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch (error) {
      fail(`${label}: JSON-LD does not parse (${error.message})`)
      continue
    }
    if (parsed['@context'] !== 'https://schema.org') fail(`${label}: JSON-LD @context is not schema.org`)
    graph = Array.isArray(parsed['@graph']) ? parsed['@graph'] : [parsed]
  }
  const types = graph.map((node) => node['@type'])
  for (const requiredType of ['Organization', 'WebSite', 'BreadcrumbList', 'ImageObject']) {
    if (!types.includes(requiredType)) fail(`${label}: JSON-LD graph is missing ${requiredType}`)
  }
  if (!types.some((type) => ['WebPage', 'AboutPage', 'ContactPage', 'CollectionPage', 'FAQPage'].includes(type))) fail(`${label}: JSON-LD graph is missing a page node`)
  if (route === '/faq' && types.filter((type) => type === 'FAQPage').length !== 1) fail('/faq: expected exactly one FAQPage node')
  if (route === '/faq') {
    const faq = graph.find((node) => node['@type'] === 'FAQPage')
    if (!Array.isArray(faq?.mainEntity) || faq.mainEntity.length < 10) fail('/faq: FAQPage mainEntity is missing questions')
    if (faq?.mainEntity?.some((question) => question['@type'] !== 'Question' || question.acceptedAnswer?.['@type'] !== 'Answer' || !question.acceptedAnswer?.text)) fail('/faq: FAQPage contains an incomplete question')
  }
  if (route !== '/faq' && types.includes('FAQPage')) fail(`${label}: FAQPage schema should only appear on /faq`)
  const ids = new Set(graph.map((node) => node['@id']).filter(Boolean))
  const idReferences = []
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') {
      if (typeof value['@id'] === 'string' && Object.keys(value).length === 1) idReferences.push(value['@id'])
      Object.values(value).forEach(walk)
    }
  }
  graph.forEach(walk)
  for (const ref of idReferences) if (!ids.has(ref)) fail(`${label}: JSON-LD reference ${ref} does not resolve inside the graph`)
  const webpageNode = graph.find((node) => node['@id'] === `${expectedUrl}#webpage` || ['WebPage', 'AboutPage', 'ContactPage', 'CollectionPage', 'FAQPage'].includes(node['@type']))
  if (webpageNode?.url !== expectedUrl) fail(`${label}: JSON-LD page url does not match canonical URL`)
  const breadcrumbNode = graph.find((node) => node['@type'] === 'BreadcrumbList')
  for (const item of breadcrumbNode?.itemListElement ?? []) {
    if (!item.item?.startsWith(`${ORIGIN}/`)) fail(`${label}: breadcrumb item is not an absolute canonical URL (${item.item})`)
    if (typeof item.position !== 'number') fail(`${label}: breadcrumb item is missing its position`)
  }

  if (route === '/' && !html.includes(`${PORTAL_ORIGIN}/login`)) fail('/: missing the canonical member login link')
  if (route === '/open-account' && !html.includes(`${PORTAL_ORIGIN}/register`)) fail('/open-account: missing the canonical member registration link')

  for (const match of html.matchAll(/<a\b([^>]*)>/gi)) {
    const attributes = match[1]
    const href = attr(attributes, 'href')
    if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(href)) continue
    const target = attr(attributes, 'target')
    const rel = attr(attributes, 'rel') ?? ''
    if (target === '_blank' && !/noopener/.test(rel)) fail(`${label}: target="_blank" link is missing rel="noopener" (${href})`)
    if (href.startsWith(PORTAL_ORIGIN)) {
      const portalPath = new URL(href).pathname
      if (!['/login', '/register'].includes(portalPath)) fail(`${label}: links to an unexpected member portal path ${portalPath}`)
      continue
    }
    if (/^https?:\/\//i.test(href)) {
      if (href.startsWith(ORIGIN)) pendingLinks.push({ from: label, href: href.slice(ORIGIN.length) || '/' })
      continue
    }
    if (href.startsWith('/')) pendingLinks.push({ from: label, href })
  }

  for (const match of html.matchAll(/<img\b([^>]*)>/gi)) {
    const attributes = match[1]
    if (!/\balt=/.test(attributes)) fail(`${label}: image is missing an alt attribute (${attr(attributes, 'src') ?? 'unknown src'})`)
    const src = attr(attributes, 'src')
    if (src?.startsWith('/') && !src.startsWith('/assets/')) {
      if (!fs.existsSync(path.join(distDir, src.split('?')[0]))) fail(`${label}: image file is missing in dist (${src})`)
    }
  }
}

for (const { from, href } of pendingLinks) {
  const [withoutHash] = href.split('#')
  const [pathname] = withoutHash.split('?')
  const cleanPath = pathname === '' ? '/' : pathname
  if (cleanPath.startsWith('/api/') || cleanPath.startsWith('/assets/')) continue
  if (/\.[a-z0-9]+$/i.test(cleanPath)) {
    if (!fs.existsSync(path.join(distDir, cleanPath))) fail(`${from}: links to a missing file ${cleanPath}`)
    continue
  }
  const route = cleanPath.length > 1 ? cleanPath.replace(/\/$/, '') : cleanPath
  if (routes.includes(route)) {
    if (route !== from) inbound.set(route, (inbound.get(route) ?? 0) + 1)
    continue
  }
  if (LEGACY_REDIRECTS.includes(route) || SPA_ROUTES.has(route)) continue
  fail(`${from}: internal link ${cleanPath} does not resolve to a public route`)
}

for (const route of routes) {
  if (route === '/') continue
  if ((inbound.get(route) ?? 0) === 0) fail(`${route}: page is orphaned (no inbound internal links)`)
}

const homeHtml = pages.get('/') ?? ''
if (!/rel="preload" as="image"[^>]*fetchpriority="high"/i.test(homeHtml)) warn('Homepage is missing the hero image preload')
if (!/name="description"/i.test(homeHtml) || homeHtml.match(/name="description"/g)?.length !== 1) fail('Homepage must contain exactly one meta description')

report()

function report() {
  const summary = {
    checkedPages: pages.size,
    sitemapUrls: locations.length,
    uniqueTitles: titles.size,
    uniqueDescriptions: descriptions.size,
    orphanPages: routes.filter((route) => route !== '/' && (inbound.get(route) ?? 0) === 0),
    internalLinksChecked: pendingLinks.length,
    failures,
    warnings,
  }
  console.log(JSON.stringify(summary, null, 2))
  if (failures.length > 0) {
    console.error(`SEO validation failed with ${failures.length} error(s).`)
    process.exit(1)
  }
  console.log(`SEO validation passed: ${summary.checkedPages} pages, ${summary.sitemapUrls} sitemap URLs, ${summary.internalLinksChecked} internal links, ${warnings.length} warning(s).`)
  process.exit(0)
}
