import React from 'react'
import { Link } from 'react-router-dom'
import { PageMeta } from '@/components/PageMeta'
import { MemberLoginLink, PublicChrome } from '@/components/PublicChrome'
import { pageByPath, type PageSeo } from '@/content/publicPages'

type Action = { href: string; label: string; external?: boolean }

export const PageBanner: React.FC<{ image: string; alt: string; eyebrow?: string; title: string; lede?: string; actions?: Action[] }> = ({ image, alt, eyebrow, title, lede, actions }) => (
  <section className="relative isolate overflow-hidden bg-[#0504AA] text-white">
    <img src={image} alt={alt} loading="eager" decoding="async" className="absolute inset-0 -z-20 size-full object-cover" />
    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06132B]/90 via-[#06132B]/75 to-[#06132B]/40" aria-hidden="true" />
    <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E3C978]">{eyebrow}</p>}
      <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">{title}</h1>
      {lede && <p className="mt-6 max-w-2xl text-base leading-7 text-white/85 sm:text-lg sm:leading-8">{lede}</p>}
      {actions && actions.length > 0 && <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions.map((action) => action.external ? <a key={action.label} href={action.href} className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0504AA] transition hover:bg-slate-100">{action.label}</a> : <Link key={action.label} to={action.href} className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#0504AA] transition hover:bg-slate-100 first:bg-[#C9A227] first:text-[#111B32]">{action.label}</Link>)}</div>}
    </div>
  </section>
)

export const PublicDocument: React.FC<{ path: string; eyebrow?: string; title: string; lede?: string; imageAlt: string; actions?: Action[]; children: React.ReactNode }> = ({ path, eyebrow, title, lede, imageAlt, actions, children }) => {
  const seo = pageByPath(path) as PageSeo
  return <PublicChrome><PageMeta title={seo.title} description={seo.description} path={seo.path} image={seo.image} jsonLd={seo.jsonLd} /><main id="main"><PageBanner image={seo.image} alt={imageAlt} eyebrow={eyebrow} title={title} lede={lede} actions={actions} />{children}</main></PublicChrome>
}

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  const cautious = /not verified|not confirmed|not offered|planned|informational only/i.test(status)
  return <span className={`inline-flex max-w-full rounded-full px-3 py-1 text-[11px] font-semibold leading-4 ${cautious ? 'bg-[#F8F6F0] text-[#755916]' : 'bg-[#EEF0F7] text-[#0504AA]'}`}>{status}</span>
}

export const PortalNote: React.FC = () => (
  <p className="text-sm leading-7 text-slate-600">Sign-in stays on the separate portal. <MemberLoginLink className="font-semibold text-[#0504AA] underline-offset-4 hover:underline" /></p>
)
