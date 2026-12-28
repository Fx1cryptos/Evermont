import { SEO } from './SEO'
import type { PageType } from '@/content/publicPages'

type PageMetaProps = {
  title: string
  description: string
  path?: string
  image?: string
  imageWidth?: number
  imageHeight?: number
  canonical?: string
  noIndex?: boolean
  jsonLd?: boolean
  pageType?: PageType
  extraGraph?: Record<string, unknown>[]
}

export const PageMeta: React.FC<PageMetaProps> = ({ title, description, path, image, imageWidth, imageHeight, canonical, noIndex, jsonLd, pageType, extraGraph }) => {
  const resolvedPath = path ?? canonical?.replace('https://evermontcredit.online', '') ?? '/'
  return <SEO title={title} description={description} path={resolvedPath || '/'} image={image} imageWidth={imageWidth} imageHeight={imageHeight} noIndex={noIndex} jsonLd={jsonLd} pageType={pageType} extraGraph={extraGraph} />
}
