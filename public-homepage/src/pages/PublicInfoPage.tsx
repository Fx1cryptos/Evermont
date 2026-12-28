import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PublicDocument } from '@/components/PageBanner'
import { MembershipEnquiryForm } from '@/components/MembershipEnquiryForm'
import { NewMemberWelcomePanel } from '@/components/WelcomeCampaign'
import { REGISTER_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '@/content/publicPages'
import LegalDocumentPage from '@/pages/LegalDocumentPage'

type Info = { eyebrow: string; title: string; lede: string; alt: string; sections: [string, string][]; action?: { href: string; label: string; external?: boolean } }

const pages: Record<string, Info> = {
  '/security': {
    eyebrow: 'Security Information',
    title: 'Practical habits. No promise of absolute safety.',
    lede: 'This public site does not claim a security certification or promise that harm cannot happen. Use these general safety practices and contact EVERMONT if something feels wrong.',
    alt: 'EVERMONT Credit Union storefront with blue signage and a white facade.',
    action: { href: '/contact', label: 'Contact Support' },
    sections: [
      ['Protect your sign-in', 'Use the official member portal address. Use a unique password and sign out on shared devices.'],
      ['Never share authentication secrets', 'EVERMONT support will not need your password, PIN, one-time code, CVV number, seed phrase or private key through email or public chat.'],
      ['Share only what is necessary', 'Keep account numbers and sensitive financial information out of email and WhatsApp. Use the secure member portal for account-specific requests.'],
      ['Check links before signing in', 'Confirm the address bar shows https://app.evermontcredit.online before entering member credentials.'],
      ['Report a concern', `Contact ${SUPPORT_EMAIL} or use the official WhatsApp support link. Do not include the secret you were asked to share.`],
    ],
  },
  '/accessibility': {
    eyebrow: 'Accessibility',
    title: 'A commitment to pages people can use.',
    lede: 'We aim for readable type, keyboard access and layouts that work on a phone. This is not a claim that a formal audit has certified the site.',
    alt: 'EVERMONT Credit Union storefront with blue signage and a white facade.',
    sections: [
      ['What we design for', 'Semantic headings, labeled controls, visible focus states and a mobile menu that closes with Escape.'],
      ['What we do not claim', 'We do not state that every barrier has already been removed or that a formal accessibility audit has been completed.'],
      ['Report a barrier', `Email ${SUPPORT_EMAIL} or contact EVERMONT through WhatsApp with the page address and a description of the barrier.`],
    ],
  },
  '/disclosures': {
    eyebrow: 'Disclosures',
    title: 'What this website does not claim.',
    lede: 'Public service descriptions are informational. They are not financial advice or an offer, and do not confirm product availability or official status.',
    alt: 'EVERMONT Credit Union storefront with blue signage and a white facade.',
    sections: [
      ['No invented figures', 'Rates, yields, fees, customer counts, performance, market data and years in operation are not stated unless a source is identified.'],
      ['No unverified status', 'This website does not assert a banking licence, regulatory approval, deposit insurance, security certification or affiliation.'],
      ['Confirm before acting', `Use the member portal for account access or contact ${SUPPORT_EMAIL} to ask what is currently available.`],
    ],
  },
  '/open-account': {
    eyebrow: 'Membership',
    title: 'Begin with eligibility and a clear next step.',
    lede: 'EVERMONT is designed for individuals seeking a more considered financial experience. Membership is subject to eligibility review and approval.',
    alt: 'EVERMONT Credit Union storefront with blue signage and a white facade.',
    action: { href: REGISTER_URL, label: 'Continue to member portal registration', external: true },
    sections: [
      ['A review is required', 'Membership is subject to eligibility review and approval. An enquiry or registration does not automatically create an account or guarantee membership.'],
      ['The member portal is separate', 'If you choose to continue, registration takes place in the existing member portal. This public website does not receive or approve an application.'],
      ['Questions first', `Use this page’s limited enquiry form or contact ${SUPPORT_EMAIL}. Do not include passwords, account numbers or other sensitive financial details.`],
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
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 lg:px-12">
          {content.sections.map(([heading, body]) => <article key={heading} className="max-w-3xl border-t border-slate-200 pt-7 first:border-0 first:pt-0"><h2 className="font-serif text-2xl text-[#111B32] sm:text-3xl">{heading}</h2><p className="mt-3 leading-7 text-slate-600">{body}</p></article>)}
        </div>
      </section>
      {path === '/open-account' && <>
        <section className="border-t border-slate-200 bg-[#F7F8FA]" aria-labelledby="membership-form-note"><div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12"><p id="membership-form-note" className="max-w-3xl text-sm leading-7 text-slate-600">There is no public application-submission backend connected to this website. The form creates an email draft on your device; nothing is sent or stored until you choose to send it. Secure application intake and eligibility-review workflow configuration would be required for an online application.</p><div className="mt-8 max-w-2xl"><MembershipEnquiryForm /></div></div></section>
        <section aria-labelledby="onboarding-legal-links" className="border-t border-slate-200 bg-white"><div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12"><h2 id="onboarding-legal-links" className="font-serif text-2xl text-[#111B32]">Review before continuing</h2><p className="mt-2 text-sm leading-7 text-slate-600">Read the current privacy and terms information before you continue to portal registration.</p><div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold"><Link to="/privacy" className="text-[#0504AA] underline decoration-[#C9A227] underline-offset-4">Privacy Policy</Link><Link to="/terms" className="text-[#0504AA] underline decoration-[#C9A227] underline-offset-4">Terms &amp; Conditions</Link></div></div></section>
      </>}
      <p className="sr-only">Support handoff: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> <a href={SUPPORT_WHATSAPP_URL}>WhatsApp Support</a></p>
    </PublicDocument>
  )
}

export default PublicInfoPage
