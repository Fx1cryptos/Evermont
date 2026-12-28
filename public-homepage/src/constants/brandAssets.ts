export const brandAssetCids = {
  aboutStorefront: 'bafkreifaduifhfyxsb4qk5lkywi2myv7knyierokzxwsxyltdws563aytq',
  cryptoStockLogo: 'bafkreiafgqg5hz2zov67vbe3ar7wb7ssejl32cza2uchpgv4r2zn5a7gpi',
  checking: 'bafkreidchfnomj35rvey7yabgyvckshfm4s56onupq2g5nuhsf5cbuzbwy',
  cryptoLoans: 'bafkreiahf6sasjnaxbwvpiylqd3k3dyeos32dwlpb6qyir6u3v4cmvybpm',
  homepageBannerOne: 'bafkreiduu6voqyqwrp3la2ox5xa6cbqyznir34srvva4qdvw6svq6ajdaa',
  homepageBannerTwo: 'bafkreibimelyavzcohlawlv6rdgbckjhumxs5wpiriay3ujhsezimlhjpi',
} as const

export type BrandAssetKey = keyof typeof brandAssetCids

type BrandAssetDetails = {
  width: number
  height: number
  base: string
  widths: readonly number[]
  sizes: string
  label: string
}

export const brandAssetDetails: Record<BrandAssetKey, BrandAssetDetails> = {
  aboutStorefront: {
    width: 1097,
    height: 746,
    base: '/images/brand/evermont-storefront',
    widths: [480, 800, 1097],
    sizes: '(min-width: 1024px) 620px, 100vw',
    label: 'EVERMONT Credit Union storefront',
  },
  cryptoStockLogo: {
    width: 1024,
    height: 1024,
    base: '/images/brand/evermont-token',
    widths: [256, 512, 768],
    sizes: '(min-width: 1024px) 420px, (min-width: 640px) 360px, 80vw',
    label: '$EVERMONT token artwork',
  },
  checking: {
    width: 1095,
    height: 732,
    base: '/images/brand/evermont-checking',
    widths: [640, 960, 1095],
    sizes: '(min-width: 1024px) 620px, 100vw',
    label: 'EVERMONT Checking',
  },
  cryptoLoans: {
    width: 1376,
    height: 768,
    base: '/images/brand/evermont-digital-loans',
    widths: [640, 960, 1376],
    sizes: '(min-width: 1024px) 620px, 100vw',
    label: 'EVERMONT Digital Lending',
  },
  homepageBannerOne: {
    width: 1107,
    height: 741,
    base: '/images/brand/evermont-private-wealth-poster',
    widths: [640, 960, 1107],
    sizes: '(min-width: 1024px) 620px, 100vw',
    label: 'EVERMONT Private Wealth',
  },
  homepageBannerTwo: {
    width: 1104,
    height: 660,
    base: '/images/brand/evermont-private-wealth-banner',
    widths: [640, 960, 1104],
    sizes: '(min-width: 1024px) 620px, 100vw',
    label: 'EVERMONT Private Wealth. Personal Service.',
  },
}

export const getBrandAssetFile = (asset: BrandAssetKey, width: number, format: 'avif' | 'webp' | 'jpg') =>
  `${brandAssetDetails[asset].base}-${width}.${format}`

export const getBrandAssetSrcSet = (asset: BrandAssetKey, format: 'avif' | 'webp') =>
  brandAssetDetails[asset].widths.map((width) => `${getBrandAssetFile(asset, width, format)} ${width}w`).join(', ')

export const getBrandAssetUrl = (asset: BrandAssetKey) => {
  const { base, widths } = brandAssetDetails[asset]
  return `${base}-${widths[widths.length - 1]}.jpg`
}
