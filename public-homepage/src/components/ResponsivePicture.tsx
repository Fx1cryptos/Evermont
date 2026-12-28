import React from 'react'

type ResponsivePictureProps = {
  base: string
  widths: readonly number[]
  width: number
  height: number
  alt: string
  sizes: string
  loading?: 'eager' | 'lazy'
  className?: string
}

export const ResponsivePicture: React.FC<ResponsivePictureProps> = ({
  base,
  widths,
  width,
  height,
  alt,
  sizes,
  loading = 'lazy',
  className = '',
}) => {
  const maxWidth = widths[widths.length - 1]
  return (
    <picture>
      <source type="image/avif" srcSet={widths.map((item) => `${base}-${item}.avif ${item}w`).join(', ')} sizes={sizes} />
      <source type="image/webp" srcSet={widths.map((item) => `${base}-${item}.webp ${item}w`).join(', ')} sizes={sizes} />
      <img
        src={`${base}-${maxWidth}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding="async"
        className={className}
      />
    </picture>
  )
}
