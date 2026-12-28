import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Sparkles, X } from 'lucide-react'
import {
  dismissSeasonalGreeting,
  hasDismissedSeasonalGreeting,
  isSeasonalGreetingActive,
  OPEN_SEASONAL_GREETING_EVENT,
  seasonalGreetingConfig,
} from '@/config/seasonalGreeting'

const focusableSelector = 'a[href], button:not([disabled])'

export const SeasonalBanner: React.FC = () => {
  const [visible, setVisible] = useState(seasonalGreetingConfig.enabled)

  useEffect(() => {
    setVisible(isSeasonalGreetingActive())
  }, [])

  if (!visible) return null

  const openGreeting = () => window.dispatchEvent(new Event(OPEN_SEASONAL_GREETING_EVENT))

  return (
    <div className="border-b border-evermont-gold/35 bg-evermont-dark text-evermont-white" role="region" aria-label="Seasonal greeting from Evermont Credit Union">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 py-2.5 text-center sm:justify-between sm:px-8 lg:px-12">
        <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-evermont-white/85">
          <Sparkles className="size-3.5 shrink-0 text-evermont-gold" aria-hidden="true" />
          <span className="sm:hidden">Season&apos;s greetings from Evermont</span>
          <span className="hidden sm:inline">Compliments of the season from Evermont Credit Union</span>
        </p>
        <button
          type="button"
          onClick={openGreeting}
          data-seasonal-greeting-trigger
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-evermont-gold underline-offset-4 transition hover:text-evermont-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2 focus-visible:ring-offset-evermont-dark"
        >
          View our greeting
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export const SeasonalGreeting: React.FC = () => {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const dialogRef = useRef<HTMLDivElement>(null)
  const acknowledgeRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const close = useCallback(() => {
    dismissSeasonalGreeting()
    setOpen(false)
  }, [])

  useEffect(() => {
    const openGreeting = () => {
      if (!isSeasonalGreetingActive()) return
      const active = document.activeElement
      returnFocusRef.current = active instanceof HTMLElement && active !== document.body
        ? active
        : document.querySelector<HTMLElement>('[data-seasonal-greeting-trigger]')
      setOpen(true)
    }

    window.addEventListener(OPEN_SEASONAL_GREETING_EVENT, openGreeting)

    const shouldAutoOpen = seasonalGreetingConfig.autoOpenOn.includes(pathname)
      && isSeasonalGreetingActive()
      && !hasDismissedSeasonalGreeting()
    const timer = shouldAutoOpen ? window.setTimeout(openGreeting, 900) : undefined

    return () => {
      window.removeEventListener(OPEN_SEASONAL_GREETING_EVENT, openGreeting)
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [pathname])

  useEffect(() => {
    if (!open) return

    const root = document.documentElement
    const previousOverflow = document.body.style.overflow
    const previousPaddingRight = document.body.style.paddingRight
    root.classList.add('evermont-seasonal-open')
    document.body.style.overflow = 'hidden'
    const scrollbarWidth = window.innerWidth - root.clientWidth
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`

    const focusTimer = window.requestAnimationFrame(() => acknowledgeRef.current?.focus({ preventScroll: true }))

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
        : document.querySelector<HTMLElement>('[data-seasonal-greeting-trigger]')
      target?.focus({ preventScroll: true })
    }
  }, [close, open])

  if (!open) return null

  return (
    <div
      className="seasonal-modal-backdrop fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-evermont-dark/80 p-4 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="seasonal-greeting-title"
        aria-describedby="seasonal-greeting-description"
        tabIndex={-1}
        className="seasonal-modal-card relative grid max-h-[calc(100dvh-2rem)] w-full max-w-[58rem] overflow-y-auto rounded-[1.75rem] border border-evermont-gold/35 bg-evermont-white text-evermont-dark shadow-2xl md:grid-cols-[.8fr_1.2fr]"
      >
        <div className="relative h-44 overflow-hidden bg-evermont-dark md:h-auto md:min-h-[34rem]">
          <img
            src="/images/evermont-seasonal-greeting.webp"
            alt=""
            width="864"
            height="1152"
            className="absolute inset-0 size-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-evermont-dark/70 via-transparent to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 hidden p-7 md:block">
            <p className="font-serif text-2xl tracking-[0.08em] text-evermont-white">EVERMONT</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-evermont-gold">Credit Union</p>
          </div>
        </div>

        <div className="relative flex flex-col justify-center p-7 sm:p-9 md:p-11">
          <button
            type="button"
            onClick={close}
            aria-label="Close seasonal greeting"
            className="absolute right-4 top-4 inline-flex size-10 items-center justify-center rounded-full border border-evermont-border bg-evermont-white text-evermont-dark transition hover:bg-evermont-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold sm:right-5 sm:top-5"
          >
            <X className="size-4" aria-hidden="true" />
          </button>

          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-evermont-blue">
            <Sparkles className="size-3.5 text-evermont-gold" aria-hidden="true" />
            Compliments of the season
          </p>
          <h2 id="seasonal-greeting-title" className="mt-4 max-w-lg pr-8 font-serif text-[2rem] leading-[1.12] tracking-tight text-evermont-dark sm:text-[2.35rem]">
            Merry Christmas and a Prosperous New Year from Evermont Credit Union
          </h2>
          <p id="seasonal-greeting-description" className="mt-5 max-w-xl text-[15px] leading-7 text-evermont-muted">
            As we celebrate this special season, Evermont Credit Union extends warm wishes to our members, visitors, and partners. Thank you for being part of our journey. May your Christmas be filled with joy and your New Year bring peace, prosperity, and new opportunities.
          </p>

          <div className="mt-6 border-t border-evermont-border pt-5">
            <p className="font-serif text-lg text-evermont-dark">Evermont Credit Union</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-evermont-blue">Private Wealth. Personal Service.</p>
          </div>

          <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center">
            <button
              ref={acknowledgeRef}
              type="button"
              onClick={close}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-evermont-dark px-7 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold focus-visible:ring-offset-2"
            >
              Thank You
            </button>
            <Link
              to="/digital-assets"
              onClick={close}
              className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-evermont-blue underline decoration-evermont-gold underline-offset-4 hover:text-evermont-dark sm:justify-start"
            >
              Explore Digital Assets
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-4 text-xs leading-5 text-evermont-muted">Warm wishes for the season. No action is needed to continue browsing Evermont.</p>
        </div>
      </div>
    </div>
  )
}
