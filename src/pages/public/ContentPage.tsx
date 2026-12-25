import { ContactChannels } from '@/components/site/ContactChannels'
import { MembershipInquiry } from './MembershipInquiry'
import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { PublicLayout } from '@/components/site/PublicLayout'
import { PAGES } from './content'
import { NotFoundPage } from './NotFoundPage'

export const ContentPage: React.FC = () => {
  const { pathname } = useLocation()
  const path = pathname.replace(/\/+$/, '') || '/'
  const page = PAGES[path]
  if (!page) return <NotFoundPage />
  return (
    <PublicLayout path={path}>
      <section className="public-page-hero">
        <div className={`mx-auto max-w-6xl px-5 py-14 lg:px-8 lg:py-20 ${path === '/about' ? 'grid gap-8 md:grid-cols-[1.5fr_1fr] md:items-center' : ''}`}>
          <div>
            <p className="public-page-hero__eyebrow">{page.eyebrow}</p>
            <h1 className="mt-4 text-4xl font-normal leading-tight tracking-[-0.035em] sm:text-5xl">{page.heading}</h1>
            <p className="mt-6 max-w-3xl text-lg leading-8 text-white/80">{page.intro}</p>
          </div>
          {path === '/about' && <img src="/images/member-consultation.jpeg" alt="A family meeting with advisers" className="aspect-[4/3] w-full rounded-xl border border-[#D6BA7A]/50 object-cover"/>}
        </div>
      </section>
      <section className="public-content-grid mx-auto grid max-w-6xl gap-5 px-5 py-12 lg:px-8 lg:py-16">
        {page.sections.map(s => (
          <article key={s.heading} className="public-content-card rounded-xl border border-slate-200 bg-white p-7 sm:p-9">
            <h2 className="text-2xl font-normal tracking-tight">{s.heading}</h2>
            {s.body && <p className="mt-3 leading-7 text-slate-600">{s.body}</p>}
            {s.bullets && <ul className="mt-4 flex flex-col gap-3">{s.bullets.map(b => <li key={b} className="flex items-start gap-3 text-slate-600"><CheckCircle2 className="mt-1 size-4 shrink-0 text-[#C9A227]" aria-hidden="true" />{b}</li>)}</ul>}
          </article>
        ))}
        {path === '/membership' && <article className="private-surface p-8"><h2 className="mb-4 text-2xl font-semibold">Membership inquiry</h2><MembershipInquiry/></article>}
        {['/about','/contact','/membership'].includes(path) && <ContactChannels/>}
        {page.related && (
          <nav aria-label="Related pages" className="flex flex-wrap gap-3 pt-2">
            {page.related.map(([label, to]) => <Link key={to} to={to} className="inline-flex items-center gap-1 rounded-full border border-[#0504AA]/20 bg-white px-4 py-2 text-sm font-semibold text-[#0504AA] hover:border-[#0504AA]">{label}<ArrowRight className="size-3.5" /></Link>)}
          </nav>
        )}
      </section>
      {page.cta && (
        <section className="public-page-cta">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-12 sm:flex-row sm:items-center lg:px-8">
            <h2 className="text-3xl font-normal tracking-tight">Ready to explore membership?</h2>
            <div className="flex flex-wrap gap-3"><Link to="/membership" className="public-button public-button--gold">Membership Information</Link><a href="https://app.evermontcredit.online/register" className="public-button">Open an Account</a><a href="https://app.evermontcredit.online/login" className="public-outline-button">Member Login</a></div>
          </div>
        </section>
      )}
    </PublicLayout>
  )
}
export default ContentPage
