export const brandAssetCids = {
  aboutStorefront: 'bafkreifaduifhfyxsb4qk5lkywi2myv7knyierokzxwsxyltdws563aytq',
  cryptoStockLogo: 'bafkreiafgqg5hz2zov67vbe3ar7wb7ssejl32cza2uchpgv4r2zn5a7gpi',
  checking: 'bafkreidchfnomj35rvey7yabgyvckshfm4s56onupq2g5nuhsf5cbuzbwy',
  cryptoLoans: 'bafkreiahf6sasjnaxbwvpiylqd3k3dyeos32dwlpb6qyir6u3v4cmvybpm',
  homepageBannerOne: 'bafkreiduu6voqyqwrp3la2ox5xa6cbqyznir34srvva4qdvw6svq6ajdaa',
  homepageBannerTwo: 'bafkreibimelyavzcohlawlv6rdgbckjhumxs5wpiriay3ujhsezimlhjpi',
} as const

export type BrandAssetKey = keyof typeof brandAssetCids

type BrandAssetDetails = { width: number; height: number; label: string }

export const brandAssetDetails: Record<BrandAssetKey, BrandAssetDetails> = {
  aboutStorefront: { width: 1097, height: 746, label: 'About EVERMONT' },
  cryptoStockLogo: { width: 1024, height: 1024, label: 'EVERMONT Crypto Stock' },
  checking: { width: 1095, height: 732, label: 'Checking' },
  cryptoLoans: { width: 1376, height: 768, label: 'Crypto Loans' },
  homepageBannerOne: { width: 1107, height: 741, label: 'EVERMONT homepage campaign one' },
  homepageBannerTwo: { width: 1104, height: 660, label: 'EVERMONT homepage campaign two' },
}

const configuredGateway = import.meta.env.VITE_IPFS_GATEWAY?.trim()

const normalizeGateway = (gateway: string) => {
  const normalized = gateway.replace(/\/+$/, '')
  return normalized.endsWith('/ipfs') ? normalized : `${normalized}/ipfs`
}

const ipfsGateways = [
  ...(configuredGateway ? [normalizeGateway(configuredGateway)] : []),
  'https://gateway.pinata.cloud/ipfs',
  'https://ipfs.io/ipfs',
  'https://dweb.link/ipfs',
]

export const getBrandAssetSources = (asset: BrandAssetKey) => {
  const cid = brandAssetCids[asset]
  return [...new Set(ipfsGateways)].map((gateway) => `${gateway}/${cid}`)
}

export const getBrandAssetUrl = (asset: BrandAssetKey) => getBrandAssetSources(asset)[0]
