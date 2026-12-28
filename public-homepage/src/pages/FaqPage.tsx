import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { PublicDocument } from '@/components/PageBanner'
import { NextStepsBand, RelatedLinks } from '@/components/PublicSections'
import { canonicalUrl, LOGIN_URL, SITE_URL, SUPPORT_EMAIL } from '@/content/publicPages'

type FaqItem = {
  question: string
  answer: string
  links?: { label: string; href: string; external?: boolean }[]
}

type FaqGroup = {
  id: string
  title: string
  intro: string
  items: FaqItem[]
}

const groups: FaqGroup[] = [
  {
    id: 'membership',
    title: 'Membership & eligibility',
    intro: 'How membership works, what an enquiry does and does not confirm, and what the member portal may ask for.',
    items: [
      {
        question: 'What is EVERMONT Credit Union?',
        answer: 'EVERMONT is a private-wealth positioned financial services brand. This public website provides general information about its services and points visitors to the separate member portal for account access. Product availability, eligibility and terms are confirmed directly.',
        links: [{ label: 'About EVERMONT', href: '/about' }],
      },
      {
        question: 'Who is eligible to become a member?',
        answer: 'Membership is subject to eligibility review and approval. This website does not set or confirm eligibility criteria. Review the membership information or contact the team to ask about your circumstances.',
        links: [{ label: 'Membership information', href: '/open-account' }],
      },
      {
        question: 'How does membership registration work?',
        answer: 'Begin with the membership information on this site, then continue to the separate member portal to review registration requirements. Completing a registration or enquiry does not confirm that an account has been opened or approved.',
        links: [{ label: 'How it works, step by step', href: '/how-it-works' }],
      },
      {
        question: 'Does an enquiry or registration guarantee membership?',
        answer: 'No. Membership is subject to eligibility review and approval. Sending the enquiry form or registering in the member portal does not automatically create an account or guarantee membership.',
      },
      {
        question: 'What information may be required to register?',
        answer: 'The member portal may ask for the identity, contact and eligibility details needed to review an application. This public website does not collect banking credentials or full account numbers. Never share your password, PIN, one-time codes, seed phrase or private key by email or chat.',
      },
    ],
  },
  {
    id: 'access',
    title: 'Account access & security',
    intro: 'Where sign-in happens, how support works for members, and the details you should never send through public channels.',
    items: [
      {
        question: 'How can members access their accounts?',
        answer: 'Member Login opens the separate EVERMONT member portal at app.evermontcredit.online. This public website does not display balances, transactions or other account-specific information.',
        links: [{ label: 'Open Member Login', href: LOGIN_URL, external: true }],
      },
      {
        question: 'How do members manage their account?',
        answer: 'Account-specific tasks take place inside the member portal once access is confirmed. The public website does not display or change member accounts. Review the service information to understand what is confirmed where.',
        links: [{ label: 'Review service information', href: '/services' }],
      },
      {
        question: 'What should I never share by email or chat?',
        answer: 'Never share your password, PIN, one-time codes, CVV number, seed phrase, private key or full account numbers through email, WhatsApp or public chat. EVERMONT support does not need these to answer a general question.',
        links: [{ label: 'Security information', href: '/security' }],
      },
      {
        question: 'How do I check a link before signing in?',
        answer: 'The member portal address shown on this site is https://app.evermontcredit.online. Confirm the address bar shows that host before entering credentials, and use the Member Login button on this website to open it.',
      },
    ],
  },
  {
    id: 'services',
    title: 'Services & digital assets',
    intro: 'What this website confirms about services and pricing, and where to read about the $EVERMONT token.',
    items: [
      {
        question: 'Which services are confirmed on this website?',
        answer: 'This website confirms only its own informational pages. Checking, savings, transfers, cards, lending, retirement and digital-asset services may depend on eligibility, provider arrangements and approval. Use the services directory to see each page’s status and ask EVERMONT to confirm what is currently available.',
        links: [{ label: 'Banking services directory', href: '/services' }],
      },
      {
        question: 'Does EVERMONT publish rates, fees or approvals?',
        answer: 'Not on this public website. Rates, yields, fees and approval decisions are not stated unless confirmed directly. Ask EVERMONT for the current terms in writing before relying on them.',
        links: [{ label: 'Contact EVERMONT', href: '/contact' }],
      },
      {
        question: 'What digital asset information or services are available?',
        answer: 'The Digital Assets page provides project-supplied token information, read-only contract data from Base Mainnet, attributed market information and a risk notice. It does not offer trading, custody, wallet management, exchange services or investment advice.',
        links: [{ label: 'Explore Digital Assets', href: '/digital-assets' }],
      },
      {
        question: 'Where can I read about digital asset risks?',
        answer: 'The Digital Assets page includes a risk notice alongside the on-chain contract details. Digital assets can be volatile, may lose value and are not bank deposits. No token price, liquidity or trading volume is invented on this site; when market data is unavailable, the page says so.',
        links: [{ label: 'Digital asset risk notice', href: '/digital-assets#risk-notice' }],
      },
    ],
  },
  {
    id: 'support',
    title: 'Support & the public website',
    intro: 'How to reach EVERMONT and what happens to the information you type into a public form.',
    items: [
      {
        question: 'How can I contact EVERMONT?',
        answer: 'Use the contact page to reach EVERMONT by email, WhatsApp or X. Please do not include passwords, one-time codes, full account numbers or recovery phrases in a public message.',
        links: [{ label: 'Go to Contact', href: '/contact' }],
      },
      {
        question: 'How do members get support?',
        answer: 'Contact EVERMONT by email or WhatsApp for general questions. Signed-in members should use the support channels inside the member portal for account-specific assistance, and should never send passwords or one-time codes through public channels.',
        links: [{ label: 'Contact EVERMONT', href: '/contact' }],
      },
      {
        question: 'Does the contact form send or store my message?',
        answer: 'No. The public contact and membership enquiry forms check what you type in your browser and then open an email draft in your default email app. Nothing is sent to or stored by this website.',
      },
      {
        question: 'Are the privacy policy and terms final?',
        answer: 'The privacy policy and terms are published as drafts for legal review. They explain the intended approach but are not approved legal notices until qualified counsel confirms them.',
        links: [{ label: 'Privacy Policy', href: '/privacy' }, { label: 'Terms and Conditions', href: '/terms' }],
      },
    ],
  },
]

const faqJsonLd = {
  '@type': 'FAQPage',
  '@id': `${canonicalUrl('/faq')}#faq`,
  url: canonicalUrl('/faq'),
  name: 'Frequently Asked Questions | EVERMONT Credit Union',
  inLanguage: 'en',
  isPartOf: { '@id': `${SITE_URL}/#website` },
  mainEntity: groups.flatMap((group) => group.items).map(({ question, answer }) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: { '@type': 'Answer', text: answer },
  })),
}

export const FaqPage: React.FC = () => (
  <PublicDocument
    path="/faq"
    eyebrow="Frequently asked questions"
    title="Answers, before you ask."
    lede="Clear information about membership, eligibility, account access, security, digital assets and support. For account-specific questions, the separate member portal and EVERMONT support are the right next steps."
    imageAlt="EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance."
    actions={[{ href: '/contact', label: 'Ask a question' }, { href: '/open-account', label: 'Explore membership' }]}
    extraGraph={[faqJsonLd]}
  >
    <section className="bg-evermont-white">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12 lg:py-16">
        <nav aria-label="FAQ topics" className="flex flex-wrap gap-2.5 text-sm font-semibold text-evermont-blue">
          {groups.map((group) => (
            <a key={group.id} href={`#${group.id}`} className="rounded-full border border-evermont-blue/20 px-4 py-2 transition hover:border-evermont-blue hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2">{group.title}</a>
          ))}
        </nav>

        <div className="mt-12 space-y-14">
          {groups.map((group) => (
            <section key={group.id} id={group.id} className="scroll-mt-28" aria-labelledby={`${group.id}-title`}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">{group.items.length} questions</p>
              <h2 id={`${group.id}-title`} className="mt-2 font-serif text-3xl leading-tight text-evermont-dark sm:text-4xl">{group.title}</h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-evermont-muted">{group.intro}</p>
              <div className="mt-6 border-t border-evermont-border">
                {group.items.map(({ question, answer, links = [] }) => (
                  <details key={question} className="faq-item group border-b border-evermont-border">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-5 rounded-sm py-5 text-left font-serif text-lg leading-7 text-evermont-dark transition hover:text-evermont-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 sm:text-xl">
                      <span>{question}</span>
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-evermont-border text-evermont-blue transition group-open:border-evermont-blue group-open:bg-evermont-blue group-open:text-evermont-white" aria-hidden="true">
                        <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180" />
                      </span>
                    </summary>
                    <div className="max-w-3xl pb-5 pr-2 text-sm leading-7 text-evermont-muted">
                      <p>{answer}</p>
                      {links.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                          {links.map((link) => {
                            if (link.external) return <a key={link.label} href={link.href} className="inline-flex items-center gap-1.5 font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{link.label}<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
                            if (link.href.includes('#')) return <a key={link.label} href={link.href} className="inline-flex items-center gap-1.5 font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{link.label}<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
                            return <Link key={link.label} to={link.href} className="inline-flex items-center gap-1.5 font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{link.label}<ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>
                          })}
                        </div>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-12 text-sm leading-7 text-evermont-muted">Didn’t find your answer? Email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{SUPPORT_EMAIL}</a> or use the <Link to="/contact" className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">contact page</Link>.</p>
      </div>
    </section>

    <NextStepsBand
      title="Still deciding on your next step?"
      body="Read the membership journey or contact EVERMONT with a general question. Membership is subject to eligibility review and approval."
      actions={[{ href: '/how-it-works', label: 'See how it works' }, { href: '/contact', label: 'Contact EVERMONT' }]}
    />

    <RelatedLinks
      links={[
        { label: 'How it works', description: 'The membership journey, stage by stage.', href: '/how-it-works' },
        { label: 'Membership & open an account', description: 'Eligibility review and how to begin.', href: '/open-account' },
        { label: 'Banking services directory', description: 'Every service page and its current status.', href: '/services' },
        { label: 'Security & account safety', description: 'Practical habits that protect your sign-in.', href: '/security' },
      ]}
    />
  </PublicDocument>
)

export default FaqPage
