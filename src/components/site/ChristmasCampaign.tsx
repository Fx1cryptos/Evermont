import { useEffect, useRef, useState } from 'react'
import useSWR from 'swr'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, X } from 'lucide-react'
import { CHRISTMAS_CAMPAIGN_END, CHRISTMAS_CAMPAIGN_START, countdownParts, isChristmasCampaignLive } from '../../../shared/christmasCampaign'

const START_AT = CHRISTMAS_CAMPAIGN_START
const END_AT = CHRISTMAS_CAMPAIGN_END
const PORTAL = 'https://app.evermontcredit.online'
const fetchJson = async (url: string) => {
  const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit' })
  if (!response.ok) throw new Error('Campaign status unavailable')
  return response.json() as Promise<{ authorized: boolean; publicTerms?: string; startsAt: string; endsAt: string }>
}

type PublicAnalyticsEvent = 'campaign_impression' | 'popup_impression' | 'popup_dismiss' | 'membership_cta' | 'account_opening_cta'
export function trackPublicEvent(name: PublicAnalyticsEvent) {
  const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Public site analytics"]')
  if (!frame) return
  const send = () => frame.contentWindow?.postMessage({ type: 'evermont_public_analytics', name }, '*')
  if (frame.dataset.analyticsReady === 'true') send()
  else frame.addEventListener('load', send, { once: true })
}

export function SeasonalAnnouncement() {
  const [now, setNow] = useState(() => Date.now())
  const impressionTracked = useRef(false)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (isChristmasCampaignLive(now) && !impressionTracked.current) {
      impressionTracked.current = true
      trackPublicEvent('campaign_impression')
    }
  }, [now])
  if (!isChristmasCampaignLive(now)) return null
  return <div className="seasonal-announcement" role="region" aria-label="Christmas and New Year seasonal message">
    <span className="seasonal-announcement__spark" aria-hidden="true">✦</span>
    <p><strong>Merry Christmas and a Prosperous New Year 2027!</strong><span> A Season of Giving. A Future of Possibilities.</span></p>
    <Link to="/membership" onClick={() => trackPublicEvent('membership_cta')}>Explore membership <ArrowRight size={14} aria-hidden="true" /></Link>
  </div>
}

export function SeasonalPopup() {
  const location = useLocation()
  const { data: campaign } = useSWR('/api/christmas-campaign', fetchJson, { revalidateOnFocus: false, shouldRetryOnError: false })
  const [visible, setVisible] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const closeButton = useRef<HTMLButtonElement>(null)
  const eligiblePath = !/^\/(login|sign-in|register|signup|forgot-password|reset-password|auth|dashboard|accounts|beneficiaries|activation|transactions|insights|profile|settings|support|admin|digital-assets)(\/|$)/.test(location.pathname)
    && !/^\/membership\/?$/.test(location.pathname)

  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(clock)
  }, [])

  useEffect(() => {
    if (!eligiblePath || !isChristmasCampaignLive(now)) { setVisible(false); return }
    const timer = window.setTimeout(() => {
      const hasVisibleForm = Array.from(document.querySelectorAll('form')).some(form => form.getClientRects().length > 0)
      if (hasVisibleForm || document.querySelector('[data-authenticated="true"]')) return
      try {
        const lastShown = Number(window.localStorage.getItem('evermont-seasonal-last-shown') || 0)
        const dismissedUntil = Number(window.localStorage.getItem('evermont-seasonal-dismissed-until') || 0)
        if (Date.now() - lastShown >= 120_000 && Date.now() >= dismissedUntil) {
          window.localStorage.setItem('evermont-seasonal-last-shown', String(Date.now()))
          setVisible(true)
        }
      } catch { setVisible(false) }
    }, 15_000)
    return () => window.clearTimeout(timer)
  }, [eligiblePath, location.pathname, now])

  useEffect(() => {
    if (visible) {
      closeButton.current?.focus()
      trackPublicEvent('popup_impression')
    }
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
      if (event.key === 'Tab') {
        const dialog = document.getElementById('evermont-seasonal-dialog')
        const items = dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
        if (!items?.length) return
        const first = items[0]
        const last = items[items.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [visible])

  function dismiss() {
    try { window.localStorage.setItem('evermont-seasonal-dismissed-until', String(Date.now() + 120_000)) } catch { /* Continue allowing dismissal if storage is unavailable. */ }
    trackPublicEvent('popup_dismiss')
    setVisible(false)
  }

  if (!visible || !eligiblePath || !isChristmasCampaignLive(now)) return null
  return <div className="seasonal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) dismiss() }}>
    <section id="evermont-seasonal-dialog" className="seasonal-dialog" role="dialog" aria-modal="true" aria-labelledby="seasonal-dialog-title" aria-describedby="seasonal-dialog-copy">
      <button ref={closeButton} type="button" className="seasonal-dialog__close" onClick={dismiss} aria-label="Close seasonal message"><X size={20} /></button>
      <div className="seasonal-dialog__art" role="img" aria-label="Snowy evergreens and warm festive lights at a winter lodge" />
      <div className="seasonal-dialog__content">
        <img src="/images/evermont-logo.jpeg" alt="Evermont Credit Union" className="mb-3 h-auto w-28 object-contain" />
        <p className="seasonal-kicker">EVERMONT · CHRISTMAS 2026</p>
        <h2 id="seasonal-dialog-title">A Christmas Welcome from EVERMONT 🎄</h2>
        <p id="seasonal-dialog-copy">Your next financial chapter could begin this Christmas. Discover a more personal banking experience and explore our exclusive seasonal membership opportunities.</p>
        {campaign?.authorized && campaign.publicTerms && <div className="seasonal-offer" aria-label="Authorized seasonal offer terms"><p className="seasonal-kicker">Seasonal membership opportunity</p><p>{campaign.publicTerms}</p><Countdown authorized endsAt={campaign.endsAt} /></div>}
        <div className="seasonal-dialog__actions">
          <Link className="seasonal-button" to="/membership" onClick={() => { trackPublicEvent('membership_cta'); dismiss() }}>Explore membership <ArrowRight size={16} /></Link>
          <a className="seasonal-dialog__login" href={`${PORTAL}/login`} onClick={dismiss}>Member Login</a>
        </div>
      </div>
    </section>
  </div>
}

export function SeasonalFeature() {
  const { data: campaign } = useSWR('/api/christmas-campaign', fetchJson, { revalidateOnFocus: false, shouldRetryOnError: false })
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const active = isChristmasCampaignLive(now)
  return <section className={`seasonal-feature${active ? '' : ' seasonal-feature--evermont'}`} aria-labelledby="seasonal-feature-title">
    <div className="seasonal-feature__copy">
      <p className="seasonal-kicker">{active ? 'A Christmas welcome from EVERMONT' : 'EVERMONT CREDIT UNION · Private Wealth. Personal Service.'}</p>
      <h1 id="seasonal-feature-title">{active ? <>A Season of Giving.<br />A Future of Possibilities.</> : <>Private Wealth.<br />Personal Service.</>}</h1>
      <p>{active ? 'Celebrate the magic of the season with EVERMONT. As we welcome Christmas 2026 and look forward to an exciting New Year, we invite you to experience a more personal approach to banking, financial growth and exceptional service.' : 'Discover a more personal approach to financial education, membership information and digital access. Membership is subject to eligibility review and invitation.'}</p>
      {active && campaign?.authorized && campaign.publicTerms && <div className="seasonal-offer" aria-label="Authorized seasonal offer terms"><h2>A $500 Welcome Bonus Awaits Eligible New Members.</h2><p>{campaign.publicTerms}</p><Countdown authorized endsAt={campaign.endsAt} /><a href={`${PORTAL}/register`} className="seasonal-link" onClick={() => trackPublicEvent('account_opening_cta')}>Apply Now <ArrowRight size={15} /></a></div>}
      {active && (!campaign?.authorized || !campaign.publicTerms) && <div className="seasonal-offer seasonal-offer--membership"><p className="seasonal-kicker">Seasonal membership message</p><p>Explore membership information and the separate member portal. Eligibility is reviewed separately.</p><Countdown authorized={false} /></div>}
      {!active && campaign?.authorized && campaign.publicTerms && <Countdown authorized endsAt={campaign.endsAt} />}
      <div className="seasonal-feature__actions"><Link className="seasonal-button" to="/membership" onClick={() => trackPublicEvent('membership_cta')}>Explore Membership <ArrowRight size={16} /></Link><a href={`${PORTAL}/register`} className="seasonal-link" onClick={() => trackPublicEvent('account_opening_cta')}>Open an Account <ArrowRight size={15} /></a><a href={`${PORTAL}/login`} className="seasonal-link">Member Login</a></div>
    </div>
    {active ? <div className="seasonal-feature__greeting"><span>Merry Christmas</span><span>and a Prosperous</span><strong>New Year 2027!</strong><p>Private Wealth. Personal Service.</p></div> : <div className="seasonal-feature__greeting seasonal-feature__greeting--brand"><img src="/images/evermont-wordmark-white.svg" alt="Evermont Credit Union" width="300" height="65" /><p>Private Wealth. Personal Service.</p></div>}
  </section>
}

export function Countdown({ authorized, endsAt }: { authorized: boolean; endsAt?: string }) {
  const { data: campaign } = useSWR('/api/christmas-campaign', fetchJson, { revalidateOnFocus: false, shouldRetryOnError: false })
  const deadline = endsAt ? new Date(endsAt).getTime() : END_AT
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  if (!authorized || !campaign?.authorized) {
    if (now >= END_AT) return <p className="seasonal-expired" role="status">The Christmas and New Year seasonal message has ended.</p>
    if (now < START_AT) return <p className="seasonal-expired">Seasonal membership information begins December 24, 2026.</p>
    const seasonalTime = countdownParts(now, END_AT)
    return <div className="seasonal-countdown" aria-label={`Seasonal membership message ends in ${seasonalTime.days} days, ${seasonalTime.hours} hours, ${seasonalTime.minutes} minutes, ${seasonalTime.seconds} seconds`}><span>Seasonal membership message ends in</span><span><strong>{seasonalTime.days}</strong> Days</span><span><strong>{seasonalTime.hours}</strong> Hours</span><span><strong>{seasonalTime.minutes}</strong> Minutes</span><span><strong>{seasonalTime.seconds}</strong> Seconds</span></div>
  }
  if (now >= deadline) return <p className="seasonal-expired" role="status">This authorized seasonal offer has expired.</p>
  if (now < START_AT) return <p className="seasonal-expired">Seasonal offer begins December 24, 2026.</p>
  const { days, hours, minutes, seconds } = countdownParts(now, deadline)
  return <div className="seasonal-countdown" aria-label={`${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds remaining`}><span><strong>{days}</strong> Days</span><span><strong>{hours}</strong> Hours</span><span><strong>{minutes}</strong> Minutes</span><span><strong>{seconds}</strong> Seconds</span></div>
}
