import { Helmet } from 'react-helmet-async'
import { canonicalUrl, LOGO_PATH, pageByPath, SITE_NAME, SITE_URL, SOCIAL_X_URL, SUPPORT_EMAIL } from '@/content/publicPages'

type SEOProps = {
  title: string
  description: string
  path?: string
  image?: string
  noIndex?: boolean
  jsonLd?: boolean
}

export const SEO: React.FC<SEOProps> = ({ title, description, path = '/', image, noIndex = false, jsonLd = true }) => {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`
  const url = canonicalUrl(path)
  const shareImage = image ? (image.startsWith('http') ? image : `${SITE_URL}${image}`) : `${SITE_URL}${LOGO_PATH}`
  const organization = {
    '@type': 'Organization',
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}${LOGO_PATH}`,
    email: SUPPORT_EMAIL,
    sameAs: [SOCIAL_X_URL],
    contactPoint: { '@type': 'ContactPoint', email: SUPPORT_EMAIL, contactType: 'customer support' },
  }
  const breadcrumbItems = [
    { name: 'Home', item: `${SITE_URL}/` },
    ...(path === '/' ? [] : [{ name: pageByPath(path)?.title.split('|')[0].trim() ?? title, item: url }]),
  ]
  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      organization,
      { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_URL}/` },
      { '@type': 'WebPage', name: fullTitle, description, url, inLanguage: 'en' },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          item: item.item,
        })),
      },
    ],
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
      <meta property="og:image" content={shareImage} />
      <meta property="og:image:alt" content={`${SITE_NAME} brand image`} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={shareImage} />
      <link rel="canonical" href={url} />
      <meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index,follow'} />
      </Helmet>
      {jsonLd && !noIndex && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />}
    </>
  )
}
