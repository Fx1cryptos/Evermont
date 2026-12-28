import { Helmet } from 'react-helmet-async'
import {
  canonicalUrl,
  DEFAULT_SOCIAL_IMAGE_SIZE,
  LOGO_SQUARE_PATH,
  pageByPath,
  SITE_NAME,
  SITE_URL,
  SOCIAL_X_HANDLE,
  SOCIAL_X_URL,
  SUPPORT_EMAIL,
  type PageType,
} from '@/content/publicPages'

type SEOProps = {
  title: string
  description: string
  path?: string
  image?: string
  imageWidth?: number
  imageHeight?: number
  noIndex?: boolean
  jsonLd?: boolean
  pageType?: PageType
  extraGraph?: Record<string, unknown>[]
}

const ORGANIZATION_ID = `${SITE_URL}/#organization`
const WEBSITE_ID = `${SITE_URL}/#website`
const ROBOTS_INDEX = 'index, follow, max-image-preview:large'

export const SEO: React.FC<SEOProps> = ({
  title,
  description,
  path = '/',
  image,
  imageWidth,
  imageHeight,
  noIndex = false,
  jsonLd = true,
  pageType,
  extraGraph = [],
}) => {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`
  const url = canonicalUrl(path)
  const shareImage = image ? (image.startsWith('http') ? image : `${SITE_URL}${image}`) : `${SITE_URL}${LOGO_SQUARE_PATH}`
  const shareWidth = imageWidth ?? DEFAULT_SOCIAL_IMAGE_SIZE.width
  const shareHeight = imageHeight ?? DEFAULT_SOCIAL_IMAGE_SIZE.height
  const page = pageByPath(path)
  const resolvedPageType: PageType = pageType ?? page?.pageType ?? 'WebPage'
  const shortTitle = (page?.title ?? title).split('|')[0].trim()
  const imageAlt = shortTitle === SITE_NAME ? fullTitle : `${SITE_NAME} — ${shortTitle}`

  const breadcrumbItems = [
    { name: 'Home', item: canonicalUrl('/') },
    ...(page?.parent ? [{ name: page.parent.name, item: canonicalUrl(page.parent.path) }] : []),
    ...(path === '/'
      ? []
      : [{ name: (page?.title ?? title).split('|')[0].trim(), item: url }]),
  ]

  const organization = {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE_NAME,
    url: canonicalUrl('/'),
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}${LOGO_SQUARE_PATH}`,
      width: 512,
      height: 512,
    },
    email: SUPPORT_EMAIL,
    sameAs: [SOCIAL_X_URL],
    contactPoint: {
      '@type': 'ContactPoint',
      email: SUPPORT_EMAIL,
      contactType: 'customer support',
      availableLanguage: 'English',
    },
  }

  const website = {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE_NAME,
    url: canonicalUrl('/'),
    inLanguage: 'en',
    publisher: { '@id': ORGANIZATION_ID },
  }

  const webpage = {
    '@type': resolvedPageType,
    '@id': `${url}#webpage`,
    url,
    name: fullTitle,
    description,
    inLanguage: 'en',
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': ORGANIZATION_ID },
    publisher: { '@id': ORGANIZATION_ID },
    primaryImageOfPage: { '@id': `${url}#primaryimage` },
    breadcrumb: { '@id': `${url}#breadcrumb` },
  }

  const primaryImage = {
    '@type': 'ImageObject',
    '@id': `${url}#primaryimage`,
    url: shareImage,
    width: shareWidth,
    height: shareHeight,
    caption: imageAlt,
  }

  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: breadcrumbItems.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.item,
    })),
  }

  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [organization, website, webpage, primaryImage, breadcrumb, ...extraGraph],
  }).replace(/</g, '\\u003c')

  return (
    <>
      <Helmet>
        <title>{fullTitle}</title>
        <meta name="description" content={description} />
        <meta property="og:title" content={fullTitle} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:locale" content="en_US" />
        <meta property="og:image" content={shareImage} />
        <meta property="og:image:width" content={String(shareWidth)} />
        <meta property="og:image:height" content={String(shareHeight)} />
        <meta property="og:image:alt" content={imageAlt} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content={SOCIAL_X_HANDLE} />
        <meta name="twitter:title" content={fullTitle} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={shareImage} />
        <meta name="twitter:image:alt" content={imageAlt} />
        <link rel="canonical" href={url} />
        <meta name="robots" content={noIndex ? 'noindex, nofollow' : ROBOTS_INDEX} />
      </Helmet>
      {jsonLd && !noIndex && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />}
    </>
  )
}
