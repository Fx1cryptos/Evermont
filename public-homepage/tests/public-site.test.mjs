import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')
const textExtensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.html', '.css', '.txt', '.xml'])

const collectTextFiles = (relativePath) => {
  const absolutePath = path.join(root, relativePath)
  const entry = fs.statSync(absolutePath)
  if (entry.isFile()) return textExtensions.has(path.extname(absolutePath)) ? [absolutePath] : []
  return fs.readdirSync(absolutePath).flatMap((name) => collectTextFiles(path.join(relativePath, name)))
}

const approvalKeys = [
  'EVERMONT_BONUS_MANAGEMENT_APPROVED',
  'EVERMONT_BONUS_FUNDING_VERIFIED',
  'EVERMONT_BONUS_ELIGIBILITY_VERIFIED',
  'EVERMONT_BONUS_FULFILLMENT_VERIFIED',
  'EVERMONT_BONUS_COMPLIANCE_APPROVED',
]

test('public and member portal destinations use the approved canonical hosts and paths', () => {
  const content = read('src/content/publicPages.ts')
  assert.match(content, /export const SITE_URL = 'https:\/\/evermontcredit\.online'/)
  assert.match(content, /export const LOGIN_URL = 'https:\/\/app\.evermontcredit\.online\/login'/)
  assert.match(content, /export const REGISTER_URL = 'https:\/\/app\.evermontcredit\.online\/register'/)
})

test('seasonal campaign defaults end January 10, 2027 at midnight PST and remain gated', () => {
  for (const file of ['api/christmas-campaign.ts', 'src/config/welcomeCampaign.ts']) {
    const source = read(file)
    assert.match(source, /2027-01-10T00:00:00-08:00/)
    assert.doesNotMatch(source, /2027-01-13/)
  }

  const campaignApi = read('api/christmas-campaign.ts')
  for (const key of approvalKeys) assert.match(campaignApi, new RegExp(key))
  assert.match(campaignApi, /env\[key\] === 'true'/)
  assert.match(campaignApi, /env\.EVERMONT_BONUS_PUBLIC_TERMS\?\.trim\(\)/)

  const campaignClient = read('src/config/welcomeCampaign.ts')
  assert.match(campaignClient, /proposedLabel: 'Proposed offer · Not active'/)
  assert.match(campaignClient, /no \$500 gift is currently promised or available/)
})

test('every public page path has a matching prerender rewrite', () => {
  const publicPagesSource = read('src/content/publicPages.ts')
  const pagePaths = new Set([...publicPagesSource.matchAll(/\bpage\(\s*'([^']+)'/g)].map((match) => match[1]))
  const { rewrites } = JSON.parse(read('vercel.json'))
  const rewrittenPaths = new Set(rewrites.filter((rule) => rule.destination.endsWith('.html')).map((rule) => rule.source))

  assert.ok(pagePaths.size > 0)
  for (const path of pagePaths) {
    if (path !== '/') assert.ok(rewrittenPaths.has(path), `Missing Vercel rewrite for public page ${path}`)
  }
})

test('public app source contains no concatenated malformed domain or member paths', () => {
  const matches = ['src', 'api', 'public', 'index.html', 'vercel.json'].flatMap(collectTextFiles).flatMap((file) => {
    const content = fs.readFileSync(file, 'utf8')
    const found = content.match(/onlinesvg|registersvg|loginsvg/gi)
    return found ? [`${path.relative(root, file)}: ${found.join(', ')}`] : []
  })
  assert.deepEqual(matches, [])
})
