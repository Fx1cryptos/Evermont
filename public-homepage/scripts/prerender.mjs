import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { render, prerenderPaths, publicPages, SITE_URL } = await import(path.join(root, 'dist/server/entry-server.js'))
const templatePath = path.join(root, 'dist/index.html')
const template = fs.readFileSync(templatePath, 'utf8')
const titles = new Set()
const descriptions = new Set()

const homePreload = [
  '<link rel="preload" as="image" type="image/avif" href="/images/brand/evermont-advisory-hero-1264.avif"',
  ' imagesrcset="/images/brand/evermont-advisory-hero-640.avif 640w, /images/brand/evermont-advisory-hero-960.avif 960w, /images/brand/evermont-advisory-hero-1264.avif 1264w"',
  ' imagesizes="(min-width: 1024px) 620px, 100vw" fetchpriority="high" />',
].join('')

for (const route of prerenderPaths) {
  const { html, helmet } = render(route)
  const head = `${helmet.title}${helmet.meta}${helmet.link}${helmet.script}`
  const title = helmet.title.toString().replace(/<[^>]+>/g, '').trim()
  const description = helmet.meta.toString().match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i)?.[1] ?? ''
  if (!title) throw new Error(`Prerender produced an empty title for ${route}`)
  if (!description) throw new Error(`Prerender produced an empty description for ${route}`)
  if (titles.has(title)) throw new Error(`Duplicate title "${title}" on ${route}`)
  if (descriptions.has(description)) throw new Error(`Duplicate description on ${route}`)
  titles.add(title)
  descriptions.add(description)

  const expectedCanonical = route === '/' ? `${SITE_URL}/` : `${SITE_URL}${route}`
  let page = template
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/i, '')
    .replace('</head>', `${head}\n${route === '/' ? `${homePreload}\n` : ''}</head>`)
    .replace('<div id="root"></div>', `<div id="root">${html}</div>`)

  if (!page.includes('<title') || !page.includes(`rel="canonical" href="${expectedCanonical}"`) || !page.includes('property="og:title"') || !page.includes('property="og:image"')) {
    throw new Error(`Prerendered head is incomplete for ${route}`)
  }
  if (!/content="index,\s*follow/.test(page) || /content="noindex/.test(page)) {
    throw new Error(`Prerendered robots tag is not indexable for ${route}`)
  }

  const file = route === '/' ? templatePath : path.join(root, 'dist', `${route.slice(1)}.html`)
  fs.writeFileSync(file, page)
  console.log(`prerendered ${route} -> ${path.basename(file)} | ${title}`)
}

const sitemapEntries = publicPages.map(({ path: route }) => {
  const location = route === '/' ? `${SITE_URL}/` : `${SITE_URL}${route}`
  return `  <url><loc>${location}</loc></url>`
}).join('\n')
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries}\n</urlset>\n`
fs.writeFileSync(path.join(root, 'dist', 'sitemap.xml'), sitemap)
console.log(`sitemap.xml -> ${publicPages.length} canonical URLs`)
