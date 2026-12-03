import React from 'react'
import { PublicDocument } from '@/components/PageBanner'
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '@/content/publicPages'

const articles = [
  { id: 'savings', title: 'Savings guidance', body: 'Decide what the money is for before you move it. This article does not name a yield. If a savings relationship is available to you, the terms belong in the member portal or in a reply from support, not in a headline.' },
  { id: 'budgeting', title: 'Budgeting', body: 'A simple budget lists money coming in, money that must go out, and what is left. Start with a month you can actually remember. The point is clarity, not a perfect spreadsheet.' },
  { id: 'planning', title: 'Planning basics', body: 'Planning starts with a time horizon and a question: what has to be true later? Write the question down. This page does not project returns or recommend a product.' },
  { id: 'online-security', title: 'Online security', body: 'Use the member portal link published on this site. Do not send a password, one-time code, CVV number, seed phrase, private key or full account number by email or chat. If a message asks for those, stop and contact support.' },
]

const faqs = [
  ['How do I ask about membership?', 'Use Explore Membership to review eligibility information and the separate portal registration destination. An enquiry or registration does not guarantee membership.'],
  ['How do I sign in?', 'Login opens the existing separate member portal. Use the portal address shown on this site.'],
  ['Does this site show rates?', 'No. Rates, fees and approvals are not published here unless explicitly confirmed.'],
  ['How do I report something suspicious?', `Email ${SUPPORT_EMAIL} or contact EVERMONT through WhatsApp. Do not include passwords or account details.`],
]

export const ResourcesPage: React.FC = () => (
  <PublicDocument path="/resources" eyebrow="Resources" title="Financial education, written to be read." lede="Short articles on savings, budgeting, planning basics and online security. Nothing here is a product recommendation." imageAlt="EVERMONT Credit Union storefront used as brand artwork on the resources page." actions={[{ href: '/contact', label: 'Ask a question' }]}>
    <section className="bg-white">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12">
        <nav aria-label="Articles" className="flex flex-wrap gap-3 text-sm font-semibold text-[#0504AA]">{articles.map((article) => <a key={article.id} href={`#${article.id}`} className="rounded-full border border-[#0504AA]/20 px-4 py-2">{article.title}</a>)}<a href="#faq" className="rounded-full border border-[#0504AA]/20 px-4 py-2">FAQ</a></nav>
        <div className="mt-12 grid gap-10">{articles.map((article) => <article key={article.id} id={article.id} className="max-w-3xl scroll-mt-28"><h2 className="font-serif text-3xl text-[#111B32]">{article.title}</h2><p className="mt-4 leading-8 text-slate-600">{article.body}</p></article>)}</div>
      </div>
    </section>
    <section id="faq" className="scroll-mt-28 bg-[#F7F8FA]"><div className="mx-auto max-w-3xl px-5 py-16 sm:px-8 lg:px-12"><h2 className="font-serif text-3xl text-[#111B32]">Questions</h2><div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">{faqs.map(([question, answer]) => <details key={question} className="group py-5"><summary className="cursor-pointer list-none font-semibold text-[#111B32] [&::-webkit-details-marker]:hidden">{question}</summary><p className="mt-3 leading-7 text-slate-600">{answer}</p></details>)}</div><p className="mt-6 text-sm">For human support, email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-[#0504AA] underline">{SUPPORT_EMAIL}</a> or use <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0504AA] underline">WhatsApp</a>.</p></div></section>
  </PublicDocument>
)

export default ResourcesPage
