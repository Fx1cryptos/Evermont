import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PublicDocument } from '@/components/PageBanner'
import { MembershipEnquiryForm } from '@/components/MembershipEnquiryForm'
import { NextStepsBand, RelatedLinks, type RelatedLink, type SectionAction } from '@/components/PublicSections'
import { NewMemberWelcomePanel } from '@/components/WelcomeCampaign'
import { REGISTER_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '@/content/publicPages'
import LegalDocumentPage from '@/pages/LegalDocumentPage'

type Info = {
  eyebrow: string
  title: string
  lede: string
  alt: string
  sections: [string, string][]
  action?: { href: string; label: string; external?: boolean }
  nextSteps: { title: string; body: string; actions: SectionAction[] }
  related: RelatedLink[]
}

const pages: Record<string, Info> = {
  '/security': {
    eyebrow: 'Security Information',
    title: 'Practical habits. No promise of absolute safety.',
    lede: 'This public site does not claim a security certification or promise that harm cannot happen. Use these general safety practices and contact EVERMONT if something feels wrong.',
    alt: 'EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance.',
    action: { href: '/contact', label: 'Contact Support' },
    sections: [
      ['Protect your sign-in', 'Use the official member portal address. Use a unique password and sign out on shared devices.'],
      ['Never share authentication secrets', 'EVERMONT support will not need your password, PIN, one-time code, CVV number, seed phrase or private key through email or public chat.'],
      ['Share only what is necessary', 'Keep account numbers and sensitive financial information out of email and WhatsApp. Use the secure member portal for account-specific requests.'],
      ['Check links before signing in', 'Confirm the address bar shows https://app.evermontcredit.online before entering member credentials.'],
      ['Report a concern', `Contact ${SUPPORT_EMAIL} or use the official WhatsApp support link. Do not include the secret you were asked to share.`],
    ],
    nextSteps: {
      title: 'Something feels wrong? Tell us early.',
      body: 'Contact EVERMONT through its published channels. Do not include the secret, password or code you were asked to share in any message.',
      actions: [{ href: '/contact', label: 'Contact EVERMONT' }, { href: '/faq', label: 'Read the FAQs' }],
    },
    related: [
      { label: 'How it works', description: 'Where sign-in happens and what stays private.', href: '/how-it-works' },
      { label: 'Frequently asked questions', description: 'Account access and security answers.', href: '/faq' },
      { label: 'Digital asset risk notice', description: 'Risk and transparency for $EVERMONT information.', href: '/digital-assets#risk-notice' },
      { label: 'Membership & open an account', description: 'Eligibility review and how to begin.', href: '/open-account' },
    ],
  },
  '/accessibility': {
    eyebrow: 'Accessibility',
    title: 'A commitment to pages people can use.',
    lede: 'We aim for readable type, keyboard access and layouts that work on a phone. This is not a claim that a formal audit has certified the site.',
    alt: 'EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance.',
    sections: [
      ['What we design for', 'Semantic headings, labeled controls, visible focus states and a mobile menu that closes with Escape.'],
      ['What we do not claim', 'We do not state that every barrier has already been removed or that a formal accessibility audit has been completed.'],
      ['Report a barrier', `Email ${SUPPORT_EMAIL} or contact EVERMONT through WhatsApp with the page address and a description of the barrier.`],
    ],
    nextSteps: {
      title: 'Found a barrier on this site?',
      body: 'Tell EVERMONT which page you were using and what got in the way so it can be reviewed.',
      actions: [{ href: '/contact', label: 'Contact EVERMONT' }, { href: `/faq`, label: 'Read the FAQs' }],
    },
    related: [
      { label: 'Contact EVERMONT', description: 'Report a barrier by email or WhatsApp.', href: '/contact' },
      { label: 'Privacy Policy', description: 'How the public site approaches personal information.', href: '/privacy' },
      { label: 'Terms and Conditions', description: 'Terms for using the public website.', href: '/terms' },
      { label: 'Frequently asked questions', description: 'Common questions, answered plainly.', href: '/faq' },
    ],
  },
  '/disclosures': {
    eyebrow: 'Disclosures',
    title: 'What this website does not claim.',
    lede: 'Public service descriptions are informational. They are not financial advice or an offer, and do not confirm product availability or official status.',
    alt: 'EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance.',
    sections: [
      ['No invented figures', 'Rates, yields, fees, customer counts, performance, market data and years in operation are not stated unless a source is identified.'],
      ['No unverified status', 'This website does not assert a banking licence, regulatory approval, deposit insurance, security certification or affiliation.'],
      ['Confirm before acting', `Use the member portal for account access or contact ${SUPPORT_EMAIL} to ask what is currently available.`],
    ],
    nextSteps: {
      title: 'Confirm before you act.',
      body: 'Service availability, eligibility and terms are confirmed directly. Ask EVERMONT before relying on anything that is not published in writing.',
      actions: [{ href: '/contact', label: 'Contact EVERMONT' }, { href: '/open-account', label: 'Explore membership' }],
    },
    related: [
      { label: 'Banking services directory', description: 'Every service page and its current status.', href: '/services' },
      { label: 'Digital Assets', description: 'Read-only $EVERMONT information and risk notice.', href: '/digital-assets' },
      { label: 'Frequently asked questions', description: 'Answers about pricing, services and access.', href: '/faq' },
      { label: 'Contact EVERMONT', description: 'Ask what is currently available.', href: '/contact' },
    ],
  },
  '/open-account': {
    eyebrow: 'Membership',
    title: 'Begin with eligibility and a clear next step.',
    lede: 'EVERMONT is designed for individuals seeking a more considered financial experience. Membership is subject to eligibility review and approval.',
    alt: 'EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance.',
    action: { href: REGISTER_URL, label: 'Continue to member portal registration', external: true },
    sections: [
      ['A review is required', 'Membership is subject to eligibility review and approval. An enquiry or registration does not automatically create an account or guarantee membership.'],
      ['The member portal is separate', 'If you choose to continue, registration takes place in the existing member portal. This public website does not receive or approve an application.'],
      ['Questions first', `Use the limited enquiry form below or contact ${SUPPORT_EMAIL}. Do not include passwords, account numbers or other sensitive financial details.`],
    ],
    nextSteps: {
      title: 'Ready to continue?',
      body: 'Registration takes place in the separate member portal. Completing registration does not guarantee membership; eligibility review and approval apply.',
      actions: [{ href: REGISTER_URL, label: 'Continue to member registration', external: true }, { href: '/how-it-works', label: 'See how it works' }],
    },
    related: [
      { label: 'How it works', description: 'The membership journey, stage by stage.', href: '/how-it-works' },
      { label: 'Frequently asked questions', description: 'Answers about eligibility and registration.', href: '/faq' },
      { label: 'Security & account safety', description: 'Habits that protect your sign-in details.', href: '/security' },
      { label: 'Banking services directory', description: 'Every service page and its current status.', href: '/services' },
    ],
  },
}

export const PublicInfoPage: React.FC = () => {
  const path = useLocation().pathname
  if (path === '/privacy' || path === '/terms') return <LegalDocumentPage />
  const content = pages[path] ?? pages['/disclosures']
  const docPath = pages[path] ? path : '/disclosures'
  return (
    <PublicDocument path={docPath} eyebrow={content.eyebrow} title={content.title} lede={content.lede} imageAlt={content.alt} actions={content.action ? [content.action] : undefined}>
      {path === '/open-account' && <NewMemberWelcomePanel />}
      <section className="bg-evermont-white" aria-label={`${content.eyebrow} details`}>
        <div className="mx-auto grid max-w-7xl gap-5 px-5 py-16 sm:px-8 md:grid-cols-2 lg:px-12 lg:py-20">
          {content.sections.map(([heading, body]) => (
            <article key={heading} className="rounded-2xl border border-evermont-border bg-evermont-white p-7 sm:p-8">
              <span className="block h-0.5 w-10 bg-evermont-gold" aria-hidden="true" />
              <h2 className="mt-5 font-serif text-2xl text-evermont-dark sm:text-3xl">{heading}</h2>
              <p className="mt-3 text-sm leading-7 text-evermont-muted sm:text-base sm:leading-8">{body}</p>
            </article>
          ))}
        </div>
      </section>
      {path === '/open-account' && (
        <>
          <section className="border-t border-evermont-border bg-evermont-light" aria-labelledby="membership-form-note">
            <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:px-12 lg:py-16">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Membership enquiry</p>
                <h2 className="mt-3 font-serif text-3xl leading-tight text-evermont-dark text-balance sm:text-4xl">Ask before you apply.</h2>
                <p id="membership-form-note" className="mt-4 text-sm leading-7 text-evermont-muted">There is no public application-submission backend connected to this website. The form creates an email draft on your device; nothing is sent or stored until you choose to send it. Secure application intake and eligibility-review workflow configuration would be required for an online application.</p>
              </div>
              <div><MembershipEnquiryForm /></div>
            </div>
          </section>
          <section aria-labelledby="onboarding-legal-links" className="border-t border-evermont-border bg-evermont-white">
            <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12">
              <h2 id="onboarding-legal-links" className="font-serif text-2xl text-evermont-dark">Review before continuing</h2>
              <p className="mt-2 text-sm leading-7 text-evermont-muted">Read the current privacy and terms information before you continue to portal registration.</p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
                <Link to="/privacy" className="text-evermont-blue underline decoration-evermont-gold underline-offset-4">Privacy Policy</Link>
                <Link to="/terms" className="text-evermont-blue underline decoration-evermont-gold underline-offset-4">Terms &amp; Conditions</Link>
              </div>
            </div>
          </section>
        </>
      )}
      <NextStepsBand title={content.nextSteps.title} body={content.nextSteps.body} actions={content.nextSteps.actions} />
      <RelatedLinks links={content.related} />
      <p className="sr-only">Support handoff: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> <a href={SUPPORT_WHATSAPP_URL}>WhatsApp Support</a></p>
    </PublicDocument>
  )
}

export default PublicInfoPage
