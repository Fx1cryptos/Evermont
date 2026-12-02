import React from 'react'
import { Link } from 'react-router-dom'
import { PublicDocument } from '@/components/PageBanner'
import { LOGIN_URL } from '@/content/publicPages'

const sections = [
  ['A considered experience', 'EVERMONT’s private-wealth positioning centers on clear communication, personal attention and responsible service. This public page is an introduction, not an offer of investment management or fiduciary advice.'],
  ['Eligibility and review', 'Membership is subject to an eligibility review and approval. An enquiry, portal registration or page visit does not automatically create an account or guarantee acceptance.'],
  ['Service availability', 'Checking, savings, transfers, payment cards, lending, retirement and digital-asset services may depend on eligibility, provider arrangements and approval. Ask EVERMONT to confirm current availability and terms.'],
  ['Digital access and privacy', 'Account access is provided through the separate member portal. Do not send passwords, PINs, one-time codes, CVV numbers, seed phrases or private keys through this public site, email or chat.'],
] as const

export const PrivateWealthPage: React.FC = () => (
  <PublicDocument path="/private-wealth" eyebrow="Private Wealth" title="A more considered financial experience." lede="Where Private Wealth Is Protected. Built on Integrity. Guided by Excellence." imageAlt="City skyline at dusk reflected across calm water" actions={[{ href: '/open-account', label: 'Become a Member' }, { href: LOGIN_URL, label: 'Member Login', external: true }]}>
    <section className="bg-white" aria-labelledby="wealth-intro">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-16 lg:px-12 lg:py-24">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8D6A13]">The EVERMONT perspective</p><h2 id="wealth-intro" className="mt-4 font-serif text-4xl leading-tight text-[#111B32]">Discretion begins with being clear.</h2></div>
        <div className="space-y-5 text-base leading-8 text-slate-600">
          <p>EVERMONT is designed for individuals seeking a more considered financial experience. Membership is subject to eligibility review and approval.</p>
          <p>We aim to make the experience measured and straightforward: explain what is known, point to the right next step and avoid implying a service is live until its availability has been confirmed.</p>
          <p>Nothing on this page is personalized investment, legal, tax or lending advice. No return, approval, account feature or financial outcome is promised.</p>
        </div>
      </div>
    </section>
    <section className="bg-[#F7F8FA]" aria-label="Private wealth service principles">
      <div className="mx-auto grid max-w-7xl gap-px border-y border-slate-200 bg-slate-200 md:grid-cols-2">
        {sections.map(([title, body], index) => <article key={title} className="bg-white px-5 py-10 sm:px-8 lg:px-12 lg:py-12"><p className="text-xs font-semibold tracking-[0.16em] text-[#9B7B2A]">0{index + 1}</p><h2 className="mt-4 font-serif text-2xl text-[#111B32]">{title}</h2><p className="mt-3 text-sm leading-7 text-slate-600">{body}</p></article>)}
      </div>
    </section>
    <section className="bg-[#10182B] text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12 lg:py-16">
        <div><h2 className="font-serif text-3xl">Membership starts with a review.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-white/75">Contact the team with general questions, or continue to the existing portal to review registration steps.</p></div>
        <Link to="/contact" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#C9A227] px-6 py-3 text-sm font-semibold text-[#111B32] transition hover:bg-[#E3C978]">Contact EVERMONT</Link>
      </div>
    </section>
  </PublicDocument>
)

export default PrivateWealthPage
