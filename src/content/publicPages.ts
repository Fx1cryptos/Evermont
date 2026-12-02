export const SITE_NAME = 'EVERMONT Credit Union'
export const SITE_URL = 'https://evermontcredit.online'
export const SUPPORT_EMAIL = 'evermontcreditunion@gmail.com'
export const SUPPORT_WHATSAPP_URL = 'https://wa.me/15736473721'
export const SOCIAL_X_URL = 'https://x.com/evermont_credit?s=11'
export const LOGIN_URL = 'https://app.evermontcredit.online/login'
export const REGISTER_URL = 'https://app.evermontcredit.online/register'
export const LOGO_PATH = '/images/evermont-logo.jpeg'

export const publicNav = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about' },
  { label: 'Banking Services', href: '/services' },
  { label: 'Private Wealth', href: '/private-wealth' },
  { label: 'EVERMONT Crypto', href: '/digital-assets' },
  { label: 'Contact Us', href: '/contact' },
] as const

export const quickLinks = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about' },
  { label: 'Banking Services', href: '/services' },
  { label: 'Private Wealth', href: '/private-wealth' },
  { label: 'EVERMONT Crypto', href: '/digital-assets' },
  { label: 'Resources', href: '/resources' },
  { label: 'Contact Us', href: '/contact' },
  { label: 'Become a Member', href: '/open-account' },
] as const

export const serviceLinks = [
  { label: 'Checking Accounts', href: '/checking' },
  { label: 'Savings Accounts', href: '/savings' },
  { label: 'Loans Information', href: '/loans' },
  { label: 'Retirement Information', href: '/retirement' },
  { label: 'Digital Assets', href: '/digital-assets' },
  { label: 'Security Information', href: '/security' },
] as const

export const legalNav = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Accessibility', href: '/accessibility' },
  { label: 'Disclosures', href: '/disclosures' },
] as const

export type PageSeo = {
  path: string
  title: string
  description: string
  image: string
  jsonLd?: boolean
}

export const publicPages: PageSeo[] = [
  { path: '/', title: 'Private Wealth. Elevated Banking. | EVERMONT Credit Union', description: 'Discover a more considered approach to private wealth banking with EVERMONT. Explore public service information, digital access and support.', image: '/images/banners/home.webp', jsonLd: true },
  { path: '/about', title: 'About EVERMONT | EVERMONT Credit Union', description: 'Learn about EVERMONT’s stated mission, vision and values: integrity, excellence, privacy and responsible financial service.', image: '/images/banners/about.webp', jsonLd: true },
  { path: '/personal-banking', title: 'Personal Banking Information | EVERMONT Credit Union', description: 'Explore personal banking information and see which services have not been verified as currently available.', image: '/images/banners/personal.webp' },
  { path: '/private-wealth', title: 'Private Wealth | EVERMONT Credit Union', description: 'Learn about EVERMONT’s private-wealth positioning, eligibility review and responsible service commitments.', image: '/images/banners/wealth.webp' },
  { path: '/services', title: 'Banking Services | EVERMONT Credit Union', description: 'Review checking, savings, transfers, cards, statements, digital assets and other services with clear availability labels.', image: '/images/banners/services.webp' },
  { path: '/resources', title: 'Financial Resources | EVERMONT Credit Union', description: 'Read practical educational information about saving, budgeting, planning basics and online security.', image: '/images/banners/resources.webp' },
  { path: '/contact', title: 'Contact EVERMONT | EVERMONT Credit Union', description: 'Contact EVERMONT by email, WhatsApp or X. The public enquiry form opens an email draft and does not submit or store your message.', image: '/images/banners/contact.webp', jsonLd: true },
  { path: '/checking', title: 'Checking Accounts | EVERMONT Credit Union', description: 'Informational overview of checking accounts. Product availability, eligibility, fees and terms are not confirmed on this page.', image: '/images/banners/personal.webp' },
  { path: '/savings', title: 'Savings Accounts | EVERMONT Credit Union', description: 'Informational overview of savings accounts. Product availability, rates, eligibility and terms are not confirmed on this page.', image: '/images/banners/personal.webp' },
  { path: '/credit-card', title: 'Cards Information | EVERMONT Credit Union', description: 'Informational overview of payment cards. Availability, pricing, rewards and eligibility are not confirmed on this page.', image: '/images/banners/services.webp' },
  { path: '/loans', title: 'Lending Information | EVERMONT Credit Union', description: 'General lending information. EVERMONT loan availability, rates, terms and approvals are not confirmed on this page.', image: '/images/banners/services.webp' },
  { path: '/retirement', title: 'Retirement Information | EVERMONT Credit Union', description: 'Educational retirement information. This page does not claim EVERMONT sponsors or administers a retirement plan.', image: '/images/banners/wealth.webp' },
  { path: '/cryptocurrency', title: 'Digital Asset Information | EVERMONT Credit Union', description: 'General digital-asset information. Buying, selling, exchange and custody services are not presented as available unless confirmed.', image: '/images/banners/wealth.webp' },
  { path: '/open-account', title: 'Membership Enquiry | EVERMONT Credit Union', description: 'Learn about membership eligibility review and continue to the existing member portal. An enquiry or registration does not guarantee membership.', image: '/images/banners/contact.webp' },
  { path: '/security', title: 'Security Information | EVERMONT Credit Union', description: 'Practical account-safety guidance. EVERMONT does not claim a security certification or promise absolute security.', image: '/images/banners/security.webp' },
  { path: '/privacy', title: 'Privacy Policy | EVERMONT Credit Union', description: 'Draft privacy information for EVERMONT public and digital experiences. Subject to legal review.', image: '/images/banners/security.webp' },
  { path: '/terms', title: 'Terms & Conditions | EVERMONT Credit Union', description: 'Draft terms for EVERMONT public pages and digital services. Subject to legal review.', image: '/images/banners/about.webp' },
  { path: '/accessibility', title: 'Accessibility | EVERMONT Credit Union', description: 'Accessibility information and a way to report barriers on the EVERMONT public website.', image: '/images/banners/resources.webp' },
  { path: '/disclosures', title: 'Disclosures | EVERMONT Credit Union', description: 'Important information about product availability, financial claims and the scope of this public website.', image: '/images/banners/about.webp' },
  { path: '/digital-assets', title: 'EVERMONT Crypto | Digital Asset Information', description: 'Project information for the EVERMONT digital asset on Base, including the contract, deployment transaction and sourced data availability.', image: '/images/banners/wealth.webp', jsonLd: true },
]

export const prerenderPaths = publicPages.map((page) => page.path)

export const canonicalUrl = (path: string) => {
  if (path === '/' || path === '') return `${SITE_URL}/`
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${SITE_URL}${clean.replace(/\/$/, '')}`
}

export const legacyRedirects: Record<string, string> = {
  '/open-checking': '/checking',
  '/banking/private-checking': '/checking',
  '/banking/private-savings': '/savings',
  '/banking/credit-card': '/credit-card',
  '/banking/retirement-401k': '/retirement',
  '/loans/personal': '/loans',
  '/loans/auto': '/loans',
  '/banking/digital-asset-lending': '/loans',
  '/mission': '/about',
  '/membership': '/open-account',
  '/faq': '/resources',
  '/fraud-prevention': '/security',
}

export const pageByPath = (path: string) => publicPages.find((page) => page.path === path)
