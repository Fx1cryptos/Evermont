import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { LOGIN_URL } from '@/content/publicPages'

type FaqItem = {
  question: string
  answer: string
  links?: { label: string; href: string; external?: boolean }[]
}

const faqs: FaqItem[] = [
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
    links: [{ label: 'Begin in the member portal', href: '/open-account' }],
  },
  {
    question: 'What information may be required to register?',
    answer: 'The member portal may ask for the identity, contact and eligibility details needed to review an application. This public website does not collect banking credentials or full account numbers. Never share your password, PIN, one-time codes, seed phrase or private key by email or chat.',
  },
  {
    question: 'How can members access their accounts?',
    answer: 'Member Login opens the separate EVERMONT member portal at app.evermontcredit.online. This public website does not display balances, transactions or other account-specific information.',
    links: [{ label: 'Open Member Login', href: LOGIN_URL, external: true }],
  },
  {
    question: 'How can members get support?',
    answer: 'Contact EVERMONT by email or WhatsApp for general questions. Signed-in members should use the support channels inside the member portal for account-specific assistance, and should never send passwords or one-time codes through public channels.',
    links: [{ label: 'Contact EVERMONT', href: '/contact' }],
  },
  {
    question: 'How do members manage their account?',
    answer: 'Account-specific tasks take place inside the member portal once access is confirmed. The public website does not display or change member accounts. Review the service information to understand what is confirmed where.',
    links: [{ label: 'Review service information', href: '/services' }],
  },
  {
    question: 'What digital asset information or services are available?',
    answer: 'The Digital Assets page provides project-supplied token information, read-only contract data from Base Mainnet, attributed market information and a risk notice. It does not offer trading, custody, wallet management, exchange services or investment advice.',
    links: [{ label: 'Explore Digital Assets', href: '/digital-assets' }],
  },
  {
    question: 'How can I contact EVERMONT?',
    answer: 'Use the contact page to reach EVERMONT by email, WhatsApp or X. Please do not include passwords, one-time codes, full account numbers or recovery phrases in a public message.',
    links: [{ label: 'Go to Contact', href: '/contact' }],
  },
]

const faqJsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(({ question, answer, links = [] }) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: links.length ? `${answer} ${links.map((link) => link.label).join(', ')}.` : answer,
    },
  })),
}).replace(/</g, '\\u003c')

export const HomeFaq: React.FC = () => (
  <section id="faq" className="bg-evermont-white" aria-labelledby="home-faq-title">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd }} />
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[.72fr_1.28fr] lg:gap-16 lg:px-12 lg:py-24">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">Frequently asked questions</p>
        <h2 id="home-faq-title" className="mt-3 max-w-md font-serif text-4xl leading-tight text-evermont-dark text-balance sm:text-5xl">Answers, before you ask.</h2>
        <p className="mt-5 max-w-md text-sm leading-7 text-evermont-muted">Clear information about membership, account access, support and digital assets. If your question is account-specific, the separate member portal and EVERMONT support are the right next steps.</p>
        <Link to="/contact" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">
          Ask a different question
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="border-t border-evermont-border">
        {faqs.map(({ question, answer, links = [] }) => (
          <details key={question} className="faq-item group border-b border-evermont-border">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-5 rounded-sm py-5 text-left font-serif text-lg leading-7 text-evermont-dark transition hover:text-evermont-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 sm:text-xl">
              <span>{question}</span>
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-evermont-border text-evermont-blue transition group-open:border-evermont-blue group-open:bg-evermont-blue group-open:text-evermont-white" aria-hidden="true">
                <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180" />
              </span>
            </summary>
            <div className="max-w-2xl pb-5 pr-2 text-sm leading-7 text-evermont-muted">
              <p>{answer}</p>
              {links.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                  {links.map((link) => link.external
                    ? <a key={link.label} href={link.href} className="inline-flex items-center gap-1.5 font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{link.label}<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
                    : <Link key={link.label} to={link.href} className="inline-flex items-center gap-1.5 font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">{link.label}<ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>)}
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
    </div>
  </section>
)

export default HomeFaq
