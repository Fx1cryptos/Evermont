import React, { useState } from 'react'
import {
  brandAssetCids,
  brandAssetDetails,
  getBrandAssetFile,
  getBrandAssetSrcSet,
  type BrandAssetKey,
} from '@/constants/brandAssets'

type BrandAssetImageProps = {
  asset: BrandAssetKey
  alt: string
  className?: string
  imageClassName?: string
  loading?: 'eager' | 'lazy'
  objectFit?: 'contain' | 'cover'
  sizes?: string
}

export const BrandAssetImage: React.FC<BrandAssetImageProps> = ({
  asset,
  alt,
  className = '',
  imageClassName = 'size-full object-contain',
  loading = 'lazy',
  objectFit = 'contain',
  sizes,
}) => {
  const details = brandAssetDetails[asset]
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  return (
    <div
      className={`relative isolate overflow-hidden bg-evermont-light ${className}`}
      style={{ aspectRatio: `${details.width} / ${details.height}` }}
      data-brand-asset={asset}
      data-brand-asset-cid={brandAssetCids[asset]}
      data-asset-loaded={loaded}
    >
      {!loaded && !failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-evermont-dark px-4 text-center text-evermont-white" aria-hidden="true">
          <span className="font-serif text-lg font-semibold tracking-[0.18em]">EVERMONT</span>
          <span className="text-xs text-evermont-white/70">Loading artwork</span>
        </div>
      )}
      {failed ? (
        <div role="img" aria-label={`${alt}. Image temporarily unavailable.`} className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-evermont-dark px-4 text-center text-evermont-white">
          <span className="font-serif text-lg font-semibold tracking-[0.18em]">EVERMONT</span>
          <span className="text-xs text-evermont-white/70">Image temporarily unavailable</span>
        </div>
      ) : (
        <picture>
          <source type="image/avif" srcSet={getBrandAssetSrcSet(asset, 'avif')} sizes={sizes ?? details.sizes} />
          <source type="image/webp" srcSet={getBrandAssetSrcSet(asset, 'webp')} sizes={sizes ?? details.sizes} />
          <img
            src={getBrandAssetFile(asset, details.widths[details.widths.length - 1], 'webp')}
            alt={alt}
            width={details.width}
            height={details.height}
            loading={loading}
            decoding="async"
            className={`${imageClassName} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            style={{ objectFit }}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </picture>
      )}
    </div>
  )
}
