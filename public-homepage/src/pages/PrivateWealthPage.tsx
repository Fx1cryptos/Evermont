import React from 'react'
import { PublicDocument } from '@/components/PageBanner'
import { NextStepsBand, RelatedLinks } from '@/components/PublicSections'
import { LOGIN_URL } from '@/content/publicPages'

const sections = [
  ['A considered experience', 'EVERMONT’s private-wealth positioning centers on clear communication, personal attention and responsible service. This public page is an introduction, not an offer of investment management or fiduciary advice.'],
  ['Eligibility and review', 'Membership is subject to an eligibility review and approval. An enquiry, portal registration or page visit does not automatically create an account or guarantee acceptance.'],
  ['Service availability', 'Checking, savings, transfers, payment cards, lending, retirement and digital-asset services may depend on eligibility, provider arrangements and approval. Ask EVERMONT to confirm current availability and terms.'],
  ['Digital access and privacy', 'Account access is provided through the separate member portal. Do not send passwords, PINs, one-time codes, CVV numbers, seed phrases or private keys through this public site, email or chat.'],
] as const

const expectations = [
  'What each service covers and who it is for',
  'What to confirm before relying on availability or terms',
  'Where registration, sign-in and account access take place',
] as const

export const PrivateWealthPage: React.FC = () => (
  <PublicDocument
    path="/private-wealth"
    eyebrow="Private Wealth"
    title="A more considered financial experience."
    lede="A considered approach to private wealth. Built on Integrity. Guided by Excellence."
    imageAlt="EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance."
    actions={[{ href: '/open-account', label: 'Explore Membership' }, { href: LOGIN_URL, label: 'Member Login', external: true }]}
  >
    <section className="bg-evermont-white" aria-labelledby="wealth-intro">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-16 lg:px-12 lg:py-24">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">The EVERMONT perspective</p>
          <h2 id="wealth-intro" className="mt-4 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Discretion begins with being clear.</h2>
        </div>
        <div>
          <div className="space-y-5 text-base leading-8 text-evermont-muted">
            <p className="text-lg leading-8 text-evermont-dark sm:text-xl sm:leading-9">EVERMONT is designed for individuals seeking a more considered financial experience. Membership is subject to eligibility review and approval.</p>
            <p>We aim to make the experience measured and straightforward: explain what is known, point to the right next step and avoid implying a service is live until its availability has been confirmed.</p>
            <p>Nothing on this page is personalized investment, legal, tax or lending advice. No return, approval, account feature or financial outcome is promised.</p>
          </div>
          <ul className="mt-8 grid gap-3 border-t border-evermont-border pt-6 text-sm leading-6 text-evermont-dark sm:grid-cols-3">
            {expectations.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-evermont-gold" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>

    <section className="border-y border-evermont-border bg-evermont-light" aria-labelledby="wealth-principles">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">What shapes the approach</p>
          <h2 id="wealth-principles" className="mt-3 font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Principles for a considered relationship.</h2>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {sections.map(([title, body]) => (
            <article key={title} className="rounded-2xl border border-evermont-border bg-evermont-white p-7 sm:p-8">
              <h3 className="font-serif text-2xl text-evermont-dark">{title}</h3>
              <p className="mt-3 text-sm leading-7 text-evermont-muted">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <RelatedLinks
      links={[
        { label: 'Membership & open an account', description: 'Eligibility review and how to begin.', href: '/open-account' },
        { label: 'How it works', description: 'The membership journey, stage by stage.', href: '/how-it-works' },
        { label: 'Banking services directory', description: 'Every service page and its current status.', href: '/services' },
        { label: 'Frequently asked questions', description: 'Answers about membership, access and security.', href: '/faq' },
      ]}
    />

    <NextStepsBand
      title="Membership starts with a review."
      body="Contact the team with general questions, or continue to the existing member portal to review registration steps."
      actions={[{ href: '/contact', label: 'Contact EVERMONT' }, { href: '/open-account', label: 'Explore membership' }]}
    />
  </PublicDocument>
)

export default PrivateWealthPage
