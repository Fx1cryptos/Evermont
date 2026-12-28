import React from 'react'
import { useLocation } from 'react-router-dom'
import { ClipboardCheck, FileText, ListChecks, Users } from 'lucide-react'
import { PublicDocument, StatusPill } from '@/components/PageBanner'
import { NextStepsBand, RelatedLinks } from '@/components/PublicSections'
import { SUPPORT_EMAIL } from '@/content/publicPages'
import type { BrandAssetKey } from '@/constants/brandAssets'

type ProductContent = {
  eyebrow: string
  title: string
  lede: string
  alt: string
  asset: BrandAssetKey
  status: string
  covers: string
  audience: string
  steps: [string, string][]
  conditions: [string, string][]
  help: string
  related: { label: string; description: string; href: string }[]
}

const products: Record<string, ProductContent> = {
  '/checking': {
    eyebrow: 'Checking · Informational page',
    title: 'A clear place for everyday banking information.',
    lede: 'Explore checking information with a considered, straightforward experience. Account opening and sign-in continue through the separate member portal.',
    alt: 'EVERMONT checking campaign artwork with a branded card and everyday banking imagery.',
    asset: 'checking',
    status: 'Confirm availability directly',
    covers: 'This page explains what checking information EVERMONT publishes publicly and the questions to ask before relying on a checking account. It does not list account terms, fees or minimums.',
    audience: 'Visitors comparing everyday banking options, or looking for the right next step to ask about a checking relationship with EVERMONT.',
    steps: [
      ['Read the overview', 'Start with the information here, then review related pages such as savings and membership.'],
      ['Confirm availability and terms', 'Ask EVERMONT whether checking is currently available to you and request the current fees, features and requirements in writing.'],
      ['Continue through the member portal', 'If you decide to proceed, account opening and sign-in take place in the separate member portal once your eligibility is confirmed.'],
    ],
    conditions: [
      ['Eligibility review', 'Membership is subject to eligibility review and approval. An enquiry or registration does not guarantee a checking account.'],
      ['Terms are not published here', 'Fees, minimums, features and availability are not stated on this public page. Confirm them directly before relying on them.'],
      ['Account access stays separate', 'Balances and transactions are only shown inside the member portal. This public website never displays them.'],
    ],
    help: 'Email EVERMONT or use the contact page to ask about checking availability, eligibility and next steps.',
    related: [
      { label: 'Savings accounts', description: 'What to ask about savings and what is not published here.', href: '/savings' },
      { label: 'How it works', description: 'The full membership journey, step by step.', href: '/how-it-works' },
      { label: 'Banking services directory', description: 'Every service page and its current status in one list.', href: '/services' },
      { label: 'Security & account safety', description: 'Practical habits that protect your sign-in details.', href: '/security' },
    ],
  },
  '/savings': {
    eyebrow: 'Savings · Information only',
    title: 'Make room for a future goal.',
    lede: 'Savings information, presented without an unpublished rate or return. Product availability and conditions must be confirmed directly.',
    alt: 'EVERMONT Credit Union storefront used as brand artwork for savings information.',
    asset: 'aboutStorefront',
    status: 'Information only',
    covers: 'This page offers a plain-language overview of savings at EVERMONT and the questions worth asking. It explains what is not published here and where confirmed details come from.',
    audience: 'Anyone setting money aside for a goal — an emergency buffer, a planned purchase or a longer horizon — who wants to understand what a savings relationship involves.',
    steps: [
      ['Decide what the money is for', 'A clear purpose helps you ask the right questions about access, timing and terms.'],
      ['Ask what is currently available', 'Contact EVERMONT to confirm whether a savings option is offered and request its terms in writing.'],
      ['Review confirmed terms before proceeding', 'Any rate, fee or condition that applies to you belongs in a direct reply or the member portal, not in a public headline.'],
    ],
    conditions: [
      ['No published yield', 'This public page does not state a dividend rate, return or guaranteed outcome.'],
      ['Eligibility applies', 'Membership and savings availability are subject to eligibility review and approval.'],
      ['General information only', 'Nothing on this page is financial advice or a product offer.'],
    ],
    help: `Contact ${SUPPORT_EMAIL} or use the contact page to ask about savings availability and next steps.`,
    related: [
      { label: 'Checking accounts', description: 'Everyday banking information and what to confirm.', href: '/checking' },
      { label: 'Membership & open an account', description: 'Eligibility review and how to begin.', href: '/open-account' },
      { label: 'Financial resources', description: 'Guides on saving and budgeting basics.', href: '/resources' },
      { label: 'Contact EVERMONT', description: 'Ask a question by email or WhatsApp.', href: '/contact' },
    ],
  },
  '/mortgages': {
    eyebrow: 'Mortgages · Information only',
    title: 'Mortgage information, without assumptions.',
    lede: 'Explore general mortgage information and the questions to confirm before applying. No mortgage product, rate, approval or eligibility decision is represented as available here.',
    alt: 'EVERMONT checking campaign artwork used as brand imagery; it does not represent a mortgage product or branch.',
    asset: 'checking',
    status: 'No approval or pricing represented',
    covers: 'This page outlines general mortgage information and what to clarify before any application. No mortgage product, rate, approval or eligibility decision is represented as available here.',
    audience: 'Visitors preparing for a property purchase or refinancing conversation who want to know what to clarify first.',
    steps: [
      ['Clarify what may be available', 'Ask whether mortgage options are currently offered, which locations and property types may be considered, and what borrower criteria apply.'],
      ['Prepare documentation', 'If an application is offered, confirm the identity, income, property and financial documents required through the verified process. Do not send sensitive documents by public email.'],
      ['Understand the full obligation', 'Ask for rates, fees, repayment periods and approval conditions in writing, and compare the full repayment obligation before committing.'],
    ],
    conditions: [
      ['No pricing or approval here', 'Rates, fees, eligibility and approval are not published or guaranteed on this page.'],
      ['Subject to review', 'Any mortgage request is subject to eligibility review, property assessment and approval through the lender’s process.'],
      ['Borrow responsibly', 'Consider whether repayments would remain manageable if your circumstances changed.'],
    ],
    help: 'Use the mortgage enquiry option on the contact page or email EVERMONT to ask what is currently available.',
    related: [
      { label: 'Mortgage enquiry', description: 'Send a mortgage question through the contact page.', href: '/contact?category=Mortgage%20enquiry' },
      { label: 'Loans and credit', description: 'Borrowing considerations and digital-asset risk.', href: '/loans' },
      { label: 'How it works', description: 'How membership and eligibility review fit together.', href: '/how-it-works' },
      { label: 'Financial resources', description: 'Planning basics written to be read.', href: '/resources' },
    ],
  },
  '/credit-card': {
    eyebrow: 'Cards · Informational page',
    title: 'Card information, stated plainly.',
    lede: 'This page provides general information only. Card availability, pricing, rewards and eligibility are not confirmed here.',
    alt: 'EVERMONT checking campaign artwork with a branded card, used as illustrative financial-services artwork.',
    asset: 'checking',
    status: 'Confirm availability directly',
    covers: 'This page provides general information about payment cards. Availability, pricing, rewards and eligibility are not confirmed here.',
    audience: 'Visitors who want to understand which card details are published and how to confirm current information before applying.',
    steps: [
      ['Ask what is available', 'Contact EVERMONT to confirm whether a card product is currently offered and request its current terms.'],
      ['Review pricing and features in writing', 'Current card pricing, rewards and charges are not published here. Ask for confirmed details before applying.'],
      ['Use your card safely', 'Never share a card security code, PIN or one-time passcode in public messages, email or chat.'],
    ],
    conditions: [
      ['No pricing figures', 'Current card pricing, rewards and charges are not published on this page.'],
      ['Eligibility and approval', 'Any card request is subject to eligibility review and approval.'],
      ['Protect your card details', 'EVERMONT support will not ask for your full card number or security code by email or public chat.'],
    ],
    help: 'Contact EVERMONT to ask about card availability, terms and how to continue.',
    related: [
      { label: 'Security & account safety', description: 'Habits that protect cards and sign-in details.', href: '/security' },
      { label: 'Banking services directory', description: 'See the status of every listed service.', href: '/services' },
      { label: 'Checking accounts', description: 'Everyday banking information and next steps.', href: '/checking' },
      { label: 'Contact EVERMONT', description: 'Ask a question by email or WhatsApp.', href: '/contact' },
    ],
  },
  '/loans': {
    eyebrow: 'Loans and Credit · Educational information',
    title: 'Understand financing and borrowing risks first.',
    lede: 'Explore general financing information and digital-asset collateral risk. EVERMONT does not represent that a loan or credit product is currently available, and no rate, approval or loan terms are offered on this page.',
    alt: 'EVERMONT crypto-loans campaign artwork with a mobile banking interface; all displayed figures are illustrative and not actual account or loan data.',
    asset: 'cryptoLoans',
    status: 'Educational information only',
    covers: 'This page explains general financing information and digital-asset collateral risk. EVERMONT does not represent that a loan or credit product is currently available, and no rate, approval or loan terms are offered here.',
    audience: 'Visitors comparing borrowing options who want a plain-language checklist before speaking with anyone about credit.',
    steps: [
      ['Check availability and eligibility', 'Ask EVERMONT whether any financing option is currently available and what eligibility criteria apply. An enquiry is not an application, offer or approval.'],
      ['Compare the total cost', 'Review the total repayment obligation, fees, repayment schedule and consequences of missed payments before accepting any credit. Do not borrow more than you can repay.'],
      ['Review collateral carefully', 'Digital-asset prices can change quickly. Collateral, liquidation terms and providers require careful review, and no terms are implied here.'],
    ],
    conditions: [
      ['No offer or approval', 'No loan availability, rate, approval or terms are represented as confirmed on this page.'],
      ['Borrow responsibly', 'Consider the full repayment obligation and what a missed payment would mean for you.'],
      ['Digital-asset risk', 'Digital-asset collateral can lose value quickly, and no specific terms are implied by this page.'],
    ],
    help: `Email ${SUPPORT_EMAIL} to ask about current financing information, or review the mortgage page for property-related questions.`,
    related: [
      { label: 'Mortgages', description: 'Mortgage information and preparation questions.', href: '/mortgages' },
      { label: 'Financial resources', description: 'Budgeting and planning basics.', href: '/resources' },
      { label: 'Security & account safety', description: 'Protect your accounts and personal details.', href: '/security' },
      { label: 'Contact EVERMONT', description: 'Ask a question by email or WhatsApp.', href: '/contact' },
    ],
  },
  '/retirement': {
    eyebrow: 'Retirement · Educational information',
    title: 'Planning information for a longer horizon.',
    lede: 'General educational information only. This page does not state that EVERMONT sponsors, administers or manages a retirement plan.',
    alt: 'EVERMONT storefront brand artwork used with general retirement information.',
    asset: 'aboutStorefront',
    status: 'Educational information only',
    covers: 'This page offers general educational information about retirement planning horizons. It does not state that EVERMONT sponsors, administers or manages a retirement plan.',
    audience: 'Visitors beginning to think about long-term planning and the questions worth asking before choosing any product.',
    steps: [
      ['Start with your time horizon', 'Planning starts with a horizon and a question: what has to be true later? Write it down before comparing options.'],
      ['Confirm any plan with its sponsor', 'Employer plan features vary. Confirm details with the plan sponsor or a qualified professional; nothing here is a plan document.'],
      ['Ask EVERMONT what it provides', 'Contact EVERMONT to confirm whether any retirement-related information or service is currently available.'],
    ],
    conditions: [
      ['No performance claims', 'Returns, projections and contribution limits are not stated here.'],
      ['Not personal advice', 'This page is educational and is not personal financial, tax or legal advice.'],
      ['No plan sponsorship claim', 'This page does not claim EVERMONT sponsors, administers or manages a retirement plan.'],
    ],
    help: `Contact ${SUPPORT_EMAIL} or use the separate member portal for account-specific questions.`,
    related: [
      { label: 'Private wealth', description: 'A considered approach to financial relationships.', href: '/private-wealth' },
      { label: 'Savings accounts', description: 'Planning for nearer-term goals.', href: '/savings' },
      { label: 'Financial resources', description: 'Planning basics and online security guides.', href: '/resources' },
      { label: 'Contact EVERMONT', description: 'Ask a question by email or WhatsApp.', href: '/contact' },
    ],
  },
}

export const ServicePage: React.FC = () => {
  const { pathname } = useLocation()
  const content = products[pathname] ?? products['/checking']
  const path = products[pathname] ? pathname : '/checking'
  const actions = path === '/mortgages'
    ? [{ href: '/contact?category=Mortgage%20enquiry', label: 'Send a mortgage enquiry' }, { href: '/services', label: 'All services' }]
    : [{ href: '/open-account', label: 'Explore membership' }, { href: '/contact', label: 'Ask EVERMONT' }]

  return (
    <PublicDocument path={path} eyebrow={content.eyebrow} title={content.title} lede={content.lede} imageAlt={content.alt} actions={actions}>
      <section className="bg-evermont-white" aria-labelledby="service-overview-title">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Service overview</p>
              <h2 id="service-overview-title" className="mt-3 font-serif text-3xl leading-tight text-evermont-dark text-balance sm:text-4xl">The essentials, stated plainly.</h2>
            </div>
            <StatusPill status={content.status} />
          </div>
          <div className="mt-9 grid gap-5 lg:grid-cols-2">
            <article className="rounded-2xl border border-evermont-border bg-evermont-white p-7 sm:p-8">
              <span className="flex size-11 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><FileText className="size-5" /></span>
              <h3 className="mt-5 font-serif text-2xl text-evermont-dark">What this page covers</h3>
              <p className="mt-3 text-sm leading-7 text-evermont-muted sm:text-base">{content.covers}</p>
            </article>
            <article className="rounded-2xl border border-evermont-border bg-evermont-white p-7 sm:p-8">
              <span className="flex size-11 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><Users className="size-5" /></span>
              <h3 className="mt-5 font-serif text-2xl text-evermont-dark">Who it is for</h3>
              <p className="mt-3 text-sm leading-7 text-evermont-muted sm:text-base">{content.audience}</p>
            </article>
          </div>
        </div>
      </section>

      <section className="border-y border-evermont-border bg-evermont-light" aria-labelledby="service-steps-title">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="flex items-center gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-evermont-border bg-evermont-white text-evermont-blue" aria-hidden="true"><ListChecks className="size-5" /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">How it works</p>
              <h2 id="service-steps-title" className="mt-1 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">Three steps, in order.</h2>
            </div>
          </div>
          <ol className="mt-9 grid gap-6 md:grid-cols-3">
            {content.steps.map(([heading, body], index) => (
              <li key={heading} className="flex flex-col border-t border-evermont-border pt-5">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-evermont-dark text-sm font-semibold text-evermont-lime" aria-hidden="true">{index + 1}</span>
                <h3 className="mt-4 font-serif text-xl text-evermont-dark">{heading}</h3>
                <p className="mt-2 text-sm leading-6 text-evermont-muted">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-evermont-white" aria-labelledby="service-conditions-title">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="flex items-center gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-evermont-border bg-evermont-light text-evermont-blue" aria-hidden="true"><ClipboardCheck className="size-5" /></span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Eligibility &amp; conditions</p>
              <h2 id="service-conditions-title" className="mt-1 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">What to confirm before relying on it.</h2>
            </div>
          </div>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {content.conditions.map(([heading, body]) => (
              <article key={heading} className="border-t-2 border-evermont-gold/70 pt-5">
                <h3 className="font-serif text-xl text-evermont-dark">{heading}</h3>
                <p className="mt-2 text-sm leading-7 text-evermont-muted">{body}</p>
              </article>
            ))}
          </div>
          <p className="mt-8 max-w-3xl rounded-2xl border border-evermont-border bg-evermont-light p-5 text-sm leading-7 text-evermont-muted">{content.help}</p>
        </div>
      </section>

      <NextStepsBand
        title="Still have a question about this service?"
        body="Membership is subject to eligibility review and approval, and service availability is confirmed directly. Ask EVERMONT before you rely on anything you have not seen in writing."
        actions={[{ href: '/contact', label: 'Contact EVERMONT' }, { href: '/open-account', label: 'Explore membership' }]}
      />

      <RelatedLinks links={content.related} />
    </PublicDocument>
  )
}

export default ServicePage
