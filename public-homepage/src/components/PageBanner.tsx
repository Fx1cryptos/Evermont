import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { PageMeta } from '@/components/PageMeta'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { MemberLoginLink, PublicChrome } from '@/components/PublicChrome'
import { pageByPath, type PageSeo } from '@/content/publicPages'
import type { BrandAssetKey } from '@/constants/brandAssets'

type Action = { href: string; label: string; external?: boolean }

const artworkCaption = (assetKey: BrandAssetKey) => {
  if (assetKey === 'cryptoLoans') return 'Illustrative campaign artwork. Any balances, loan amounts or interface figures shown are not actual member or product data.'
  if (assetKey === 'checking' || assetKey === 'homepageBannerOne') return 'Brand campaign artwork only. Text and imagery do not confirm current product availability, terms or an offer.'
  return 'Brand artwork only. Text within the image does not confirm current service availability or terms.'
}

export const PageBanner: React.FC<{ assetKey: BrandAssetKey; alt: string; eyebrow?: string; title: string; lede?: string; actions?: Action[] }> = ({ assetKey, alt, eyebrow, title, lede, actions }) => (
  <section className="bg-evermont-dark text-evermont-white">
    <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[.95fr_1.05fr] lg:gap-14 lg:px-12 lg:py-20">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">{eyebrow}</p>}
        <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight text-balance sm:text-5xl lg:text-6xl">{title}</h1>
        {lede && <p className="mt-6 max-w-2xl text-base leading-7 text-evermont-white/85 sm:text-lg sm:leading-8">{lede}</p>}
        {actions && actions.length > 0 && <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions.map((action) => action.external ? <a key={action.label} href={action.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 border border-evermont-white/50 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-white/10">{action.label}<ArrowUpRight className="size-4" aria-hidden="true" /></a> : <Link key={action.label} to={action.href} className="inline-flex min-h-11 items-center justify-center gap-2 border border-evermont-gold bg-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-white">{action.label}</Link>)}</div>}
      </div>
      <figure className="overflow-hidden border border-evermont-white/20 bg-evermont-light p-2 sm:p-3">
        <BrandAssetImage asset={assetKey} alt={alt} loading="eager" className="w-full" imageClassName="size-full object-contain" objectFit="contain" />
        <figcaption className="bg-evermont-light px-3 py-3 pr-20 text-xs leading-5 text-evermont-dark sm:px-4 sm:pr-20">{artworkCaption(assetKey)}</figcaption>
      </figure>
    </div>
  </section>
)

export const PublicDocument: React.FC<{ path: string; eyebrow?: string; title: string; lede?: string; imageAlt: string; actions?: Action[]; children: React.ReactNode }> = ({ path, eyebrow, title, lede, imageAlt, actions, children }) => {
  const seo = pageByPath(path) as PageSeo
  return <PublicChrome><PageMeta title={seo.title} description={seo.description} path={seo.path} image={seo.image} jsonLd={seo.jsonLd} /><main id="main"><nav aria-label="Breadcrumb" className="mx-auto flex max-w-7xl items-center gap-2 px-5 py-3 text-xs text-evermont-muted sm:px-8 lg:px-12"><Link to="/" className="font-semibold text-evermont-blue underline-offset-4 hover:underline">Home</Link><span aria-hidden="true">/</span><span aria-current="page" className="truncate">{seo.title.split('|')[0].trim()}</span></nav><PageBanner assetKey={seo.assetKey} alt={imageAlt} eyebrow={eyebrow} title={title} lede={lede} actions={actions} />{children}</main></PublicChrome>
}

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  const cautious = /not verified|not confirmed|not offered|planned|informational only/i.test(status)
  return <span className={`inline-flex max-w-full px-3 py-1 text-xs font-semibold leading-4 ${cautious ? 'bg-evermont-light text-evermont-dark' : 'bg-evermont-blue/10 text-evermont-blue'}`}>{status}</span>
}

export const PortalNote: React.FC = () => (
  <p className="text-sm leading-7 text-evermont-muted">Sign-in stays on the separate portal. <MemberLoginLink className="font-semibold text-evermont-blue underline-offset-4 hover:underline" /></p>
)
