import React, { useState } from 'react'
import { brandAssetDetails, brandAssetCids, getBrandAssetSources, type BrandAssetKey } from '@/constants/brandAssets'

type BrandAssetImageProps = {
  asset: BrandAssetKey
  alt: string
  className: string
  imageClassName?: string
  loading?: 'eager' | 'lazy'
  objectFit?: 'contain' | 'cover'
}

export const BrandAssetImage: React.FC<BrandAssetImageProps> = ({
  asset,
  alt,
  className,
  imageClassName = 'size-full object-contain',
  loading = 'lazy',
  objectFit = 'contain',
}) => {
  const sources = getBrandAssetSources(asset)
  const [sourceIndex, setSourceIndex] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const hasFailed = sourceIndex >= sources.length
  const details = brandAssetDetails[asset]

  return (
    <div
      className={`relative isolate overflow-hidden bg-evermont-light ${className}`}
      style={{ aspectRatio: `${details.width} / ${details.height}` }}
      data-brand-asset={asset}
      data-brand-asset-cid={brandAssetCids[asset]}
      data-asset-loaded={loaded}
    >
      {!loaded && !hasFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-evermont-dark px-4 text-center text-evermont-white" aria-hidden="true">
          <span className="font-serif text-lg font-semibold tracking-[0.18em]">EVERMONT</span>
          <span className="text-xs text-evermont-white/75">Loading official brand artwork</span>
        </div>
      )}
      {hasFailed ? (
        <div role="img" aria-label={`${alt} Image temporarily unavailable.`} className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-evermont-dark px-4 text-center text-evermont-white">
          <span className="font-serif text-lg font-semibold tracking-[0.18em]">EVERMONT</span>
          <span className="text-xs text-evermont-white/75">Brand image temporarily unavailable</span>
        </div>
      ) : (
        <img
          src={sources[sourceIndex]}
          alt={alt}
          width={details.width}
          height={details.height}
          loading={loading}
          decoding="async"
          className={`${imageClassName} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
          style={{ objectFit }}
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false)
            setSourceIndex((index) => index + 1)
          }}
        />
      )}
    </div>
  )
}
