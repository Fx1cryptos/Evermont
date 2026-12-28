import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Check, Globe2, LockKeyhole } from 'lucide-react'
import { PublicDocument } from '@/components/PageBanner'
import { NextStepsBand, RelatedLinks } from '@/components/PublicSections'
import { LOGIN_URL, REGISTER_URL, SUPPORT_EMAIL } from '@/content/publicPages'

const steps = [
  {
    title: 'Review membership information',
    body: 'Start with the membership page. It explains eligibility review, the separate member portal and the limited enquiry form. Nothing on this public website is an application for an account.',
    link: { href: '/open-account', label: 'Membership & opening an account', external: false },
  },
  {
    title: 'Confirm eligibility and ask questions',
    body: 'Membership is subject to eligibility review and approval. Contact EVERMONT to ask about your circumstances and what the process involves before sharing any personal information.',
    link: { href: '/contact', label: 'Contact EVERMONT', external: false },
  },
  {
    title: 'Continue to the secure member portal',
    body: 'Registration takes place in the separate member portal at app.evermontcredit.online. The portal lists the information it needs and handles registration directly; this website does not receive or approve an application.',
    link: { href: REGISTER_URL, label: 'Continue to member registration', external: true },
  },
  {
    title: 'Confirm access and use member services',
    body: 'Once access is confirmed, sign in through the member portal to use the services available to you. Account-specific questions are handled inside the portal or through support.',
    link: { href: LOGIN_URL, label: 'Open Member Login', external: true },
  },
] as const

const places = [
  {
    title: 'This public website',
    icon: Globe2,
    intro: 'Informational pages only. Nothing here is an application, offer or account view.',
    items: [
      'Service and membership information',
      'General guides and frequently asked questions',
      'Contact and enquiry forms that open an email draft on your device',
      'No balances, transactions or banking credentials',
    ],
  },
  {
    title: 'The separate member portal',
    icon: LockKeyhole,
    intro: 'Registration, sign-in and account-specific services live at app.evermontcredit.online.',
    items: [
      'Member registration and sign-in',
      'Account-specific services once access is confirmed',
      'Secure support channels for signed-in members',
      'Information about what registration requires',
    ],
  },
] as const

const preparation = [
  ['Write down your questions', 'Note what you want to know about eligibility, availability, terms or timing so nothing important is missed in a reply.'],
  ['Share identity details only through the portal', 'If the member portal requests identity, contact or eligibility details, provide them there — never by public email or chat.'],
  ['Keep secrets private', 'Never share your password, PIN, one-time codes, CVV number, seed phrase, private key or full account numbers through public channels.'],
] as const

export const HowItWorksPage: React.FC = () => (
  <PublicDocument
    path="/how-it-works"
    eyebrow="How it works"
    title="From first question to member access."
    lede="A clear view of the membership journey: what happens on this public website, where registration takes place, and what to confirm before you continue."
    imageAlt="EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance."
    actions={[{ href: '/open-account', label: 'Explore membership' }, { href: '/contact', label: 'Ask a question' }]}
  >
    <section className="bg-evermont-white" aria-labelledby="journey-title">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">The membership journey</p>
          <h2 id="journey-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark text-balance sm:text-4xl">Four stages, each with a clear home.</h2>
          <p className="mt-4 text-base leading-7 text-evermont-muted">Each stage below says what happens, where it happens, and what is confirmed at that point. An enquiry or portal registration does not confirm that an account has been opened.</p>
        </div>
        <ol className="mt-10 grid gap-8 lg:grid-cols-2">
          {steps.map(({ title, body, link }, index) => (
            <li key={title} className="flex flex-col rounded-2xl border border-evermont-border bg-evermont-white p-7 sm:p-8">
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-evermont-dark text-sm font-semibold text-evermont-lime" aria-hidden="true">{index + 1}</span>
              <h3 className="mt-5 font-serif text-2xl text-evermont-dark">{title}</h3>
              <p className="mt-3 flex-1 text-sm leading-7 text-evermont-muted">{body}</p>
              {link.external
                ? <a href={link.href} className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4 hover:text-evermont-dark">{link.label}<ArrowUpRight className="size-4" aria-hidden="true" /></a>
                : <Link to={link.href} className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4 hover:text-evermont-dark">{link.label}<ArrowUpRight className="size-4" aria-hidden="true" /></Link>}
            </li>
          ))}
        </ol>
      </div>
    </section>

    <section className="border-y border-evermont-border bg-evermont-light" aria-labelledby="places-title">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">What happens where</p>
          <h2 id="places-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark text-balance sm:text-4xl">Two places, kept clearly separate.</h2>
        </div>
        <div className="mt-9 grid gap-5 lg:grid-cols-2">
          {places.map(({ title, icon: Icon, intro, items }) => (
            <article key={title} className="rounded-2xl border border-evermont-border bg-evermont-white p-7 sm:p-8">
              <div className="flex items-center gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><Icon className="size-5" /></span>
                <h3 className="font-serif text-2xl text-evermont-dark">{title}</h3>
              </div>
              <p className="mt-4 text-sm leading-7 text-evermont-muted">{intro}</p>
              <ul className="mt-5 space-y-3 text-sm leading-6 text-evermont-dark">
                {items.map((item) => <li key={item} className="flex items-start gap-3"><Check className="mt-1 size-4 shrink-0 text-evermont-blue" aria-hidden="true" /><span>{item}</span></li>)}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section className="bg-evermont-white" aria-labelledby="prepare-title">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Before you begin</p>
          <h2 id="prepare-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark text-balance sm:text-4xl">A few things to prepare.</h2>
        </div>
        <div className="mt-9 grid gap-5 md:grid-cols-3">
          {preparation.map(([heading, body]) => (
            <article key={heading} className="border-t-2 border-evermont-gold/70 pt-5">
              <h3 className="font-serif text-xl text-evermont-dark">{heading}</h3>
              <p className="mt-2 text-sm leading-7 text-evermont-muted">{body}</p>
            </article>
          ))}
        </div>
        <p className="mt-8 text-sm leading-7 text-evermont-muted">Questions before you start? Email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{SUPPORT_EMAIL}</a> or use the <Link to="/contact" className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">contact page</Link>.</p>
      </div>
    </section>

    <NextStepsBand
      title="Ready to take the first step?"
      body="Review the membership information, or ask a question first. Eligibility review and approval apply to every membership."
      actions={[{ href: '/open-account', label: 'Explore membership' }, { href: '/contact', label: 'Contact EVERMONT' }]}
    />

    <RelatedLinks
      links={[
        { label: 'Membership & open an account', description: 'Eligibility review, the member portal and the enquiry form.', href: '/open-account' },
        { label: 'Frequently asked questions', description: 'Answers about membership, access, security and services.', href: '/faq' },
        { label: 'Security & account safety', description: 'Practical habits that protect your sign-in details.', href: '/security' },
        { label: 'Banking services directory', description: 'Every service page and its current status in one list.', href: '/services' },
      ]}
    />
  </PublicDocument>
)

export default HowItWorksPage
