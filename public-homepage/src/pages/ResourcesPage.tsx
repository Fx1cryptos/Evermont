import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { PublicDocument } from '@/components/PageBanner'
import { RelatedLinks } from '@/components/PublicSections'
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '@/content/publicPages'

const articles = [
  { id: 'savings', label: 'Savings', title: 'Savings guidance', body: 'Decide what the money is for before you move it. This article does not name a yield. If a savings relationship is available to you, the terms belong in the member portal or in a reply from support, not in a headline.' },
  { id: 'budgeting', label: 'Budgeting', title: 'Budgeting', body: 'A simple budget lists money coming in, money that must go out, and what is left. Start with a month you can actually remember. The point is clarity, not a perfect spreadsheet.' },
  { id: 'planning', label: 'Planning basics', title: 'Planning basics', body: 'Planning starts with a time horizon and a question: what has to be true later? Write the question down. This page does not project returns or recommend a product.' },
  { id: 'online-security', label: 'Online security', title: 'Online security', body: 'Use the member portal link published on this site. Do not send a password, one-time code, CVV number, seed phrase, private key or full account number by email or chat. If a message asks for those, stop and contact support.' },
] as const

const faqs = [
  ['How do I ask about membership?', 'Review the membership information for eligibility and the separate portal registration destination. An enquiry or registration does not guarantee membership.'],
  ['How do I sign in?', 'Member Login opens the existing separate member portal. Use the portal address shown on this site.'],
  ['Does this site show rates?', 'No. Rates, fees and approvals are not published here unless explicitly confirmed.'],
  ['How do I report something suspicious?', `Email ${SUPPORT_EMAIL} or contact EVERMONT through WhatsApp. Do not include passwords or account details.`],
] as const

export const ResourcesPage: React.FC = () => (
  <PublicDocument
    path="/resources"
    eyebrow="Resources"
    title="Financial education, written to be read."
    lede="Short articles on savings, budgeting, planning basics and online security. Nothing here is a product recommendation."
    imageAlt="EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance."
    actions={[{ href: '/contact', label: 'Ask a question' }, { href: '/faq', label: 'Read the FAQs' }]}
  >
    <section className="bg-evermont-white" aria-label="Financial education articles">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
        <nav aria-label="Article topics" className="flex flex-wrap gap-2.5 text-sm font-semibold text-evermont-blue">
          {articles.map((article) => (
            <a key={article.id} href={`#${article.id}`} className="rounded-full border border-evermont-blue/20 px-4 py-2 transition hover:border-evermont-blue hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">{article.title}</a>
          ))}
          <a href="#faq" className="rounded-full border border-evermont-blue/20 px-4 py-2 transition hover:border-evermont-blue hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">Questions</a>
        </nav>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {articles.map((article) => (
            <article key={article.id} id={article.id} className="scroll-mt-28 rounded-2xl border border-evermont-border bg-evermont-white p-7 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">{article.label}</p>
              <h2 className="mt-3 font-serif text-2xl text-evermont-dark sm:text-3xl">{article.title}</h2>
              <p className="mt-3 text-sm leading-7 text-evermont-muted sm:text-base sm:leading-8">{article.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section id="faq" className="scroll-mt-24 border-y border-evermont-border bg-evermont-light" aria-labelledby="resources-faq-title">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[.72fr_1.28fr] lg:gap-16 lg:px-12 lg:py-20">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Common questions</p>
          <h2 id="resources-faq-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark text-balance sm:text-4xl">Questions, answered plainly.</h2>
          <p className="mt-4 max-w-md text-sm leading-7 text-evermont-muted">A short set of answers about membership, sign-in, rates and reporting a concern.</p>
          <Link to="/faq" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">See all frequently asked questions<ArrowUpRight className="size-4" aria-hidden="true" /></Link>
        </div>
        <div>
          <div className="border-t border-evermont-border bg-evermont-white px-5 sm:rounded-2xl sm:border sm:px-7">
            {faqs.map(([question, answer]) => (
              <details key={question} className="faq-item group border-b border-evermont-border last:border-b-0">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-5 rounded-sm py-5 text-left font-serif text-lg leading-7 text-evermont-dark transition hover:text-evermont-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 sm:text-xl">
                  <span>{question}</span>
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-evermont-border text-evermont-blue transition group-open:border-evermont-blue group-open:bg-evermont-blue group-open:text-evermont-white" aria-hidden="true">
                    <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180" />
                  </span>
                </summary>
                <div className="max-w-2xl pb-5 pr-2 text-sm leading-7 text-evermont-muted"><p>{answer}</p></div>
              </details>
            ))}
          </div>
          <p className="mt-5 text-sm leading-7 text-evermont-muted">For human support, email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{SUPPORT_EMAIL}</a> or use <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">WhatsApp</a>.</p>
        </div>
      </div>
    </section>

    <RelatedLinks
      links={[
        { label: 'How it works', description: 'The membership journey, stage by stage.', href: '/how-it-works' },
        { label: 'Membership & open an account', description: 'Eligibility review and how to begin.', href: '/open-account' },
        { label: 'Security & account safety', description: 'Habits that protect your sign-in details.', href: '/security' },
        { label: 'Contact EVERMONT', description: 'Ask a question by email or WhatsApp.', href: '/contact' },
      ]}
    />
  </PublicDocument>
)

export default ResourcesPage
