import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { PageMeta } from '@/components/PageMeta'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { MemberLoginLink, PublicChrome } from '@/components/PublicChrome'
import { pageByPath, type PageSeo } from '@/content/publicPages'
import type { BrandAssetKey } from '@/constants/brandAssets'

type Action = { href: string; label: string; external?: boolean }

const isWebLink = (href: string) => /^https?:\/\//i.test(href)

const actionClass = (index: number) =>
  index === 0
    ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-gold bg-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-white'
    : 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-white/50 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold'

export const PageBanner: React.FC<{ assetKey: BrandAssetKey; alt: string; eyebrow?: string; title: string; lede?: string; actions?: Action[] }> = ({ assetKey, alt, eyebrow, title, lede, actions }) => (
  <section className="relative isolate overflow-hidden bg-evermont-dark text-evermont-white">
    <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[.95fr_1.05fr] lg:gap-14 lg:px-12 lg:py-20">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">{eyebrow}</p>}
        <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight text-balance sm:text-5xl lg:text-6xl">{title}</h1>
        {lede && <p className="mt-6 max-w-2xl text-base leading-7 text-evermont-white/85 sm:text-lg sm:leading-8">{lede}</p>}
        {actions && actions.length > 0 && (
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {actions.map((action, index) => {
              const classes = actionClass(index)
              if (isWebLink(action.href)) {
                return <a key={action.label} href={action.href} target="_blank" rel="noopener noreferrer" className={classes}>{action.label}<ArrowUpRight className="size-4" aria-hidden="true" /></a>
              }
              if (/^(mailto:|tel:)/i.test(action.href)) {
                return <a key={action.label} href={action.href} className={classes}>{action.label}</a>
              }
              return <Link key={action.label} to={action.href} className={classes}>{action.label}</Link>
            })}
          </div>
        )}
      </div>
      <figure className="overflow-hidden rounded-[1.5rem] border border-evermont-white/15 bg-evermont-light p-2 shadow-2xl sm:rounded-[2rem] sm:p-3">
        <BrandAssetImage asset={assetKey} alt={alt} loading="eager" className="w-full rounded-[1rem] sm:rounded-[1.4rem]" imageClassName="size-full object-contain" objectFit="contain" />
      </figure>
    </div>
  </section>
)

export const Breadcrumbs: React.FC<{ seo: PageSeo }> = ({ seo }) => (
  <nav aria-label="Breadcrumb" className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-5 py-3 text-xs text-evermont-muted sm:px-8 lg:px-12">
    <Link to="/" className="font-semibold text-evermont-blue underline-offset-4 hover:underline">Home</Link>
    {seo.parent && (
      <>
        <span aria-hidden="true">/</span>
        <Link to={seo.parent.path} className="font-semibold text-evermont-blue underline-offset-4 hover:underline">{seo.parent.name}</Link>
      </>
    )}
    <span aria-hidden="true">/</span>
    <span aria-current="page" className="truncate">{seo.title.split('|')[0].trim()}</span>
  </nav>
)

export const PublicDocument: React.FC<{ path: string; eyebrow?: string; title: string; lede?: string; imageAlt: string; actions?: Action[]; extraGraph?: Record<string, unknown>[]; children: React.ReactNode }> = ({ path, eyebrow, title, lede, imageAlt, actions, extraGraph, children }) => {
  const seo = pageByPath(path) as PageSeo
  return (
    <PublicChrome>
      <PageMeta title={seo.title} description={seo.description} path={seo.path} image={seo.image} imageWidth={seo.imageWidth} imageHeight={seo.imageHeight} jsonLd={seo.jsonLd} pageType={seo.pageType} extraGraph={extraGraph} />
      <main id="main">
        <Breadcrumbs seo={seo} />
        <PageBanner assetKey={seo.assetKey} alt={imageAlt} eyebrow={eyebrow} title={title} lede={lede} actions={actions} />
        {children}
      </main>
    </PublicChrome>
  )
}

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  const cautious = /not verified|not confirmed|not offered|planned|informational only|information only|general information|confirm/i.test(status)
  return <span className={`inline-flex max-w-full rounded-full border px-3 py-1 text-xs font-semibold leading-4 ${cautious ? 'border-evermont-border bg-evermont-light text-evermont-dark' : 'border-evermont-blue/25 bg-evermont-blue/10 text-evermont-blue'}`}>{status}</span>
}

export const PortalNote: React.FC = () => (
  <p className="text-sm leading-7 text-evermont-muted">Sign-in stays on the separate portal. <MemberLoginLink className="font-semibold text-evermont-blue underline-offset-4 hover:underline" /></p>
)
