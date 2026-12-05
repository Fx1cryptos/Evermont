import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PublicDocument } from '@/components/PageBanner'
import { SUPPORT_EMAIL } from '@/content/publicPages'
import type { BrandAssetKey } from '@/constants/brandAssets'

type ProductContent = { eyebrow: string; title: string; lede: string; alt: string; asset: BrandAssetKey; caption: string; points: [string, string][] }

const products: Record<string, ProductContent> = {
  '/mortgages': {
    eyebrow: 'Mortgages · Information only',
    title: 'Mortgage information, without assumptions.',
    lede: 'Explore general mortgage information and the questions to confirm before applying. No mortgage product, rate, approval or eligibility decision is represented as available here.',
    alt: 'EVERMONT checking campaign artwork used as brand imagery; it does not represent a mortgage product or branch.',
    asset: 'checking',
    caption: 'Brand campaign image only. It does not establish mortgage availability, terms or physical locations.',
    points: [['Eligibility guidance', 'Ask whether mortgage options are currently available, which locations and property types may be considered, and what borrower criteria apply. No eligibility decision is made on this page.'], ['Application preparation', 'If an application is offered, confirm required identity, income, property and financial documentation through the verified application process. Do not send sensitive documents through public email.'], ['Understand the terms', 'Rates, fees, repayment periods, eligibility and approval are not published or guaranteed here. Compare the full repayment obligation and ask questions before making a commitment.']],
  },
  '/checking': {
    eyebrow: 'Checking',
    title: 'A clear place for everyday banking information.',
    lede: 'Explore checking information with a considered, straightforward experience. Account opening and sign-in continue through the separate member portal.',
    alt: 'EVERMONT checking campaign artwork with a branded card and everyday banking imagery.',
    asset: 'checking',
    caption: 'Campaign artwork only. Product availability, account terms and fees are not confirmed by the image.',
    points: [['Informational overview', 'This page does not publish account terms, fees or minimums.'], ['Account access', 'Members sign in on the separate portal. No balances are shown on this public website.'], ['Confirm details', `Contact ${SUPPORT_EMAIL} before relying on information that is not published here.`]],
  },
  '/savings': {
    eyebrow: 'Savings',
    title: 'Make room for a future goal.',
    lede: 'Savings information, presented without an unpublished rate or return. Product availability and conditions must be confirmed directly.',
    alt: 'EVERMONT Credit Union storefront used as brand artwork for savings information.',
    asset: 'aboutStorefront',
    caption: 'Brand image only; it does not represent a specific branch or confirm product availability.',
    points: [['A place for savings', 'Review the informational overview and consider what you need from a savings relationship.'], ['No published yield', 'This public page does not state a dividend rate, return or guaranteed outcome.'], ['Next step', 'Contact EVERMONT or continue to the existing member portal for confirmed information.']],
  },
  '/credit-card': {
    eyebrow: 'Cards',
    title: 'Card information, stated plainly.',
    lede: 'This page provides general information only. Card availability, pricing, rewards and eligibility are not confirmed here.',
    alt: 'EVERMONT checking campaign artwork with a branded card, used as illustrative financial-services artwork.',
    asset: 'checking',
    caption: 'Illustrative campaign image; no card product or terms are confirmed by this artwork.',
    points: [['No pricing figures', 'Current card pricing, rewards and charges are not published here.'], ['How to continue', 'Product details and access are confirmed through the member portal or support.'], ['Protect your card', 'Never share a card security code or one-time passcode in public messages.']],
  },
  '/loans': {
    eyebrow: 'Loans and Credit · Educational information',
    title: 'Understand financing and borrowing risks first.',
    lede: 'Explore general financing information and digital-asset collateral risk. EVERMONT does not represent that a loan or credit product is currently available, and no rate, approval or loan terms are offered on this page.',
    alt: 'EVERMONT crypto-loans campaign artwork with a mobile banking interface; all displayed figures are illustrative and not actual account or loan data.',
    asset: 'cryptoLoans',
    caption: 'Illustrative campaign artwork. Displayed balances, loan amounts, charts and interface details are not actual member or product data and do not constitute an offer.',
    points: [['Check availability and eligibility', 'Ask EVERMONT whether any financing option is currently available and what eligibility criteria apply. An enquiry is not an application, offer or approval.'], ['Borrow responsibly', 'Review the total repayment obligation, fees, repayment schedule and consequences of missed payments before accepting any credit. Do not borrow more than you can repay.'], ['Digital-asset collateral risk', `Digital-asset prices can change quickly; collateral, liquidation terms and providers require careful review. Email ${SUPPORT_EMAIL} to ask about current information. No terms are implied here.`]],
  },
  '/retirement': {
    eyebrow: 'Retirement',
    title: 'Planning information for a longer horizon.',
    lede: 'General educational information only. This page does not state that EVERMONT sponsors, administers or manages a retirement plan.',
    alt: 'EVERMONT storefront brand artwork used with general retirement information.',
    asset: 'aboutStorefront',
    caption: 'Brand image only; no retirement plan or service is represented as available.',
    points: [['Not a plan document', 'Employer plan features vary. Confirm any plan with its sponsor.'], ['No performance claims', 'Returns, projections and contribution limits are not stated here.'], ['How to ask', `Contact ${SUPPORT_EMAIL} or use the separate member portal.`]],
  },
  '/cryptocurrency': {
    eyebrow: 'Digital assets',
    title: 'A careful introduction to digital assets.',
    lede: 'Digital assets can be volatile and you can lose money. Buying, selling, exchange and custody services are not represented as available unless confirmed directly.',
    alt: 'Official EVERMONT Crypto Stock logo in blue, white and gold.',
    asset: 'cryptoStockLogo',
    caption: 'Project branding only. This image is not a market quote or investment recommendation.',
    points: [['Availability is not assumed', 'Contact support before treating any digital-asset service as offered.'], ['Risk is real', 'This page is educational and is not a recommendation or offer.'], ['Where to ask', `Email ${SUPPORT_EMAIL} for current information.`]],
  },
}

export const ServicePage: React.FC = () => {
  const { pathname } = useLocation()
  const content = products[pathname] ?? products['/checking']
  const path = products[pathname] ? pathname : '/checking'

  return (
    <PublicDocument path={path} eyebrow={content.eyebrow} title={content.title} lede={content.lede} imageAlt={content.alt} actions={[{ href: '/open-account', label: 'Open an Account' }, { href: '/services', label: 'Explore Banking' }, ...(path === '/mortgages' ? [{ href: '/contact?category=Mortgage%20enquiry', label: 'Mortgage enquiry' }] : [])]}>
      <section className="bg-evermont-white">
        <div className="mx-auto grid max-w-6xl gap-5 px-5 py-16 md:grid-cols-3 lg:px-8">
          {content.points.map(([heading, body]) => (
            <article key={heading} className="border border-evermont-border bg-evermont-white p-7">
              <h2 className="font-serif text-2xl text-evermont-dark">{heading}</h2>
              <p className="mt-3 text-sm leading-7 text-evermont-muted">{body}</p>
            </article>
          ))}
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-16 text-sm lg:px-8"><Link to="/services" className="inline-flex items-center gap-2 font-semibold text-evermont-blue underline-offset-4 hover:underline">Back to all services <ArrowRight className="size-4" aria-hidden="true" /></Link></p>
      </section>
    </PublicDocument>
  )
}

export default ServicePage
