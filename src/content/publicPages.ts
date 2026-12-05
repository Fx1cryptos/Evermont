import { getBrandAssetUrl, type BrandAssetKey } from '@/constants/brandAssets'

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
  { label: 'Services', href: '/services' },
  { label: 'Wealth Management', href: '/private-wealth' },
  { label: 'Digital Assets', href: '/digital-assets' },
  { label: 'Contact Us', href: '/contact' },
] as const

export const quickLinks = [
  ...publicNav,
  { label: 'Explore Membership', href: '/open-account' },
] as const

export const serviceLinks = [
  { label: 'Private Wealth', href: '/private-wealth' },
  { label: 'Checking Accounts', href: '/checking' },
  { label: 'Savings Accounts', href: '/savings' },
  { label: 'Mortgages', href: '/mortgages' },
  { label: 'Loans', href: '/loans' },
  { label: 'Transfers and Payments', href: '/services' },
  { label: 'Digital Assets', href: '/digital-assets' },
  { label: 'Security Information', href: '/security' },
] as const

export const legalNav = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms and Conditions', href: '/terms' },
  { label: 'Accessibility', href: '/accessibility' },
  { label: 'Disclosures', href: '/disclosures' },
] as const

export type PageSeo = {
  path: string
  title: string
  description: string
  image: string
  assetKey: BrandAssetKey
  jsonLd?: boolean
}

const page = (path: string, title: string, description: string, assetKey: BrandAssetKey, jsonLd = false): PageSeo => ({
  path,
  title,
  description,
  image: getBrandAssetUrl(assetKey),
  assetKey,
  jsonLd,
})

export const publicPages: PageSeo[] = [
  page('/', 'EVERMONT Credit Union | Private Wealth. Personal Service.', 'Discover a more personal approach to banking, wealth management and modern financial services with EVERMONT Credit Union.', 'aboutStorefront', true),
  page('/about', 'About EVERMONT | EVERMONT Credit Union', 'Learn about EVERMONT’s principles of integrity, discretion, responsible communication and private-wealth positioning.', 'aboutStorefront', true),
  page('/personal-banking', 'Personal Banking Information | EVERMONT Credit Union', 'Review informational banking categories and confirm current availability directly with EVERMONT.', 'checking'),
  page('/private-wealth', 'Private Wealth | EVERMONT Credit Union', 'Learn about EVERMONT’s private-wealth positioning, eligibility review and responsible service commitments.', 'aboutStorefront'),
  page('/services', 'Banking Services | EVERMONT Credit Union', 'Review checking, savings, transfers, payments and digital asset information with availability clearly labeled.', 'checking'),
  page('/resources', 'Financial Resources | EVERMONT Credit Union', 'Read practical educational information about budgeting, planning basics and online security.', 'aboutStorefront'),
  page('/contact', 'Contact EVERMONT | EVERMONT Credit Union', 'Contact EVERMONT by email, WhatsApp or X. Public enquiries open an email draft and are not stored by this website.', 'aboutStorefront', true),
  page('/checking', 'Checking Accounts | EVERMONT Credit Union', 'Informational overview of checking. Product availability, eligibility, fees and terms must be confirmed directly.', 'checking'),
  page('/savings', 'Savings Accounts | EVERMONT Credit Union', 'Informational overview of savings. Product availability, rates, eligibility and terms must be confirmed directly.', 'aboutStorefront'),
  page('/mortgages', 'Mortgage Information | EVERMONT Credit Union', 'Review general mortgage information, application preparation and questions to confirm. Product availability, rates, eligibility and approval are not guaranteed.', 'checking'),
  page('/credit-card', 'Cards Information | EVERMONT Credit Union', 'Informational overview of payment cards. Availability, pricing, rewards and eligibility are not confirmed here.', 'checking'),
  page('/loans', 'Crypto Loans Information | EVERMONT Credit Union', 'Educational information about digital-asset lending. No loan availability, rates, approvals or terms are represented as confirmed.', 'cryptoLoans'),
  page('/retirement', 'Retirement Information | EVERMONT Credit Union', 'Educational retirement information. This page does not claim EVERMONT sponsors or administers a retirement plan.', 'aboutStorefront'),
  page('/cryptocurrency', 'Digital Asset Information | EVERMONT Credit Union', 'General digital-asset information. Buying, selling, exchange and custody services are not represented as available.', 'cryptoStockLogo'),
  page('/open-account', 'Membership Enquiry | EVERMONT Credit Union', 'Learn about membership eligibility review and continue to the existing member portal. Registration does not guarantee membership.', 'aboutStorefront'),
  page('/security', 'Security Information | EVERMONT Credit Union', 'Practical account-safety guidance. EVERMONT does not claim a security certification or promise absolute security.', 'aboutStorefront'),
  page('/privacy', 'Privacy Policy | EVERMONT Credit Union', 'Draft privacy information for EVERMONT public and digital experiences. Subject to legal review.', 'aboutStorefront'),
  page('/terms', 'Terms and Conditions | EVERMONT Credit Union', 'Draft terms for EVERMONT public pages and digital services. Subject to legal review.', 'aboutStorefront'),
  page('/accessibility', 'Accessibility | EVERMONT Credit Union', 'Accessibility information and a way to report barriers on the EVERMONT public website.', 'aboutStorefront'),
  page('/disclosures', 'Disclosures | EVERMONT Credit Union', 'Important information about product availability, financial claims and the scope of this public website.', 'aboutStorefront'),
  page('/digital-assets', 'EVERMONT Crypto Stock | Digital Asset Information', 'Project-provided information about EVERMONT Crypto Stock on Base, with read-only contract data and risk disclosures.', 'cryptoStockLogo', true),
]

export const prerenderPaths = publicPages.map((pageItem) => pageItem.path)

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

export const pageByPath = (path: string) => publicPages.find((pageItem) => pageItem.path === path)
