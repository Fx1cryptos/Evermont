/** Single source of truth for brand + domain. Rename the brand here. */
export const SITE_NAME = 'Evermont Credit Union'
export const PUBLIC_SITE_NAME = 'Evermont'
export const PUBLIC_SITE_TAGLINE = 'A considered approach to private wealth.'
export const PUBLIC_SITE_TAGLINE_SECOND = 'Clear information. Thoughtful consideration.'
/** Short form for tight spaces such as logo text. */
export const SITE_SHORT_NAME = 'Evermont'
/** How the credit union is positioned. Not a claim of a banking charter. */
export const SITE_POSITIONING = 'Private Wealth Banking'
export const SITE_TAGLINE = 'Where Private Wealth Is Protected.'
export const SITE_TAGLINE_SECOND = 'Built on Integrity. Guided by Excellence.'
export const SITE_URL = 'https://evermontcredit.online'
export const SUPPORT_EMAIL = 'support@evermontcredit.online'
export const INFO_EMAIL = 'info@evermontcredit.online'
export const LOGO_PATH = '/images/evermont-logo.jpeg'
export const OG_IMAGE = `${SITE_URL}/images/evermont-logo.jpeg`
export const DISCLAIMER = 'Prototype for demonstration. Not a chartered bank. Not FDIC or NCUA insured. No real money movement.'

export const absoluteUrl = (path = '/') => `${SITE_URL}${path === '/' ? '/' : path}`

export interface PublicRoute { path: string; title: string; description: string }

/** Public, indexable routes. Used by the router, the prerenderer and the sitemap. */
export const PUBLIC_ROUTES: PublicRoute[] = [
  { path: '/', title: `${PUBLIC_SITE_NAME} | ${PUBLIC_SITE_TAGLINE}`, description: `${PUBLIC_SITE_NAME} offers educational information about banking, lending, wealth planning and digital assets.` },
  { path: '/membership', title: `Membership & Eligibility | ${PUBLIC_SITE_NAME}`, description: `Explore membership eligibility and inquiry information for ${PUBLIC_SITE_NAME}.` },
  { path: '/about', title: `About ${PUBLIC_SITE_NAME}`, description: `Learn about ${PUBLIC_SITE_NAME} and the principles behind this financial education prototype.` },
  { path: '/contact', title: `Contact ${PUBLIC_SITE_NAME}`, description: `Reach the ${PUBLIC_SITE_NAME} team for general questions, member portal help, and feedback.` },
  { path: '/security', title: `Security at ${PUBLIC_SITE_NAME}`, description: `Read about account security, authentication, privacy and fraud awareness.` },
  { path: '/privacy', title: `Privacy Policy | ${PUBLIC_SITE_NAME}`, description: `How information is handled in this demonstration prototype.` },
  { path: '/terms', title: `Terms of Use | ${PUBLIC_SITE_NAME}`, description: `Terms governing use of the ${PUBLIC_SITE_NAME} website and member portal prototype.` },
  { path: '/disclosures', title: `Disclosures | ${PUBLIC_SITE_NAME}`, description: `Important disclosures: this is a prototype, not a chartered bank, and not FDIC or NCUA insured.` },
  { path: '/accessibility', title: `Accessibility | ${PUBLIC_SITE_NAME}`, description: `Accessibility information and feedback for ${PUBLIC_SITE_NAME}.` },
  { path: '/loans', title: `Loans | ${PUBLIC_SITE_NAME}`, description: `Educational information about personal loans, auto loans and credit cards.` },
  { path: '/loans/personal', title: `Personal Loans | ${PUBLIC_SITE_NAME}`, description: `Personal loan education: how personal lending works and what to prepare before applying.` },
  { path: '/loans/auto', title: `Auto Loans | ${PUBLIC_SITE_NAME}`, description: `Auto loan education: budgeting, terms and what to gather before financing a vehicle.` },
  { path: '/credit-cards', title: `Credit Cards | ${PUBLIC_SITE_NAME}`, description: `Credit card education: responsible use, statements, and how card benefits typically work.` },
  { path: '/retirement', title: `Retirement & 401(k) | ${PUBLIC_SITE_NAME}`, description: `Retirement planning education, including 401(k) fundamentals and long-term saving habits.` },
  { path: '/services/checking', title: `Checking | ${PUBLIC_SITE_NAME}`, description: 'Everyday checking education and secure digital access.' },
  { path: '/services/savings', title: `Savings | ${PUBLIC_SITE_NAME}`, description: 'Goal-based savings education and member-first guidance.' },
  { path: '/services/loans', title: `Lending | ${PUBLIC_SITE_NAME}`, description: 'Learn about lending terms and responsible borrowing.' },
  { path: '/services/wealth', title: `Private Wealth | ${PUBLIC_SITE_NAME}`, description: 'Long-term planning and wealth-preservation education.' },
  { path: '/services/investments', title: `Investments | ${PUBLIC_SITE_NAME}`, description: 'Investment and retirement education for your next chapter.' },
  { path: '/services/digital-assets', title: `Digital Assets | ${PUBLIC_SITE_NAME}`, description: 'Digital-asset education covering volatility, custody and risk.' },
]

export const routeMeta = (path: string) => PUBLIC_ROUTES.find(r => r.path === path)

/** Paths that must never be indexed. Mirrored in public/robots.txt and vercel.json. */
export const PRIVATE_PREFIXES = ['/login', '/sign-in', '/register', '/signup', '/forgot-password', '/reset-password', '/auth/callback', '/dashboard', '/accounts', '/beneficiaries', '/activation', '/transactions', '/insights', '/profile', '/settings', '/support', '/admin', '/services/ach', '/services/mobile-deposit', '/services/check-deposit', '/services/wire', '/services/transfer', '/services/bill-pay', '/services/virtual-card', '/services/digital-assets-trade', '/statements', '/alerts']
