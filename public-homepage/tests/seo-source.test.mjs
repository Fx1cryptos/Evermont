import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')
const publicPagesSource = read('src/content/publicPages.ts')
const vercelConfig = JSON.parse(read('vercel.json'))

const pageEntries = [...publicPagesSource.matchAll(/\bpage\(\s*'([^']+)',\s*'([^']+)',\s*'([^']+)'/g)].map((match) => ({
  path: match[1],
  title: match[2],
  description: match[3],
}))
const publicPaths = new Set(pageEntries.map((entry) => entry.path))

test('every public page has a unique, descriptive title and meta description', () => {
  assert.ok(pageEntries.length >= 22, `Expected at least 22 public pages, found ${pageEntries.length}`)
  assert.equal(new Set(pageEntries.map((entry) => entry.title)).size, pageEntries.length, 'Titles must be unique')
  assert.equal(new Set(pageEntries.map((entry) => entry.description)).size, pageEntries.length, 'Descriptions must be unique')
  for (const entry of pageEntries) {
    assert.ok(entry.title.length <= 65, `${entry.path} title is ${entry.title.length} characters`)
    assert.ok(entry.description.length >= 100 && entry.description.length <= 165, `${entry.path} description is ${entry.description.length} characters`)
    assert.ok(entry.description.endsWith('.'), `${entry.path} description should be a complete sentence`)
  }
  assert.ok(publicPaths.has('/how-it-works') && publicPaths.has('/faq'), 'How It Works and FAQ must be public pages')
})

test('canonical pages are not redirected and every redirect lands on a public page', () => {
  const redirects = new Map(vercelConfig.redirects.map((rule) => [rule.source, rule.destination]))
  for (const publicPath of publicPaths) assert.ok(!redirects.has(publicPath), `Public page ${publicPath} must not be redirected`)
  for (const [source, destination] of redirects) assert.ok(publicPaths.has(destination), `Redirect ${source} -> ${destination} must target a public page`)
  assert.ok(!redirects.has('/faq'), '/faq is now a canonical page and must not redirect')
})

test('sitemap lists every public page on the canonical origin without lastmod, and robots points to it', () => {
  const sitemap = read('public/sitemap.xml')
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  assert.equal(locations.length, pageEntries.length)
  assert.doesNotMatch(sitemap, /<lastmod>/i)
  for (const entry of pageEntries) {
    const expected = entry.path === '/' ? 'https://evermontcredit.online/' : `https://evermontcredit.online${entry.path}`
    assert.ok(locations.includes(expected), `Sitemap is missing ${expected}`)
  }
  for (const location of locations) assert.ok(location.startsWith('https://evermontcredit.online/'), `${location} is not on the canonical origin`)
  assert.doesNotMatch(sitemap, /\/cryptocurrency|\/admin|\/login|\/register|\/dashboard/)

  const robots = read('public/robots.txt')
  assert.match(robots, /^User-agent: \*$/m)
  assert.match(robots, /^Allow: \/$/m)
  assert.match(robots, /^Sitemap: https:\/\/evermontcredit\.online\/sitemap\.xml$/m)
  for (const blocked of ['/api/', '/admin', '/login', '/register', '/signup', '/forgot-password', '/reset-password', '/dashboard', '/accounts', '/transactions', '/profile', '/settings']) {
    assert.ok(robots.includes(`Disallow: ${blocked}`), `robots.txt should disallow ${blocked}`)
  }
})

test('private and authentication routes are marked noindex at the edge', () => {
  const headerBySource = new Map(vercelConfig.headers.map((rule) => [rule.source, rule.headers]))
  for (const route of ['/admin', '/admin/(.*)', '/login', '/sign-in', '/register', '/signup', '/forgot-password', '/reset-password']) {
    const headers = headerBySource.get(route) ?? []
    assert.ok(headers.some((header) => header.key === 'X-Robots-Tag' && /noindex/.test(header.value)), `${route} should send an X-Robots-Tag noindex header`)
  }
  const globalHeaders = headerBySource.get('/(.*)') ?? []
  for (const key of ['X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security']) {
    assert.ok(globalHeaders.some((header) => header.key === key), `Missing baseline security header ${key}`)
  }
})

test('structured data is a single linked schema.org graph with truthful organization details', () => {
  const seo = read('src/components/SEO.tsx')
  for (const token of ["'@context': 'https://schema.org'", "'@graph'", "'@type': 'Organization'", "'@type': 'WebSite'", "'@type': 'BreadcrumbList'", "'@type': 'ImageObject'", "'@id': ORGANIZATION_ID", 'canonicalUrl(path)']) {
    assert.ok(seo.includes(token), `SEO.tsx should include ${token}`)
  }
  assert.doesNotMatch(seo, /aggregateRating|reviewCount|"rating"|"reviews"|telephone:/i, 'Structured data must not invent ratings, reviews or phone numbers')
  assert.doesNotMatch(read('src/content/publicPages.ts'), /FinancialService/, 'FinancialService schema requires verified regulatory status and is not used')
  const faqPage = read('src/pages/FaqPage.tsx')
  assert.match(faqPage, /'@type': 'FAQPage'/)
  assert.doesNotMatch(read('src/components/HomeFaq.tsx'), /FAQPage/, 'FAQ schema should live only on the FAQ page')
})

test('seasonal welcome dialog never auto-opens and its campaign remains gated', () => {
  const config = read('src/config/welcomeCampaign.ts')
  assert.match(config, /autoOpenOn: \[\] as readonly string\[\]/)
  assert.match(config, /2027-01-10T00:00:00-08:00/)
  assert.match(read('api/christmas-campaign.ts'), /env\[key\] === 'true'/)
})
