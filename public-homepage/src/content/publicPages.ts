import { brandAssetDetails, getBrandAssetUrl, type BrandAssetKey } from '@/constants/brandAssets'

export const SITE_NAME = 'EVERMONT Credit Union'
export const SITE_URL = 'https://evermontcredit.online'
export const SUPPORT_EMAIL = 'evermontcreditunion@gmail.com'
export const SUPPORT_WHATSAPP_URL = 'https://wa.me/15736473721'
export const SOCIAL_X_URL = 'https://x.com/evermont_credit?s=11'
export const SOCIAL_X_HANDLE = '@evermont_credit'
export const LOGIN_URL = 'https://app.evermontcredit.online/login'
export const REGISTER_URL = 'https://app.evermontcredit.online/register'
export const LOGO_PATH = '/images/evermont-logo.jpeg'
export const LOGO_SQUARE_PATH = '/icons/evermont-512.png'
export const DEFAULT_SOCIAL_IMAGE = '/images/evermont-social-card.png'
export const DEFAULT_SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 } as const

export const publicNav = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about' },
  { label: 'Services', href: '/services' },
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'Wealth Management', href: '/private-wealth' },
  { label: 'Digital Assets', href: '/digital-assets' },
  { label: 'Contact Us', href: '/contact' },
] as const

export const quickLinks = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about' },
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'Personal Banking', href: '/personal-banking' },
  { label: 'Frequently Asked Questions', href: '/faq' },
  { label: 'Financial Resources', href: '/resources' },
  { label: 'Contact Us', href: '/contact' },
  { label: 'Explore Membership', href: '/open-account' },
] as const

export const serviceLinks = [
  { label: 'Private Wealth', href: '/private-wealth' },
  { label: 'Checking Accounts', href: '/checking' },
  { label: 'Savings Accounts', href: '/savings' },
  { label: 'Mortgages', href: '/mortgages' },
  { label: 'Loans and Credit', href: '/loans' },
  { label: 'Cards', href: '/credit-card' },
  { label: 'Retirement Information', href: '/retirement' },
  { label: 'Digital Assets', href: '/digital-assets' },
  { label: 'Security Information', href: '/security' },
] as const

export const legalNav = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms and Conditions', href: '/terms' },
  { label: 'Accessibility', href: '/accessibility' },
  { label: 'Disclosures', href: '/disclosures' },
] as const

export type PageType = 'WebPage' | 'AboutPage' | 'ContactPage' | 'CollectionPage' | 'FAQPage'

export type PageSeo = {
  path: string
  title: string
  description: string
  image: string
  imageWidth: number
  imageHeight: number
  assetKey: BrandAssetKey
  jsonLd?: boolean
  pageType?: PageType
  parent?: { name: string; path: string }
}

type PageOptions = {
  image?: { url: string; width: number; height: number }
  pageType?: PageType
  parent?: { name: string; path: string }
  jsonLd?: boolean
}

const page = (path: string, title: string, description: string, assetKey: BrandAssetKey, options: PageOptions = {}): PageSeo => {
  const image = options.image ?? {
    url: getBrandAssetUrl(assetKey),
    width: brandAssetDetails[assetKey].width,
    height: brandAssetDetails[assetKey].height,
  }
  return {
    path,
    title,
    description,
    image: image.url,
    imageWidth: image.width,
    imageHeight: image.height,
    assetKey,
    jsonLd: options.jsonLd ?? true,
    pageType: options.pageType ?? 'WebPage',
    parent: options.parent,
  }
}

const serviceParent = { name: 'Services', path: '/services' }

export const publicPages: PageSeo[] = [
  page(
    '/',
    'EVERMONT Credit Union | Private Wealth. Personal Service.',
    'Explore EVERMONT Credit Union: a considered approach to private wealth, everyday banking information, membership eligibility review and secure digital access.',
    'aboutStorefront',
    { image: { url: DEFAULT_SOCIAL_IMAGE, ...DEFAULT_SOCIAL_IMAGE_SIZE } },
  ),
  page(
    '/about',
    'About EVERMONT Credit Union | Purpose & Principles',
    'Learn about EVERMONT Credit Union: our purpose, the principles that guide how we communicate, and our commitment to clear, responsible financial information.',
    'aboutStorefront',
    { pageType: 'AboutPage' },
  ),
  page(
    '/personal-banking',
    'Personal Banking Information | EVERMONT Credit Union',
    'Review EVERMONT personal banking categories including checking, savings, transfers and account access, and see how to confirm what is currently available.',
    'checking',
    { parent: serviceParent },
  ),
  page(
    '/private-wealth',
    'Private Wealth | EVERMONT Credit Union',
    'Explore EVERMONT’s private-wealth approach: clear communication, personal attention, eligibility review and responsible service commitments.',
    'aboutStorefront',
  ),
  page(
    '/services',
    'Banking Services Directory | EVERMONT Credit Union',
    'Browse EVERMONT service information for checking, savings, transfers, cards, lending, retirement and digital assets, with availability clearly labelled.',
    'checking',
    { pageType: 'CollectionPage' },
  ),
  page(
    '/resources',
    'Financial Resources & Guides | EVERMONT Credit Union',
    'Read plain-language guides on savings, budgeting, planning basics and online security, plus answers to common questions about EVERMONT services.',
    'aboutStorefront',
    { pageType: 'CollectionPage' },
  ),
  page(
    '/how-it-works',
    'How It Works: The Membership Journey | EVERMONT Credit Union',
    'See how joining EVERMONT works step by step: review membership information, confirm eligibility, continue to the secure member portal and get member access.',
    'aboutStorefront',
  ),
  page(
    '/faq',
    'Frequently Asked Questions | EVERMONT Credit Union',
    'Answers to common questions about EVERMONT Credit Union membership, eligibility, account access, security, support and digital asset information.',
    'aboutStorefront',
  ),
  page(
    '/contact',
    'Contact EVERMONT Credit Union | Email & WhatsApp',
    'Contact EVERMONT Credit Union by email, WhatsApp or X for general questions. The public contact form opens an email draft and stores nothing on this site.',
    'aboutStorefront',
    { pageType: 'ContactPage' },
  ),
  page(
    '/checking',
    'Checking Accounts Information | EVERMONT Credit Union',
    'Learn what checking information this page covers, who it is for, how the process works and which questions to confirm before relying on availability or terms.',
    'checking',
    { parent: serviceParent },
  ),
  page(
    '/savings',
    'Savings Accounts Information | EVERMONT Credit Union',
    'Review savings information at EVERMONT Credit Union: who it is for, how to ask about availability, eligibility and terms, and what is not published here.',
    'aboutStorefront',
    { parent: serviceParent },
  ),
  page(
    '/mortgages',
    'Mortgage Information & Preparation | EVERMONT Credit Union',
    'Understand general mortgage information, how to prepare questions, what to confirm about eligibility and terms, and how to reach EVERMONT with a mortgage enquiry.',
    'checking',
    { parent: serviceParent },
  ),
  page(
    '/credit-card',
    'Card Information & Card Safety | EVERMONT Credit Union',
    'Read card information from EVERMONT Credit Union: what this page covers, what pricing and rewards are not published, and how to confirm card availability.',
    'checking',
    { parent: serviceParent },
  ),
  page(
    '/loans',
    'Loans & Credit Information | EVERMONT Credit Union',
    'Educational information about financing and borrowing risks, including digital-asset collateral risk, plus how to ask EVERMONT about current loan availability.',
    'cryptoLoans',
    { parent: serviceParent },
  ),
  page(
    '/retirement',
    'Retirement Planning Information | EVERMONT Credit Union',
    'General educational information about retirement planning horizons and questions to ask. This page does not claim EVERMONT sponsors or manages a retirement plan.',
    'aboutStorefront',
    { parent: serviceParent },
  ),
  page(
    '/open-account',
    'Membership & Opening an Account | EVERMONT Credit Union',
    'Learn about EVERMONT membership eligibility review, the steps to open an account, the secure member portal registration and how to send a membership enquiry.',
    'aboutStorefront',
  ),
  page(
    '/security',
    'Security & Account Safety | EVERMONT Credit Union',
    'Practical account-safety guidance for EVERMONT members: protect your sign-in, recognise what support will never ask for, and report a concern.',
    'aboutStorefront',
  ),
  page(
    '/privacy',
    'Privacy Policy | EVERMONT Credit Union',
    'Draft privacy information explaining how the EVERMONT public website approaches personal information. Published for review; subject to legal approval.',
    'aboutStorefront',
  ),
  page(
    '/terms',
    'Terms and Conditions | EVERMONT Credit Union',
    'Draft terms covering use of the EVERMONT public website and its informational pages. Published for review; subject to legal approval.',
    'aboutStorefront',
  ),
  page(
    '/accessibility',
    'Accessibility | EVERMONT Credit Union',
    'Accessibility information for the EVERMONT public website, including what we design for, what we do not claim, and how to report a barrier.',
    'aboutStorefront',
  ),
  page(
    '/disclosures',
    'Disclosures | EVERMONT Credit Union',
    'Important information about product availability, financial claims and the scope of the EVERMONT public website, including what is not represented here.',
    'aboutStorefront',
  ),
  page(
    '/digital-assets',
    '$EVERMONT Token on Base | EVERMONT Credit Union',
    'Read-only $EVERMONT token information on Base Mainnet: contract details, verified on-chain reads, attributed market data and clear digital-asset risk disclosures.',
    'cryptoStockLogo',
  ),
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
  '/fraud-prevention': '/security',
  '/cryptocurrency': '/digital-assets',
}

export const pageByPath = (path: string) => publicPages.find((pageItem) => pageItem.path === path)
