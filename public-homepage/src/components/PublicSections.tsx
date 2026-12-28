import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'

export type SectionAction = { href: string; label: string; external?: boolean }
export type RelatedLink = { label: string; description: string; href: string }

const isWebLink = (href: string) => /^https?:\/\//i.test(href)

export const SectionActionLink: React.FC<{ action: SectionAction; primary?: boolean }> = ({ action, primary = false }) => {
  const classes = primary
    ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-gold px-6 py-3 text-sm font-semibold text-evermont-dark transition hover:bg-evermont-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-white'
    : 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-white/45 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold'

  if (isWebLink(action.href)) {
    return <a href={action.href} target="_blank" rel="noopener noreferrer" className={classes}>{action.label}<ArrowUpRight className="size-4" aria-hidden="true" /></a>
  }
  if (/^(mailto:|tel:)/i.test(action.href)) {
    return <a href={action.href} className={classes}>{action.label}</a>
  }
  return <Link to={action.href} className={classes}>{action.label}<ArrowRight className="size-4" aria-hidden="true" /></Link>
}

export const NextStepsBand: React.FC<{ eyebrow?: string; title: string; body: string; actions: SectionAction[] }> = ({ eyebrow = 'A considered next step', title, body, actions }) => (
  <section className="bg-evermont-dark text-evermont-white" aria-label="Next steps">
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-16">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">{eyebrow}</p>
        <h2 className="mt-3 font-serif text-3xl leading-tight text-balance sm:text-4xl">{title}</h2>
        <p className="mt-4 text-sm leading-7 text-evermont-white/75 sm:text-base">{body}</p>
      </div>
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:flex-wrap">
        {actions.map((action, index) => <SectionActionLink key={action.label} action={action} primary={index === 0} />)}
      </div>
    </div>
  </section>
)

export const RelatedLinks: React.FC<{ links: RelatedLink[]; eyebrow?: string; title?: string }> = ({ links, eyebrow = 'Related pages', title = 'Where to go next.' }) => (
  <section className="border-t border-evermont-border bg-evermont-light" aria-label="Related pages">
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">{eyebrow}</p>
      <h2 className="mt-3 font-serif text-3xl leading-tight text-evermont-dark text-balance sm:text-4xl">{title}</h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {links.map((link) => (
          <li key={link.href + link.label}>
            <Link to={link.href} className="group flex h-full flex-col rounded-2xl border border-evermont-border bg-evermont-white p-6 transition duration-200 hover:-translate-y-1 hover:border-evermont-gold hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">
              <span className="font-serif text-xl leading-snug text-evermont-dark">{link.label}</span>
              <span className="mt-2 flex-1 text-sm leading-6 text-evermont-muted">{link.description}</span>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue">
                View page
                <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  </section>
)
