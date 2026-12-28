import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Gift, Sparkles, X } from 'lucide-react'
import { BrandAssetImage } from '@/components/BrandAssetImage'
import { LOGIN_URL, REGISTER_URL } from '@/content/publicPages'
import {
  dismissWelcomeCampaign,
  hasDismissedWelcomeCampaign,
  hasSeenWelcomeCampaign,
  isWelcomeCampaignLive,
  markWelcomeCampaignSeen,
  OPEN_WELCOME_CAMPAIGN_EVENT,
  welcomeCampaignConfig,
  welcomeCampaignCopy,
} from '@/config/welcomeCampaign'
import { useWelcomeCampaign } from '@/hooks/useWelcomeCampaign'

const focusableSelector = 'a[href], button:not([disabled])'
const seasonalArtwork = '/images/evermont-seasonal-greeting.webp'
const tokenAlt = '$EVERMONT token artwork: a blue, white and gold medallion on a royal blue field.'

const openWelcomeCampaign = () => window.dispatchEvent(new Event(OPEN_WELCOME_CAMPAIGN_EVENT))

const useCampaignState = () => {
  const live = isWelcomeCampaignLive()
  const { data: campaign } = useWelcomeCampaign(live)
  const authorized = Boolean(campaign?.authorized && campaign.status === 'active' && campaign.publicTerms?.trim())
  return { live, campaign, authorized }
}

const OfferStatusBadge: React.FC<{ authorized: boolean; tone?: 'dark' | 'light' }> = ({ authorized, tone = 'light' }) => (
  <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
    tone === 'dark'
      ? authorized
        ? 'border-evermont-gold/60 bg-evermont-gold/15 text-evermont-gold'
        : 'border-evermont-white/30 bg-evermont-white/10 text-evermont-white/80'
      : authorized
        ? 'border-evermont-gold bg-evermont-gold/10 text-evermont-dark'
        : 'border-evermont-border bg-evermont-light text-evermont-dark'
  }`}>
    <span className={`size-1.5 rounded-full ${authorized ? 'bg-evermont-gold' : 'bg-current opacity-55'}`} aria-hidden="true" />
    {authorized ? welcomeCampaignCopy.activeLabel : welcomeCampaignCopy.proposedLabel}
  </span>
)

type CampaignCtaProps = {
  authorized: boolean
  directToRegistration?: boolean
  className?: string
  onClick?: () => void
}

const CampaignCta: React.FC<CampaignCtaProps> = ({ authorized, directToRegistration = false, className = '', onClick }) => {
  const classes = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 ${className}`
  if (authorized || directToRegistration) {
    return (
      <a href={REGISTER_URL} onClick={onClick} className={classes}>
        Continue to member registration
        <ArrowUpRight className="size-4" aria-hidden="true" />
      </a>
    )
  }
  return (
    <Link to="/open-account" onClick={onClick} className={classes}>
      Review membership steps
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  )
}

export const CampaignStrip: React.FC = () => {
  const [visible, setVisible] = useState(() => isWelcomeCampaignLive())

  useEffect(() => {
    setVisible(isWelcomeCampaignLive())
  }, [])

  if (!visible) return null

  return (
    <div className="relative overflow-hidden border-b border-evermont-gold/35 bg-evermont-dark text-evermont-white" role="region" aria-label="Christmas and New Year welcome from Evermont Credit Union">
      <div className="seasonal-snowfall opacity-30" aria-hidden="true" />
      <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 py-2.5 text-center sm:justify-between sm:px-8 lg:px-12">
        <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-evermont-white/85">
          <Sparkles className="size-3.5 shrink-0 text-evermont-gold" aria-hidden="true" />
          <span>{welcomeCampaignCopy.headline}</span>
          <span className="hidden text-evermont-white/55 md:inline">· Christmas &amp; New Year welcome</span>
        </p>
        <button
          type="button"
          onClick={openWelcomeCampaign}
          data-welcome-campaign-trigger
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-evermont-gold underline-offset-4 transition hover:text-evermont-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 focus-visible:ring-offset-evermont-dark"
        >
          View our seasonal welcome
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export const HomeWelcomeBanner: React.FC = () => {
  const { live, campaign, authorized } = useCampaignState()
  if (!live) return null

  return (
    <section className="relative isolate overflow-hidden border-b border-evermont-gold/35 bg-evermont-dark text-evermont-white" aria-labelledby="home-welcome-title">
      <img src={seasonalArtwork} alt="" width="864" height="1152" loading="lazy" decoding="async" aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 h-full w-full object-cover object-[68%_center] opacity-55 sm:w-3/4 lg:w-1/2" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-evermont-dark via-evermont-dark/95 to-evermont-dark/35" aria-hidden="true" />
      <div className="seasonal-snowfall opacity-40" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1.08fr_.92fr] lg:gap-14 lg:px-12 lg:py-18">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-evermont-gold">
            <Sparkles className="size-4" aria-hidden="true" />
            Christmas &amp; New Year welcome
          </p>
          <h2 id="home-welcome-title" className="mt-4 max-w-2xl font-serif text-4xl leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-6xl">{welcomeCampaignCopy.headline}</h2>
          <p className="mt-6 max-w-2xl font-serif text-2xl leading-snug text-evermont-gold sm:text-3xl">{welcomeCampaignCopy.offer}</p>
          <div className="mt-4"><OfferStatusBadge authorized={authorized} tone="dark" /></div>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-evermont-white/80 sm:text-base">{welcomeCampaignCopy.supporting}</p>
          {authorized && campaign?.publicTerms && (
            <p className="mt-4 max-w-2xl rounded-2xl border border-evermont-gold/35 bg-evermont-white/[.06] p-4 text-xs leading-5 text-evermont-white/75">{welcomeCampaignCopy.activeLabel}. {campaign.publicTerms}</p>
          )}
          {!authorized && <p className="mt-4 max-w-2xl rounded-2xl border border-evermont-white/20 bg-evermont-white/[.05] p-4 text-xs leading-5 text-evermont-white/70">{welcomeCampaignCopy.proposedNotice}</p>}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <CampaignCta authorized={authorized} className="bg-evermont-gold text-evermont-dark hover:bg-evermont-white" />
            <button type="button" onClick={openWelcomeCampaign} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-white/45 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 focus-visible:ring-offset-evermont-dark">
              View the welcome
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-sm lg:justify-self-end">
          <div className="rounded-[2rem] border border-evermont-gold/35 bg-evermont-white/[.07] p-5 text-center shadow-2xl backdrop-blur-sm sm:p-6">
            <BrandAssetImage
              asset="cryptoStockLogo"
              alt={tokenAlt}
              className="mx-auto w-48 rounded-full border-4 border-evermont-gold/35 shadow-2xl sm:w-56"
              imageClassName="size-full object-contain"
              sizes="(min-width: 640px) 224px, 192px"
            />
            <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.22em] text-evermont-gold">Seasonal welcome gift</p>
            <p className="mt-2 font-serif text-3xl text-evermont-white">Up to <span className="text-evermont-gold">$500</span></p>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-evermont-white/70">in $EVERMONT</p>
            <div className="mt-4 flex justify-center"><OfferStatusBadge authorized={authorized} tone="dark" /></div>
          </div>
        </div>
      </div>
    </section>
  )
}

export const NewMemberWelcomePanel: React.FC = () => {
  const { live, campaign, authorized } = useCampaignState()
  if (!live) return null

  return (
    <section className="border-b border-evermont-border bg-evermont-light" aria-labelledby="new-member-welcome-title">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12">
        <div className="relative overflow-hidden rounded-[2rem] border border-evermont-gold/35 bg-evermont-dark p-7 text-evermont-white sm:p-9 lg:p-10">
          <div className="seasonal-snowfall opacity-35" aria-hidden="true" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <BrandAssetImage
                asset="cryptoStockLogo"
                alt={tokenAlt}
                className="w-24 shrink-0 rounded-2xl bg-evermont-white/5 sm:w-32"
                imageClassName="size-full object-contain"
                sizes="128px"
              />
              <div>
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-evermont-gold">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  New member seasonal welcome
                </p>
                <h2 id="new-member-welcome-title" className="mt-2 font-serif text-3xl leading-tight text-balance sm:text-4xl">{welcomeCampaignCopy.headline}</h2>
                <p className="mt-3 font-serif text-xl leading-snug text-evermont-gold sm:text-2xl">{welcomeCampaignCopy.offer}</p>
                <div className="mt-3"><OfferStatusBadge authorized={authorized} tone="dark" /></div>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-evermont-white/75">{welcomeCampaignCopy.supporting}</p>
                {authorized && campaign?.publicTerms ? (
                  <p className="mt-3 max-w-2xl rounded-2xl border border-evermont-gold/35 bg-evermont-white/[.06] p-4 text-xs leading-5 text-evermont-white/75">{campaign.publicTerms}</p>
                ) : (
                  <p className="mt-3 max-w-2xl rounded-2xl border border-evermont-white/20 bg-evermont-white/[.05] p-4 text-xs leading-5 text-evermont-white/70">{welcomeCampaignCopy.proposedNotice}</p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
              <CampaignCta authorized={authorized} directToRegistration className="bg-evermont-gold text-evermont-dark hover:bg-evermont-white" />
              <button type="button" onClick={openWelcomeCampaign} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-white/45 px-6 py-3 text-sm font-semibold text-evermont-white transition hover:border-evermont-gold hover:text-evermont-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 focus-visible:ring-offset-evermont-dark">
                View the welcome
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export const WelcomeCampaignDialog: React.FC = () => {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { live, campaign, authorized } = useCampaignState()
  const dialogRef = useRef<HTMLDivElement>(null)
  const dismissRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const openDialog = useCallback(() => {
    if (!isWelcomeCampaignLive()) return
    const active = document.activeElement
    returnFocusRef.current = active instanceof HTMLElement && active !== document.body
      ? active
      : document.querySelector<HTMLElement>('[data-welcome-campaign-trigger]')
    markWelcomeCampaignSeen()
    setOpen(true)
  }, [])

  const close = useCallback(() => {
    dismissWelcomeCampaign()
    setOpen(false)
  }, [])

  useEffect(() => {
    window.addEventListener(OPEN_WELCOME_CAMPAIGN_EVENT, openDialog)
    return () => window.removeEventListener(OPEN_WELCOME_CAMPAIGN_EVENT, openDialog)
  }, [openDialog])

  useEffect(() => {
    const shouldAutoOpen = welcomeCampaignConfig.autoOpenOn.includes(pathname)
      && isWelcomeCampaignLive()
      && !hasSeenWelcomeCampaign()
      && !hasDismissedWelcomeCampaign()
    const timer = shouldAutoOpen ? window.setTimeout(openDialog, 1200) : undefined
    return () => {
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [openDialog, pathname])

  useEffect(() => {
    if (!open) return

    const root = document.documentElement
    const previousOverflow = document.body.style.overflow
    const previousPaddingRight = document.body.style.paddingRight
    root.classList.add('evermont-seasonal-open')
    document.body.style.overflow = 'hidden'
    const scrollbarWidth = window.innerWidth - root.clientWidth
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`

    const focusTimer = window.requestAnimationFrame(() => dismissRef.current?.focus({ preventScroll: true }))

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        return
      }
      if (event.key !== 'Tab') return

      const dialog = dialogRef.current
      const focusable = dialog ? Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)) : []
      if (!dialog || focusable.length === 0) {
        event.preventDefault()
        dialog?.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      root.classList.remove('evermont-seasonal-open')
      document.body.style.overflow = previousOverflow
      document.body.style.paddingRight = previousPaddingRight
      const stored = returnFocusRef.current
      const target = stored && stored !== document.body && document.contains(stored)
        ? stored
        : document.querySelector<HTMLElement>('[data-welcome-campaign-trigger]')
      target?.focus({ preventScroll: true })
    }
  }, [close, open])

  if (!open || !live) return null

  return (
    <div
      className="seasonal-modal-backdrop fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-evermont-dark/80 p-4 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-campaign-dialog-title"
        aria-describedby="welcome-campaign-dialog-description"
        tabIndex={-1}
        className="seasonal-modal-card relative grid max-h-[calc(100dvh-2rem)] w-full max-w-[62rem] overflow-y-auto rounded-[1.75rem] border border-evermont-gold/35 bg-evermont-white text-evermont-dark shadow-2xl md:grid-cols-[.78fr_1.22fr]"
      >
        <div className="relative h-32 overflow-hidden bg-evermont-dark sm:h-40 md:h-auto md:min-h-[36rem]">
          <img src={seasonalArtwork} alt="" width="864" height="1152" className="absolute inset-0 size-full object-cover object-center" />
          <div className="absolute inset-0 bg-gradient-to-t from-evermont-dark/85 via-evermont-dark/10 to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 p-6">
            <p className="font-serif text-2xl tracking-[0.08em] text-evermont-white">EVERMONT</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-evermont-gold">Credit Union</p>
          </div>
        </div>

        <div className="relative flex flex-col justify-center p-6 sm:p-9 md:p-10">
          <button
            type="button"
            onClick={close}
            aria-label="Close Christmas and New Year welcome"
            className="absolute right-4 top-4 inline-flex size-10 items-center justify-center rounded-full border border-evermont-border bg-evermont-white text-evermont-dark transition hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold sm:right-5 sm:top-5"
          >
            <X className="size-4" aria-hidden="true" />
          </button>

          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-evermont-blue">
            <Sparkles className="size-3.5 text-evermont-gold" aria-hidden="true" />
            Christmas &amp; New Year welcome
          </p>
          <h2 id="welcome-campaign-dialog-title" className="mt-3 max-w-lg pr-8 font-serif text-[2rem] leading-[1.1] tracking-tight text-evermont-dark sm:text-[2.4rem]">
            {welcomeCampaignCopy.headline}
          </h2>

          <div className="mt-5 rounded-2xl border border-evermont-gold/50 bg-evermont-light p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <p className="max-w-md font-serif text-xl leading-snug text-evermont-dark sm:text-2xl">{welcomeCampaignCopy.offer}</p>
              <Gift className="mt-0.5 size-5 shrink-0 text-evermont-blue" aria-hidden="true" />
            </div>
            <div className="mt-3"><OfferStatusBadge authorized={authorized} /></div>
            {authorized && campaign?.publicTerms ? (
              <p className="mt-3 text-xs leading-5 text-evermont-muted">{campaign.publicTerms}</p>
            ) : (
              <p className="mt-3 text-xs leading-5 text-evermont-muted">{welcomeCampaignCopy.proposedNotice}</p>
            )}
          </div>

          <p id="welcome-campaign-dialog-description" className="mt-5 text-sm leading-7 text-evermont-muted sm:text-[15px]">
            {welcomeCampaignCopy.supporting}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <CampaignCta authorized={authorized} onClick={close} className="bg-evermont-dark text-evermont-white hover:bg-evermont-blue" />
            <button
              ref={dismissRef}
              type="button"
              onClick={close}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-evermont-border px-5 py-3 text-sm font-semibold text-evermont-blue transition hover:border-evermont-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2"
            >
              Continue browsing
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-evermont-border pt-4 text-xs leading-5 text-evermont-muted">
            <p>Already a member? <a href={LOGIN_URL} onClick={close} className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">Member Login</a></p>
            {authorized && <Link to="/open-account" onClick={close} className="font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4">Membership information</Link>}
          </div>
        </div>
      </div>
    </div>
  )
}
